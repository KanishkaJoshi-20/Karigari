import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/user.js";
import Order from "../models/order.js";
import { hasImageSignature } from "../middleware/upload.js";
import { uploadProductImage } from "../config/cloudinary.js";
import { finishRecovery } from "../controllers/passwordRecovery.js";
import { receiveWebhook } from "../controllers/paymentController.js";
import { admin, protect } from "../middleware/authMiddleware.js";
import generateToken from "../utils/generateToken.js";

function reply() { return { code: 200, status(n){this.code=n;return this;}, json(v){this.value=v;return this;},sendStatus(n){this.code=n;return this;} }; }
test("PNG signature is required and a successful upload preserves the returned HTTPS image URL", async t => {
  const keys=["CLOUDINARY_CLOUD_NAME","CLOUDINARY_API_KEY","CLOUDINARY_API_SECRET"];
  const original=keys.map(k=>process.env[k]);
  t.after(()=>keys.forEach((k,i)=>{ if(original[i] === undefined) delete process.env[k]; else process.env[k]=original[i]; }));
  keys.forEach(k=>{process.env[k]="synthetic-fixture";});
  const file={buffer:Buffer.from("89504e470d0a1a0a00000000","hex"),mimetype:"image/png"};
  assert.ok(hasImageSignature(file)); assert.equal(hasImageSignature({...file,mimetype:"image/jpeg"}),false);
  const url=await uploadProductImage(file,async (path,request)=>{
    assert.equal(new URL(path).hostname,"api.cloudinary.com");
    assert.equal(request.method,"POST");assert.ok(request.body.get("file"));assert.ok(request.body.get("signature"));
    return {ok:true,json:async()=>({resource_type:"image",format:"png",secure_url:"https://example.invalid/fixture.png"})};
  });
  assert.equal(url,"https://example.invalid/fixture.png");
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
