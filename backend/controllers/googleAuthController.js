import crypto from "crypto";
import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";
import asyncHandler from "../middleware/asyncHandler.js";

const userResponse = (user, token) => ({
  user: {
    _id: user._id,
    name: user.name,
    email: user.email,
    isAdmin: user.isAdmin,
    phone: user.phone || "",
    address: user.address || "",
    city: user.city || "",
    state: user.state || "",
    postalCode: user.postalCode || "",
    country: user.country || "",
    profilePicture: user.profilePicture || "",
  },
  token,
});

export const googleAuthCallback = async (req, res, next) => {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  try {
    if (!req.user) {
      throw new Error("User not authenticated from Google");
    }

    const { _id, email } = req.user;

    if (!email) {
      throw new Error(
        "Email not available. Please check your Google Account privacy settings and ensure email sharing is enabled."
      );
    }

    // Issue a short-lived, single-use opaque code instead of placing the JWT in URL query params
    const code = crypto.randomBytes(32).toString("hex");
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");

    await User.findByIdAndUpdate(_id, {
      oauthCodeHash: codeHash,
      oauthCodeExpiresAt: new Date(Date.now() + 60 * 1000),
    });

    res.redirect(`${frontendUrl}/auth-success?code=${encodeURIComponent(code)}`);
  } catch (error) {
    console.error("Google auth callback error:", error);
    const encodedError = encodeURIComponent(error.message);
    res.redirect(`${frontendUrl}/login?error=${encodedError}`);
  }
};

export const exchangeGoogleAuthCode = asyncHandler(async (req, res, next) => {
  const { code } = req.body;

  if (typeof code !== "string" || !code.trim()) {
    res.status(400);
    throw new Error("Authentication code is required");
  }

  const codeHash = crypto
    .createHash("sha256")
    .update(code.trim())
    .digest("hex");

  const user = await User.findOneAndUpdate(
    {
      oauthCodeHash: codeHash,
      oauthCodeExpiresAt: { $gt: new Date() },
    },
    {
      $unset: { oauthCodeHash: 1, oauthCodeExpiresAt: 1 },
    },
    { new: true }
  ).select("-password");

  if (!user) {
    res.status(401);
    throw new Error("Invalid or expired authentication code");
  }

  res.json(userResponse(user, generateToken(user._id, user.tokenVersion)));
});

export const getUserFromGoogle = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authenticated");
  }

  res.json(userResponse(req.user, generateToken(req.user._id, req.user.tokenVersion)));
});