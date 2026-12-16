export function paymentOutcome(result) {
  const cancelled = result.cancelled || result.status === "captured_needs_refund";
  if (cancelled || result.refundStatus) {
    const title = cancelled ? "Order cancelled." : "Payment update.";
    const detail = result.refundStatus || (result.paid ? "Check refund status in Order Details." : "No further payment is needed.");
    return { outcome: "closed", reason: title + " " + detail };
  }
  return { outcome: result.paid ? "paid" : "pending" };
}
