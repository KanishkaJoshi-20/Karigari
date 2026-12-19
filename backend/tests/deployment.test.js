import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateDeployment } from "../config/deployment.js";
import { checkDatabase } from "../config/db.js";
import { databaseTarget, stagingShop } from "../config/targets.js";
import { activePaymentMethod, checkoutMethod } from "../services/razorpayServices.js";
import { orderAlerts } from "../services/operationsHealth.js";
import { receiveWebhook, requirePayments, createGatewayOrder, requestProviderOrder } from "../controllers/paymentController.js";
import { drillPlan, fingerprint } from "../scripts/restoreDrill.js";
import { addCartQuantity } from "../routes/cartRoutes.js";
import Cart from "../models/cart.js";
import Order from "../models/order.js";

const staging = { APP_ENV:"staging", NODE_ENV:"production", FRONTEND_URL:stagingShop,
  MONGO_URI:"mongodb+srv://cluster.example.invalid/karigari_staging", JWT_SECRET:randomUUID(),
  SESSION_SECRET:randomUUID(), PAYMENTS_MODE:"test", RAZORPAY_KEY_ID:"rzp_test_fixture",
  RAZORPAY_KEY_SECRET:randomUUID(), RAZORPAY_WEBHOOK_SECRET:randomUUID(), ORDER_EMAIL_MODE:"sink" };
const closed = { APP_ENV:"production", NODE_ENV:"production", FRONTEND_URL:"https://shop.example.invalid",
  MONGO_URI:"mongodb+srv://cluster.example.invalid/shop", PRODUCTION_DB_NAME:"shop",
  SESSION_SECRET:randomUUID(), JWT_SECRET:randomUUID(), CHECKOUT_PAUSED:"true", PAYMENTS_MODE:"disabled" };

test("staging settings fail closed when services, identities or secrets are mixed",()=>{
  validateDeployment(staging);
  assert.equal(checkoutMethod(staging),"RazorpayTest");
  for (const patch of [
    { NODE_ENV:"test" },{ FRONTEND_URL:closed.FRONTEND_URL },{ MONGO_URI:closed.MONGO_URI },
    { MONGO_URI:staging.MONGO_URI+"?dbName=shop" },{ SESSION_SECRET:staging.JWT_SECRET },
    { JWT_SECRET:"short" },{ CHECKOUT_PAUSED:"yes" },{ ENABLE_LIVE_PAYMENTS:"true" },
    { RAZORPAY_KEY_ID:"rzp_live_fixture" },{ RAZORPAY_WEBHOOK_SECRET:staging.RAZORPAY_KEY_SECRET },
    { GOOGLE_CLIENT_ID:"web" },{ CLOUDINARY_API_KEY:randomUUID() },{ ORDER_EMAIL_MODE:"deliver" },
    { ORDER_EMAIL_MODE:"test-inbox",MAIL_TEST_INBOX:"one@example.invalid,two@example.invalid",RESEND_API_KEY:randomUUID(),EMAIL_FROM:"fixture" }
  ]) assert.throws(()=>validateDeployment({...staging,...patch}));
  assert.equal(databaseTarget(staging.MONGO_URI+"?%64bName=other"),null);
});

test("closed production accepts neither partial activation nor test data",()=>{
  validateDeployment(closed);
  assert.equal(activePaymentMethod(closed),null);
  for (const patch of [{APP_ENV:"unknown"},{ PRODUCTION_DB_NAME:"Shop" },{ MONGO_URI:"mongodb://localhost/shop" },
    { PAYMENTS_MODE:"live" },{ ENABLE_LIVE_PAYMENTS:"true" },{ FRONTEND_URL:stagingShop },
    { RENDER_EXTERNAL_HOSTNAME:"api-staging.example.invalid" },{ RAZORPAY_KEY_ID:staging.RAZORPAY_KEY_ID },
    { ORDER_EMAIL_MODE:"deliver" },{ MAIL_TEST_INBOX:"test@example.invalid" }])
    assert.throws(()=>validateDeployment({...closed,...patch}));
});

test("configuration CLI validates synthetic targets offline and never prints secrets",()=>{
  for (const env of [staging,closed,{...staging, MONGO_URI:closed.MONGO_URI}]) {
    const result=spawnSync(process.execPath,[fileURLToPath(new URL("../scripts/checkDeployment.js",import.meta.url)),env.APP_ENV],
      {env:{SystemRoot:process.env.SystemRoot||"",...env},encoding:"utf8",timeout:10000});
    assert.equal(result.status,env===staging||env===closed?0:1);
    for (const value of [env.JWT_SECRET,env.SESSION_SECRET,env.MONGO_URI]) assert.ok(!(result.stdout+result.stderr).includes(value));
  }
});

test("hosted database must match name and support transactions",async()=>{
  const db=(hello)=>({databaseName:"shop", admin:()=>({command:async()=>hello})});
  await checkDatabase(db({isWritablePrimary:true,setName:"fixture"}),closed);
  await checkDatabase(db({isWritablePrimary:true,msg:"isdbgrid"}),closed);
  await assert.rejects(checkDatabase(db({isWritablePrimary:true}),closed));
  await assert.rejects(checkDatabase(db({isWritablePrimary:false,setName:"fixture"}),closed));
  await assert.rejects(checkDatabase(db({isWritablePrimary:true,setName:"fixture"}),staging));
});

test("pause stops new orders, keeps signed events, retries a refund delivered before capture", async t=>{
  const original={...process.env};
  t.after(()=>{process.env=original;});
  Object.assign(process.env,staging,{CHECKOUT_PAUSED:"true"});
  assert.equal(checkoutMethod(),null);
  assert.equal(requirePayments(null,null,()=>true),true);
  const res={status:n=>({json:()=>n}),sendStatus:n=>n};
  assert.equal(await createGatewayOrder({},res),503);
  const body=Buffer.from(JSON.stringify({event:"refund.processed",payload:{refund:{entity:{payment_id:"pay_1"}}}}));
  const get=()=>createHmac("sha256",staging.RAZORPAY_WEBHOOK_SECRET).update(body).digest("hex");
  t.mock.method(Order,"findOne",async filter=>{assert.equal(filter.paymentMethod,"RazorpayTest");return null;});
  assert.equal(await receiveWebhook({body,get},res),409);
  assert.equal(await receiveWebhook({body,get:()=>""},res),400);
});

test("a gateway timeout retains the lock and later lookups require one exact receipt", async t=>{
  const unlock=t.mock.method(Order,"updateOne",async()=>({}));
  const payload={receipt:"one"}, started=new Date();
  const orders={create:async()=>{throw {statusCode:504};},all:async()=>({items:[{receipt:"two"},payload]})};
  await assert.rejects(requestProviderOrder({orders},payload,true,started),{statusCode:503});
  assert.equal(unlock.mock.callCount(),0);
  assert.equal(await requestProviderOrder({orders},payload,false),payload);
  orders.all=async()=>({items:[payload,payload]});
  assert.equal(await requestProviderOrder({orders},payload,false),null);
  orders.create=async()=>{throw {statusCode:401};};
  await assert.rejects(requestProviderOrder({orders},payload,true,started),{statusCode:503});
  assert.equal(unlock.mock.calls[0].arguments[0]["paymentResult.creationStartedAt"],started);
});

test("concurrent cart additions retry stale quantities without exceeding stock",async t=>{
  let quantity=1;
  t.mock.method(Cart,"findOne",async()=>({_id:"one",quantity}));
  t.mock.method(Cart,"findOneAndUpdate",(query,change)=>({populate:async()=>{
    if (query.quantity!==quantity) return null;
    quantity=change.$set.quantity;
    return {quantity};
  }}));
  await Promise.all([1,2].map(()=>addCartQuantity("user","product",1,3)));
  assert.equal(quantity,3);
  assert.equal(await addCartQuantity("user","product",1,3),null);
  assert.equal((await addCartQuantity("user","product",2,3,true)).quantity,3);
});

test("two cart inserts retry a unique index collision",async t=>{
  let item=null;
  t.mock.method(Cart,"findOne",async()=>item);
  t.mock.method(Cart,"create",async()=>{item={_id:"one",quantity:1};throw {code:11000};});
  t.mock.method(Cart,"findOneAndUpdate",(_,change)=>({populate:async()=>change.$set}));
  assert.equal((await addCartQuantity("user","product",1,3)).quantity,2);
});

test("admin operations return counts only with a five minute delay threshold",async t=>{
  let calls=0;
  const counter=t.mock.method(Order,"countDocuments",async()=>++calls);
  const result=await orderAlerts(300000);
  assert.deepEqual(result,{count:1,attention:{refunds:2,mail:3,reservations:4,payments:5}});
  assert.equal(counter.mock.calls[3].arguments[0].reservationExpiresAt.$lte.getTime(),0);
});

test("restore rehearsal rejects non-disposable namespaces and unrelated server PIDs",()=>{
  const uri="mongodb://127.0.0.1:27018/karigari_test_abcdef0012345678?directConnection=true";
  const plan=drillPlan(uri,10,10,"dir");
  assert.notEqual(plan.source,plan.target);
  assert.ok(plan.restore.includes("--nsTo="+plan.target+".*"));
  assert.ok(!plan.restore.includes("--drop"));
  for(const wrong of [closed.MONGO_URI,uri.replace(plan.source,"karigari_dev"),uri.replace("127.0.0.1","other")])
    assert.throws(()=>drillPlan(wrong,10,10,"dir"));
  assert.throws(()=>drillPlan(uri,10,11,"dir"));
});

test("restore fingerprint catches modified data even when collection size is unchanged",async()=>{
  const db=(qty)=>({listCollections:()=>({toArray:async()=>[{name:"orders"}]}),
    collection:()=>({find:()=>({sort:()=>[{_id:1,qty}]}),indexes:async()=>[{name:"_id_"}]})});
  const before=await fingerprint(db(2));
  assert.equal(before.orders.count,1);
  assert.deepEqual(before,await fingerprint(db(2)));
  assert.notDeepEqual(before,await fingerprint(db(1)));
});
