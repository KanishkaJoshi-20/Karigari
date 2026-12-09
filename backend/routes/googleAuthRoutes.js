import express from "express";
import passport from "passport";
import {
  googleAuthCallback,
  exchangeGoogleAuthCode,
} from "../controllers/googleAuthController.js";

const router = express.Router();

router.use("/google", (_req, res, next) => process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? next() : res.status(503).send("Google sign-in is currently unavailable."));

// Initiate Google OAuth login
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"], // Ensure email scope is here
    accessType: "offline",
    prompt: "consent", // Force consent screen to appear
  })
);

// Google OAuth callback
router.get("/google/callback", (req, res, next) => {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  passport.authenticate(
    "google",
    { session: false },
    (err, user) => {
      if (err || !user) {
        const errorMsg = encodeURIComponent(
          err?.message || "authentication_failed"
        );
        return res.redirect(`${frontendUrl}/login?error=${errorMsg}`);
      }
      req.user = user;
      return googleAuthCallback(req, res, next);
    }
  )(req, res, next);
});

// Exchange short-lived single-use code for JWT & full user object
router.post("/google/exchange", exchangeGoogleAuthCode);

export default router;