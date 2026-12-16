import { restoreDrill } from "./restoreDrill.js";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import net from "node:net";
import { spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";

const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const dir = await mkdtemp(path.join(os.tmpdir(),"karigari-integration-"));
const probe = net.createServer();
await new Promise((ok,fail)=>probe.once("error",fail).listen(0,"127.0.0.1",ok));
const port = probe.address().port;
await new Promise(ok=>probe.close(ok));
const db = "karigari_test_" + crypto.randomBytes(8).toString("hex");
const address = "127.0.0.1:" + port;
const uri = "mongodb://" + address + "/" + db + "?directConnection=true";
Object.assign(process.env, { NODE_ENV:"test", APP_ENV:"test", ENABLE_LIVE_PAYMENTS:"false", CHECKOUT_PAUSED:"false", MONGO_URI:uri,
  JWT_SECRET:crypto.randomUUID(), SESSION_SECRET:crypto.randomUUID(), ORDER_EMAIL_MODE:"off", PAYMENTS_MODE:"test",
  GOOGLE_CLIENT_ID:"", GOOGLE_CLIENT_SECRET:"", RESEND_API_KEY:"", RAZORPAY_KEY_ID:"rzp_test_integration", RAZORPAY_KEY_SECRET:crypto.randomUUID(), RAZORPAY_WEBHOOK_SECRET:crypto.randomUUID() });
const mongo = spawn("mongod", ["--dbpath",dir,"--bind_ip","127.0.0.1","--port",String(port),"--replSet","karigariQA",
  "--logpath",path.join(dir,"mongo.log")], { stdio:"ignore",windowsHide:true });
let startError;
mongo.on("error",error=>{startError=error;});
let appServer;
try {
  let connected = false;
  for (let attempt=0;attempt<18;attempt++) {
    if (startError) throw startError;
    if (mongo.exitCode !== null) throw new Error("Disposable MongoDB failed to start.");
    try { await mongoose.connect(uri,{serverSelectionTimeoutMS:600,autoIndex:false,autoCreate:false}); connected=true;break; }
    catch (e) { if (String(e.message).includes("EACCES")) throw new Error("Sandbox denied the loopback connection to the disposable database."); }
    await sleep(300);
  }
  if (!connected) throw new Error("Could not connect to the disposable database.");
  const admin = mongoose.connection.db.admin();
  const server = await admin.command({serverStatus:1});
  assert.equal(server.pid,mongo.pid,"Unexpected database process. Aborting before fixture writes.");
  await admin.command({replSetInitiate:{_id:"karigariQA",members:[{_id:0,host:address}]}});
  let primary=false;
  for(let attempt=0;attempt<40;attempt++) { if((await admin.command({hello:1})).isWritablePrimary){primary=true;break;} await sleep(300); }
  assert.ok(primary,"The test database did not elect a primary.");
  const {default:app}=await import("../server.js");
  const {default:User}=await import("../models/user.js");
  const {default:Order}=await import("../models/order.js");
  const {releaseExpiredReservations,stopReservationExpiry}=await import("../services/reservationService.js");
  const {confirmCapture}=await import("../controllers/paymentController.js");
  for (const model of Object.values(mongoose.models)) { await model.createCollection(); await model.createIndexes(); }
  const password=crypto.randomUUID();
  await User.create({name:"QA Owner",email:"owner@example.invalid",password,isAdmin:true});
  appServer=await new Promise(ok=>{ const s=app.listen(0,"127.0.0.1",()=>ok(s)); });
  async function request(method, route, body, token, expected=200) {
    const result=await fetch("http://127.0.0.1:"+appServer.address().port+"/api"+route,{method,headers:{
      "content-type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body && JSON.stringify(body)});
    assert.equal(result.status,expected,method+" "+route); return result.json();
  }
  const {token:owner}=await request("POST","/admin/login",{email:"owner@example.invalid",password});
  const {token:customer}=await request("POST","/users/register",{name:"QA Customer",email:"buyer@example.invalid",password},null,201);
  const product=await request("POST","/admin/products",{name:"QA Flower",category:"Hair Clip",brand:"Karigari",
    description:"Synthetic sample crochet item",price:180,countInStock:3,image:"/productImg/Sunflower.jpeg"},owner,201);
  const body={orderItems:[{product:product._id,qty:2}],shippingAddress:{recipientName:"QA Recipient",phone:"9876543210",
    address:"Test road",city:"Indore",state:"Madhya Pradesh",postalCode:"452001",country:"India"},paymentMethod:"RazorpayTest",idempotencyKey:crypto.randomUUID()};
  await request("POST","/orders",{...body,paymentMethod:"COD"},customer,400);
  const purchase=await request("POST","/orders",body,customer,201);
  assert.equal(purchase.shippingPrice,70);
  assert.equal(purchase.totalPrice,430);
  assert.equal((await request("POST","/orders",body,customer))._id,purchase._id);
  const freeItem=await request("POST","/admin/products",{name:"QA Free Ship",category:"Purse",brand:"Karigari",
    description:"Synthetic free shipping item",price:999,countInStock:2,image:"/productImg/Sunflower2.jpeg"},owner,201);
  const freeOrder=await request("POST","/orders",{...body,orderItems:[{product:freeItem._id,qty:1}],idempotencyKey:crypto.randomUUID()},customer,201);
  assert.equal(freeOrder.shippingPrice,0);
  assert.equal(freeOrder.totalPrice,999);
  assert.equal((await request("GET","/products/"+product._id)).countInStock,1);
  const cancel=await request("POST","/orders",{...body,idempotencyKey:crypto.randomUUID(),orderItems:[{product:product._id,qty:1}]},customer,201);
  for(let i=0;i<2;i++) await request("PUT","/admin/orders/"+cancel._id+"/cancellation",{reason:"Fixture cancellation"},owner);
  assert.equal((await request("GET","/products/"+product._id)).countInStock,1);
  assert.equal(await Order.countDocuments(),3);
  // Verify multi-user cart isolation, merge stock-capping, cross-device persistence, and clear
  const {token:customer2}=await request("POST","/users/register",{name:"QA Customer 2",email:"buyer2@example.invalid",password},null,201);
  await request("PUT","/cart",{productId:freeItem._id,quantity:1},customer);
  assert.equal((await request("GET","/cart",null,customer)).length,1);
  assert.equal((await request("GET","/cart",null,customer2)).length,0);
  const merged2=await request("POST","/cart/merge",{items:[{productId:freeItem._id,qty:5}]},customer2);
  assert.equal(merged2.length,1);
  assert.equal(merged2[0].quantity,1);
  await request("PUT","/cart",{productId:freeItem._id,quantity:5},customer2,400);
  assert.equal((await request("GET","/cart",null,customer))[0].quantity,1);
  await request("DELETE","/cart",null,customer2);
  assert.equal((await request("GET","/cart",null,customer2)).length,0);
  // Verify /health and /ready against real server + DB
  const baseServerUrl = "http://127.0.0.1:" + appServer.address().port;
  assert.equal((await fetch(baseServerUrl + "/health")).status, 200);
  assert.equal((await fetch(baseServerUrl + "/ready")).status, 200);
  // Verify concurrent reservation expiry releases stock atomically once, plus catalog wake-up & late capture
  const raceItem=await request("POST","/admin/products",{name:"QA Expiry Race",category:"Hair Clip",brand:"Karigari",
    description:"Expiry concurrency fixture",price:250,countInStock:4,image:"/productImg/Sunflower.jpeg"},owner,201);
  const raceOrder=await request("POST","/orders",{...body,idempotencyKey:crypto.randomUUID(),orderItems:[{product:raceItem._id,qty:3}]},customer,201);
  assert.equal((await request("GET","/products/"+raceItem._id)).countInStock,1);
  await Order.updateOne({_id:raceOrder._id},{$set:{reservationExpiresAt:new Date(Date.now()-60000),"paymentResult.razorpayOrderId":"order_rzp_race_int"}});
  const concurrentReleased=await Promise.all([releaseExpiredReservations(),releaseExpiredReservations()]);
  assert.equal(concurrentReleased.reduce((a,b)=>a+b,0),1);
  assert.equal((await request("GET","/products/"+raceItem._id)).countInStock,4);
  const expiredRaceDoc=await Order.findById(raceOrder._id);
  assert.equal(expiredRaceDoc.fulfillmentStatus,"Cancelled");
  const lateCaptured=await confirmCapture(expiredRaceDoc,{id:"pay_rzp_late_int",order_id:"order_rzp_race_int",status:"captured",currency:"INR",amount:Math.round(raceOrder.totalPrice*100)});
  assert.equal(lateCaptured,true);
  const updatedLateDoc=await Order.findById(raceOrder._id);
  assert.equal(updatedLateDoc.paymentResult.status,"captured_needs_refund");
  assert.equal(updatedLateDoc.paymentResult.refundStatus,"Refund pending");
  const lateSummary = await request("POST","/payment/reconcile",{orderId:raceOrder._id},customer);
  assert.deepEqual(lateSummary, {paid:true, cancelled:true, status:"captured_needs_refund", refundStatus:"Refund pending"});
  const webhook = async (event, status, paymentId) => {
    const raw = JSON.stringify({event, payload:{payment:{entity:{id:paymentId, order_id:"order_qa_paid", amount:99900, currency:"INR", status}}}});
    const signature = crypto.createHmac("sha256",process.env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest("hex");
    const result = await fetch(baseServerUrl+"/api/payment/webhook",{method:"POST",headers:{"content-type":"application/json","x-razorpay-signature":signature},body:raw});
    assert.equal(result.status,200);
  };
  await Order.updateOne({_id:freeOrder._id},{$set:{"paymentResult.razorpayOrderId":"order_qa_paid"}});
  await webhook("payment.failed","failed","pay_declined");
  process.env.CHECKOUT_PAUSED = "true";
  assert.deepEqual((await request("GET","/orders/options",null,customer)).paymentMethods,[]);
  await request("POST","/payment/create-order",{orderId:freeOrder._id},customer,503);
  await Promise.all([1,2].map(()=>webhook("payment.captured","captured","pay_qa")));
  process.env.CHECKOUT_PAUSED = "false";
  await webhook("payment.failed","failed","pay_declined");
  const paidDoc = await Order.findById(freeOrder._id);
  assert.equal(paidDoc.paymentResult.status,"captured");
  assert.equal(paidDoc.paymentResult.razorpayPaymentId,"pay_qa");
  const cancelPaid = () => request("PUT","/admin/orders/"+freeOrder._id+"/cancellation",{reason:"Duplicate cancellation test"},owner);
  await Promise.all([cancelPaid(),cancelPaid()]);
  assert.equal((await Order.findById(freeOrder._id)).paymentResult.refundStatus,"Refund pending");
  assert.equal((await request("GET","/products/"+freeItem._id)).countInStock,2);
  await request("POST","/payment/failed",{orderId:freeOrder._id,razorpay_payment_id:"pay_declined"},customer2,404);
  const last = await request("POST","/admin/products",{ name:"QA Final item",category:"Purse",brand:"Karigari",
    description:"Concurrency test fixture",price:998,countInStock:1,image:"/productImg/Sunflower.jpeg" },owner,201);
  const claim = token => fetch(baseServerUrl+"/api/orders",{method:"POST",headers:{
    "content-type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({...body,
    idempotencyKey:crypto.randomUUID(),orderItems:[{product:last._id,qty:1,price:1}],totalPrice:1})});
  const results = await Promise.all([claim(customer),claim(customer2)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,400]);
  const winner = await results.find(r=>r.status===201).json();
  assert.equal(winner.totalPrice,1068);
  assert.equal((await request("GET","/products/"+last._id)).countInStock,0);
  await request("DELETE","/admin/products/"+last._id,null,owner,409);
  const winnerId = "/admin/orders/"+winner._id;
  await request("PUT",winnerId+"/fulfillment",{status:"Confirmed"},owner,409);
  await Order.updateOne({_id:winner._id},{$set:{"paymentResult.razorpayOrderId":"order_qa_winner"}});
  const snapshot = await Order.findById(winner._id);
  assert.ok(await confirmCapture(snapshot,{id:"pay_qa_winner",order_id:"order_qa_winner",amount:106800,status:"captured",currency:"INR"}));
  assert.equal((await Order.findById(winner._id)).adminUnread,true);
  await request("PUT",winnerId+"/read",{},customer,403);
  await request("PUT",winnerId+"/read",{},owner);
  for (const status of ["Confirmed","Processing","Ready to ship","Shipped","Delivered","Delivered"]) {
    await request("PUT",winnerId+"/fulfillment",{status,courier:"QA",trackingNumber:"QA1",trackingUrl:"https://example.invalid/check"},owner);
  }
  const delivered = await Order.findById(winner._id);
  assert.deepEqual(delivered.statusHistory.map(item=>item.stage),["Placed","Confirmed","Processing","Ready to ship","Shipped","Delivered"]);
  assert.equal(delivered.adminUnread,false);
  assert.equal(delivered.isDelivered,true);
  await request("PUT",winnerId+"/cancellation",{reason:"Already delivered"},owner,409);
  console.log("PASS: final-item contention, price integrity, paid shipment, timeline and access checks");
  console.log("PASS: signed webhook replays, delayed failure, paid cancellation race, refund flag and owner isolation");
  const wakeOrder=await request("POST","/orders",{...body,idempotencyKey:crypto.randomUUID(),orderItems:[{product:raceItem._id,qty:2}]},customer,201);
  assert.equal((await request("GET","/products/"+raceItem._id)).countInStock,2);
  stopReservationExpiry();
  await Order.updateOne({_id:wakeOrder._id},{$set:{reservationExpiresAt:new Date(Date.now()-60000)}});
  assert.equal((await request("GET","/products/"+raceItem._id)).countInStock,4);
  await request("DELETE","/cart",null,customer);
  await Promise.all([1,2].map(()=>request("POST","/cart",{productId:raceItem._id,quantity:1},customer,201)));
  assert.equal((await request("GET","/cart",null,customer))[0].quantity,2);
  // Close and reopen the HTTP listener and MongoDB connection before reading the same persisted order.
  await new Promise(ok=>appServer.close(ok));
  appServer = null;
  await mongoose.disconnect();
  await mongoose.connect(uri,{serverSelectionTimeoutMS:3000,autoIndex:false,autoCreate:false});
  assert.equal((await mongoose.connection.db.admin().command({serverStatus:1})).pid,mongo.pid);
  appServer=await new Promise(ok=>{ const s=app.listen(0,"127.0.0.1",()=>ok(s)); });
  const resumed = await request("GET","/orders/"+winner._id,null,owner);
  assert.equal(resumed.isPaid,true);
  assert.equal(resumed.statusHistory.length,6);
  assert.equal(resumed.shipment.trackingNumber,"QA1");
  console.log("PASS concurrent cart adds and persisted delivery after reconnect");
  if (process.argv.includes("--restore-drill")) await restoreDrill(mongoose.connection,uri,mongo.pid,dir);
  console.log("PASS: registration, admin login, product creation, Razorpay-only totals (₹70/<999 & free/999), COD rejection, retry, cancellation, stock, multi-user cart isolation, /health & /ready, and atomic reservation expiry.");
} finally {
  if(appServer) await new Promise(ok=>appServer.close(ok));
  await mongoose.disconnect();
  if(mongo.pid && mongo.exitCode === null) mongo.kill();
}
