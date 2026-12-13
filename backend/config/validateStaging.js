// Fail before connecting to MongoDB or starting background workers.
export function validateStaging(env) {
  const stagingHost = env.RENDER_EXTERNAL_HOSTNAME === "karigari-api-staging.onrender.com";
  if (stagingHost && env.APP_ENV !== "staging") throw new Error("Set APP_ENV=staging on the staging API.");
  if (env.APP_ENV !== "staging") return;
  if (env.GOOGLE_CLIENT_ID || env.GOOGLE_CLIENT_SECRET) {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET ||
        env.GOOGLE_CALLBACK_URL !== "https://karigari-api-staging.onrender.com/api/auth/google/callback" ||
        env.FRONTEND_URL !== "https://karigari-staging.onrender.com") {
      throw new Error("Google sign-in needs a complete staging client and the staging redirect URLs.");
    }
  }
  const uri = env.MONGO_URI || "";
  const db = uri.split("?")[0].split("/").at(-1);
  if (!/^mongodb(?:\+srv)?:\/\//.test(uri) || db !== "karigari_staging") {
    throw new Error("Staging requires the isolated karigari_staging database.");
  }
  if (env.PAYMENTS_MODE && !["test", "disabled", "off"].includes(env.PAYMENTS_MODE)) {
    throw new Error("Staging accepts only Test Mode or disabled payments.");
  }
  if (env.RAZORPAY_KEY_ID && !env.RAZORPAY_KEY_ID.startsWith("rzp_test_")) {
    throw new Error("Remove non-test Razorpay credentials from staging.");
  }
  if (env.ORDER_EMAIL_MODE && !["off", "sink", "test-inbox"].includes(env.ORDER_EMAIL_MODE)) {
    throw new Error("Staging mail must use off, sink or test-inbox.");
  }
  if (env.ORDER_EMAIL_MODE === "test-inbox" && !env.MAIL_TEST_INBOX?.trim()) {
    throw new Error("Set MAIL_TEST_INBOX before enabling staging email.");
  }
}
