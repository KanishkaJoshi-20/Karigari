import express from "express";
import passport from "passport";
import {
  googleAuthCallback,
  exchangeGoogleAuthCode,
} from "../controllers/googleAuthController.js";

const router = express.Router();

const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
router.get("/options", (_req, res) => res.json({ google: googleEnabled() }));
router.use("/google", (_req, res, next) => googleEnabled() ? next() : res.status(503).send("Google sign-in is currently unavailable."));

// Initiate Google OAuth login
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"], // Ensure email scope is here
    prompt: "select_account",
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
        return res.redirect(frontendUrl + "/login?error=google_signin_failed");
      }
      req.user = user;
      return googleAuthCallback(req, res, next);
    }
  )(req, res, next);
});

// Exchange short-lived single-use code for JWT & full user object
router.post("/google/exchange", exchangeGoogleAuthCode);

export default router;