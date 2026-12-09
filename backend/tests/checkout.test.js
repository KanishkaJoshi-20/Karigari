import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import { Duplex } from "node:stream";
import mongoose from "mongoose";
import Order from "../models/order.js";
import Product from "../models/product.js";
import User from "../models/user.js";
import { addOrderItems } from "../controllers/orderController.js";
import { registerUser } from "../controllers/userController.js";
import { matchesCapturedPayment, sandboxPaymentsEnabled, signatureMatches } from "../services/razorpayServices.js";
import { orderNotices, deliverNextNotice } from "../services/orderNotifications.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomUUID();
process.env.SESSION_SECRET = crypto.randomUUID();
process.env.MONGO_URI = "mongodb://127.0.0.1:1/unused";
process.env.APP_ENV = "test";
process.env.PAYMENTS_MODE = "disabled";
process.env.ORDER_EMAIL_MODE = "off";
const address = { recipientName: "Fixture Buyer", phone: "0000000000", state: "Test region",
  address: "Test road", city: "Test city", country: "Test country", postalCode: "100000" };
const buyer = { _id: new mongoose.Types.ObjectId(), email: "buyer@example.invalid" };
const product = new Product({ name: "Sample flower", price: 199, countInStock: 3, image: "/test.jpg" });

function response() {
  return { code: 200, status(n) { this.code = n; return this; }, json(data) { this.data = data; return this; } };
}
function orderRequest(overrides = {}) {
  return { user: buyer, get: () => undefined, body: { paymentMethod: "COD", shippingAddress: address,
    orderItems: [{ product: String(product._id), qty: 2 }], idempotencyKey: "fixture-attempt", ...overrides } };
}
const raise = (err) => { throw err; };

test("public registration creates an ordinary customer", async t => {
  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async data => { assert.equal(data.isAdmin, false); return new User(data); });
  const res = response();
  await registerUser({ body: { name: "Test buyer", email: buyer.email, password: crypto.randomUUID() } }, res, raise);
  assert.equal(res.code, 201); assert.equal(res.data.user.isAdmin, false);
});
test("Google-only accounts have a safe password sign-in result", async () => {
  assert.equal(await new User({ password: null }).matchPassword("unused"), false);
});
test("COD records a delivery snapshot, authoritative price, stock mutation, unique reference and retry result", async t => {
  let saved, stockUpdates = 0;
  t.mock.method(Product, "find", async () => [product]);
  t.mock.method(Product, "findOneAndUpdate", async (where, change) => {
    assert.equal(where.countInStock.$gte, 2); assert.equal(change.$inc.countInStock, -2); stockUpdates++; return product;
  });
  t.mock.method(mongoose, "startSession", async () => ({ withTransaction: async fn => fn(), endSession: async () => {} }));
  t.mock.method(Order, "findOne", async () => saved);
  t.mock.method(Order, "create", async ([data]) => { saved = new Order(data); await saved.validate(); return [saved]; });
  const first = response(); await addOrderItems(orderRequest(), first, raise);
  assert.equal(first.code, 201); assert.equal(saved.totalPrice, 448); assert.equal(saved.itemsPrice, 398);
  assert.equal(saved.orderItems[0].price, 199); assert.equal(saved.fulfillmentStatus, "Placed"); assert.equal(saved.isPaid, false);
  assert.deepEqual(saved.shippingAddress.toObject(), address); assert.match(saved.orderReference, /^KG-[A-Z0-9]+$/);
  assert.equal(saved.notifications.length, 2); assert.equal(saved.toJSON().notifications, undefined);
  const repeat = response(); await addOrderItems(orderRequest(), repeat, raise);
  assert.equal(repeat.code, 200); assert.equal(repeat.data.id, saved.id); assert.equal(stockUpdates, 1);
  const changed = response(); await addOrderItems(orderRequest({giftNote: "Different basket"}), changed, raise);
  assert.equal(changed.code, 409);
});
test("orders with insufficient inventory are rejected before a stock update", async t => {
  t.mock.method(Order, "findOne", async () => null); t.mock.method(Product, "find", async () => [product]);
  const res = response();
  await assert.rejects(addOrderItems(orderRequest({ orderItems: [{ product: String(product._id), qty: 4 }] }), res, raise), /Insufficient stock/);
  assert.equal(res.code, 400);
});
test("incomplete recipient information is rejected before database work", async () => {
  const res = response();
  await assert.rejects(addOrderItems(orderRequest({ shippingAddress: { ...address, phone: "" } }),res,raise), /delivery contact/);
  assert.equal(res.code,400);
});
test("online orders are gated when sandbox has not been configured", async () => {
  const res = response();
  await assert.rejects(addOrderItems(orderRequest({ paymentMethod: "RazorpayTest" }),res,raise), /unavailable/);
  assert.equal(res.code,400);
});
test("sandbox configuration requires staging/test settings and excludes live keys", () => {
  const config={ APP_ENV: "staging", PAYMENTS_MODE: "test", RAZORPAY_KEY_ID: "rzp_test_fixture", RAZORPAY_KEY_SECRET: crypto.randomUUID(), RAZORPAY_WEBHOOK_SECRET: crypto.randomUUID() };
  assert.equal(sandboxPaymentsEnabled(config),true);
  for (const change of [{APP_ENV:"production"},{PAYMENTS_MODE:"disabled"},{RAZORPAY_KEY_ID:"rzp_live_fixture"},{RAZORPAY_WEBHOOK_SECRET:""}]) {
    assert.equal(sandboxPaymentsEnabled({...config,...change}),false);
  }
});
test("only a matching captured payment covers the order", () => {
  const order={paymentMethod:"RazorpayTest",totalPrice:149.25,paymentResult:{razorpayOrderId:"test-order"}};
  const payment={id:"fixture-payment",order_id:"test-order",currency:"INR",status:"captured",amount:14925};
  assert.equal(matchesCapturedPayment(order,payment),true);
  for (const change of [{status:"authorized"},{currency:"USD"},{amount:149},{order_id:"unrelated"}]) assert.equal(matchesCapturedPayment(order,{...payment,...change}),false);
});
test("webhook verification uses the signed bytes", () => {
  const secret=crypto.randomUUID(), bytes=Buffer.from('{ "event": "fixture" }');
  const sig=crypto.createHmac("sha256",secret).update(bytes).digest("hex");
  assert.equal(signatureMatches(bytes,sig,secret),true); assert.equal(signatureMatches(Buffer.from("{}"),sig,secret),false);
  assert.equal(signatureMatches(bytes,"",secret),false);
});
test("test orders produce no owner/customer email and the test worker never delivers mail", async () => {
  assert.deepEqual(orderNotices("RazorpayTest",buyer.email),[]); assert.equal(await deliverNextNotice(),false);
});
test("legacy orders retain a stable, collision-free display reference derived from their full ID", () => {
  const a=new Order({_id:"650000000000000000abcdef"});
  const b=new Order({_id:"660000000000000000abcdef"});
  assert.notEqual(a.orderReference,b.orderReference);
  assert.equal(new Order({_id:a._id}).orderReference,a.orderReference);
});
test("real Express routing with in-process HTTP transport", async t => {
  const { default: app } = await import("../server.js");
  const server=http.createServer(app);
  async function status(path) {
    let result="";
    const socket=new Duplex({ read(){}, write(data,_enc,done){result+=data.toString();done();} });
    Object.defineProperty(socket,"remoteAddress",{value:"127.0.0.1"});
    const finished=new Promise((ok,fail)=>{socket.once("finish",ok);socket.once("error",fail);});
    server.emit("connection",socket);
    socket.push("GET "+path+" HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n");
    await finished; socket.destroy(); return Number(result.split(" ")[1]);
  }
  for(const [path,code] of [["/",200],["/ready",503],["/api/admin/orders",401],["/api/orders/myorders",401],["/api/users/profile",401],["/api/wishlist",401],["/api/missing",404]]) {
    await t.test(path,async()=>assert.equal(await status(path),code));
  }
});
