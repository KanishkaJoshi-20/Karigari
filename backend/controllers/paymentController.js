import mongoose from "mongoose";
import Order from "../models/order.js";
import User from "../models/user.js";
import { captureNotices, mailDeliveryActive } from "../services/orderNotifications.js";
import { releaseExpiredReservations } from "../services/reservationService.js";
import { gateway, matchesCapturedPayment, signatureMatches, sandboxPaymentsEnabled } from "../services/razorpayServices.js";

export function requireSandbox(_req, res, next) {
  if (!sandboxPaymentsEnabled()) return res.status(503).json({ message: "Online payments are currently unavailable." });
  return next();
}

async function ownedOrder(req, res) {
  const id = req.body?.orderId;
  if (!mongoose.isObjectIdOrHexString(id)) {
    res.status(400).json({ message: "Invalid order reference." });
    return null;
  }
  const order = await Order.findOne({ _id: id, user: req.user._id, paymentMethod: "RazorpayTest" });
  if (!order) res.status(404).json({ message: "Payable test order not found." });
  return order;
}

function buildPrefill(order, user) {
  return {
    name: order.shippingAddress?.recipientName || user?.name || "",
    email: user?.email || "",
    contact: order.shippingAddress?.phone || "",
  };
}

export async function createGatewayOrder(req, res) {
  const owned = await ownedOrder(req, res);
  if (!owned) return;
  await releaseExpiredReservations({ orderId: owned._id });
  const order = await ownedOrder(req, res);
  if (!order) return;
  if (order.isPaid) return res.status(409).json({ message: "This order has already been paid." });
  if (order.fulfillmentStatus === "Cancelled") {
    return res.status(409).json({ message: "This order was cancelled or its payment window expired. Please place a new order." });
  }
  const amount = Math.round(order.totalPrice * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) return res.status(400).json({ message: "Invalid order total." });
  const receipt = String(order._id);
  let providerId = order.paymentResult?.razorpayOrderId;
  if (!providerId) {
    const lock = await Order.findOneAndUpdate(
      {
        _id: order._id,
        isPaid: false,
        fulfillmentStatus: { $ne: "Cancelled" },
        "paymentResult.razorpayOrderId": null,
        "paymentResult.creationStartedAt": null,
      },
      { $set: { "paymentResult.creationStartedAt": new Date(), "paymentResult.status": "pending" } }
    );
    const client = gateway();
    const remote = lock
      ? await client.orders.create({ amount, currency: "INR", receipt })
      : (await client.orders.all({ receipt })).items.find((item) => item.receipt === receipt);
    if (!remote) return res.status(409).json({ message: "Payment setup is pending. Retry from this order." });
    if (Number(remote.amount) !== amount || remote.currency !== "INR" || remote.receipt !== receipt) {
      return res.status(409).json({ message: "Payment setup needs reconciliation." });
    }
    const saved = await Order.findOneAndUpdate(
      {
        _id: order._id,
        isPaid: false,
        fulfillmentStatus: { $ne: "Cancelled" },
        $or: [{ "paymentResult.razorpayOrderId": null }, { "paymentResult.razorpayOrderId": remote.id }],
      },
      { $set: { "paymentResult.razorpayOrderId": remote.id, "paymentResult.status": "pending" } }
    );
    if (!saved) return res.status(409).json({ message: "Refresh the order to check its payment status." });
    providerId = remote.id;
  } else if (order.paymentResult?.status === "failed") {
    await Order.updateOne(
      { _id: order._id, isPaid: false, fulfillmentStatus: { $ne: "Cancelled" } },
      { $set: { "paymentResult.status": "pending" }, $unset: { "paymentResult.failureReason": "" } }
    );
  }
  res.json({
    key: process.env.RAZORPAY_KEY_ID,
    order_id: providerId,
    amount,
    currency: "INR",
    orderReference: order.orderReference,
    prefill: buildPrefill(order, req.user),
  });
}

async function resolveCustomerEmail(order) {
  if (!mailDeliveryActive() || !order?.user) return null;
  if (typeof order.user === "object" && order.user.email) return order.user.email;
  const userDoc = await User.findById(order.user).select("email").lean();
  return userDoc?.email || null;
}

async function recordLateCapture(orderId, payment) {
  const lateUpdated = await Order.updateOne(
    {
      _id: orderId,
      isPaid: false,
      fulfillmentStatus: "Cancelled",
      "paymentResult.razorpayOrderId": payment.order_id,
    },
    {
      $set: {
        isPaid: true,
        paidAt: new Date(),
        "paymentResult.razorpayPaymentId": payment.id,
        "paymentResult.status": "captured_needs_refund",
        "paymentResult.refundStatus": "Refund pending",
        "paymentResult.lastEvent": "late_capture_after_cancel",
      },
    }
  );
  if (lateUpdated.modifiedCount === 1) return true;
  return Boolean(await Order.exists({ _id: orderId, isPaid: true, "paymentResult.razorpayPaymentId": payment.id }));
}

export async function confirmCapture(order, payment) {
  if (!matchesCapturedPayment(order, payment)) return false;

  if (order.fulfillmentStatus === "Cancelled") {
    return recordLateCapture(order._id, payment);
  }

  const email = await resolveCustomerEmail(order);
  const notices = captureNotices(email);
  const update = {
    $set: {
      isPaid: true,
      paidAt: new Date(),
      "paymentResult.razorpayPaymentId": payment.id,
      "paymentResult.status": "captured",
      "paymentResult.lastEvent": "payment.captured",
    },
    $unset: { reservationExpiresAt: "", "paymentResult.failureReason": "" },
    ...(notices.length > 0 ? { $push: { notifications: { $each: notices } } } : {}),
  };

  // Require non-cancelled fulfillment atomically so a concurrent expiry cannot be overwritten as "captured".
  const updated = await Order.updateOne(
    {
      _id: order._id,
      isPaid: false,
      fulfillmentStatus: { $ne: "Cancelled" },
      "paymentResult.razorpayOrderId": payment.order_id,
    },
    update
  );
  if (updated.modifiedCount === 1) return true;
  return recordLateCapture(order._id, payment);
}

async function recordFailureForOrder(order, payment) {
  if (!payment?.id || !payment.order_id || order.isPaid || order.fulfillmentStatus === "Cancelled" ||
      payment.order_id !== order.paymentResult?.razorpayOrderId || payment.status !== "failed") {
    return false;
  }
  const reason = payment.error_description || payment.error_reason || "Payment failed";
  const saved = await Order.updateOne(
    { _id: order._id, isPaid: false, fulfillmentStatus: { $ne: "Cancelled" }, "paymentResult.razorpayOrderId": payment.order_id },
    {
      $set: {
        "paymentResult.razorpayPaymentId": payment.id,
        "paymentResult.status": "failed",
        "paymentResult.failureReason": String(reason).slice(0, 300),
        "paymentResult.lastEvent": "payment.failed",
      },
    }
  );
  return saved.matchedCount !== 0;
}

export async function verifyCheckout(req, res) {
  const order = await ownedOrder(req, res);
  if (!order) return;
  const { razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const stored = order.paymentResult?.razorpayOrderId;
  if (
    !stored ||
    typeof paymentId !== "string" ||
    req.body.razorpay_order_id !== stored ||
    !signatureMatches(stored + "|" + paymentId, signature, process.env.RAZORPAY_KEY_SECRET)
  ) {
    return res.status(400).json({ message: "Payment verification failed." });
  }
  const payment = await gateway().payments.fetch(paymentId);
  const paid = await confirmCapture(order, payment);
  if (!paid && payment?.status === "failed") {
    await recordFailureForOrder(order, payment);
  }
  return res.status(paid ? 200 : 202).json({
    paid,
    status: paid ? "captured" : payment?.status || "pending",
  });
}

export async function recordFailedPayment(req, res, client) {
  const order = await ownedOrder(req, res);
  if (!order) return;
  if (order.isPaid) return res.json({ paid: true, recorded: false });
  const paymentId = req.body?.razorpay_payment_id;
  if (typeof paymentId !== "string" || !paymentId.trim()) {
    return res.status(400).json({ message: "Payment reference is required." });
  }
  const payment = await (client ?? gateway()).payments.fetch(paymentId.trim());
  const recorded = await recordFailureForOrder(order, payment);
  return res.json({ paid: false, recorded, status: recorded ? "failed" : order.paymentResult?.status || "pending" });
}

export async function syncOrderRefunds(order, client = gateway()) {
  const paymentId = order.paymentResult?.razorpayPaymentId;
  if (!paymentId) return null;
  if (!order.isPaid || order.paymentMethod !== "RazorpayTest") return null;
  const unique = new Map();
  for (let skip = 0; ; skip += 100) {
    const page = await client.payments.fetchMultipleRefund(paymentId, { count: 100, skip });
    const before = unique.size;
    for (const refund of page.items) {
      if (!refund.id || refund.payment_id !== paymentId || refund.currency !== "INR" ||
          !Number.isSafeInteger(refund.amount) || refund.amount <= 0 ||
          !["pending", "processed", "failed"].includes(refund.status)) {
        throw new Error("Invalid refund details from gateway");
      }
      unique.set(refund.id, refund);
    }
    if (page.items.length >= 100 && before === unique.size) throw new Error("Repeated refund page");
    if (page.items.length < 100) break;
  }
  const refunds = [...unique.values()];
  if (!refunds.length) return null;
  const amount = refunds.filter((r) => r.status === "processed").reduce((sum, r) => sum + r.amount, 0);
  if (amount > Math.round(order.totalPrice * 100)) throw new Error("Refund exceeds order total");
  const status =
    amount >= Math.round(order.totalPrice * 100)
      ? "Refunded"
      : refunds.some((r) => r.status === "pending")
      ? "Refund pending"
      : amount
      ? "Partially refunded"
      : "Refund failed";
  await Order.updateOne(
    {
      _id: order._id,
      isPaid: true, paymentMethod: "RazorpayTest", "paymentResult.razorpayPaymentId": paymentId,
      $or: [{ "paymentResult.refundedAmount": null }, { "paymentResult.refundedAmount": { $lte: amount } }],
    },
    { $set: { "paymentResult.refundedAmount": amount, "paymentResult.refundStatus": status } }
  );
  return { refundedAmount: amount, refundStatus: status };
}

export async function reconcileOrderWithGateway(order) {
  await releaseExpiredReservations({ orderId: order._id });
  const fresh = await Order.findById(order._id);
  if (!fresh) return { paid: false, status: "missing" };
  if (!fresh.isPaid && fresh.paymentResult?.razorpayOrderId) {
    const result = await gateway().orders.fetchPayments(fresh.paymentResult.razorpayOrderId);
    const captured = result.items.find((p) => matchesCapturedPayment(fresh, p));
    if (captured) {
      const paid = await confirmCapture(fresh, captured);
      return { paid, status: paid ? "captured" : fresh.paymentResult?.status || "pending" };
    }
    const failed = result.items.find(
      (p) => p.order_id === fresh.paymentResult.razorpayOrderId && p.status === "failed"
    );
    if (failed) {
      await recordFailureForOrder(fresh, failed);
      return { paid: false, status: "failed" };
    }
  }
  if (fresh.isPaid && fresh.paymentResult?.razorpayPaymentId) {
    await syncOrderRefunds(fresh);
  }
  return { paid: fresh.isPaid, status: fresh.paymentResult?.status || (fresh.isPaid ? "captured" : "pending") };
}

export async function reconcile(req, res) {
  const order = await ownedOrder(req, res);
  if (!order) return;
  if (order.isPaid) return res.json({ paid: true, status: order.paymentResult?.status || "captured" });
  const outcome = await reconcileOrderWithGateway(order);
  res.json(outcome);
}

export async function receiveWebhook(req, res) {
  if (!Buffer.isBuffer(req.body) || !signatureMatches(req.body, req.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return res.status(400).json({ message: "Invalid webhook signature." });
  }
  let event;
  try {
    event = JSON.parse(req.body.toString());
  } catch {
    return res.sendStatus(400);
  }
  const payment = event.payload?.payment?.entity;
  if (event.event === "payment.captured" && payment?.order_id) {
    const order = await Order.findOne({ paymentMethod: "RazorpayTest", "paymentResult.razorpayOrderId": payment.order_id });
    if (order && !(await confirmCapture(order, payment))) return res.sendStatus(409);
  }
  if (event.event === "payment.failed" && payment?.order_id) {
    const order = await Order.findOne({ paymentMethod: "RazorpayTest", "paymentResult.razorpayOrderId": payment.order_id });
    if (order && !order.isPaid) await recordFailureForOrder(order, payment);
  }
  if (["refund.created", "refund.processed", "refund.failed"].includes(event.event)) {
    const paymentId = event.payload?.refund?.entity?.payment_id;
    if (!paymentId) return res.sendStatus(400);
    const order = await Order.findOne({ paymentMethod: "RazorpayTest", "paymentResult.razorpayPaymentId": paymentId });
    if (order) await syncOrderRefunds(order);
  }
  res.sendStatus(200);
}
