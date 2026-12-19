export const SHIPPING_FEE = 70;
export const FREE_SHIPPING_THRESHOLD = 999;

export const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

/**
 * Pan-India shipping policy (including Indore):
 * Flat ₹70 for orders below ₹999; free for orders of ₹999 and above.
 */
export function calculateShippingPrice(itemsSubtotal) {
  return round2(itemsSubtotal) >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

export function isServiceableIndiaAddress(shippingAddress) {
  const country = String(shippingAddress?.country || "").trim().toLowerCase();
  return country === "india" || country === "in";
}
