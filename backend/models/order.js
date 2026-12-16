import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    qty: { type: Number, required: true },
    image: { type: String, required: true },
    price: { type: Number, required: true },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "Product",
    },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    recipientName: String,
    phone: String,
    state: String,
    address: { type: String, required: true },
    city: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },
    orderItems: {
      type: [orderItemSchema],
      required: true,
      validate: [(items) => items.length > 0, "Order items cannot be empty"],
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },
    paymentMethod: {
      type: String,
      required: true,
    },
    itemsPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    shippingPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    isPaid: {
      type: Boolean,
      required: true,
      default: false,
    },
    paidAt: {
      type: Date,
    },
    paymentResult: {
      creationStartedAt: Date,
      refundedAmount: Number,
      refundStatus: String,
      razorpayOrderId: { type: String },
      razorpayPaymentId: { type: String },
      status: { type: String },
      failureReason: String,
      lastEvent: String,
    },
    reservationExpiresAt: Date,
    cancelledAt: Date,
    fulfillmentStatus: { type: String, enum: ["Placed", "Confirmed", "Processing", "Ready to ship", "Shipped", "Delivered", "Cancelled"] },
    cancellationReason: String,
    shipment: { courier: String, trackingNumber: String, trackingUrl: String },
    statusHistory: [{ _id: false, stage: String, at: Date }],
    adminUnread: Boolean,
    notifications: [{
      kind: String, status: String, recipient: String, stage: String, dueAt: Date,
      attempts: { type: Number, default: 0 }, lease: String, firstAttemptAt: Date
    }],
    giftNote: String,
    checkoutFingerprint: String,
    isDelivered: {
      type: Boolean,
      required: true,
      default: false,
    },
    deliveredAt: {
      type: Date,
    },
    idempotencyKey: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ adminUnread: 1 }, { partialFilterExpression: { adminUnread: true } });
orderSchema.index({ reservationExpiresAt: 1 }, { sparse: true });
orderSchema.index({ "paymentResult.razorpayOrderId": 1 }, { sparse: true });
orderSchema.index({ "paymentResult.razorpayPaymentId": 1 }, { sparse: true });

orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  }
);

orderSchema.virtual("orderReference").get(function () {
  return "KG-" + BigInt("0x" + this._id.toString()).toString(36).toUpperCase();
});
orderSchema.set("toJSON", { virtuals: true, transform(_doc, value) {
  delete value.checkoutFingerprint;
  delete value.idempotencyKey;
  delete value.notifications;
  delete value.adminUnread;
  return value;
} });

const Order = mongoose.model("Order", orderSchema);

export default Order;
