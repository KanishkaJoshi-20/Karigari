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
Object.assign(process.env, { NODE_ENV:"test", APP_ENV:"test", MONGO_URI:uri,
  JWT_SECRET:crypto.randomUUID(), SESSION_SECRET:crypto.randomUUID(), ORDER_EMAIL_MODE:"off", PAYMENTS_MODE:"disabled",
  GOOGLE_CLIENT_ID:"", GOOGLE_CLIENT_SECRET:"", RESEND_API_KEY:"", RAZORPAY_KEY_ID:"", RAZORPAY_KEY_SECRET:"" });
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
  const body={orderItems:[{product:product._id,qty:2}],shippingAddress:{recipientName:"QA Recipient",phone:"0000000000",
    address:"Test road",city:"Test city",state:"Test state",postalCode:"100000",country:"India"},paymentMethod:"COD",idempotencyKey:crypto.randomUUID()};
  const purchase=await request("POST","/orders",body,customer,201);
  assert.equal(purchase.totalPrice,410);
  assert.equal((await request("POST","/orders",body,customer))._id,purchase._id);
  const detail="/admin/orders/"+purchase._id;
  for(const status of ["Confirmed","Processing","Ready to ship","Shipped","Delivered"]) {
    await request("PUT",detail+"/fulfillment",{status,courier:"QA Courier",trackingNumber:"QA-001"},owner);
  }
  await request("PUT",detail+"/collection",{},owner);
  const delivered=await request("GET","/orders/"+purchase._id,undefined,customer);
  assert.ok(delivered.isPaid && delivered.isDelivered); assert.equal(delivered.shipment.trackingNumber,"QA-001");
  assert.equal((await request("GET","/products/"+product._id)).countInStock,1);
  const cancel=await request("POST","/orders",{...body,idempotencyKey:crypto.randomUUID(),orderItems:[{product:product._id,qty:1}]},customer,201);
  for(let i=0;i<2;i++) await request("PUT","/admin/orders/"+cancel._id+"/cancellation",{reason:"Fixture cancellation"},owner);
  assert.equal((await request("GET","/products/"+product._id)).countInStock,1);
  assert.equal(await Order.countDocuments(),2);
  console.log("PASS: registration, admin login, product creation, COD totals, retry, tracking, collection, cancellation and stock.");
} finally {
  if(appServer) await new Promise(ok=>appServer.close(ok));
  await mongoose.disconnect();
  if(mongo.pid && mongo.exitCode === null) mongo.kill();
}
