import { randomUUID } from "node:crypto";
import Order from "../models/order.js";
import sendEmail from "../utils/sendEmail.js";
import orderConfirmationTemplate from "../utils/emailTemplates.js";

export function notice(kind, recipient, stage) {
  return { kind, recipient, stage, status: "pending", dueAt: new Date() };
}
export function mailDeliveryActive(env = process.env) {
  return env.NODE_ENV !== "test" && ["sink", "test-inbox", "deliver"].includes(env.ORDER_EMAIL_MODE);
}
export function orderNotices(method, email) {
  // Unpaid online orders never queue confirmation emails before payment capture.
  return method === "COD" ? [notice("customer", email, "Placed"), notice("owner", undefined, "Placed")] : [];
}
export function captureNotices(email, env = process.env) {
  if (!mailDeliveryActive(env)) return [];
  if (!email) return [notice("owner", undefined, "Placed")];
  return [notice("customer", email, "Placed"), notice("owner", undefined, "Placed")];
}
export function statusEmail(ref, stage) {
  const details = {
    Shipped: "Find your courier and tracking number in My Orders.",
    Delivered: "For damaged, defective or incorrect items, contact support within 48 hours with your unboxing video.",
    Cancelled: "Check My Orders for the payment status. Cancellation alone does not confirm a refund.",
    "Refund pending": "Your refund is pending. Approved refunds take 5–7 business days.",
    "Refund failed": "Please contact support with your order reference.",
    "Partially refunded": "Check My Orders for the amount processed.",
    Refunded: "The payment provider has processed the full refund."
  };
  return `<p>Order ${ref} &mdash; ${stage}</p><p>${details[stage] || "View the latest update in My Orders."}</p>`;
}

export async function deliverNextNotice() {
  if (process.env.NODE_ENV === "test" || !["sink", "test-inbox", "deliver"].includes(process.env.ORDER_EMAIL_MODE)) return false;
  const due = { status: { $in: ["pending", "sending"] }, dueAt: { $lte: new Date() } };
  const lease = randomUUID();
  const order = await Order.findOneAndUpdate({ notifications: { $elemMatch: due } }, {
    $set: { "notifications.$.lease": lease, "notifications.$.status": "sending",
      "notifications.$.dueAt": new Date(Date.now() + 120000) },
    $inc: { "notifications.$.attempts": 1 }
  }, { returnDocument: "after" });
  if (!order) return false;
  const item = order.notifications.find(n => n.lease === lease);
  const match = { _id: order._id, notifications: { $elemMatch: { _id: item._id, lease } } };
  try {
    if (item.attempts > 1 && (!item.firstAttemptAt || Date.now() - item.firstAttemptAt.getTime() >= 23 * 3600000)) {
      await Order.updateOne(match, { $set: { "notifications.$.status": "needs review" } });
      return true;
    }
    if (item.attempts === 1) await Order.updateOne(match, { $set: { "notifications.$.firstAttemptAt": new Date() } });
    if (process.env.ORDER_EMAIL_MODE !== "sink") {

      const to = item.kind === "owner" ? (process.env.ORDER_EMAIL_MODE === "test-inbox" ? process.env.MAIL_TEST_INBOX : process.env.ORDER_ALERT_EMAIL) : item.recipient;
      if (!to || !process.env.EMAIL_FROM || !process.env.RESEND_API_KEY) throw new Error("Mail configuration incomplete");
      const ref = order.orderReference;
      const html = item.kind === "owner" ? `<p>Payment received for ${ref}. Check its current status in Admin Orders before packing.</p>` :
        item.stage === "Placed" ? orderConfirmationTemplate({ ...order.toObject(), customerName: order.shippingAddress.recipientName, orderId: ref }) :
        statusEmail(ref, item.stage);
      await sendEmail({ to, subject: `Karigari · ${ref} · ${item.stage}`, html, idempotencyKey: String(item._id) });
    }
    await Order.updateOne(match, { $set: { "notifications.$.status": process.env.ORDER_EMAIL_MODE === "sink" ? "simulated" : "sent" } });
  } catch {
    await Order.updateOne(match, { $set: { "notifications.$.status": item.attempts >= 6 ? "needs review" : "pending",
      "notifications.$.dueAt": new Date(Date.now() + 60000 * 2 ** Math.min(item.attempts, 6)) } });
  }
  return true;
}
export function startNoticeDelivery() {
  if (!["sink", "test-inbox", "deliver"].includes(process.env.ORDER_EMAIL_MODE)) return;
  let busy = false;
  return setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (let count = 0; count < 10; count++) if (!await deliverNextNotice()) break;
    } catch { console.error("Order notification worker could not access its queue"); }
    finally { busy = false; }
  }, 15000).unref();
}
