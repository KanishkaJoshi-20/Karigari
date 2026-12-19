import mongoose from "mongoose";
import Order from "../models/order.js";
import Product from "../models/product.js";

export const RESERVATION_TTL_MS = 15 * 60 * 1000;
const DEFAULT_SWEEP_COOLDOWN_MS = 15 * 1000;
const DEFAULT_SWEEP_INTERVAL_MS = 60 * 1000;

let lastSweepAt = 0;
let inflightSweep = null;
let expiryTimer = null;
let connectedListenerAttached = false;

const isReplicaSetUnsupportedError = (err) =>
  err?.code === 20 ||
  err?.codeName === "IllegalOperation" ||
  String(err?.message || "").toLowerCase().includes("replica set");

const isTransientWriteConflict = (err) =>
  err?.code === 112 ||
  Boolean(err?.hasErrorLabel?.("TransientTransactionError")) ||
  Boolean(err?.errorLabels?.includes?.("TransientTransactionError")) ||
  /WriteConflict/i.test(err?.message || "");

async function restoreOrderStock(orderItems, session = null) {
  const options = session ? { session } : {};
  for (const item of orderItems) {
    const restored = await Product.updateOne(
      { _id: item.product },
      { $inc: { countInStock: item.qty } },
      options
    );
    if (restored?.matchedCount === 0) throw new Error("Reserved product missing. Check stock.");
  }
}

async function attemptReleaseSingleReservation(orderId, now) {
  const filter = {
    _id: orderId,
    paymentMethod: { $in: ["RazorpayTest", "Razorpay"] },
    isPaid: false,
    fulfillmentStatus: "Placed",
    reservationExpiresAt: { $lte: now },
  };
  const cancelUpdate = {
    $push: { statusHistory: { stage: "Cancelled", at: now } },
    $set: {
      fulfillmentStatus: "Cancelled",
      cancelledAt: now,
      cancellationReason: "Payment window expired",
      "paymentResult.status": "expired",
    },
  };

  const session = await mongoose.startSession();
  try {
    // Only count the final committed attempt when MongoDB retries the callback.
    return await session.withTransaction(async () => {
      const cancelled = await Order.findOneAndUpdate(filter, cancelUpdate, { returnDocument: "after", session });
      if (!cancelled) return false;
      await restoreOrderStock(cancelled.orderItems, session);
      return true;
    });
  } catch (err) {
    if (isReplicaSetUnsupportedError(err) && process.env.NODE_ENV !== "production") {
      const cancelled = await Order.findOneAndUpdate(filter, cancelUpdate, { returnDocument: "after" });
      if (!cancelled) return false;
      await restoreOrderStock(cancelled.orderItems);
      return true;
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

async function releaseSingleReservation(orderId, now) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await attemptReleaseSingleReservation(orderId, now);
    } catch (err) {
      if (attempt < 3 && isTransientWriteConflict(err)) {
        continue;
      }
      throw err;
    }
  }
  return false;
}

/**
 * Atomically expires unpaid Razorpay reservations past reservationExpiresAt
 * and restores their reserved product inventory exactly once.
 */
export async function releaseExpiredReservations({ orderId, now = new Date(), force = false } = {}) {
  if (!force && mongoose.connection.readyState !== 1) return 0;
  const expired = await Order.find({
    ...(orderId ? { _id: orderId } : {}),
    paymentMethod: { $in: ["RazorpayTest", "Razorpay"] },
    isPaid: false,
    fulfillmentStatus: "Placed",
    reservationExpiresAt: { $lte: now },
  }).select("_id");

  if (!orderId) {
    lastSweepAt = Date.now();
  }

  let count = 0;
  for (const doc of expired) {
    if (await releaseSingleReservation(doc._id, now)) count += 1;
  }
  return count;
}

/**
 * Throttled, singleflight sweep for hot read/cart routes and periodic ticks.
 * Handles free-tier wakeups after sleep without stampeding the database.
 */
export async function releaseExpiredReservationsIfDue({
  minIntervalMs = DEFAULT_SWEEP_COOLDOWN_MS,
  force = false,
} = {}) {
  if (!force && mongoose.connection.readyState !== 1) return 0;
  if (inflightSweep) return inflightSweep;
  if (Date.now() - lastSweepAt < minIntervalMs) return 0;

  inflightSweep = releaseExpiredReservations({ force }).finally(() => {
    inflightSweep = null;
  });
  return inflightSweep;
}

function runBackgroundSweep() {
  releaseExpiredReservationsIfDue({ minIntervalMs: 0 }).catch((err) => {
    console.error("[reservation-expiry] sweep failed:", err?.message || err);
  });
}

/**
 * Runs an immediate sweep once MongoDB connects (catching expirations across
 * restarts or sleep) and keeps a lightweight background interval running.
 */
export function startReservationExpiry({ intervalMs = DEFAULT_SWEEP_INTERVAL_MS } = {}) {
  if (mongoose.connection.readyState === 1) {
    queueMicrotask(runBackgroundSweep);
  } else if (!connectedListenerAttached) {
    connectedListenerAttached = true;
    mongoose.connection.once("connected", () => {
      connectedListenerAttached = false;
      runBackgroundSweep();
    });
  }

  if (expiryTimer) return expiryTimer;
  expiryTimer = setInterval(runBackgroundSweep, intervalMs);
  expiryTimer.unref?.();
  return expiryTimer;
}

export function stopReservationExpiry() {
  if (expiryTimer) {
    clearInterval(expiryTimer);
    expiryTimer = null;
  }
  lastSweepAt = 0;
}
