import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  validateRegister,
  validateLogin,
  validateProfileUpdate,
} from "../validators/userValidators.js";
import {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
} from "../controllers/userController.js";

import { body } from "express-validator";
import rateLimit from "express-rate-limit";
import asyncHandler from "../middleware/asyncHandler.js";
import { requestRecovery, finishRecovery } from "../controllers/passwordRecovery.js";
const router = express.Router();

const recoveryLimit = rateLimit({ windowMs: 15 * 60000, max: 6 });
router.post("/recover", recoveryLimit, body("email").isEmail().normalizeEmail(), validate, asyncHandler(requestRecovery));
router.post("/recover/confirm", recoveryLimit, asyncHandler(finishRecovery));
router.post("/register", validateRegister, validate, registerUser);
router.post("/login", validateLogin, validate, loginUser);
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, validateProfileUpdate, validate, updateUserProfile);

export default router;
