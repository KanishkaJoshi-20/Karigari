import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import { Duplex } from "node:stream";
import { validationResult } from "express-validator";
import { activePaymentMethod } from "../services/razorpayServices.js";
import { shipmentDetails } from "../utils/shipment.js";
import { validImageUrl } from "../utils/imageUrl.js";
import { validateUpdateProduct } from "../validators/productValidators.js";
import { statusEmail, deliverNextNotice } from "../services/orderNotifications.js";
import { syncOrderRefunds } from "../controllers/paymentController.js";
import generateToken from "../utils/generateToken.js";
import User from "../models/user.js";
import Product from "../models/product.js";
import Order from "../models/order.js";

Object.assign(process.env, { NODE_ENV:"test", APP_ENV:"test", JWT_SECRET:crypto.randomUUID(),
  MONGO_URI:"mongodb://127.0.0.1:1/unused", SESSION_SECRET:crypto.randomUUID(), ORDER_EMAIL_MODE:"off",
  GOOGLE_CLIENT_ID:"", GOOGLE_CLIENT_SECRET:"", PAYMENTS_MODE:"disabled", RESEND_API_KEY:"" });
const { default: app } = await import("../server.js");

test("sales need independent opt-in and production-only credentials", () => {
  const fixture = { NODE_ENV:"production", APP_ENV:"production", PAYMENTS_MODE:"live", ENABLE_LIVE_PAYMENTS:"true",
    PRODUCTION_DB_NAME:"shop", MONGO_URI:"mongodb+srv://example.invalid/shop", FRONTEND_URL:"https://shop.example.invalid", RAZORPAY_KEY_ID:"rzp_live_fixture", RAZORPAY_KEY_SECRET:crypto.randomUUID(),
    RAZORPAY_WEBHOOK_SECRET:crypto.randomUUID() };
  assert.equal(activePaymentMethod(fixture),"Razorpay");
  for (const change of [{APP_ENV:"staging"}, {APP_ENV:"development"}, {ENABLE_LIVE_PAYMENTS:"false"},
    {MONGO_URI:"mongodb+srv://example.invalid/karigari_staging"}, {NODE_ENV:"test"}, {PAYMENTS_MODE:"off"}, {RAZORPAY_KEY_ID:"rzp_test_fixture"}, {RAZORPAY_WEBHOOK_SECRET:""},
    {RENDER_EXTERNAL_HOSTNAME:"karigari-api-staging.onrender.com"}]) {
    assert.equal(activePaymentMethod({...fixture,...change}),null);
  }
  assert.equal(activePaymentMethod({...fixture, APP_ENV:"staging", PAYMENTS_MODE:"test", RAZORPAY_KEY_ID:"rzp_test_fixture"}),"RazorpayTest");
});

test("shipment requires a courier, reference and safe optional link", () => {
  const info = {courier:"  Courier ", trackingNumber:"A1"};
  assert.deepEqual(shipmentDetails(info),{courier:"Courier",trackingNumber:"A1"});
  for(const trackingUrl of ["javascript:void(0)", "//example.invalid", "https://x@y.invalid", 1]){
    assert.equal(shipmentDetails({...info,trackingUrl}),null);
  }
  assert.equal(shipmentDetails({...info,trackingNumber:" "}),null);
});

test("product and upload validation rejects unrelated hosts and mismatched cloud accounts", async () => {
  const photo = "https://res.cloudinary.com/demo/image/upload/v1/abc.png";
  assert.ok(validImageUrl(photo,"demo"));
  assert.ok(validImageUrl("/productImg/Sunflower.jpeg"));
  assert.ok(!validImageUrl(photo,"other"));
  for (const [image,price,ok] of [[photo,999,true],["/productImg/Sunflower.jpeg",149.25,true],
    ["https://example.invalid/x",1,false],[photo,0,false],[photo,0.001,false],["/productImg/../secret",1,false]]) {
    const req = {body:{image,price}};
    for (const validator of validateUpdateProduct) await validator.run(req);
    assert.equal(validationResult(req).isEmpty(),ok);
  }
});

test("refund changes enqueue one customer notice and never regress processed amounts", async t => {
  Object.assign(process.env,{NODE_ENV:"development",ORDER_EMAIL_MODE:"sink"});
  t.after(()=>Object.assign(process.env,{NODE_ENV:"test",ORDER_EMAIL_MODE:"off"}));
  const order = {user:{email:"buyer@example.invalid"},isPaid:true,paymentMethod:"RazorpayTest",totalPrice:500,
    paymentResult:{razorpayPaymentId:"pay_fixture",refundStatus:"Refund pending"}};
  let writes=0;
  t.mock.method(Order,"updateOne",async (filter,change)=>{
    writes++;
    assert.equal(filter["paymentResult.refundStatus"],"Refund pending");
    assert.equal(change.$push.notifications.stage,"Refunded");
    return {matchedCount:1};
  });
  const sync = amount => syncOrderRefunds(order,{payments:{fetchMultipleRefund:async()=>({items:[
    {id:"refund",payment_id:"pay_fixture",currency:"INR",amount,status:"processed"}]})}});
  Object.assign(order.paymentResult,await sync(50000));
  await sync(50000);
  await sync(10000);
  assert.equal(writes,1);
  assert.match(statusEmail("KG-1","Refunded"),/full refund/);
  assert.match(statusEmail("KG-1","Delivered"),/48 hours/);
});

test("missing email transport retries safely then requires review without reversing payment", async t => {
  Object.assign(process.env,{NODE_ENV:"development",ORDER_EMAIL_MODE:"test-inbox",APP_ENV:"staging",RESEND_API_KEY:""});
  t.after(()=>Object.assign(process.env,{NODE_ENV:"test",ORDER_EMAIL_MODE:"off",APP_ENV:"test"}));
  let attempts = 1;
  const statuses = [];
  t.mock.method(Order,"findOneAndUpdate",async (_,change)=>({notifications:[{_id:"id",attempts,
    firstAttemptAt:new Date(),lease:change.$set["notifications.$.lease"],kind:"customer",recipient:"qa@example.invalid"}]}));
  t.mock.method(Order,"updateOne",async (_,change)=>{
    assert.ok(!("isPaid" in change.$set));
    if(change.$set["notifications.$.status"]) statuses.push(change.$set["notifications.$.status"]);
  });
  await deliverNextNotice();
  attempts=6;
  await deliverNextNotice();
  assert.deepEqual(statuses,["pending","needs review"]);
});

test("Express enforces admin rights, read state, ordered shipping and safe product retirement", async t => {
  const actor=new User({isAdmin:false});
  const token=generateToken(actor._id,0);
  t.mock.method(User,"findById",()=>({select:async()=>actor}));
  const order=new Order({isPaid:true,adminUnread:true,paymentMethod:"RazorpayTest",fulfillmentStatus:"Placed"});
  t.mock.method(Order,"findById",async()=>order);
  t.mock.method(order,"populate",async()=>order);
  t.mock.method(Order,"exists",async()=>true);
  t.mock.method(Order,"countDocuments",async()=>Number(order.adminUnread));
  t.mock.method(Order,"updateOne",async (_,change)=>{order.set(change.$set);return {matchedCount:1};});
  t.mock.method(Order,"findOneAndUpdate",(filter,change)=>({populate:async()=>{
    assert.equal(filter.fulfillmentStatus,order.fulfillmentStatus);
    order.set(change.$set);
    order.statusHistory.push(change.$push.statusHistory);
    return order;
  }}));
  t.mock.method(Product,"findById",()=>({select:()=>({lean:async()=>({countInStock:2})})}));
  const removal=t.mock.method(Product,"findOneAndDelete",async()=>null);
  t.mock.method(Product,"findOneAndUpdate",async filter=>{
    assert.equal(filter.countInStock,2);
    return null;
  });
  const server=http.createServer(app);
  async function call(method,route,body,expected) {
    let result="";
    const socket=new Duplex({read(){},write(data,_enc,done){result+=data.toString();done();}});
    Object.defineProperty(socket,"remoteAddress",{value:"127.0.0.1"});
    const finished=new Promise((ok,fail)=>{socket.once("finish",ok);socket.once("error",fail);});
    server.emit("connection",socket);
    const data=JSON.stringify(body);
    socket.push([method+" /api/admin/"+route+" HTTP/1.1","Host: localhost","Authorization: Bearer "+token,
      "Content-Type: application/json","Content-Length: "+Buffer.byteLength(data),"Connection: close","",data].join("\r\n"));
    await finished;
    socket.destroy();
    assert.equal(Number(result.split(" ")[1]),expected,route+" "+body.status);
    return JSON.parse(result.split("\r\n\r\n")[1]);
  }
  const route="orders/"+order._id+"/fulfillment";
  await call("PUT",route,{status:"Confirmed"},403);
  await call("GET","orders/unread",{},403);
  actor.isAdmin=true;
  assert.equal((await call("GET","orders/unread",{},200)).count,1);
  await call("PUT","orders/"+order._id+"/read",{},200);
  assert.equal((await call("GET","orders/unread",{},200)).count,0);
  await call("PUT","products/"+order._id,{previousStock:2,countInStock:4},409);
  await call("DELETE","products/"+order._id,{},409);
  assert.equal(removal.mock.callCount(),0);
  await call("PUT",route,{status:"Delivered"},409);
  order.isPaid=false;
  await call("PUT",route,{status:"Confirmed"},409);
  order.isPaid=true;
  for(const status of ["Confirmed","Processing","Ready to ship"]) await call("PUT",route,{status},200);
  await call("PUT",route,{status:"Shipped"},400);
  await call("PUT",route,{status:"Shipped",courier:"Courier",trackingNumber:"ABC",trackingUrl:"https://example.invalid/track"},200);
  await call("PUT",route,{status:"Delivered"},200);
  await call("PUT",route,{status:"Delivered"},200);
  assert.equal(order.statusHistory.length,5);
  assert.equal(order.shipment.trackingUrl,"https://example.invalid/track");
  assert.ok(order.statusHistory.every(event=>event.at instanceof Date));
  assert.equal(order.toJSON().adminUnread,undefined);
});
