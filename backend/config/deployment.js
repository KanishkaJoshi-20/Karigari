import { validateStaging } from "./validateStaging.js";
import { activePaymentMethod } from "../services/razorpayServices.js";
import { productionTarget, stagingApi, stagingShop, publicOrigin } from "./targets.js";

export function validateDeployment(env) {
  validateStaging(env);
  const staging = env.APP_ENV === "staging";
  const production = env.APP_ENV === "production";
  if (!staging && !production) {
    if (env.RENDER_EXTERNAL_HOSTNAME || env.NODE_ENV === "production" || env.ENABLE_LIVE_PAYMENTS === "true" ||
        env.PAYMENTS_MODE === "live" || env.ORDER_EMAIL_MODE === "deliver") {
      throw new Error("Use a valid environment identity. Live settings are forbidden locally.");
    }
    return;
  }
  if (env.NODE_ENV !== "production") throw new Error("Hosted APIs require production runtime protections.");
  if ([env.JWT_SECRET, env.SESSION_SECRET].some(v => !v || v.trim().length < 32) ||
      env.JWT_SECRET === env.SESSION_SECRET) throw new Error("Use distinct random JWT and session secrets of at least 32 characters.");
  if (env.CHECKOUT_PAUSED && !["true","false"].includes(env.CHECKOUT_PAUSED)) throw new Error("Invalid checkout hold.");
  if (staging) {
    if (env.FRONTEND_URL !== stagingShop || (env.RENDER_EXTERNAL_HOSTNAME &&
        env.RENDER_EXTERNAL_HOSTNAME !== new URL(stagingApi).hostname)) throw new Error("Staging origin mismatch.");
    const hasKeys = env.CLOUDINARY_API_KEY || env.CLOUDINARY_API_SECRET;
    if (hasKeys && !(env.STAGING_CLOUDINARY_UPLOADS === "enabled" && env.CLOUDINARY_API_KEY &&
        env.CLOUDINARY_API_SECRET && env.CLOUDINARY_CLOUD_NAME &&
        env.CLOUDINARY_CLOUD_NAME === env.STAGING_CLOUDINARY_CLOUD_NAME &&
        env.CLOUDINARY_CLOUD_NAME.toLowerCase() !== "dqovv3j9x")) {
      throw new Error("Remove Cloudinary write credentials until staging storage is isolated.");
    }
  }
  if (production) {
    if (!productionTarget(env)) throw new Error("Check the approved database name and production storefront origin.");
    if (env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") || env.PAYMENTS_MODE === "test" ||
        env.ORDER_EMAIL_MODE === "test-inbox" || env.MAIL_TEST_INBOX) throw new Error("Test settings are forbidden in production.");
    if ((env.ENABLE_LIVE_PAYMENTS === "true") !== (env.PAYMENTS_MODE === "live")) throw new Error("Inconsistent activation flags.");
    if (env.GOOGLE_CLIENT_ID || env.GOOGLE_CLIENT_SECRET || env.GOOGLE_CALLBACK_URL) {
      const origin = env.GOOGLE_CALLBACK_URL?.split("/api/auth/google/callback")[0];
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !publicOrigin(origin) ||
          env.GOOGLE_CALLBACK_URL !== origin + "/api/auth/google/callback") throw new Error("Incomplete production OAuth settings.");
    }
  }
  if (env.PAYMENTS_MODE && !["off","disabled"].includes(env.PAYMENTS_MODE) && !activePaymentMethod(env)) {
    throw new Error("Payment mode and credentials do not match this deployment.");
  }
  if (!["off", "sink", "test-inbox", "deliver"].includes(env.ORDER_EMAIL_MODE || "off")) throw new Error("Invalid mail mode.");
  if (["test-inbox","deliver"].includes(env.ORDER_EMAIL_MODE)) {
    const destination = staging ? env.MAIL_TEST_INBOX : env.ORDER_ALERT_EMAIL;
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !/^[^\s,;@]+@[^\s,;@]+\.[^\s,;@]+$/.test(destination || "")) {
      throw new Error("Mail delivery requires credentials, a sender and one valid destination.");
    }
  }
}
