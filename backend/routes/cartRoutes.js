import express from "express";
import mongoose from "mongoose";
import Cart from "../models/cart.js";
import Product from "../models/product.js";
import { protect } from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";
import { releaseExpiredReservationsIfDue } from "../services/reservationService.js";

const router = express.Router();

async function loadCleanUserCart(userId) {
  const cartItems = await Cart.find({ user: userId }).populate("product");

  const validItems = [];
  const orphanedIds = [];

  for (const item of cartItems) {
    if (item.product) {
      if (item.product.countInStock > 0 && item.quantity > item.product.countInStock) {
        item.quantity = item.product.countInStock;
        await item.save();
      }
      validItems.push(item);
    } else {
      orphanedIds.push(item._id);
    }
  }

  if (orphanedIds.length > 0) {
    Cart.deleteMany({ _id: { $in: orphanedIds } }).catch(() => {});
  }

  return validItems;
}

router.get("/", protect, asyncHandler(async (req, res) => {
  await releaseExpiredReservationsIfDue().catch(() => 0);
  const validItems = await loadCleanUserCart(req.user._id);
  res.json(validItems);
}));

router.post("/", protect, asyncHandler(async (req, res) => {
  await releaseExpiredReservationsIfDue().catch(() => 0);
  const { productId, quantity = 1 } = req.body;

  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
    res.status(400);
    throw new Error("Valid productId is required");
  }

  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  const qty = Number(quantity);
  if (!Number.isSafeInteger(qty) || qty < 1) {
    res.status(400);
    throw new Error("Quantity must be at least 1");
  }

  let cartItem = await Cart.findOne({ user: req.user._id, product: productId });
  if ((cartItem?.quantity ?? 0) + qty > product.countInStock) {
    res.status(400);
    throw new Error("Requested quantity exceeds available stock");
  }
  if (cartItem) {
    cartItem.quantity += qty;
    cartItem = await cartItem.save();
  } else {
    cartItem = await Cart.create({
      user: req.user._id,
      product: productId,
      quantity: qty,
    });
  }

  const populatedItem = await cartItem.populate("product");
  res.status(201).json(populatedItem);
}));

router.put("/", protect, asyncHandler(async (req, res) => {
  await releaseExpiredReservationsIfDue().catch(() => 0);
  const { productId, quantity } = req.body;

  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
    res.status(400);
    throw new Error("Valid productId is required");
  }

  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  const qty = Number(quantity);
  if (!Number.isSafeInteger(qty) || qty < 1) {
    res.status(400);
    throw new Error("Quantity must be at least 1");
  }
  if (qty > product.countInStock) {
    res.status(400);
    throw new Error("Requested quantity exceeds available stock");
  }

  const cartItem = await Cart.findOneAndUpdate(
    { user: req.user._id, product: productId },
    { $set: { quantity: qty } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  ).populate("product");

  res.json(cartItem);
}));

router.post("/merge", protect, asyncHandler(async (req, res) => {
  await releaseExpiredReservationsIfDue().catch(() => 0);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const requestedByProduct = new Map();

  for (const entry of rawItems.slice(0, 50)) {
    const productId = entry?.productId || entry?.product;
    const qty = Number(entry?.quantity ?? entry?.qty ?? 1);
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) continue;
    if (!Number.isSafeInteger(qty) || qty < 1) continue;
    const idStr = String(productId);
    requestedByProduct.set(idStr, (requestedByProduct.get(idStr) || 0) + qty);
  }

  if (requestedByProduct.size > 0) {
    const products = await Product.find({ _id: { $in: Array.from(requestedByProduct.keys()) } });
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    for (const [productId, guestQty] of requestedByProduct.entries()) {
      const product = productMap.get(productId);
      if (!product || product.countInStock < 1) continue;

      const existing = await Cart.findOne({ user: req.user._id, product: productId });
      const mergedQty = Math.min(product.countInStock, (existing?.quantity ?? 0) + guestQty);
      if (mergedQty < 1) continue;

      if (existing) {
        existing.quantity = mergedQty;
        await existing.save();
      } else {
        await Cart.create({ user: req.user._id, product: productId, quantity: mergedQty });
      }
    }
  }

  const validItems = await loadCleanUserCart(req.user._id);
  res.json(validItems);
}));

router.delete("/", protect, asyncHandler(async (req, res) => {
  await Cart.deleteMany({ user: req.user._id });
  res.json({ message: "Cart cleared" });
}));

router.delete("/product/:productId", protect, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
    res.status(400);
    throw new Error("Invalid productId");
  }
  await Cart.deleteOne({ user: req.user._id, product: req.params.productId });
  res.json({ message: "Cart item removed" });
}));

router.get("/:userId", protect, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.userId)) {
    res.status(400);
    throw new Error("Invalid userId");
  }
  // Users can only read their own cart unless they are admin.
  if (!req.user.isAdmin && req.user._id.toString() !== req.params.userId) {
    res.status(403);
    throw new Error("Not authorized to view this cart");
  }

  const validItems = await loadCleanUserCart(req.params.userId);
  res.json(validItems);
}));

router.delete("/:itemId", protect, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.itemId)) {
    res.status(400);
    throw new Error("Invalid cart item ID");
  }
  const cartItem = await Cart.findById(req.params.itemId);
  if (!cartItem) {
    res.status(404);
    throw new Error("Cart item not found");
  }

  if (!req.user.isAdmin && cartItem.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to delete this item");
  }

  await cartItem.deleteOne();
  res.json({ message: "Cart item removed" });
}));

export default router;
