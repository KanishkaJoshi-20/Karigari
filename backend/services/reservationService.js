import mongoose from "mongoose";
import Order from "../models/order.js";
import Product from "../models/product.js";

export const RESERVATION_TTL_MS = 15 * 60 * 1000;

const isReplicaSetUnsupportedError = (err) =>
  err?.code === 20 ||
  err?.codeName === "IllegalOperation" ||
  String(err?.message || "").toLowerCase().includes("replica set");

async function releaseSingleReservation(orderId, now) {
  const filter = {
    _id: orderId,
    paymentMethod: { $in: ["RazorpayTest", "Razorpay"] },
    isPaid: false,
    fulfillmentStatus: "Placed",
    reservationExpiresAt: { $lte: now },
  };
  const cancelUpdate = {
    $set: {
      fulfillmentStatus: "Cancelled",
      cancelledAt: now,
      cancellationReason: "Payment window expired",
      "paymentResult.status": "expired",
    },
  };

  const session = await mongoose.startSession();
  try {
    let released = false;
    await session.withTransaction(async () => {
      const cancelled = await Order.findOneAndUpdate(filter, cancelUpdate, { new: true, session });
      if (!cancelled) return;
      for (const item of cancelled.orderItems) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { countInStock: item.qty } },
          { session }
        );
      }
      released = true;
    });
    return released;
  } catch (err) {
    if (isReplicaSetUnsupportedError(err) && process.env.NODE_ENV !== "production") {
      const cancelled = await Order.findOneAndUpdate(filter, cancelUpdate, { new: true });
      if (!cancelled) return false;
      for (const item of cancelled.orderItems) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { countInStock: item.qty } }
        );
      }
      return true;
    }
    throw err;
  } finally {
    await session.endSession();
  }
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

  let count = 0;
  for (const doc of expired) {
    if (await releaseSingleReservation(doc._id, now)) count += 1;
  }
  return count;
}
