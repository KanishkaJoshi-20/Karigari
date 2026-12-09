import mongoose from "mongoose";
import Order from "../models/order.js";
import Product from "../models/product.js";
import User from "../models/user.js";
import asyncHandler from "../middleware/asyncHandler.js";
import sendEmail from "../utils/sendEmail.js";
import orderConfirmationTemplate from "../utils/emailTemplates.js";

const FLAT_SHIPPING_RATE = 50;
const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

const isReplicaSetUnsupportedError = (err) =>
  err?.code === 20 ||
  err?.codeName === "IllegalOperation" ||
  String(err?.message || "").toLowerCase().includes("replica set");

export const addOrderItems = asyncHandler(async (req, res, next) => {
  const { orderItems, shippingAddress, paymentMethod } = req.body;
  const rawIdempotencyKey = req.get("Idempotency-Key") || req.body.idempotencyKey;
  const idempotencyKey =
    typeof rawIdempotencyKey === "string" && rawIdempotencyKey.trim()
      ? rawIdempotencyKey.trim()
      : undefined;

  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    res.status(400);
    throw new Error("No order items provided");
  }

  if (
    !String(shippingAddress?.address || "").trim() ||
    !String(shippingAddress?.city || "").trim() ||
    !String(shippingAddress?.postalCode || "").trim() ||
    !String(shippingAddress?.country || "").trim()
  ) {
    res.status(400);
    throw new Error("Incomplete shipping address");
  }

  if (!String(paymentMethod || "").trim()) {
    res.status(400);
    throw new Error("Payment method is required");
  }

  if (idempotencyKey) {
    const existingOrder = await Order.findOne({
      user: req.user._id,
      idempotencyKey,
    });
    if (existingOrder) {
      return res.status(409).json({
        message: "Duplicate order submission detected",
        order: existingOrder,
      });
    }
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
    if (!Number.isInteger(qty) || qty < 1) {
      res.status(400);
      throw new Error("Order item quantity must be a positive integer");
    }

    const productIdStr = String(rawProductId);
    qtyByProductId.set(productIdStr, (qtyByProductId.get(productIdStr) || 0) + qty);
  }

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
    itemsSubtotal = round2(itemsSubtotal + unitPrice * qty);

    authoritativeOrderItems.push({
      name: dbProduct.name,
      qty,
      image: dbProduct.image,
      price: unitPrice,
      product: dbProduct._id,
    });
  }

  const shippingPrice = FLAT_SHIPPING_RATE;
  const totalPrice = round2(itemsSubtotal + shippingPrice);

  const orderPayload = {
    user: req.user._id,
    orderItems: authoritativeOrderItems,
    shippingAddress: {
      address: String(shippingAddress.address).trim(),
      city: String(shippingAddress.city).trim(),
      postalCode: String(shippingAddress.postalCode).trim(),
      country: String(shippingAddress.country).trim(),
    },
    paymentMethod: String(paymentMethod).trim(),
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
          { new: true, session }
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
    if (isReplicaSetUnsupportedError(err)) {
      // Fallback for standalone MongoDB instances without replica set support
      const deducted = [];
      try {
        for (const [productId, qty] of qtyByProductId.entries()) {
          const updatedProduct = await Product.findOneAndUpdate(
            { _id: productId, countInStock: { $gte: qty } },
            { $inc: { countInStock: -qty } },
            { new: true }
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
          res.status(409);
          throw new Error("Duplicate order submission detected");
        }
        if (fallbackErr?.statusCode) {
          res.status(fallbackErr.statusCode);
        }
        throw fallbackErr;
      }
    } else {
      if (err?.code === 11000 && idempotencyKey) {
        res.status(409);
        throw new Error("Duplicate order submission detected");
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

  // 🔥 Fire-and-forget: send confirmation email AFTER response
  // This does NOT block the API response or affect it even if it fails
  if (process.env.NODE_ENV !== "test") {
    sendOrderConfirmationEmail(order, req.user).catch((err) => {
      console.error("[Email] Order confirmation failed:", err.message);
    });
  }
});

/**
 * Sends an order confirmation email to the customer.
 * Fetches full user details (name + email) from the DB.
 * This is intentionally NOT awaited in the route handler.
 *
 * @param {Object} order   - Saved Mongoose order document
 * @param {Object} reqUser - Minimal user object from req.user (has _id)
 */
async function sendOrderConfirmationEmail(order, reqUser) {
  // req.user may not have email populated — fetch from DB to be safe
  const user = await User.findById(reqUser._id).select("name email").lean();

  if (!user?.email) {
    console.warn("[Email] User email not found, skipping confirmation.");
    return;
  }

  const html = orderConfirmationTemplate({
    customerName: user.name,
    orderId: order._id,
    orderItems: order.orderItems,
    itemsPrice: order.itemsPrice,
    shippingPrice: order.shippingPrice,
    totalPrice: order.totalPrice,
    shippingAddress: order.shippingAddress,
    paymentMethod: order.paymentMethod,
  });

  await sendEmail({
    to: user.email,
    subject: `Order Confirmed ✅ — Karigari #${String(order._id).slice(-8).toUpperCase()}`,
    html,
  });
}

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
