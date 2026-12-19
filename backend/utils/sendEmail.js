import { Resend } from "resend";

/**
 * Sends an email via Resend HTTP API.
 * Works on all cloud platforms (Render, Vercel, Railway, etc.)
 * because it uses port 443 (HTTPS), never blocked.
 *
 * @param {Object} options
 * @param {string} options.to       - Recipient email address
 * @param {string} options.subject  - Email subject
 * @param {string} options.html     - HTML email body
 */
const sendEmail = async ({ to, subject, html, idempotencyKey }) => {
  const stagingInbox = process.env.APP_ENV === "staging" && process.env.ORDER_EMAIL_MODE === "test-inbox" && process.env.MAIL_TEST_INBOX;
  const approvedLive = process.env.APP_ENV === "production" && process.env.ORDER_EMAIL_MODE === "deliver";
  if (process.env.NODE_ENV === "test" || (!stagingInbox && !approvedLive)) throw new Error("Email transport disabled");
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.EMAIL_FROM || "Karigari by Nisha <onboarding@resend.dev>";

  if (!apiKey) throw new Error("Email transport is not configured");

  const resend = new Resend(apiKey);

  const { error } = await resend.emails.send({
    from: fromAddress,
    to: stagingInbox || to,
    subject,
    html,
  }, idempotencyKey ? { idempotencyKey } : undefined);

  if (error) {
    throw new Error(`Resend error: ${error.message || JSON.stringify(error)}`);
  }

};

export default sendEmail;
