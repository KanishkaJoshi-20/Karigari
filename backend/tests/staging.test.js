import assert from "node:assert/strict";
import test from "node:test";
import { validateStaging } from "../config/validateStaging.js";

const staging = { APP_ENV:"staging", MONGO_URI:"mongodb+srv://test.invalid/karigari_staging?retryWrites=true",
  PAYMENTS_MODE:"test", RAZORPAY_KEY_ID:"rzp_test_fixture", ORDER_EMAIL_MODE:"sink" };
test("isolated staging accepts test payments and simulated or redirected email", () => {
  validateStaging(staging);
  validateStaging({...staging, ORDER_EMAIL_MODE:"test-inbox", MAIL_TEST_INBOX:"qa@example.invalid"});
});
test("staging refuses unsafe configuration before opening a connection", () => {
  for (const bad of [{MONGO_URI:"mongodb://test.invalid/store"}, {PAYMENTS_MODE:"live"},
    {RAZORPAY_KEY_ID:"rzp_live_fixture"}, {ORDER_EMAIL_MODE:"deliver"}, {ORDER_EMAIL_MODE:"test-inbox"},
    {APP_ENV:"production", RENDER_EXTERNAL_HOSTNAME:"karigari-api-staging.onrender.com"}]) {
    assert.throws(() => validateStaging({...staging,...bad}));
  }
});
