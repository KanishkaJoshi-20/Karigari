import express from "express";
import { protect, admin } from "../middleware/authMiddleware.js";
import upload, { hasImageSignature } from "../middleware/upload.js";
import { uploadProductImage } from "../config/cloudinary.js";

const router = express.Router();
router.post("/", protect, admin, upload.single("image"), async (req, res) => {
  if (!req.file || !hasImageSignature(req.file)) return res.status(400).json({ message: "Choose a valid product image." });
  try {
    const image = await uploadProductImage(req.file);
    return res.status(201).json({ image, message: "Image uploaded successfully" });
  } catch (err) {
    const status = err?.statusCode === 503 ? 503 : 502;
    console.error("[Upload] Image upload failed:", err?.message || "unknown error");
    return res.status(status).json({
      message: status === 503 ? "Image storage is not configured." : "Image storage is unavailable. Try again.",
    });
  }
});
router.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(400).json({ message: err.code === "LIMIT_FILE_SIZE" ? "The maximum image size is 5 MB." : "Invalid image upload." });
});
export default router;
