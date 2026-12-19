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
import { orderNotices, captureNotices, deliverNextNotice } from "../services/orderNotifications.js";
import { calculateShippingPrice, isServiceableIndiaAddress } from "../utils/shipping.js";
import { releaseExpiredReservations } from "../services/reservationService.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomUUID();
process.env.SESSION_SECRET = crypto.randomUUID();
process.env.MONGO_URI = "mongodb://127.0.0.1:1/unused";
process.env.APP_ENV = "test";
process.env.PAYMENTS_MODE = "disabled";
process.env.ORDER_EMAIL_MODE = "off";

const address = {
  recipientName: "Fixture Buyer",
  phone: "9876543210",
  state: "Madhya Pradesh",
  address: "12 MG Road",
  city: "Indore",
  country: "India",
  postalCode: "452001",
};
const buyer = { _id: new mongoose.Types.ObjectId(), email: "buyer@example.invalid" };
const product = new Product({ name: "Sample flower", price: 199, countInStock: 3, image: "/test.jpg" });

function response() {
  return { code: 200, status(n) { this.code = n; return this; }, json(data) { this.data = data; return this; } };
}
function orderRequest(overrides = {}) {
  return {
    user: buyer,
    get: () => undefined,
    body: {
      paymentMethod: "RazorpayTest",
      shippingAddress: address,
      orderItems: [{ product: String(product._id), qty: 2 }],
      idempotencyKey: "fixture-attempt",
      ...overrides,
    },
  };
}
const raise = (err) => { throw err; };

test("public registration creates an ordinary customer", async t => {
  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async data => { assert.equal(data.isAdmin, false); return new User(data); });
  const res = response();
  await registerUser({ body: { name: "Test buyer", email: buyer.email, password: crypto.randomUUID() } }, res, raise);
  assert.equal(res.code, 201);
  assert.equal(res.data.user.isAdmin, false);
});

test("Google-only accounts have a safe password sign-in result", async () => {
  assert.equal(await new User({ password: null }).matchPassword("unused"), false);
});

test("shipping policy charges ₹70 below ₹999 and free at ₹999 and above across India", () => {
  assert.equal(calculateShippingPrice(998), 70);
  assert.equal(calculateShippingPrice(999), 0);
  assert.equal(calculateShippingPrice(1000), 0);
  assert.equal(isServiceableIndiaAddress({ country: "India" }), true);
  assert.equal(isServiceableIndiaAddress({ country: "in" }), true);
  assert.equal(isServiceableIndiaAddress({ country: "USA" }), false);
});

test("new COD orders are rejected on the backend while historical COD orders retain display fields", async () => {
  const res = response();
  await assert.rejects(addOrderItems(orderRequest({ paymentMethod: "COD" }), res, raise), /Cash on Delivery is no longer available/);
  assert.equal(res.code, 400);
  const legacyCod = new Order({ paymentMethod: "COD", totalPrice: 410, isPaid: false });
  assert.equal(legacyCod.paymentMethod, "COD");
  assert.match(legacyCod.orderReference, /^KG-[A-Z0-9]+$/);
});

test("Razorpay checkout creates a delivery snapshot, server price/shipping, stock reservation, and idempotent retry", async t => {
  t.after(() => {
    process.env.PAYMENTS_MODE = "disabled";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });
  process.env.PAYMENTS_MODE = "test";
  process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
  process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();
  process.env.RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();

  let saved, stockUpdates = 0;
  t.mock.method(Product, "find", async () => [product]);
  t.mock.method(Product, "findOneAndUpdate", async (where, change) => {
    assert.equal(where.countInStock.$gte, 2);
    assert.equal(change.$inc.countInStock, -2);
    stockUpdates++;
    return product;
  });
  t.mock.method(mongoose, "startSession", async () => ({ withTransaction: async fn => fn(), endSession: async () => {} }));
  t.mock.method(Order, "findOne", async () => saved);
  t.mock.method(Order, "create", async ([data]) => { saved = new Order(data); await saved.validate(); return [saved]; });

  // Attempt client-side price manipulation; server must ignore client prices and compute 2*199 + 70 = 468.
  const first = response();
  await addOrderItems(orderRequest({
    orderItems: [{ product: String(product._id), qty: 2, price: 1 }],
    shippingPrice: 0,
    totalPrice: 2,
  }), first, raise);
  assert.equal(first.code, 201);
  assert.equal(saved.itemsPrice, 398);
  assert.equal(saved.shippingPrice, 70);
  assert.equal(saved.totalPrice, 468);
  assert.equal(saved.orderItems[0].price, 199);
  assert.equal(saved.fulfillmentStatus, "Placed");
  assert.equal(saved.isPaid, false);
  assert.equal(saved.paymentResult.status, "pending");
  assert.ok(saved.reservationExpiresAt instanceof Date);
  assert.deepEqual(saved.shippingAddress.toObject(), address);
  assert.match(saved.orderReference, /^KG-[A-Z0-9]+$/);
  assert.equal(saved.notifications.length, 0);

  const repeat = response();
  await addOrderItems(orderRequest(), repeat, raise);
  assert.equal(repeat.code, 200);
  assert.equal(repeat.data.id, saved.id);
  assert.equal(stockUpdates, 1);

  const changed = response();
  await addOrderItems(orderRequest({ giftNote: "Different basket" }), changed, raise);
  assert.equal(changed.code, 409);
});

test("server shipping thresholds apply at ₹998 (₹70), ₹999 (free), and ₹1,000 (free) during order creation", async t => {
  t.after(() => {
    process.env.PAYMENTS_MODE = "disabled";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });
  process.env.PAYMENTS_MODE = "test";
  process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
  process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();
  process.env.RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();

  for (const [price, expectedShipping, expectedTotal] of [[998, 70, 1068], [999, 0, 999], [1000, 0, 1000]]) {
    const item = new Product({ name: `Item ${price}`, price, countInStock: 5, image: "/test.jpg" });
    let saved;
    t.mock.method(Order, "findOne", async () => null);
    t.mock.method(Product, "find", async () => [item]);
    t.mock.method(Product, "findOneAndUpdate", async () => item);
    t.mock.method(mongoose, "startSession", async () => ({ withTransaction: async fn => fn(), endSession: async () => {} }));
    t.mock.method(Order, "create", async ([data]) => { saved = new Order(data); return [saved]; });

    const res = response();
    await addOrderItems(orderRequest({ orderItems: [{ product: String(item._id), qty: 1 }], idempotencyKey: `k-${price}` }), res, raise);
    assert.equal(res.code, 201);
    assert.equal(saved.itemsPrice, price);
    assert.equal(saved.shippingPrice, expectedShipping);
    assert.equal(saved.totalPrice, expectedTotal);
  }
});

test("orders with insufficient inventory are rejected before a stock update", async t => {
  t.after(() => {
    process.env.PAYMENTS_MODE = "disabled";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });
  process.env.PAYMENTS_MODE = "test";
  process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
  process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();
  process.env.RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();

  t.mock.method(Order, "findOne", async () => null);
  t.mock.method(Product, "find", async () => [product]);
  const res = response();
  await assert.rejects(addOrderItems(orderRequest({ orderItems: [{ product: String(product._id), qty: 4 }] }), res, raise), /Insufficient stock/);
  assert.equal(res.code, 400);
});

test("incomplete recipient information or non-India address is rejected before database work", async () => {
  const res1 = response();
  await assert.rejects(addOrderItems(orderRequest({ shippingAddress: { ...address, phone: "" } }), res1, raise), /delivery contact/);
  assert.equal(res1.code, 400);

  await assert.rejects(addOrderItems(orderRequest({ shippingAddress: { ...address, postalCode: "123" } }), response(), raise), /PIN code/);
  const res2 = response();
  await assert.rejects(addOrderItems(orderRequest({ shippingAddress: { ...address, country: "United States" } }), res2, raise), /India only/);
  assert.equal(res2.code, 400);
});

test("online orders are gated when sandbox has not been configured", async () => {
  const res = response();
  await assert.rejects(addOrderItems(orderRequest({ paymentMethod: "RazorpayTest" }), res, raise), /unavailable/);
  assert.equal(res.code, 400);
});

test("expired unpaid Razorpay reservations cancel atomically and restore inventory once", async t => {
  const expiredOrder = new Order({
    paymentMethod: "RazorpayTest",
    isPaid: false,
    fulfillmentStatus: "Placed",
    reservationExpiresAt: new Date(Date.now() - 60_000),
    orderItems: [{ name: product.name, qty: 2, image: "/test.jpg", price: 199, product: product._id }],
  });
  let cancelledCount = 0;
  let restoredQty = 0;
  t.mock.method(Order, "find", () => ({ select: async () => [{ _id: expiredOrder._id }] }));
  t.mock.method(mongoose, "startSession", async () => ({ withTransaction: async fn => fn(), endSession: async () => {} }));
  t.mock.method(Order, "findOneAndUpdate", async () => {
    if (cancelledCount > 0) return null;
    cancelledCount++;
    return expiredOrder;
  });
  t.mock.method(Product, "updateOne", async (_where, update) => {
    restoredQty += update.$inc.countInStock;
    return { matchedCount: 1 };
  });

  assert.equal(await releaseExpiredReservations({ force: true }), 1);
  assert.equal(await releaseExpiredReservations({ force: true }), 0);
  assert.equal(restoredQty, 2);
});

test("sandbox configuration requires staging/test settings and excludes live keys", () => {
  const config = { APP_ENV: "staging", PAYMENTS_MODE: "test", RAZORPAY_KEY_ID: "rzp_test_fixture", RAZORPAY_KEY_SECRET: crypto.randomUUID(), RAZORPAY_WEBHOOK_SECRET: crypto.randomUUID() };
  assert.equal(sandboxPaymentsEnabled(config), true);
  for (const change of [{ APP_ENV: "production" }, { PAYMENTS_MODE: "disabled" }, { RAZORPAY_KEY_ID: "rzp_live_fixture" }, { RAZORPAY_WEBHOOK_SECRET: "" }]) {
    assert.equal(sandboxPaymentsEnabled({ ...config, ...change }), false);
  }
});

test("only a matching captured payment covers the order", () => {
  const order = { paymentMethod: "RazorpayTest", totalPrice: 149.25, paymentResult: { razorpayOrderId: "test-order" } };
  const payment = { id: "fixture-payment", order_id: "test-order", currency: "INR", status: "captured", amount: 14925 };
  assert.equal(matchesCapturedPayment(order, payment), true);
  for (const change of [{ status: "authorized" }, { currency: "USD" }, { amount: 149 }, { order_id: "unrelated" }]) {
    assert.equal(matchesCapturedPayment(order, { ...payment, ...change }), false);
  }
});

test("webhook verification uses the signed bytes", () => {
  const secret = crypto.randomUUID(), bytes = Buffer.from('{ "event": "fixture" }');
  const sig = crypto.createHmac("sha256", secret).update(bytes).digest("hex");
  assert.equal(signatureMatches(bytes, sig, secret), true);
  assert.equal(signatureMatches(Buffer.from("{}"), sig, secret), false);
  assert.equal(signatureMatches(bytes, "", secret), false);
});

test("unpaid online orders queue no email; capture queues email only when delivery mode is active", async () => {
  assert.deepEqual(orderNotices("RazorpayTest", buyer.email), []);
  assert.deepEqual(captureNotices(buyer.email, { NODE_ENV: "test", ORDER_EMAIL_MODE: "sink" }), []);
  assert.equal(captureNotices(buyer.email, { NODE_ENV: "production", ORDER_EMAIL_MODE: "sink" }).length, 2);
  assert.equal(await deliverNextNotice(), false);
});

test("legacy orders retain a stable, collision-free display reference derived from their full ID", () => {
  const a = new Order({ _id: "650000000000000000abcdef" });
  const b = new Order({ _id: "660000000000000000abcdef" });
  assert.notEqual(a.orderReference, b.orderReference);
  assert.equal(new Order({ _id: a._id }).orderReference, a.orderReference);
});

test("real Express routing with in-process HTTP transport", async t => {
  const { default: app } = await import("../server.js");
  const server = http.createServer(app);
  async function status(path) {
    let result = "";
    const socket = new Duplex({ read() {}, write(data, _enc, done) { result += data.toString(); done(); } });
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const finished = new Promise((ok, fail) => { socket.once("finish", ok); socket.once("error", fail); });
    server.emit("connection", socket);
    socket.push("GET " + path + " HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n");
    await finished;
    socket.destroy();
    return Number(result.split(" ")[1]);
  }
  for (const [path, code] of [["/", 200], ["/ready", 503], ["/api/admin/orders", 401], ["/api/orders/myorders", 401], ["/api/users/profile", 401], ["/api/wishlist", 401], ["/api/missing", 404]]) {
    await t.test(path, async () => assert.equal(await status(path), code));
  }
});
