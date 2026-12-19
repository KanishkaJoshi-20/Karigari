export function shipmentDetails({ courier, trackingNumber, trackingUrl = "" }) {
  if (![courier, trackingNumber].every(v => typeof v === "string" && v.trim() && v.length <= 120)) return null;
  if (typeof trackingUrl !== "string" || trackingUrl.length > 1024) return null;
  const shipment = { courier: courier.trim(), trackingNumber: trackingNumber.trim() };
  if (trackingUrl.trim()) {
    try {
      const link = new URL(trackingUrl);
      if (link.protocol !== "https:" || link.username || link.password) return null;
      shipment.trackingUrl = link.href;
    } catch { return null; }
  }
  return shipment;
}
