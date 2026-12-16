import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";
import { createGatewayOrder, verifyCheckout, recordFailedPayment, reconcile, requirePayments } from "../controllers/paymentController.js";

const router = express.Router();
router.use(protect, requirePayments);
router.post("/create-order", asyncHandler(createGatewayOrder));
router.post("/verify-payment", asyncHandler(verifyCheckout));
// Express supplies next as argument three, which the controller reserves for a test client.
router.post("/failed", asyncHandler((req, res) => recordFailedPayment(req, res)));
router.post("/reconcile", asyncHandler(reconcile));
export default router;
