import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import Order from "../models/order.js";
import User from "../models/user.js";
import { uploadProductImage } from "../config/cloudinary.js";
import { validateStaging } from "../config/validateStaging.js";
import { captureNotices, deliverNextNotice } from "../services/orderNotifications.js";
import { googleAuthCallback, exchangeGoogleAuthCode } from "../controllers/googleAuthController.js";
import { syncOrderRefunds } from "../controllers/paymentController.js";

// This file runs in a separate Node test process with synthetic settings.
Object.assign(process.env, {
  NODE_ENV: "development", APP_ENV: "staging", ORDER_EMAIL_MODE: "sink",
  JWT_SECRET: crypto.randomUUID(), FRONTEND_URL: "https://karigari-staging.onrender.com",
  CLOUDINARY_CLOUD_NAME: "other", STAGING_CLOUDINARY_CLOUD_NAME: "qa",
  CLOUDINARY_API_KEY: "fake", CLOUDINARY_API_SECRET: "fake",
});

test("mismatched staging cloud stops before upload", async () => {
  let sent = false;
  await assert.rejects(uploadProductImage({}, () => { sent = true; }), { statusCode: 503 });
  assert.equal(sent, false);
});

test("staging OAuth only accepts its own callback and storefront", () => {
  const env = { ...process.env, MONGO_URI: "mongodb://example.invalid/karigari_staging",
    GOOGLE_CLIENT_ID: "fixture", GOOGLE_CLIENT_SECRET: "fixture", RAZORPAY_KEY_ID: "",
    GOOGLE_CALLBACK_URL: "https://karigari-api-staging.onrender.com/api/auth/google/callback" };
  validateStaging(env);
  assert.throws(() => validateStaging({...env, GOOGLE_CALLBACK_URL:"https://other.invalid/callback"}));
  assert.throws(() => validateStaging({...env, GOOGLE_CLIENT_SECRET:""}));
});

test("Google callback stores only a digest and exchange consumes it once", async t => {
  const user = new User({ name: "Fixture", email: "customer@example.invalid" });
  let proof, redirect;
  t.mock.method(User, "findByIdAndUpdate", async (_, fields) => { proof = fields; });
  await googleAuthCallback({user}, {redirect(url) { redirect = new URL(url); }});
  const code = redirect.searchParams.get("code");
  assert.equal(redirect.origin, process.env.FRONTEND_URL);
  assert.equal(proof.oauthCodeHash, crypto.createHash("sha256").update(code).digest("hex"));
  assert.ok(proof.oauthCodeExpiresAt > new Date());
  t.mock.method(User, "findOneAndUpdate", (filter, change) => ({
    select() {
      if (filter.oauthCodeHash !== proof.oauthCodeHash || proof.oauthCodeExpiresAt <= filter.oauthCodeExpiresAt.$gt) return null;
      assert.deepEqual(change.$unset, { oauthCodeHash: 1, oauthCodeExpiresAt: 1 });
      proof = {};
      return user;
    },
  }));
  const res = { status(n) { this.code = n; }, json(data) { this.data = data; } };
  const exchange = value => exchangeGoogleAuthCode({body:{code:value}}, res, error => { throw error; });
  await exchange(code);
  assert.ok(res.data.token);
  assert.equal(res.data.user.email, user.email);
  await assert.rejects(exchange(code), /expired/);
  assert.equal(res.code, 401);
  await assert.rejects(exchange("bad"), /required/);
  assert.equal(res.code, 400);
});

test("owner and buyer notices finish as simulated with no transport", async t => {
  const notices = captureNotices("fixture@example.invalid");
  assert.deepEqual(notices.map(n => n.kind), ["customer", "owner"]);
  const transport = t.mock.method(globalThis, "fetch", () => { throw Error("Unexpected network"); });
  const status = [];
  t.mock.method(Order, "findOneAndUpdate", async (_, change) => {
    const next = notices.shift();
    return next ? {notifications:[{...next, _id:next.kind, attempts:1, lease:change.$set["notifications.$.lease"]}]} : null;
  });
  t.mock.method(Order, "updateOne", async (_, change) => {
    if (change.$set["notifications.$.status"]) status.push(change.$set["notifications.$.status"]);
  });
  assert.equal(await deliverNextNotice(), true);
  assert.equal(await deliverNextNotice(), true);
  assert.equal(await deliverNextNotice(), false);
  assert.deepEqual(status, ["simulated", "simulated"]);
  assert.equal(transport.mock.callCount(), 0);
});

test("refund reconciliation preserves the block on empty or rejected gateway responses", async t => {
  const writes = t.mock.method(Order, "updateOne", async () => ({ modifiedCount:1 }));
  const order = { isPaid:true, paymentMethod:"RazorpayTest", totalPrice:1000, paymentResult:{razorpayPaymentId:"pay_qa"} };
  const sync = fetchMultipleRefund => syncOrderRefunds(order, {payments:{fetchMultipleRefund}});
  assert.equal(await sync(async () => ({items:[]})), null);
  await assert.rejects(sync(async () => { throw Error("invalid request sent"); }), /invalid request/);
  assert.equal(writes.mock.callCount(), 0);
  const item = { id:"rfnd_qa", payment_id:"pay_qa", currency:"INR", amount:10000 };
  for (const [status, expected] of [["pending","Refund pending"],["failed","Refund failed"],["processed","Partially refunded"]]) {
    const result = await sync(async () => ({items:[{...item,status}]}));
    assert.equal(result.refundStatus, expected);
    assert.equal(result.refundedAmount, status === "processed" ? 10000 : 0);
  }
});

test("staging remains read-only by default and always rejects the client's image cloud", async t => {
  const keys = ["STAGING_CLOUDINARY_UPLOADS", "CLOUDINARY_CLOUD_NAME", "STAGING_CLOUDINARY_CLOUD_NAME"];
  const before = keys.map(key => process.env[key]);
  t.after(() => keys.forEach((key,i) => {
    if (before[i] === undefined) delete process.env[key];
    else process.env[key] = before[i];
  }));
  let calls = 0;
  const transport = async () => { calls++; throw Error("unexpected upload"); };
  delete process.env.STAGING_CLOUDINARY_UPLOADS;
  process.env.CLOUDINARY_CLOUD_NAME = process.env.STAGING_CLOUDINARY_CLOUD_NAME = "fixture";
  await assert.rejects(uploadProductImage({}, transport), {statusCode:503});
  process.env.STAGING_CLOUDINARY_UPLOADS = "enabled";
  process.env.CLOUDINARY_CLOUD_NAME = process.env.STAGING_CLOUDINARY_CLOUD_NAME = "dqovv3j9x";
  await assert.rejects(uploadProductImage({}, transport), {statusCode:503});
  assert.equal(calls,0);
});

test("reconcile keeps paid and cancelled distinct after late capture", async t => {
  const {reconcile} = await import("../controllers/paymentController.js");
  const order = new Order({isPaid:true, fulfillmentStatus:"Cancelled", paymentMethod:"RazorpayTest",
    paymentResult:{status:"captured_needs_refund", refundStatus:"Refund pending"}});
  t.mock.method(Order, "findOne", async () => order);
  let result;
  await reconcile({user:{_id:"qa"},body:{orderId:String(order._id)}}, {json(value){result=value;}});
  assert.deepEqual(result,{paid:true,cancelled:true,status:"captured_needs_refund",refundStatus:"Refund pending"});
});
