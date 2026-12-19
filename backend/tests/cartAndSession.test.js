import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import express from "express";
import http from "node:http";
import { Duplex } from "node:stream";
import { createOAuthStateStore } from "../config/oauthStateStore.js";
import Cart from "../models/cart.js";
import Product from "../models/product.js";
import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";
import cartRoutes from "../routes/cartRoutes.js";
import { errorHandler } from "../middleware/errorMiddleware.js";

function makeReqRes() {
  const cookies = new Map();
  const res = {
    cookie(name, val) {
      cookies.set(name, val);
    },
    clearCookie(name) {
      cookies.delete(name);
    },
  };
  const req = {
    res,
    headers: {},
    cookies: {},
  };
  return { req, cookies };
}

test("OAuth state store issues signed HttpOnly cookie and verifies matching state once", async () => {
  const secret = crypto.randomUUID();
  const store = createOAuthStateStore({ getSecret: () => secret });
  const { req, cookies } = makeReqRes();

  const issuedState = await new Promise((resolve, reject) => {
    store.store(req, (err, s) => (err ? reject(err) : resolve(s)));
  });
  assert.ok(typeof issuedState === "string" && issuedState.length >= 24);
  const rawCookie = cookies.get("karigari_oauth_state");
  assert.ok(rawCookie && rawCookie.includes("."));

  const callbackReq = {
    res: req.res,
    headers: { cookie: `karigari_oauth_state=${encodeURIComponent(rawCookie)}` },
  };
  const verified = await new Promise((resolve) => {
    store.verify(callbackReq, issuedState, (_err, ok, info) => resolve({ ok, info }));
  });
  assert.equal(verified.ok, true);
  assert.equal(cookies.has("karigari_oauth_state"), false);
});

test("OAuth state store rejects tampered, mismatched, missing, or expired state", async () => {
  const secret = crypto.randomUUID();
  const store = createOAuthStateStore({ getSecret: () => secret, ttlMs: 5000 });
  const { req, cookies } = makeReqRes();

  const issuedState = await new Promise((resolve, reject) => {
    store.store(req, (err, s) => (err ? reject(err) : resolve(s)));
  });
  const rawCookie = cookies.get("karigari_oauth_state");

  // Mismatched state param
  const badParam = await new Promise((resolve) => {
    store.verify(
      { res: req.res, headers: { cookie: `karigari_oauth_state=${rawCookie}` } },
      "wrong-state",
      (_err, ok) => resolve(ok)
    );
  });
  assert.equal(badParam, false);

  // Tampered cookie signature
  const tampered = rawCookie.slice(0, -4) + "AAAA";
  const badSig = await new Promise((resolve) => {
    store.verify(
      { res: req.res, headers: { cookie: `karigari_oauth_state=${tampered}` } },
      issuedState,
      (_err, ok) => resolve(ok)
    );
  });
  assert.equal(badSig, false);

  // Missing cookie
  const missing = await new Promise((resolve) => {
    store.verify({ res: req.res, headers: {} }, issuedState, (_err, ok) => resolve(ok));
  });
  assert.equal(missing, false);

  // Expired state
  const expiredStore = createOAuthStateStore({ getSecret: () => secret, ttlMs: -10 });
  const expPair = makeReqRes();
  const expState = await new Promise((resolve, reject) => {
    expiredStore.store(expPair.req, (err, s) => (err ? reject(err) : resolve(s)));
  });
  const expCookie = expPair.cookies.get("karigari_oauth_state");
  const expired = await new Promise((resolve) => {
    expiredStore.verify(
      { res: expPair.req.res, headers: { cookie: `karigari_oauth_state=${expCookie}` } },
      expState,
      (_err, ok) => resolve(ok)
    );
  });
  assert.equal(expired, false);
});

test("cart API isolates user carts, caps merged guest quantities at stock, and prevents cross-user deletion", async t => {
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const prod = new Product({ name: "Crochet Clip", price: 150, countInStock: 3, image: "/clip.jpg" });
  const docs = [];

  t.mock.method(Product, "find", async () => [prod]);
  t.mock.method(Product, "findById", async (id) => (String(id) === String(prod._id) ? prod : null));
  t.mock.method(Cart, "find", (filter) => ({
    populate: async () =>
      docs
        .filter((d) => String(d.user) === String(filter.user))
        .map((d) => ({ ...d, product: prod })),
  }));
  t.mock.method(Cart, "findOne", async (filter) =>
    docs.find((d) => String(d.user) === String(filter.user) && String(d.product) === String(filter.product)) || null
  );
  t.mock.method(Cart, "create", async (data) => {
    const created = {
      _id: new mongoose.Types.ObjectId(),
      user: data.user,
      product: data.product,
      quantity: data.quantity,
      async save() { return this; },
      async populate() { return { ...this, product: prod }; },
    };
    docs.push(created);
    return created;
  });
  t.mock.method(Cart, "findOneAndUpdate", (filter, update) => ({
    populate: async () => {
      let existing = docs.find(
        (d) => String(d.user) === String(filter.user) && String(d.product) === String(filter.product)
      );
      if (existing) {
        existing.quantity = update.$set.quantity;
      } else {
        existing = {
          _id: new mongoose.Types.ObjectId(),
          user: filter.user,
          product: filter.product,
          quantity: update.$set.quantity,
          async save() { return this; },
        };
        docs.push(existing);
      }
      return { ...existing, product: prod };
    },
  }));
  t.mock.method(Cart, "findById", async (id) => docs.find((d) => String(d._id) === String(id)) || null);
  t.mock.method(Cart, "deleteMany", async (filter) => {
    for (let i = docs.length - 1; i >= 0; i--) {
      if (String(docs[i].user) === String(filter.user)) docs.splice(i, 1);
    }
    return { deletedCount: 1 };
  });
  process.env.JWT_SECRET = process.env.JWT_SECRET || crypto.randomUUID();
  const usersById = new Map([
    [String(userA), { _id: userA, isAdmin: false, tokenVersion: 0 }],
    [String(userB), { _id: userB, isAdmin: false, tokenVersion: 0 }],
  ]);
  t.mock.method(User, "findById", (id) => ({
    select: async () => usersById.get(String(id)) || null,
  }));

  const testApp = express();
  testApp.use(express.json());
  testApp.use("/api/cart", cartRoutes);
  testApp.use(errorHandler);
  const server = http.createServer(testApp);

  async function invoke(method, url, user, body = undefined) {
    const token = generateToken(user, 0);
    const payload = body !== undefined ? JSON.stringify(body) : "";
    let raw = "";
    const socket = new Duplex({
      read() {},
      write(chunk, _enc, done) { raw += chunk.toString(); done(); },
    });
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const finished = new Promise((ok, fail) => {
      socket.once("finish", ok);
      socket.once("error", fail);
    });
    server.emit("connection", socket);
    const headers = [
      `${method} /api/cart${url === "/" ? "" : url} HTTP/1.1`,
      "Host: localhost",
      `Authorization: Bearer ${token}`,
      "Connection: close",
      ...(payload ? ["Content-Type: application/json", `Content-Length: ${Buffer.byteLength(payload)}`] : []),
      "",
      payload,
    ].join("\r\n");
    socket.push(headers);
    await finished;
    socket.destroy();
    const [head, ...rest] = raw.split("\r\n\r\n");
    const statusCode = Number(head.split(" ")[1]);
    const text = rest.join("\r\n\r\n");
    let parsed = null;
    try { parsed = JSON.parse(text); } catch {}
    return { statusCode, body: parsed };
  }

  // User A adds 2 items
  const putA = await invoke("PUT", "/", userA, { productId: String(prod._id), quantity: 2 });
  assert.equal(putA.statusCode, 200);
  assert.equal(putA.body.quantity, 2);

  // User B starts with empty cart (User A's cart never leaks to User B)
  const getB = await invoke("GET", "/", userB);
  assert.equal(getB.statusCode, 200);
  assert.equal(getB.body.length, 0);

  // User B cannot read or delete User A's cart
  const readOther = await invoke("GET", `/${userA}`, userB);
  assert.equal(readOther.statusCode, 403);
  const delOther = await invoke("DELETE", `/${putA.body._id}`, userB);
  assert.equal(delOther.statusCode, 403);

  // User B explicitly merges guest items; quantity 5 is clamped to stock 3
  const mergeB = await invoke("POST", "/merge", userB, {
    items: [{ productId: String(prod._id), qty: 5 }],
  });
  assert.equal(mergeB.statusCode, 200);
  assert.equal(mergeB.body.length, 1);
  assert.equal(mergeB.body[0].quantity, 3);

  // User A's cart remains unchanged at qty 2
  const getA = await invoke("GET", "/", userA);
  assert.equal(getA.body.length, 1);
  assert.equal(getA.body[0].quantity, 2);
});
