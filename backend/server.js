import "./config/env.js";
import { validateStaging } from "./config/validateStaging.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import passport from "passport";
import { configurePassport } from "./config/passport.js";
import mongoose from "mongoose";
import { startNoticeDelivery } from "./services/orderNotifications.js";
import { startReservationExpiry } from "./services/reservationService.js";
import connectDB from "./config/db.js";
import userRoutes from "./routes/userRoutes.js";
import googleAuthRoutes from "./routes/googleAuthRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import checkoutRoutes from "./routes/checkoutRoutes.js";
import { receiveWebhook, requireSandbox } from "./controllers/paymentController.js";
import asyncHandler from "./middleware/asyncHandler.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import productAdminRoutes from "./routes/productAdminRoutes.js";
import adminOrderRoutes from "./routes/adminOrderRoutes.js";
import sendEmail from "./utils/sendEmail.js";
import { protect, admin } from "./middleware/authMiddleware.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Validate critical environment variables before anything else
const requiredEnvVars = ["JWT_SECRET", "MONGO_URI", "SESSION_SECRET"];
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    throw new Error(`❌ Missing required environment variable: ${envVar}`);
  }
}

validateStaging(process.env);
if (process.env.NODE_ENV !== "test") {
  await connectDB();
}

// Configure Passport
configurePassport();

const app = express();
app.set("trust proxy", 1);

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
);

// ═══════════════════════════════════════════════════════════════════
// SECURITY MIDDLEWARE
// ═══════════════════════════════════════════════════════════════════

// Helmet: Set security HTTP headers with custom CSP to allow external images
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https://res.cloudinary.com", "https://via.placeholder.com", "https://placehold.co", "blob:"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://checkout.razorpay.com"],
        frameSrc: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        connectSrc: ["'self'", "https://karigari-1.onrender.com", "https://api.razorpay.com", "https://lumberjack.razorpay.com"],
      },
    },
  })
);

// Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again later",
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 login attempts per windowMs
  message: "Too many login attempts, please try again later",
  skipSuccessfulRequests: true, // Don't count successful requests
});

// Apply rate limiters
app.use("/api/", apiLimiter);
app.use("/api/users/login", loginLimiter);
app.use("/api/users/register", loginLimiter);
app.use("/api/admin/login", loginLimiter);

app.post("/api/payment/webhook", requireSandbox, express.raw({ type: "application/json", limit: "256kb" }), asyncHandler(receiveWebhook));

// Body size limits
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// ═══════════════════════════════════════════════════════════════════

app.use(passport.initialize());

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: Math.floor(process.uptime()),
  });
});

app.get("/ready", (_req, res) => res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503));

// Routes
app.use("/api/users", userRoutes);
app.use("/api/auth", googleAuthRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", checkoutRoutes);
app.use('/api/payment', paymentRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin/products", productAdminRoutes);
app.use("/api/admin/orders", adminOrderRoutes);

// ─── DEV/ADMIN ONLY: Test Email Route ────────────────────────────────────────
if (process.env.NODE_ENV !== "production") {
  app.get("/api/test-email", protect, admin, async (req, res) => {
    const to = req.query.to || req.user?.email || process.env.ADMIN_EMAIL;
    if (!to) {
      return res.status(400).json({ success: false, message: "Recipient email is required" });
    }
    try {
      await sendEmail({
        to,
        subject: "Karigari — Test Email ✅",
        html: `<p>If you're seeing this, email is working correctly on <strong>${process.env.NODE_ENV}</strong>.</p>`,
      });
      res.json({ success: true, message: `Test email sent to ${to}` });
    } catch (err) {
      console.error("[Email Test] Error:", err.message);
      res.status(500).json({ success: false, message: "Failed to send test email" });
    }
  });
}

const frontendDistDir = path.resolve(__dirname, "../frontend/dist");
const frontendIndexPath = path.join(frontendDistDir, "index.html");

if (process.env.NODE_ENV === "production" && fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistDir));

  // Only handle non-API routes when the co-located frontend build exists.
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(frontendIndexPath);
  });
} else {
  app.get("/", (_req, res) => {
    res.status(200).send("Karigari backend is running");
  });
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
if (process.env.VERCEL !== "1" && process.env.NODE_ENV !== "test") {
  startNoticeDelivery();
  startReservationExpiry();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;