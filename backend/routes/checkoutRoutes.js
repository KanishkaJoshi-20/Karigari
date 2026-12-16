import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { addOrderItems, getOrderById, getMyOrders } from "../controllers/orderController.js";

import { checkoutMethod, activePaymentMethod, sandboxPaymentsEnabled } from "../services/razorpayServices.js";
import { SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from "../utils/shipping.js";
const router = express.Router();

router.get("/options", protect, (_req, res) =>
  res.json({
    sandboxPayments: sandboxPaymentsEnabled(),
    paymentsMode: sandboxPaymentsEnabled() ? "test" : activePaymentMethod() ? "live" : "disabled",
    checkoutPaused: process.env.CHECKOUT_PAUSED === "true",
    paymentMethods: [checkoutMethod()].filter(Boolean),
    shippingFee: SHIPPING_FEE,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  })
);
router.post("/", protect, addOrderItems);
router.get("/myorders", protect, getMyOrders);
router.get("/:id", protect, getOrderById);

export default router;
