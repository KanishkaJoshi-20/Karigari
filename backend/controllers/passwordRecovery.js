import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/user.js";
import sendEmail from "../utils/sendEmail.js";

const digest = value => createHash("sha256").update(value).digest("hex");
export async function requestRecovery(req, res) {
  const deliveryEnabled = (process.env.APP_ENV === "production" && process.env.ORDER_EMAIL_MODE === "deliver") ||
    (process.env.APP_ENV === "staging" && process.env.ORDER_EMAIL_MODE === "test-inbox" && process.env.MAIL_TEST_INBOX);
  if (process.env.NODE_ENV === "test" || !deliveryEnabled ||
      !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.FRONTEND_URL?.startsWith("https://")) {
    return res.status(503).json({ message: "Email recovery is unavailable. Contact the shop for help." });
  }
  res.status(202).json({ message: "If an eligible account exists, its email address will receive a reset link." });
  try {
    const token = randomBytes(32).toString("hex");
    const user = await User.findOneAndUpdate({ email: req.body.email, password: { $type: "string" },
      $or: [{ resetExpiry: null }, { resetExpiry: { $lt: new Date(Date.now() + 14 * 60000) } }] },
      { $set: { resetHash: digest(token), resetExpiry: new Date(Date.now() + 15 * 60000) } }, { returnDocument: "after" });
    if (!user) return;
    const url = new URL("/recover", process.env.FRONTEND_URL);
    url.hash = token;
    await sendEmail({ to: user.email, subject: "Reset your Karigari password",
      html: `<p>Use this link within 15 minutes to choose a new password.</p><p><a href="${url.href}">Reset password</a></p>` });
  } catch { console.error("Account recovery delivery failed"); }
}
export async function finishRecovery(req, res) {
  const { token, password } = req.body;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) || typeof password !== "string" ||
    password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: "Check the recovery link and enter a password between 8 and 72 bytes." });
  }
  const filter = { resetHash: digest(token), resetExpiry: { $gt: new Date() } };
  if (!await User.exists(filter)) return res.status(400).json({ message: "This reset link is invalid or expired." });
  const hash = await bcrypt.hash(password, 10);
  const result = await User.updateOne({ ...filter, resetExpiry: { $gt: new Date() } }, {
    $set: { password: hash }, $inc: { tokenVersion: 1 }, $unset: { resetHash: 1, resetExpiry: 1 }
  });
  if (!result.modifiedCount) return res.status(400).json({ message: "This reset link is invalid or expired." });
  res.json({ message: "Password updated. Sign in with your new password." });
}
