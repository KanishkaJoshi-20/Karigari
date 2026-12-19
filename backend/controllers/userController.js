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
  },
  token,
});

export const registerUser = asyncHandler(async (req, res, next) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Please provide name, email, and password");
  }

  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error("User already exists");
  }

  const phone = typeof req.body.contactNumber === "string" ? req.body.contactNumber.trim() : "";
  const user = await User.create({ name, email, password, phone, isAdmin: false });

  res.status(201).json(userResponse(user, generateToken(user._id, user.tokenVersion)));
});

export const loginUser = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error("Invalid email or password");
  }

  res.json(userResponse(user, generateToken(user._id, user.tokenVersion)));
});

export const getUserProfile = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id).select("-password");
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  res.json(user);
});

export const updateUserProfile = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  // Update basic fields
  user.name = req.body.name || user.name;
  if ((req.body.email && req.body.email !== user.email) || req.body.password) {
    if (!req.body.currentPassword || !await user.matchPassword(req.body.currentPassword)) {
      res.status(403);
      throw new Error("Confirm the current password to change account credentials.");
    }
    user.email = req.body.email || user.email;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.resetHash = undefined;
    user.resetExpiry = undefined;
  }

  if (req.body.password) {
    user.password = req.body.password;
  }

  // Update address fields
  if (req.body.phone !== undefined) user.phone = req.body.phone;
  if (req.body.address !== undefined) user.address = req.body.address;
  if (req.body.city !== undefined) user.city = req.body.city;
  if (req.body.state !== undefined) user.state = req.body.state;
  if (req.body.postalCode !== undefined) user.postalCode = req.body.postalCode;
  if (req.body.country !== undefined) user.country = req.body.country;

  const updatedUser = await user.save();

  res.json(userResponse(updatedUser, generateToken(updatedUser._id, updatedUser.tokenVersion)));
});
