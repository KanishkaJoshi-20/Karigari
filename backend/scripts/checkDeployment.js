// Read configuration from the process only. Never connect to any provider.
import { validateDeployment } from "../config/deployment.js";
import { activePaymentMethod, checkoutMethod } from "../services/razorpayServices.js";
const target = process.argv[2];
try {
  if (!["staging","production"].includes(target) || process.env.APP_ENV !== target) {
    throw new Error("Select staging or production and match APP_ENV.");
  }
  validateDeployment(process.env);
  if (target === "staging" && (activePaymentMethod() !== "RazorpayTest" ||
      !["sink","test-inbox"].includes(process.env.ORDER_EMAIL_MODE))) {
    throw new Error("Staging checkout tests require Razorpay TEST and simulated or test-inbox mail.");
  }
  console.log("PASS configuration only", target, "checkout", checkoutMethod() || "closed",
    "mail", process.env.ORDER_EMAIL_MODE || "off", "Google configured", Boolean(process.env.GOOGLE_CLIENT_ID));
} catch (error) {
  console.error("Configuration rejected:", error.message);
  process.exitCode = 1;
}
