import crypto from "node:crypto";
import { productionTarget } from "../config/targets.js";
import Razorpay from "razorpay";

export function sandboxPaymentsEnabled(env = process.env) {
  return ["development", "staging", "test"].includes(env.APP_ENV) &&
    env.PAYMENTS_MODE === "test" && /^rzp_test_[A-Za-z0-9]+$/.test(env.RAZORPAY_KEY_ID) &&
    Boolean(env.RAZORPAY_KEY_SECRET?.trim() && env.RAZORPAY_WEBHOOK_SECRET?.trim() &&
      env.RAZORPAY_KEY_SECRET !== env.RAZORPAY_WEBHOOK_SECRET);
}
// Select the method on the server. A key change alone must never activate sales.
export function activePaymentMethod(env = process.env) {
  if (sandboxPaymentsEnabled(env)) return "RazorpayTest";
  if (env.NODE_ENV === "production" && env.APP_ENV === "production" && productionTarget(env) &&
      env.PAYMENTS_MODE === "live" && env.ENABLE_LIVE_PAYMENTS === "true" &&
      /^rzp_live_[A-Za-z0-9]+$/.test(env.RAZORPAY_KEY_ID) && env.RAZORPAY_KEY_SECRET?.trim() &&
      env.RAZORPAY_WEBHOOK_SECRET?.trim() && env.RAZORPAY_WEBHOOK_SECRET !== env.RAZORPAY_KEY_SECRET) return "Razorpay";
  return null;
}

// A reversible checkout hold must leave callbacks and reconciliation available.
export function checkoutMethod(env = process.env) {
  return env.CHECKOUT_PAUSED === "true" ? null : activePaymentMethod(env);
}

export function gateway() {
  if (!activePaymentMethod()) throw new Error("Online payments unavailable");
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
}
export function signatureMatches(message, signature, secret) {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha256", secret).update(message).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
export function matchesCapturedPayment(order, payment) {
  return Boolean(payment?.id && ["RazorpayTest", "Razorpay"].includes(order.paymentMethod) && order.paymentResult?.razorpayOrderId &&
    payment.order_id === order.paymentResult.razorpayOrderId && payment.status === "captured" &&
    payment.currency === "INR" && payment.amount === Math.round(order.totalPrice * 100));
}
