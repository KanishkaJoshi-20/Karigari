import { createHash } from "node:crypto";
import "./env.js";
import { validImageUrl } from "../utils/imageUrl.js";

// Only server-defined parameters are signed. Uploaded filenames are never used as paths.
export async function uploadProductImage(file, transport = fetch) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  const stagingMismatch = process.env.APP_ENV === "staging" && (
    process.env.STAGING_CLOUDINARY_UPLOADS !== "enabled" ||
    cloud !== process.env.STAGING_CLOUDINARY_CLOUD_NAME || cloud === "dqovv3j9x"
  );
  if (!cloud || !key || !secret || stagingMismatch) {
    const err = new Error("Image storage is not configured.");
    err.statusCode = 503;
    throw err;
  }
  const environment = process.env.APP_ENV;
  const folder = environment === "production" ? "karigari-products"
    : environment === "staging" ? "karigari-staging/products" : "karigari-development/products";
  const parameters = { allowed_formats: "jpg,jpeg,png,webp,gif", folder, overwrite: "false",
    timestamp: String(Math.floor(Date.now() / 1000)), transformation: "c_limit,h_1000,w_1000" };
  const body = new FormData();
  const signed = Object.keys(parameters).sort().map(name => name + "=" + parameters[name]).join("&");
  const signature = createHash("sha256").update(signed + secret).digest("hex");
  for (const [name, value] of Object.entries(parameters)) body.append(name, value);
  body.append("api_key", key);
  body.append("signature", signature);
  body.append("file", new Blob([file.buffer], { type: file.mimetype }), "product-image");
  const response = await transport(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`,
    { method: "POST", body, signal: AbortSignal.timeout(30000), redirect: "error" });
  if (!response.ok) throw new Error("Image storage rejected the upload");
  const data = await response.json();
  if (data.resource_type !== "image" || !["jpg", "jpeg", "png", "webp", "gif"].includes(data.format) ||
      !validImageUrl(data.secure_url, cloud)) {
    throw new Error("Image storage returned an invalid image");
  }
  return data.secure_url;
}
