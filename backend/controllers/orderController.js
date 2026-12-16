import { createHash } from "node:crypto";
import mongoose from "mongoose";
import Order from "../models/order.js";
import { checkoutMethod } from "../services/razorpayServices.js";
import Product from "../models/product.js";
import { orderNotices } from "../services/orderNotifications.js";
import { RESERVATION_TTL_MS, releaseExpiredReservations } from "../services/reservationService.js";
import { calculateShippingPrice, isServiceableIndiaAddress, round2 } from "../utils/shipping.js";
import asyncHandler from "../middleware/asyncHandler.js";

const isReplicaSetUnsupportedError = (err) =>
  err?.code === 20 ||
  err?.codeName === "IllegalOperation" ||
  String(err?.message || "").toLowerCase().includes("replica set");

export const addOrderItems = asyncHandler(async (req, res, next) => {
  const { orderItems, shippingAddress, paymentMethod, giftNote } = req.body || {};
  const rawIdempotencyKey = req.get("Idempotency-Key") || req.body?.idempotencyKey;
  const idempotencyKey =
    typeof rawIdempotencyKey === "string" && rawIdempotencyKey.trim()
      ? rawIdempotencyKey.trim()
      : undefined;

  if (idempotencyKey && idempotencyKey.length > 128) return res.status(400).json({ message: "Invalid checkout reference." });
  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    res.status(400);
    throw new Error("No order items provided");
  }

  if (giftNote !== undefined && (typeof giftNote !== "string" || giftNote.length > 500)) return res.status(400).json({ message: "Gift notes can contain up to 500 characters." });
  const address = {};
  for (const field of ["recipientName", "phone", "address", "city", "state", "postalCode", "country"]) {
    const value = shippingAddress?.[field];
    if (typeof value !== "string" || !value.trim() || value.length > 300) {
      res.status(400);
      throw new Error("Please complete the delivery contact and address.");
    }
    address[field] = value.trim();
  }
  if (!/^[+0-9(). -]+$/.test(address.phone) || !/^\d{7,15}$/.test(address.phone.replace(/\D/g, ""))) {
    res.status(400);
    throw new Error("Enter a valid delivery phone number.");
  }
  if (!isServiceableIndiaAddress(address)) {
    res.status(400);
    throw new Error("We currently deliver across India only.");
  }
  if (!/^[1-9]\d{5}$/.test(address.postalCode)) {
    res.status(400);
    throw new Error("Enter a six-digit Indian PIN code.");
  }
  if (paymentMethod === "COD") {
    res.status(400);
    throw new Error("Cash on Delivery is no longer available. Please pay online using Razorpay.");
  }
  if (!checkoutMethod() || paymentMethod !== checkoutMethod()) {
    res.status(400);
    throw new Error("Online payment via Razorpay is currently unavailable.");
  }

  // Validate and aggregate quantities per product ID
  const qtyByProductId = new Map();
  for (const item of orderItems) {
    const rawProductId = item?.product || item?._id;
    if (!rawProductId || !mongoose.Types.ObjectId.isValid(rawProductId)) {
      res.status(400);
      throw new Error("Invalid product ID in order items");
    }

    const qty = Number(item.qty);
    if (!Number.isSafeInteger(qty) || qty < 1) {
      res.status(400);
      throw new Error("Order item quantity must be a positive integer");
    }

    const productIdStr = String(rawProductId);
    qtyByProductId.set(productIdStr, (qtyByProductId.get(productIdStr) || 0) + qty);
  }

  const fingerprint = createHash("sha256").update(JSON.stringify([
    [...qtyByProductId].sort(([a], [b]) => a.localeCompare(b)), address, paymentMethod, giftNote?.trim() || ""
  ])).digest("hex");
  const replyToRetry = (existing) => {
    if (existing.fulfillmentStatus === "Cancelled") {
      return res.status(409).json({ message: "This checkout attempt expired or was cancelled. Please place a new order." });
    }
    if (existing.checkoutFingerprint === fingerprint) return res.status(200).json(existing);
    return res.status(409).json({ message: "This checkout attempt already belongs to another order." });
  };
  if (idempotencyKey) {
    const existing = await Order.findOne({ user: req.user._id, idempotencyKey });
    if (existing) return replyToRetry(existing);
  }

  await releaseExpiredReservations();

  const productIds = Array.from(qtyByProductId.keys());
  const dbProducts = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  // Verify every product exists and has sufficient stock before deducting
  const authoritativeOrderItems = [];
  let itemsSubtotal = 0;

  for (const [productId, qty] of qtyByProductId.entries()) {
    const dbProduct = productMap.get(productId);
    if (!dbProduct) {
      res.status(404);
      throw new Error("One or more products in your order were not found");
    }

    if (dbProduct.countInStock <= 0) {
      res.status(400);
      throw new Error(`${dbProduct.name} is out of stock`);
    }

    if (dbProduct.countInStock < qty) {
      res.status(400);
      throw new Error(
        `Insufficient stock for ${dbProduct.name}. Only ${dbProduct.countInStock} left`
      );
    }

    const unitPrice = round2(dbProduct.price);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      res.status(409);
      throw new Error("An item has no valid price. Please contact support.");
    }
    itemsSubtotal = round2(itemsSubtotal + unitPrice * qty);

    authoritativeOrderItems.push({
      name: dbProduct.name,
      qty,
      image: dbProduct.image,
      price: unitPrice,
      product: dbProduct._id,
    });
  }

  const shippingPrice = calculateShippingPrice(itemsSubtotal);
  const totalPrice = round2(itemsSubtotal + shippingPrice);

  const orderPayload = {
    user: req.user._id,
    orderItems: authoritativeOrderItems,
    shippingAddress: address,
    giftNote: giftNote?.trim() || undefined,
    checkoutFingerprint: fingerprint,
    notifications: orderNotices(paymentMethod, req.user.email),
    fulfillmentStatus: "Placed",
    statusHistory: [{ stage: "Placed", at: new Date() }],
    paymentMethod,
    paymentResult: { status: "pending" },
    reservationExpiresAt: new Date(Date.now() + RESERVATION_TTL_MS),
    itemsPrice: itemsSubtotal,
    shippingPrice,
    totalPrice,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  };

  let order;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const [productId, qty] of qtyByProductId.entries()) {
        const updatedProduct = await Product.findOneAndUpdate(
          { _id: productId, countInStock: { $gte: qty } },
          { $inc: { countInStock: -qty } },
          { returnDocument: "after", session }
        );

        if (!updatedProduct) {
          const err = new Error(
            `Insufficient stock for ${productMap.get(productId).name}`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      const [createdOrder] = await Order.create([orderPayload], { session });
      order = createdOrder;
    });
  } catch (err) {
    if (isReplicaSetUnsupportedError(err) && process.env.NODE_ENV === "production") {
      res.status(503);
      throw new Error("Checkout requires a transactional database.");
    }
    if (isReplicaSetUnsupportedError(err)) {
      // Fallback for standalone MongoDB instances without replica set support
      const deducted = [];
      try {
        for (const [productId, qty] of qtyByProductId.entries()) {
          const updatedProduct = await Product.findOneAndUpdate(
            { _id: productId, countInStock: { $gte: qty } },
            { $inc: { countInStock: -qty } },
            { returnDocument: "after" }
          );

          if (!updatedProduct) {
            const stockErr = new Error(
              `Insufficient stock for ${productMap.get(productId).name}`
            );
            stockErr.statusCode = 400;
            throw stockErr;
          }
          deducted.push({ productId, qty });
        }

        order = await Order.create(orderPayload);
      } catch (fallbackErr) {
        for (const item of deducted) {
          await Product.updateOne(
            { _id: item.productId },
            { $inc: { countInStock: item.qty } }
          ).catch((rbErr) => console.error("Stock rollback error:", rbErr));
        }

        if (fallbackErr?.code === 11000 && idempotencyKey) {
          const existing = await Order.findOne({ user: req.user._id, idempotencyKey });
          if (existing) return replyToRetry(existing);
        }
        if (fallbackErr?.statusCode) {
          res.status(fallbackErr.statusCode);
        }
        throw fallbackErr;
      }
    } else {
      if (err?.code === 11000 && idempotencyKey) {
        const existing = await Order.findOne({ user: req.user._id, idempotencyKey });
        if (existing) return replyToRetry(existing);
      }
      if (err?.statusCode) {
        res.status(err.statusCode);
      }
      throw err;
    }
  } finally {
    await session.endSession();
  }

  // ✅ Respond immediately — do NOT await email sending
  res.status(201).json(order);
});

export const getOrderById = asyncHandler(async (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(404);
    throw new Error("Order not found");
  }

  const order = await Order.findById(req.params.id).populate("user", "name email");

  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  const orderOwnerId = order.user?._id
    ? order.user._id.toString()
    : order.user?.toString();

  if (!req.user.isAdmin && orderOwnerId !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to view this order");
  }

  res.json(order);
});

export const getMyOrders = asyncHandler(async (req, res, next) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(orders);
});
