import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { addOrderItems, getOrderById, getMyOrders } from "../controllers/orderController.js";

import { sandboxPaymentsEnabled } from "../services/razorpayServices.js";
const router = express.Router();

router.get("/options", protect, (_req, res) => res.json({ sandboxPayments: sandboxPaymentsEnabled() }));
router.post("/", protect, addOrderItems);
router.get("/myorders", protect, getMyOrders);
router.get("/:id", protect, getOrderById);

export default router;
