# Karigari operations and handover guide

**Development candidate · 9 December 2026.** Verification and client acceptance are pending. Nisha has no owner account yet. Shipping charges, the service area, dispatch promises and return/refund terms need her approval.

## For Nisha

### Get access

1. When the developer gives you the **approved staging shop**, use Google sign-in with the account you control. Confirm the intended Google account privately with the developer. A new signup starts as a customer.
2. The developer verifies the specific account and grants the owner role in that environment. Sign in again and open `/admin`. The Google sign-in link on the admin screen takes you through the normal sign-in page.
3. Use unique credentials and enable multifactor authentication on your Google, hosting, database, media, email, domain and Razorpay accounts. Keep recovery codes in your password manager. Share team invitations, never passwords.
4. If email/password recovery is unavailable, use the original sign-in method. Google accounts recover through Google. The app's password reset uses expiring single-use links for password-based accounts when approved email delivery is configured.

### Products and stock

Open **Admin → Products**. Choose Add Product, enter the name, description, selling price, category and number available, upload the actual item photo, and save. Open the customer-facing product and verify the price and image. The upload accepts JPEG, PNG, GIF and WebP up to 5 MB. Set stock to zero to stop selling an item while retaining its record. Deleting a product can complicate reversal of stock on open orders; retire it by setting stock to zero when there are outstanding orders.

Categories currently come from a fixed list. The product template supports one main photo per item. Independent promotions, variant-level inventory and made-to-order lead times require an agreed business rule before they can be offered.

### Pack and ship

1. Open **Admin → Orders** and find the order by its KG reference or buyer name. Expand its row. Confirm the purchased quantities, prices, gift note, recipient name, delivery phone and complete address. For older orders, missing contact information is explicitly labeled. Confirm missing details with the buyer before dispatch.
2. Advance the order through Confirmed, Processing and Ready to ship as work progresses. Pack exactly the quantities shown. The saved details belong to this purchase, so later product edits do not change its packing list.
3. When handing the parcel to a courier, enter its name and tracking number, then mark Shipped. The buyer can open **My Orders → Order Details** for that information. Manual tracking is suitable for the initial workflow; courier booking and live carrier events are separate.
4. Mark Delivered after delivery confirmation. For COD, use **Record cash received** only after checking the cash or courier remittance. This financial action is separate from marking delivery. The dashboard's payments-received figure uses recorded payments less processed gateway refunds.
5. The notification list shows pending, sending, sent, simulated or needs review. Simulated means the test sink performed no external delivery. Check the admin queue even when an email is delayed. For needs review, ask the operator to compare the event with provider activity before retrying; this avoids sending duplicates.

### Cancellations, returns and payments

The owner can cancel an unpaid COD order before dispatch once the business has approved that cancellation. Enter the reason and confirm. The order and inventory changes use a database transaction; repeating the cancellation does not add stock twice. Customers can use the shop contact channel with their reference. Public cancellation windows and eligibility require owner approval.

Online checkout in this branch is **Razorpay Test Mode only**. A test buyer resumes an interrupted payment from Order Details. The shop verifies a captured payment before allowing fulfillment. If a sandbox refund must be exercised during supervised testing, use the test dashboard, confirm the correct capture and amount, and record the test reference. Signed refund events update the shop. Never issue a real refund as a test. Fulfillment, a returned product and a refund are separate records of what happened. A complete returns intake, stock inspection and live refund process still require owner policy and acceptance testing.

## For the developer

### Baseline and promotion

The isolated checkout is on `development/production-readiness`. Commit `4fed607` preserves the previous uncommitted source from local main. No live revision was verified. Retain this checkout until it is backed up to a client-approved private remote. Do not stage the nested checkout from its parent. Before promotion, identify the actual production Git repository, deployment commit IDs, service roots and previous known-good release. Review the baseline separately from the implementation commits.

### Build an isolated staging candidate after explicit deployment approval

- Use a non-production replica set database, synthetic accounts/products, a staging Cloudinary environment and distinct secrets. Separate the Razorpay test account/configuration from all live credentials. No real customer data is needed.
- Use a supported Node runtime compatible with the lockfiles; local checks ran on Node 24.7.0. Install dependencies separately with `npm ci --prefix backend` and `npm ci --prefix frontend`. With `backend` as the API service root, use `npm ci` to build and `npm start` to run. With `frontend` as the static root, build with `npm ci && npm run build` and publish `dist`.
- Configure SPA fallback to `/index.html` on the static host. Set the frontend API origin and the API's allowed storefront origin to the correct HTTPS staging hosts. Test a refreshed deep link and CORS in a real browser. The API exposes `GET /ready` with 200 only while connected to MongoDB.
- Set automatic deployments off until the client approves promotion. A persistent API process is needed for the embedded notification worker when delivery is enabled. The serverless Vercel backend option does not run the continuous worker.
- Configure a verified sender and a dedicated notification address privately. Use the simulated mail sink on staging. For approved end-to-end mail checks with synthetic users, use APP_ENV=staging, ORDER_EMAIL_MODE=test-inbox and a private MAIL_TEST_INBOX. Every outgoing message, including recovery, is redirected to that inbox. Never use this mode with production users or data.
- Before a provider sandbox checkout, configure a private webhook for `/api/payment/webhook`, enable capture and refund lifecycle events, and verify automatic capture settings in the test dashboard. Use the webhook-specific secret. Non-production app identity, explicit test mode, test key prefix and webhook configuration are all required to enable checkout. There is no live-payment switch in this candidate.

### Environment inventory

| Names | Where and why |
|---|---|
| NODE_ENV, APP_ENV, PORT | Backend. Node runtime mode, environment identity and listening port. For hosted staging use production build behavior with APP_ENV set to staging. |
| MONGO_URI, JWT_SECRET, SESSION_SECRET | Backend secrets. Database credentials, token signing, OAuth state/session signing. Separate each environment. Confirm database supports transactions. |
| FRONTEND_URL, VITE_API_URL | Backend exact web origin and frontend API origin. The latter is public build configuration and must contain only an origin. |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL | Backend Google sign-in. Register the exact callback for the staging API. Restrict provider access by environment. |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Backend image storage. Admin upload validates size/type and sends to the Cloudinary image endpoint. Asset cleanup/migration needs independent approval. |
| PAYMENTS_MODE, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Backend. Disabled by default. Test mode requires isolated test credentials. API and webhook private secrets stay backend-only. |
| ORDER_EMAIL_MODE, RESEND_API_KEY, EMAIL_FROM, ORDER_ALERT_EMAIL, MAIL_TEST_INBOX | Backend. Off disables the worker. Sink records simulated deliveries. Deliver requires a production identity, verified sender, owner inbox and credentials. |
| ADMIN_EMAIL | Legacy config may exist. It no longer grants privileges during registration. |

### Provision the first owner

Following an out-of-band identity check, identify the exact new Google-linked, passwordless user ID and database name. In the **intended, explicitly approved environment**, run from the backend:

```text
npm run owner:provision -- <verified-user-id> <expected-database-name> --check
npm run owner:provision -- <verified-user-id> <expected-database-name> --apply
```

The first command checks eligibility. The second grants the role to that specific account. The script refuses a database-name mismatch. No owner was created or elevated during this session. Verify a fresh owner login and a separate normal customer's denied access before handing over.

### Tests and rollback

From the checkout, run `npm test --prefix backend`, `npm run lint --prefix frontend`, and `npm run build --prefix frontend`. For transaction-backed integration use `npm run test:integration --prefix backend` with MongoDB 8's mongod on PATH and local loopback enabled. The script launches a new local replica set, checks its process ID, uses a random database, creates only fixtures, disables mail/payments and stops its own MongoDB. No shared database URI is accepted. The current environment blocks outbound loopback; the integration run has not passed here.

Record frontend and API revisions, configuration names, a snapshot timestamp and the rollback operator before release. Roll back a failed app release to the previous known-good revisions; inspect both UI and API health. A database restore requires separate authorization. Reconcile orders and provider captures received since the backup before reopening checkout. Confirm compatibility with any orders written by the newer release.

### Backup, monitoring and ownership

Use a client-owned hosting team, domain registrar, database project, Razorpay merchant account, media account and sending domain. Assign Nisha the billing/recovery role and the developer the minimum operational access. Record the renewal date, plan, renewal price, billing contact, auto-renew status and recovery method for each. Actual account ownership, renewals and invoices remain unverified.

Enable database snapshots on the selected plan. For a restore drill, restore to a separate temporary database, run read-only order/product counts and sample order-to-payment checks, and record achieved recovery time and latest recovered order. Agree the acceptable data-loss window with Nisha before signing off. Retain original product photos separately from their Cloudinary URLs. Monitor readiness, API errors, failed notifications, stale payments and backup status. Schedule a periodic restore rehearsal and dependency review; agree incident contact and post-handover support terms.

### Indicative operating budget

Planning conversion ₹92.4109 per US dollar. Estimates use 12 monthly charges, rounded, before GST, exchange markup, usage overages, domain renewal and transaction fees. Confirm actual billing and register a domain in Nisha's account only after approval.

| Item | Monthly | Annual | Decision |
|---|---:|---:|---|
| Render static storefront within included usage | ₹0 | ₹0 | Cost-conscious commercial frontend candidate. Confirm applicable account terms and usage. |
| One paid Render web service starting at US$7 | ~₹647 | ~₹7,763 | Keeps the order API and notification worker available. Free web services sleep after inactivity. |
| Atlas Flex at US$8–30 per 30 days | ~₹739–2,772 | ~₹8,872–33,268 | One database option with daily snapshots. Confirm that its backup frequency meets the agreed recovery objective. |
| **Illustrative combined base** | **~₹1,386–3,419** | **~₹16,634–41,030** | Static frontend, one API and one Flex database. |
| Domain, email/media usage and payment processing | Quote required | Quote required | Domain choice, provider limits, volume and merchant terms determine actuals. Managed TLS on Render is included. |

Vercel Hobby is restricted to personal or non-commercial use. If keeping Vercel for this shop, budget its eligible commercial plan separately. A carrier API and automated low-stock alerts are optional until order volume justifies them.

Sources: [Render paid-service starting price](https://render.com/hosting/flask), [Render static sites](https://render.com/docs/static-sites), [Render TLS](https://render.com/docs/tls), [Atlas Flex costs](https://www.mongodb.com/docs/atlas/billing/atlas-flex-costs/), [Atlas daily snapshots](https://www.mongodb.com/docs/atlas/backup/cloud-backup/flex-cluster-backup/), [Vercel terms](https://vercel.com/legal/terms), [RBI exchange rates](https://rbi.org.in/).

### Acceptance and client decisions

- [ ] Nisha approves ready-stock/made-to-order handling, service area, shipping fee and threshold, contact details, cancellation/return/refund policy and business identity. Add approved public privacy, terms and policy pages and check checkout wording.
- [ ] Developer and owner verify a COD order on mobile and desktop, including quantity edits, order reference, packing, manual tracking, delivery and cash collection.
- [ ] Prove simultaneous checkout for the final item and a retry after interruption on a real replica set. Exercise cancellation and legacy orders.
- [ ] Confirm sandbox capture, interruption, refund, replay and reconciliation; decide whether to launch COD-only. Resolve unpaid stock reservations before offering online orders to customers.
- [ ] Verify uploaded photos after restart/redeployment, mail delivery to a test recipient under approved conditions, and successful backup restoration.
- [ ] Complete dependency/security scan, account access review, HTTPS/DNS checks, actual commercial costs and rollback rehearsal.
- [ ] Nisha independently operates the staged shop and signs off. Obtain separate production deployment and live-payment approval.
