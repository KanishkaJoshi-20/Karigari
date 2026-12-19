import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/user.js";
import Order from "../models/order.js";
import { hasImageSignature } from "../middleware/upload.js";
import { uploadProductImage } from "../config/cloudinary.js";
import { finishRecovery } from "../controllers/passwordRecovery.js";
import { receiveWebhook, recordFailedPayment, syncOrderRefunds, verifyCheckout } from "../controllers/paymentController.js";
import { admin, protect } from "../middleware/authMiddleware.js";
import generateToken from "../utils/generateToken.js";

function reply() { return { code: 200, status(n){this.code=n;return this;}, json(v){this.value=v;return this;},sendStatus(n){this.code=n;return this;} }; }
test("PNG signature is required and a successful upload preserves the returned HTTPS image URL", async t => {
  const keys=["APP_ENV","STAGING_CLOUDINARY_UPLOADS","STAGING_CLOUDINARY_CLOUD_NAME","CLOUDINARY_CLOUD_NAME","CLOUDINARY_API_KEY","CLOUDINARY_API_SECRET"];
  const original=keys.map(k=>process.env[k]);
  t.after(()=>keys.forEach((k,i)=>{ if(original[i] === undefined) delete process.env[k]; else process.env[k]=original[i]; }));
  keys.forEach(k=>{process.env[k]="synthetic-fixture";});
  const file={buffer:Buffer.from("89504e470d0a1a0a00000000","hex"),mimetype:"image/png"};
  assert.ok(hasImageSignature(file)); assert.equal(hasImageSignature({...file,mimetype:"image/jpeg"}),false);
  process.env.APP_ENV="staging";
  process.env.STAGING_CLOUDINARY_UPLOADS="enabled";
  const url=await uploadProductImage(file,async (path,request)=>{
    assert.equal(request.body.get("folder"),"karigari-staging/products");
    assert.equal(request.body.get("overwrite"),"false");
    assert.equal(new URL(path).hostname,"api.cloudinary.com");
    assert.equal(request.method,"POST");assert.ok(request.body.get("file"));assert.ok(request.body.get("signature"));
    return {ok:true,json:async()=>({resource_type:"image",format:"png",secure_url:"https://res.cloudinary.com/synthetic-fixture/image/upload/fixture.png"})};
  });
  assert.equal(url,"https://res.cloudinary.com/synthetic-fixture/image/upload/fixture.png");
});
test("a password reset consumes the hashed token and invalidates previous sessions", async t=>{
  const token=crypto.randomBytes(32).toString("hex"),pw=crypto.randomUUID();
  t.mock.method(User,"exists",async f=>{assert.equal(f.resetHash,crypto.createHash("sha256").update(token).digest("hex"));return true;});
  t.mock.method(User,"updateOne",async (filter,change)=>{
    assert.ok(filter.resetExpiry.$gt instanceof Date);assert.ok(await bcrypt.compare(pw,change.$set.password));
    assert.equal(change.$inc.tokenVersion,1);assert.ok("resetHash" in change.$unset);return {modifiedCount:1};
  });
  const res=reply();await finishRecovery({body:{token,password:pw}},res);assert.equal(res.code,200);
});
test("an existing owner passes the role guard and an ordinary customer is denied", ()=>{
  const approved=reply();let passed=false;admin({user:{isAdmin:true}},approved,()=>{passed=true;});assert.ok(passed);
  const denied=reply();admin({user:{isAdmin:false}},denied,e=>assert.ok(e));assert.equal(denied.code,403);
});
test("tokens issued before a password change fail authentication", async t=>{
  process.env.JWT_SECRET=crypto.randomUUID();const user=new User({tokenVersion:1});
  t.mock.method(User,"findById",()=>({select:async()=>user}));
  const res=reply();await protect({headers:{authorization:"Bearer "+generateToken(user._id,0)}},res,e=>assert.ok(e));
  assert.equal(res.code,401);
});
test("duplicate captured webhook events finalize the same simulated payment once", async t=>{
  const secret=crypto.randomUUID();process.env.RAZORPAY_WEBHOOK_SECRET=secret;
  const order=new Order({paymentMethod:"RazorpayTest",totalPrice:123,paymentResult:{razorpayOrderId:"fixture-order"}});
  let writes=0,recorded;
  t.mock.method(Order,"findOne",async()=>order);
  t.mock.method(Order,"updateOne",async(filter,change)=>{
    assert.equal(filter["paymentResult.razorpayOrderId"],"fixture-order");assert.equal(filter.isPaid,false);
    if(order.isPaid) return {modifiedCount:0};writes++;order.isPaid=true;recorded=change.$set["paymentResult.razorpayPaymentId"];return {modifiedCount:1};
  });
  t.mock.method(Order,"exists",async filter=>filter["paymentResult.razorpayPaymentId"]===recorded);
  const body=Buffer.from(JSON.stringify({event:"payment.captured",payload:{payment:{entity:{id:"fixture-pay",order_id:"fixture-order",status:"captured",amount:12300,currency:"INR"}}}}));
  const req={body,get:()=>crypto.createHmac("sha256",secret).update(body).digest("hex")};
  for(let i=0;i<2;i++){const res=reply();await receiveWebhook(req,res);assert.equal(res.code,200);}
  assert.equal(writes,1);
});

test("invalid checkout signature is rejected without calling gateway or marking paid", async t => {
  process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();
  const order = new Order({ user: new mongoose.Types.ObjectId(), paymentMethod: "RazorpayTest", totalPrice: 1068, paymentResult: { razorpayOrderId: "rzp_order_1" } });
  let updated = false;
  t.mock.method(Order, "findOne", async () => order);
  t.mock.method(Order, "updateOne", async () => { updated = true; return { modifiedCount: 1 }; });
  const res = reply();
  await verifyCheckout({ user: { _id: order.user }, body: { orderId: order._id, razorpay_order_id: "rzp_order_1", razorpay_payment_id: "pay_1", razorpay_signature: "0".repeat(64) } }, res);
  assert.equal(res.code, 400);
  assert.equal(updated, false);
});

test("payment.failed webhook records failure state on unpaid order without overwriting paid orders", async t => {
  const secret = crypto.randomUUID();
  process.env.RAZORPAY_WEBHOOK_SECRET = secret;
  const unpaid = new Order({ paymentMethod: "RazorpayTest", isPaid: false, totalPrice: 468, paymentResult: { razorpayOrderId: "rzp_fail_1", status: "pending" } });
  let recordedStatus;
  t.mock.method(Order, "findOne", async () => unpaid);
  t.mock.method(Order, "updateOne", async (_filter, change) => {
    recordedStatus = change.$set["paymentResult.status"];
    assert.equal(change.$set["paymentResult.failureReason"], "Card declined");
    return { modifiedCount: 1 };
  });
  const body = Buffer.from(JSON.stringify({
    event: "payment.failed",
    payload: { payment: { entity: { id: "pay_fail_1", order_id: "rzp_fail_1", status: "failed", error_description: "Card declined" } } },
  }));
  const res = reply();
  await receiveWebhook({ body, get: () => crypto.createHmac("sha256", secret).update(body).digest("hex") }, res);
  assert.equal(res.code, 200);
  assert.equal(recordedStatus, "failed");
});

test("recordFailedPayment records verified gateway failure on unpaid order and refuses to overwrite already-paid orders", async t => {
  const unpaidOrder = new Order({
    user: new mongoose.Types.ObjectId(),
    paymentMethod: "RazorpayTest",
    isPaid: false,
    totalPrice: 1000,
    paymentResult: { razorpayOrderId: "order_unpaid_1", status: "pending" },
  });
  let failureSet;
  t.mock.method(Order, "findOne", async () => unpaidOrder);
  t.mock.method(Order, "updateOne", async (_filter, change) => {
    failureSet = change.$set;
    return { modifiedCount: 1 };
  });
  const resUnpaid = reply();
  await recordFailedPayment(
    { user: { _id: unpaidOrder.user }, body: { orderId: unpaidOrder._id, razorpay_payment_id: "pay_fail_real" } },
    resUnpaid,
    {
      payments: {
        fetch: async () => ({
          id: "pay_fail_real",
          order_id: "order_unpaid_1",
          status: "failed",
          error_description: "Domestic Indian cards only",
        }),
      },
    }
  );
  assert.equal(resUnpaid.code, 200);
  assert.deepEqual(resUnpaid.value, { paid: false, recorded: true, status: "failed" });
  assert.equal(failureSet["paymentResult.status"], "failed");
  assert.equal(failureSet["paymentResult.failureReason"], "Domestic Indian cards only");

  const paidOrder = new Order({
    user: new mongoose.Types.ObjectId(),
    paymentMethod: "RazorpayTest",
    isPaid: true,
    totalPrice: 1000,
    paymentResult: { razorpayOrderId: "order_paid_1", razorpayPaymentId: "pay_paid_1", status: "captured" },
  });
  t.mock.method(Order, "findOne", async () => paidOrder);
  const res = reply();
  await recordFailedPayment({ user: { _id: paidOrder.user }, body: { orderId: paidOrder._id, razorpay_payment_id: "pay_fail_later" } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.value, { paid: true, recorded: false });
});

test("syncOrderRefunds reconciles full processed refund status and amount", async t => {
  const order = new Order({
    paymentMethod: "RazorpayTest",
    isPaid: true,
    totalPrice: 1000,
    paymentResult: { razorpayOrderId: "order_ref_1", razorpayPaymentId: "pay_ref_1", status: "captured", refundStatus: "Refund pending" },
  });
  let savedUpdate;
  t.mock.method(Order, "updateOne", async (_filter, update) => {
    savedUpdate = update.$set;
    return { modifiedCount: 1 };
  });
  const mockClient = {
    payments: {
      fetchMultipleRefund: async () => ({
        items: [{ id: "rfnd_1", payment_id: "pay_ref_1", currency: "INR", amount: 100000, status: "processed" }],
      }),
    },
  };
  const summary = await syncOrderRefunds(order, mockClient);
  assert.deepEqual(summary, { refundedAmount: 100000, refundStatus: "Refunded" });
  assert.equal(savedUpdate["paymentResult.refundedAmount"], 100000);
  assert.equal(savedUpdate["paymentResult.refundStatus"], "Refunded");
});

test("unconfigured Cloudinary upload fails cleanly with statusCode 503", async t => {
  const keys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
  const original = keys.map((k) => process.env[k]);
  t.after(() => keys.forEach((k, i) => { if (original[i] === undefined) delete process.env[k]; else process.env[k] = original[i]; }));
  keys.forEach((k) => { delete process.env[k]; });
  const file = { buffer: Buffer.from("89504e470d0a1a0a00000000", "hex"), mimetype: "image/png" };
  await assert.rejects(
    () => uploadProductImage(file),
    (err) => err.statusCode === 503 && /not configured/i.test(err.message)
  );
});

test("refund sync counts a partial refund once and rejects foreign or excessive amounts", async t => {
  const order = new Order({paymentMethod:"RazorpayTest", isPaid:true, totalPrice:100, paymentResult:{razorpayPaymentId:"pay_test"}});
  const refund = {id:"rfnd_a", payment_id:"pay_test", currency:"INR", amount:4000, status:"processed"};
  const sync = items => syncOrderRefunds(order, {payments:{fetchMultipleRefund:async()=>({items})}});
  const writes = t.mock.method(Order, "updateOne", async () => ({modifiedCount:1}));
  assert.deepEqual(await sync([refund,refund]), {refundedAmount:4000,refundStatus:"Partially refunded"});
  await assert.rejects(sync([{...refund,payment_id:"other"}]), /Invalid refund/);
  await assert.rejects(sync([{...refund,amount:10001}]), /exceeds/);
  assert.equal(writes.mock.callCount(),1);
});
