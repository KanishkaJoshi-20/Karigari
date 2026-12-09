import crypto from "node:crypto";
import Razorpay from "razorpay";

export function sandboxPaymentsEnabled(env = process.env) {
  return ["development", "staging", "test"].includes(env.APP_ENV) &&
    env.PAYMENTS_MODE === "test" && env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") === true &&
    Boolean(env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);
}
export function gateway() {
  if (!sandboxPaymentsEnabled()) throw new Error("Sandbox payments unavailable");
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
}
export function signatureMatches(message, signature, secret) {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha256", secret).update(message).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
export function matchesCapturedPayment(order, payment) {
  return Boolean(payment?.id && order.paymentMethod === "RazorpayTest" && order.paymentResult?.razorpayOrderId &&
    payment.order_id === order.paymentResult.razorpayOrderId && payment.status === "captured" &&
    payment.currency === "INR" && payment.amount === Math.round(order.totalPrice * 100));
}
