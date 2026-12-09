import multer from "multer";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
export function hasImageSignature({ buffer, mimetype }) {
  if (!buffer || buffer.length < 12) return false;
  switch (mimetype) {
    case "image/png": return buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    case "image/jpeg": return buffer.subarray(0, 3).toString("hex") === "ffd8ff";
    case "image/gif": return ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6));
    case "image/webp": return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
    default: return false;
  }
}
export default multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter(_req, file, callback) {
    if (!imageTypes.has(file.mimetype)) return callback(new Error("Choose a JPEG, PNG, WebP or GIF image."));
    callback(null, true);
  }
});
