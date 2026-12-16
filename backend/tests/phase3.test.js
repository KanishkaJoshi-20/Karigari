import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET ||= "test-jwt-secret";
process.env.MONGO_URI ||= "mongodb://127.0.0.1:27017/karigari-test";
process.env.SESSION_SECRET ||= "test-session-secret";
process.env.FRONTEND_URL ||= "http://localhost:5173";

const Order = (await import("../models/order.js")).default;
const Product = (await import("../models/product.js")).default;
const {
  releaseExpiredReservations,
  releaseExpiredReservationsIfDue,
  startReservationExpiry,
  stopReservationExpiry,
} = await import("../services/reservationService.js");
const { confirmCapture } = await import("../controllers/paymentController.js");

test("standalone production server without frontend/dist serves /health, /ready, / and JSON 404 instead of 500", async () => {
  const previous = { ...process.env };
  const origExistsSync = fs.existsSync;
  const origConnect = mongoose.connect;

  Object.assign(process.env, {
    NODE_ENV: "production", APP_ENV: "staging", MONGO_URI: "mongodb://example.invalid/karigari_staging",
    FRONTEND_URL: "https://karigari-staging.onrender.com", JWT_SECRET: randomUUID(), SESSION_SECRET: randomUUID(),
    RENDER_GIT_COMMIT: "a".repeat(40), PAYMENTS_MODE: "disabled", ENABLE_LIVE_PAYMENTS: "false", ORDER_EMAIL_MODE: "sink",
    RAZORPAY_KEY_ID: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", CLOUDINARY_API_SECRET: "", CLOUDINARY_API_KEY: ""
  });
  process.env.VERCEL = "1";
  fs.existsSync = () => false;
  mongoose.connect = async () => ({connection:{db:{databaseName:"karigari_staging",
    admin:()=>({command:async()=>({isWritablePrimary:true,setName:"fixture"})})}}});

  let server;
  try {
    const mod = await import(`../server.js?standalone=${Date.now()}`);
    server = http.createServer(mod.default);
    // Default to TCP. For offline development, run the same HTTP assertions over local IPC.
    const usePipe = process.env.KARIGARI_TEST_HTTP_TRANSPORT === "ipc";
    const socketPath = process.platform === "win32"
      ? "\\\\.\\pipe\\karigari-" + randomUUID()
      : join(tmpdir(), "karigari-" + randomUUID() + ".sock");
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      if (usePipe) server.listen(socketPath, resolve);
      else server.listen(0, "127.0.0.1", resolve);
    });
    const get = path => {
      if (!usePipe) return fetch("http://127.0.0.1:" + server.address().port + path);
      return new Promise((resolve, reject) => {
        const request = http.get({ socketPath, path, agent: false }, response => {
          const chunks = [];
          response.on("data", chunk => chunks.push(chunk));
          response.on("error", reject);
          response.on("end", () => resolve(new Response(Buffer.concat(chunks), { status: response.statusCode, headers: response.headers })));
        });
        request.on("error", reject);
        request.setTimeout(5000, () => request.destroy(new Error("Local HTTP test timed out")));
      });
    };

    const healthRes = await get("/health");
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.status, "ok");
    assert.equal(healthBody.revision, "a".repeat(40));
    assert.equal(healthRes.headers.get("cache-control"), "no-store");

    const readyRes = await get("/ready");
    assert.equal(readyRes.status, 503);

    const rootRes = await get("/");
    assert.equal(rootRes.status, 200);
    assert.match(await rootRes.text(), /Karigari backend is running/i);

    const missingRes = await get("/does-not-exist");
    assert.equal(missingRes.status, 404);
    const missingBody = await missingRes.json();
    assert.match(missingBody.message, /Not Found/i);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in previous)) delete process.env[k];
    Object.assign(process.env, previous);
    fs.existsSync = origExistsSync;
    mongoose.connect = origConnect;
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  }
});

test("releaseExpiredReservationsIfDue deduplicates concurrent sweeps and honors cooldown", async () => {
  stopReservationExpiry();
  const origFind = Order.find;
  let findCalls = 0;

  Order.find = () => ({
    select: async () => {
      findCalls += 1;
      await new Promise((r) => setTimeout(r, 30));
      return [];
    },
  });

  try {
    const [a, b] = await Promise.all([
      releaseExpiredReservationsIfDue({ minIntervalMs: 15000, force: true }),
      releaseExpiredReservationsIfDue({ minIntervalMs: 15000, force: true }),
    ]);
    assert.equal(a, 0);
    assert.equal(b, 0);
    assert.equal(findCalls, 1, "concurrent sweeps should share one in-flight execution");

    await releaseExpiredReservationsIfDue({ minIntervalMs: 15000, force: true });
    assert.equal(findCalls, 1, "call inside cooldown window should not re-query DB");
  } finally {
    Order.find = origFind;
    stopReservationExpiry();
  }
});

test("releaseExpiredReservations releases expired order once under WriteConflict retry", async () => {
  const origFind = Order.find;
  const origFindOneAndUpdate = Order.findOneAndUpdate;
  const origProductUpdate = Product.updateOne;
  const origStartSession = mongoose.startSession;

  let attempts = 0;
  let restoredQty = 0;
  let cancelled = false;

  Order.find = () => ({
    select: async () => [{ _id: "ord_retry_1" }],
  });
  mongoose.startSession = async () => ({
    withTransaction: async (fn) => fn(),
    endSession: async () => {},
  });
  Order.findOneAndUpdate = async () => {
    attempts += 1;
    if (attempts === 1) {
      const err = new Error("WriteConflict");
      err.code = 112;
      throw err;
    }
    if (cancelled) return null;
    cancelled = true;
    return { _id: "ord_retry_1", orderItems: [{ product: "prod_1", qty: 2 }] };
  };
  Product.updateOne = async (_filter, update) => {
    restoredQty += update.$inc.countInStock;
    return { modifiedCount: 1 };
  };

  try {
    const count = await releaseExpiredReservations({ force: true, now: new Date() });
    assert.equal(count, 1);
    assert.equal(restoredQty, 2);

    const repeatCount = await releaseExpiredReservations({ force: true, now: new Date() });
    assert.equal(repeatCount, 0);
    assert.equal(restoredQty, 2, "stock must never be restored twice");
  } finally {
    Order.find = origFind;
    Order.findOneAndUpdate = origFindOneAndUpdate;
    Product.updateOne = origProductUpdate;
    mongoose.startSession = origStartSession;
  }
});

test("expiry counts only the committed transaction after a driver retry", async t => {
  const item = { product: "fixture", qty: 1 };
  t.mock.method(Order, "find", () => ({ select: async () => [{_id:"reservation"}] }));
  let attempts = 0;
  t.mock.method(Order, "findOneAndUpdate", async () => ++attempts === 1 ? {orderItems:[item]} : null);
  t.mock.method(Product, "updateOne", async () => ({matchedCount:1}));
  t.mock.method(mongoose, "startSession", async () => ({
    async withTransaction(callback) {
      await callback(); // Write rolled back, then another worker claimed the order.
      return callback();
    },
    async endSession() {},
  }));
  assert.equal(await releaseExpiredReservations({ force:true }), 0);
  assert.equal(attempts, 2);
});

test("confirmCapture handles concurrent cancellation race and marks captured_needs_refund", async () => {
  const origUpdateOne = Order.updateOne;
  const origExists = Order.exists;
  const updates = [];

  Order.updateOne = async (filter, update) => {
    updates.push({ filter, update });
    // First update requires fulfillmentStatus != Cancelled -> simulate 0 matched because expiry won the race.
    if (updates.length === 1) {
      return { modifiedCount: 0 };
    }
    // Fallback late-capture update targets fulfillmentStatus === "Cancelled".
    return { modifiedCount: 1 };
  };
  Order.exists = async () => false;

  try {
    const order = {
      _id: "ord_race_1",
      paymentMethod: "RazorpayTest",
      isPaid: false,
      fulfillmentStatus: "Placed",
      totalPrice: 1068,
      paymentResult: { razorpayOrderId: "order_rzp_race" },
    };
    const payment = {
      id: "pay_rzp_race",
      order_id: "order_rzp_race",
      status: "captured",
      amount: 106800,
      currency: "INR",
    };

    const ok = await confirmCapture(order, payment);
    assert.equal(ok, true);
    assert.equal(updates.length, 2);
    assert.deepEqual(updates[0].filter.fulfillmentStatus, { $ne: "Cancelled" });
    assert.equal(updates[1].filter.fulfillmentStatus, "Cancelled");
    assert.equal(updates[1].update.$set["paymentResult.status"], "captured_needs_refund");
    assert.equal(updates[1].update.$set["paymentResult.lastEvent"], "late_capture_after_cancel");
  } finally {
    Order.updateOne = origUpdateOne;
    Order.exists = origExists;
  }
});

test("startReservationExpiry registers interval cleanly and stopReservationExpiry clears it", () => {
  stopReservationExpiry();
  const handle = startReservationExpiry({ intervalMs: 60000 });
  assert.ok(handle);
  stopReservationExpiry();
});
