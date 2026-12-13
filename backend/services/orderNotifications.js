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
  if (!mailDeliveryActive(env) || !email) return [];
  return [notice("customer", email, "Placed"), notice("owner", undefined, "Placed")];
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

      const to = item.kind === "owner" ? (process.env.ORDER_ALERT_EMAIL || process.env.MAIL_TEST_INBOX) : item.recipient;
      if (!to || !process.env.EMAIL_FROM || !process.env.RESEND_API_KEY) throw new Error("Mail configuration incomplete");
      const ref = order.orderReference;
      const html = item.kind === "owner" ? `<p>Open admin orders to pack ${ref}.</p>` :
        item.stage === "Placed" ? orderConfirmationTemplate({ ...order.toObject(), customerName: order.shippingAddress.recipientName, orderId: ref }) :
        `<p>Order ${ref} is now ${item.stage}. Your order details contain the latest shipping information.</p>`;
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
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (let count = 0; count < 10; count++) if (!await deliverNextNotice()) break;
    } catch { console.error("Order notification worker could not access its queue"); }
    finally { busy = false; }
  }, 15000).unref();
}
