import { orderAlerts } from "../services/operationsHealth.js";
import { shipmentDetails } from "../utils/shipment.js";
import mongoose from "mongoose";
import Product from "../models/product.js";
import express from "express";
import { notice, mailDeliveryActive } from "../services/orderNotifications.js";
import { releaseExpiredReservations } from "../services/reservationService.js";
import { reconcileOrderWithGateway } from "../controllers/paymentController.js";
import { activePaymentMethod } from "../services/razorpayServices.js";
import Order from "../models/order.js";
import { admin, protect } from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";

const router = express.Router();

router.use(protect, admin);

router.get("/", asyncHandler(async (req, res, next) => {
  await releaseExpiredReservations();
  const orders = await Order.find({})
    .populate("user", "id name email")
    .sort({ createdAt: -1 });
  res.json(orders.map(order => ({ ...order.toJSON(), adminUnread: !!order.adminUnread, mail: order.notifications.map(n => ({ kind: n.kind, stage: n.stage, status: n.status })) })));
}));

router.get("/unread", asyncHandler(async (_req, res) => {
  res.set("Cache-Control","no-store").json(await orderAlerts());
}));

router.put("/:id/read", asyncHandler(async (req, res) => {
  const result = await Order.updateOne({ _id: req.params.id }, { $set: { adminUnread: false } });
  if (!result.matchedCount) return res.status(404).json({ message: "Order not found" });
  res.json({ adminUnread: false });
}));

const steps = ["Placed", "Confirmed", "Processing", "Ready to ship", "Shipped", "Delivered"];
const advanceOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  const current = order.isDelivered ? "Delivered" : order.fulfillmentStatus || "Placed";
  const next = req.path.endsWith("/deliver") ? "Delivered" : req.body?.status;
  if (next === current) return res.json(await order.populate("user", "name email"));
  if (!steps.includes(current) || !next || steps[steps.indexOf(current) + 1] !== next) {
    return res.status(409).json({ message: "Refresh the order and select the next fulfillment step." });
  }
  if (order.paymentResult?.refundStatus || (order.paymentMethod !== "COD" && !order.isPaid)) {
    return res.status(409).json({ message: "Payment must be confirmed before fulfillment." });
  }
  const update = { fulfillmentStatus: next };
  if (next === "Shipped") {
    update.shipment = shipmentDetails(req.body);
    if (!update.shipment) return res.status(400).json({ message: "Enter a courier, tracking number and an optional HTTPS tracking link." });
  }
  if (next === "Delivered") Object.assign(update, { isDelivered: true, deliveredAt: new Date() });
  const changes = { $set: { ...update, adminUnread: false }, $push: { statusHistory: { stage: next, at: update.deliveredAt || new Date() } } };
  if (mailDeliveryActive()) {
    let recipient = order.notifications.find(n => n.kind === "customer")?.recipient;
    if (!recipient && order.user) {
      const populated = await order.populate("user", "email");
      recipient = populated.user?.email;
    }
    if (recipient) changes.$push.notifications = notice("customer", recipient, next);
  }
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, isDelivered: false, "paymentResult.refundStatus": null, fulfillmentStatus: order.fulfillmentStatus ?? null },
    changes, { returnDocument: "after", runValidators: true }
  ).populate("user", "name email");
  if (!updated) return res.status(409).json({ message: "This order changed. Refresh to see its current status." });
  res.json(updated);
});

router.put("/:id/fulfillment", advanceOrder);
router.put("/:id/deliver", advanceOrder);
router.put("/:id/collection", asyncHandler(async (req, res) => {
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, paymentMethod: "COD", isDelivered: true, isPaid: false },
    { $set: { isPaid: true, paidAt: new Date() } }, { returnDocument: "after" }
  ).populate("user", "name email");
  if (!order) return res.status(409).json({ message: "Only delivered COD orders awaiting collection can be updated." });
  res.json(order);
}));

const isReplicaSetUnsupportedError = (err) =>
  err?.code === 20 ||
  err?.codeName === "IllegalOperation" ||
  String(err?.message || "").toLowerCase().includes("replica set");

async function executeCancellation(orderId, reason, session) {
  const opts = session ? { session } : {};
  const existing = await Order.findById(orderId, null, opts);
  if (!existing) {
    const err = new Error("Order not found");
    err.statusCode = 404;
    throw err;
  }
  if (existing.fulfillmentStatus === "Cancelled") return existing;

  const isLegacyUnpaidCod = existing.paymentMethod === "COD" && !existing.isPaid;
  const isRazorpay = ["RazorpayTest", "Razorpay"].includes(existing.paymentMethod);
  if (existing.isDelivered || existing.fulfillmentStatus === "Shipped" || (!isLegacyUnpaidCod && !isRazorpay)) {
    const err = new Error("Only pre-dispatch orders can be cancelled here.");
    err.statusCode = 409;
    throw err;
  }

  const update = {
    $set: {
      fulfillmentStatus: "Cancelled",
      cancelledAt: new Date(),
      cancellationReason: reason.trim(),
    },
    $unset: { reservationExpiresAt: "" },
  };
  update.$push = { statusHistory: { stage: "Cancelled", at: update.$set.cancelledAt } };
  update.$set.adminUnread = false;
  // Preserve provider references and refund totals during concurrent updates.
  if (existing.isPaid && !existing.paymentResult?.refundStatus) {
    update.$set["paymentResult.refundStatus"] = "Refund pending";
  } else if (!existing.isPaid && isRazorpay && existing.paymentResult?.status !== "failed") {
    update.$set["paymentResult.status"] = "cancelled";
  }
  if (mailDeliveryActive()) {
    const recipient = existing.notifications.find(n => n.kind === "customer")?.recipient;
    if (recipient) update.$push.notifications = notice("customer", recipient, "Cancelled");
  }

  const cancelled = await Order.findOneAndUpdate(
    { _id: existing._id, isDelivered: false, fulfillmentStatus: existing.fulfillmentStatus ?? null,
      isPaid: existing.isPaid, "paymentResult.refundStatus": existing.paymentResult?.refundStatus ?? null },
    update,
    { returnDocument: "after", ...opts }
  );
  if (!cancelled) {
    const current = await Order.findById(orderId, null, opts);
    if (current?.fulfillmentStatus === "Cancelled") return current;
    throw Object.assign(new Error("Order changed. Refresh before cancelling."), { statusCode: 409 });
  }

  for (const item of existing.orderItems) {
    const restored = await Product.updateOne({ _id: item.product }, { $inc: { countInStock: item.qty } }, opts);
    if (restored.matchedCount !== 1) {
      const err = new Error("A product is missing. Review stock before cancelling.");
      err.statusCode = 409;
      throw err;
    }
  }
  return cancelled;
}

// Owner-approved pre-dispatch cancellations restore stock in the same transaction.
router.put("/:id/cancellation", asyncHandler(async (req, res) => {
  const reason = req.body?.reason;
  if (typeof reason !== "string" || !reason.trim() || reason.length > 300) {
    return res.status(400).json({ message: "Enter the reason for cancellation (up to 300 characters)." });
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await executeCancellation(req.params.id, reason, session);
    });
    return res.json(result);
  } catch (err) {
    if (isReplicaSetUnsupportedError(err) && process.env.NODE_ENV !== "production") {
      try {
        const result = await executeCancellation(req.params.id, reason, null);
        return res.json(result);
      } catch (fallbackErr) {
        if (fallbackErr?.statusCode) res.status(fallbackErr.statusCode);
        throw fallbackErr;
      }
    }
    if (err?.statusCode) res.status(err.statusCode);
    throw err;
  } finally {
    await session.endSession();
  }
}));

router.post("/:id/reconcile-payment", asyncHandler(async (req, res) => {
  if (!activePaymentMethod()) {
    return res.status(503).json({ message: "Online payment reconciliation is currently unavailable." });
  }
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.paymentMethod !== activePaymentMethod()) {
    return res.status(400).json({ message: "Only Razorpay orders can be reconciled with the gateway." });
  }
  const outcome = await reconcileOrderWithGateway(order);
  const updated = await Order.findById(order._id).populate("user", "id name email");
  res.json({ ...outcome, order: updated });
}));

export default router;
