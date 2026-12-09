import mongoose from "mongoose";
import Product from "../models/product.js";
import express from "express";
import { notice } from "../services/orderNotifications.js";
import Order from "../models/order.js";
import { admin, protect } from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";

const router = express.Router();

router.use(protect, admin);

router.get("/", asyncHandler(async (req, res, next) => {
  const orders = await Order.find({})
    .populate("user", "id name email")
    .sort({ createdAt: -1 });
  res.json(orders.map(order => ({ ...order.toJSON(), mail: order.notifications.map(n => ({ kind: n.kind, stage: n.stage, status: n.status })) })));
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
    const { courier, trackingNumber } = req.body;
    if (![courier, trackingNumber].every(v => typeof v === "string" && v.trim() && v.length <= 120)) {
      return res.status(400).json({ message: "Enter a courier and tracking number." });
    }
    update.shipment = { courier: courier.trim(), trackingNumber: trackingNumber.trim() };
  }
  if (next === "Delivered") Object.assign(update, { isDelivered: true, deliveredAt: new Date() });
  const changes = { $set: update };
  if (order.paymentMethod === "COD") {
    const recipient = order.notifications.find(n => n.kind === "customer")?.recipient;
    if (recipient) changes.$push = { notifications: notice("customer", recipient, next) };
  }
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, isDelivered: false, fulfillmentStatus: order.fulfillmentStatus ?? null },
    changes, { new: true, runValidators: true }
  ).populate("user", "name email");
  if (!updated) return res.status(409).json({ message: "This order changed. Refresh to see its current status." });
  res.json(updated);
});

router.put("/:id/fulfillment", advanceOrder);
router.put("/:id/deliver", advanceOrder);
router.put("/:id/collection", asyncHandler(async (req, res) => {
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, paymentMethod: "COD", isDelivered: true, isPaid: false },
    { $set: { isPaid: true, paidAt: new Date() } }, { new: true }
  ).populate("user", "name email");
  if (!order) return res.status(409).json({ message: "Only delivered COD orders awaiting collection can be updated." });
  res.json(order);
}));

// Owner-approved pre-dispatch COD cancellations restore the stock in the same transaction.
router.put("/:id/cancellation", asyncHandler(async (req, res) => {
  const reason = req.body?.reason;
  if (typeof reason !== "string" || !reason.trim() || reason.length > 300) {
    return res.status(400).json({ message: "Enter the reason for cancellation (up to 300 characters)." });
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) { res.status(404); throw new Error("Order not found"); }
      if (order.fulfillmentStatus === "Cancelled") { result = order; return; }
      if (order.isDelivered || order.fulfillmentStatus === "Shipped" || order.paymentMethod !== "COD" || order.isPaid) {
        res.status(409); throw new Error("Only unpaid COD orders awaiting dispatch can be cancelled here.");
      }
      for (const item of order.orderItems) {
        const restored = await Product.updateOne({ _id: item.product }, { $inc: { countInStock: item.qty } }, { session });
        if (restored.matchedCount !== 1) { res.status(409); throw new Error("A product is missing. Review stock before cancelling."); }
      }
      order.fulfillmentStatus = "Cancelled";
      order.cancellationReason = reason.trim();
      const recipient = order.notifications.find(n => n.kind === "customer")?.recipient;
      if (recipient) order.notifications.push(notice("customer", recipient, "Cancelled"));
      await order.save({ session });
      result = order;
    });
    return res.json(result);
  } finally { await session.endSession(); }
}));

export default router;
