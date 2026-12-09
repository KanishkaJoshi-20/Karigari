import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";
import { createGatewayOrder, verifyCheckout, reconcile, requireSandbox } from "../controllers/paymentController.js";

const router = express.Router();
router.use(protect, requireSandbox);
router.post("/create-order", asyncHandler(createGatewayOrder));
router.post("/verify-payment", asyncHandler(verifyCheckout));
router.post("/reconcile", asyncHandler(reconcile));
export default router;
