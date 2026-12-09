import Order from "../models/order.js";
import { gateway, matchesCapturedPayment, signatureMatches, sandboxPaymentsEnabled } from "../services/razorpayServices.js";

export function requireSandbox(_req, res, next) {
  if (!sandboxPaymentsEnabled()) return res.status(503).json({ message: "Online payments are currently unavailable." });
  return next();
}
async function ownedOrder(req, res) {
  const order = await Order.findOne({ _id: req.body.orderId, user: req.user._id, paymentMethod: "RazorpayTest" });
  if (!order) res.status(404).json({ message: "Payable test order not found." });
  return order;
}
export async function createGatewayOrder(req, res) {
  const order = await ownedOrder(req, res);
  if (!order) return;
  if (order.isPaid) return res.status(409).json({ message: "This order has already been paid." });
  const amount = Math.round(order.totalPrice * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) return res.status(400).json({ message: "Invalid order total." });
  const receipt = String(order._id);
  let providerId = order.paymentResult?.razorpayOrderId;
  if (!providerId) {
    const lock = await Order.findOneAndUpdate({ _id: order._id, isPaid: false,
      "paymentResult.razorpayOrderId": null, "paymentResult.creationStartedAt": null },
      { $set: { "paymentResult.creationStartedAt": new Date() } });
    const client = gateway();
    const remote = lock ? await client.orders.create({ amount, currency: "INR", receipt })
      : (await client.orders.all({ receipt })).items.find(item => item.receipt === receipt);
    if (!remote) return res.status(409).json({ message: "Payment setup is pending. Retry from this order." });
    if (Number(remote.amount) !== amount || remote.currency !== "INR" || remote.receipt !== receipt) {
      return res.status(409).json({ message: "Payment setup needs reconciliation." });
    }
    const saved = await Order.findOneAndUpdate({ _id: order._id, isPaid: false,
      $or: [{ "paymentResult.razorpayOrderId": null }, { "paymentResult.razorpayOrderId": remote.id }] },
      { $set: { "paymentResult.razorpayOrderId": remote.id } });
    if (!saved) return res.status(409).json({ message: "Refresh the order to check its payment status." });
    providerId = remote.id;
  }
  res.json({ key: process.env.RAZORPAY_KEY_ID, order_id: providerId, amount, currency: "INR" });
}

async function confirmCapture(order, payment) {
  if (!matchesCapturedPayment(order, payment)) return false;
  const updated = await Order.updateOne({ _id: order._id, isPaid: false,
    "paymentResult.razorpayOrderId": payment.order_id }, { $set: {
    isPaid: true, paidAt: new Date(), "paymentResult.razorpayPaymentId": payment.id, "paymentResult.status": "captured"
  } });
  if (updated.modifiedCount === 1) return true;
  return Boolean(await Order.exists({ _id: order._id, isPaid: true, "paymentResult.razorpayPaymentId": payment.id }));
}
export async function verifyCheckout(req, res) {
  const order = await ownedOrder(req, res);
  if (!order) return;
  const { razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const stored = order.paymentResult?.razorpayOrderId;
  if (!stored || typeof paymentId !== "string" || req.body.razorpay_order_id !== stored ||
      !signatureMatches(stored + "|" + paymentId, signature, process.env.RAZORPAY_KEY_SECRET)) {
    return res.status(400).json({ message: "Payment verification failed." });
  }
  const paid = await confirmCapture(order, await gateway().payments.fetch(paymentId));
  return res.status(paid ? 200 : 202).json({ paid });
}
export async function reconcile(req, res) {
  const order = await ownedOrder(req, res);
  if (!order) return;
  if (order.isPaid || !order.paymentResult?.razorpayOrderId) return res.json({ paid: order.isPaid });
  const result = await gateway().orders.fetchPayments(order.paymentResult.razorpayOrderId);
  const captured = result.items.find(p => matchesCapturedPayment(order, p));
  res.json({ paid: captured ? await confirmCapture(order, captured) : false });
}

export async function receiveWebhook(req, res) {
  if (!Buffer.isBuffer(req.body) || !signatureMatches(req.body, req.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return res.status(400).json({ message: "Invalid webhook signature." });
  }
  let event;
  try { event = JSON.parse(req.body.toString()); } catch { return res.sendStatus(400); }
  const payment = event.payload?.payment?.entity;
  if (event.event === "payment.captured" && payment?.order_id) {
    const order = await Order.findOne({ paymentMethod: "RazorpayTest", "paymentResult.razorpayOrderId": payment.order_id });
    if (order && !await confirmCapture(order, payment)) return res.sendStatus(409);
  }
  if (["refund.created", "refund.processed", "refund.failed"].includes(event.event)) {
    const paymentId = event.payload?.refund?.entity?.payment_id;
    if (!paymentId) return res.sendStatus(400);
    const order = await Order.findOne({ paymentMethod: "RazorpayTest", "paymentResult.razorpayPaymentId": paymentId });
    if (order) {
      const client = gateway();
      const refunds = [];
      for (let skip = 0; ; skip += 100) {
        const page = await client.payments.fetchMultipleRefund(paymentId, { count: 100, skip });
        refunds.push(...page.items);
        if (page.items.length < 100) break;
      }
      const amount = refunds.filter(r => r.status === "processed").reduce((sum, r) => sum + r.amount, 0);
      const status = amount >= Math.round(order.totalPrice * 100) ? "Refunded" :
        refunds.some(r => r.status === "pending") ? "Refund pending" : amount ? "Partially refunded" : "Refund failed";
      await Order.updateOne({ _id: order._id, $or: [{ "paymentResult.refundedAmount": null }, { "paymentResult.refundedAmount": { $lte: amount } }] },
        { $set: { "paymentResult.refundedAmount": amount, "paymentResult.refundStatus": status } });
    }
  }
  res.sendStatus(200);
}
