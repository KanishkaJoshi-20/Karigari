import Order from "../models/order.js";

// Include counts only. Customer and gateway identifiers stay out of health responses.
export async function orderAlerts(now = Date.now()) {
  const overdue = new Date(now - 5 * 60000);
  const [count, refunds, mail, reservations, payments] = await Promise.all([
    Order.countDocuments({ adminUnread: true }),
    Order.countDocuments({ isPaid:true, $or: [
      { fulfillmentStatus:"Cancelled", "paymentResult.refundStatus": { $ne:"Refunded" } },
      { "paymentResult.refundStatus": { $in:["Refund pending","Refund failed"] } }
    ] }),
    Order.countDocuments({ notifications:{ $elemMatch:{ $or:[
      { status:"needs review" }, { status:{ $in:["pending","sending"] }, dueAt:{ $lte:overdue } }
    ] } } }),
    Order.countDocuments({ isPaid:false, fulfillmentStatus:{ $ne:"Cancelled" }, reservationExpiresAt:{ $lte:overdue } }),
    Order.countDocuments({ isPaid:false, fulfillmentStatus:{ $ne:"Cancelled" },
      "paymentResult.creationStartedAt":{ $lte:overdue }, "paymentResult.razorpayOrderId":null })
  ]);
  return { count, attention:{ refunds, mail, reservations, payments } };
}
