# Karigari operations and handover guide

**16 December 2026 · Draft for supervised testing.** Launch, access transfer and acceptance remain pending. Use the private Production Readiness Tracker for current results.

## For Nisha

### Get access

1. When the developer gives you the **approved staging shop**, use Google sign-in with the account you control. Confirm the intended Google account privately with the developer. A new signup starts as a customer.
2. The developer verifies the specific account and grants the owner role in that environment. Sign in again and open `/admin`. The Google sign-in link on the admin screen takes you through the normal sign-in page.
3. Use unique credentials and enable multifactor authentication on your Google, hosting, database, media, email, domain and Razorpay accounts. Keep recovery codes in your password manager. Share team invitations, never passwords.
4. If email/password recovery is unavailable, use the original sign-in method. Google accounts recover through Google. The app's password reset uses expiring single-use links for password-based accounts when approved email delivery is configured.

### Products and stock

Open **Admin → Products**. Choose Add Product, enter the name, description, selling price, category and number available, upload the actual item photo, and save. Open the customer-facing product and verify the price and image. The upload accepts JPEG, PNG, GIF and WebP up to 5 MB. Set stock to zero to stop selling an item while retaining its record. Deleting a product can complicate reversal of stock on open orders; retire it by setting stock to zero when there are outstanding orders.

During testing, keep the original photos. Staging is display-only until an isolated free upload account is available. Once approved, use **Edit** to replace a photo or **Remove photo from listing** to detach it and save. The original stays in storage. If the stock changed while editing, refresh and recount before saving. Never delete a product with open orders.

Categories currently come from a fixed list. The product template supports one main photo per item. Independent promotions, variant-level inventory and made-to-order lead times require an agreed business rule before they can be offered.

### Pack and ship

New payments appear above the admin dashboard. Select **Review orders**, refresh the list and filter by **New payments**. Check the payment badge before packing. **Mark as read** clears the shared alert for all staff. A paid cancellation needs refund review, never dispatch. If no email arrives, check the dashboard directly.

1. Open **Admin → Orders** and find the order by its KG reference or buyer name. Expand its row. Confirm the purchased quantities, prices, gift note, recipient name, delivery phone and complete address. For older orders, missing contact information is explicitly labeled. Confirm missing details with the buyer before dispatch.
2. Advance the order through Confirmed, Processing and Ready to ship as work progresses. Pack exactly the quantities shown. The saved details belong to this purchase, so later product edits do not change its packing list.
3. When handing the parcel to a courier, enter its name and tracking number. If the courier provides an HTTPS tracking link, paste it too. Check it before marking Shipped. The buyer can open **My Orders → Order Details** for that information. Manual tracking is suitable for the initial workflow; courier booking and live carrier events are separate.
4. Mark Delivered after delivery confirmation. New orders require a verified Razorpay capture before fulfillment. Cash collection applies only to historical COD records.
5. The notification list shows pending, sending, sent, simulated or needs review. Simulated means the test sink performed no external delivery. Check the admin queue even when an email is delayed. The dashboard also counts refund reviews, mail problems, overdue reservations and payment setup delays. Ask the operator to investigate these before retrying a payment or adjusting stock. For needs review, ask the operator to compare the event with provider activity before retrying; this avoids sending duplicates.

### Cancellations, returns and payments

Support reviews cancellation requests within the agreed 12–24 hour window, subject to dispatch and customization status. For an approved pre-dispatch cancellation, record the reason and confirm stock returns once. For paid orders, check Razorpay separately. Cancellation does not issue a refund.

Development and staging use **Razorpay Test Mode only**. Live checkout remains disabled. A test buyer resumes an interrupted payment from Order Details. The shop verifies a captured payment before allowing fulfillment. If a sandbox refund must be exercised during supervised testing, use the test dashboard, confirm the correct capture and amount, and record the test reference. Signed refund events update the shop. Never issue a real refund as a test. Fulfillment, a returned product and a refund are separate records of what happened. A complete returns intake, stock inspection and live refund process still require owner policy and acceptance testing.

### Customer support

- Ship across India including Indore. The delivery charge is ₹70 below ₹999 and zero from ₹999. Dispatch ready stock in 2–3 business days and custom pieces in 5–10.
- For a custom enquiry, agree on design, cost and timing in writing before work starts. Record the start time with the request. Check this before accepting a cancellation. The shop does not track custom work automatically.
- Ask for the KG reference through the listed support channel. Verify the buyer before discussing details. Never request a password, payment PIN, OTP or full card number.
- For damaged, defective or incorrect items, record the report within 48 hours of delivery and obtain the unboxing video privately. Verify the issue and agree on a return or exchange. Inspect the item before changing available stock. Approved refunds take 5–7 business days.
- If a customer reports a debit, use **Reconcile Razorpay**. Compare the transaction and amount in the merchant dashboard before asking for another payment. For a failed or unclear refund, stop and ask the merchant to check the existing refund reference. Never repeat a refund based only on the shop badge.
- If something fails, record the time, order reference and visible error. Contact the designated operator with personal details obscured. Sign out after use.

## For the developer

### Baseline and promotion

Work in the nested Karigari-Development checkout on development/production-readiness. The previous development push ended at 7ecc4ef. Preserve local changes. Exclude private .env files, generated caches and Interview_Prep.md from the release comparison. The interview notes already exist on the development branch, so review the final diff against main before promotion. Verify the remote tip and review the complete diff before any new approved push. Main is the release branch. Record both current deployment IDs and the rollback operator before promotion.

### Build an isolated staging candidate after explicit deployment approval

- Use a non-production replica set database, synthetic accounts/products, existing Cloudinary URLs without write credentials and distinct secrets. Separate the Razorpay test account/configuration from all live credentials. No real customer data is needed.
- Use a supported Node runtime compatible with the lockfiles; local checks ran on Node 24.7.0. Install dependencies separately with `npm ci --prefix backend` and `npm ci --prefix frontend`. With `backend` as the API service root, use `npm ci` to build and `npm start` to run. With `frontend` as the static root, build with `npm ci && npm run build` and publish `dist`.
- Configure SPA fallback to `/index.html` on the static host. Set the frontend API origin and the API's allowed storefront origin to the correct HTTPS staging hosts. Test a refreshed deep link and CORS in a real browser. The API exposes `GET /ready` with 200 only while connected to MongoDB.
- Set automatic deployments off until the client approves promotion. A persistent API process is needed for the embedded notification worker when delivery is enabled. The serverless Vercel backend option does not run the continuous worker.
- Configure a verified sender and a dedicated notification address privately. Use the simulated mail sink on staging. For approved end-to-end mail checks with synthetic users, use APP_ENV=staging, ORDER_EMAIL_MODE=test-inbox and a private MAIL_TEST_INBOX. Every outgoing message, including recovery, is redirected to that inbox. Never use this mode with production users or data.
- Before a provider sandbox checkout, configure a private webhook for `/api/payment/webhook`, enable capture and refund lifecycle events, and verify automatic capture settings in the test dashboard. Use the webhook-specific secret. Non-production app identity, explicit test mode, test key prefix and webhook configuration are all required to enable checkout. The API has a separate production activation gate. Leave it disabled for every test.

### Payment controls

- Staging requires production runtime protections with `APP_ENV=staging`, the exact Render origins, a writable replica set or sharded cluster using `karigari_staging`, TEST mode, separate gateway and webhook secrets and simulated mail. Keep live payments disabled. Run `npm run check:staging --prefix backend` with the actual staging settings supplied to the process.
- Before release, use `npm run check:production --prefix backend` privately with the intended settings. Both commands read process variables only. They cannot confirm connectivity, payment capture or delivery. The production template starts disabled and paused. Activation needs independent approval, both production identities, a valid public HTTPS storefront, a matching production database, live mode, explicit opt-in, a live key and distinct gateway and webhook secrets.
- During a payment incident set `CHECKOUT_PAUSED=true` while retaining the active gateway configuration. This stops new checkout and gateway creation. Already open windows can still complete. Keep verification, signed webhooks and reconciliation available. Check delayed captures, pending refunds and stock before reopening. Removing gateway settings interrupts event handling.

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
| CHECKOUT_PAUSED, PRODUCTION_DB_NAME | Pause new purchases during incidents. The approved production database name must match the URI path exactly. |
| ENABLE_LIVE_PAYMENTS | Keep false. The production-only activation gate also checks the environment, origin, database, key type and distinct secrets. Activation requires separate approval. |
| VITE_INDEX_SITE, VITE_PUBLIC_ORIGIN | Leave indexing disabled on staging. For an approved public build set true with the final HTTPS origin without trailing slash. Confirm the sitemap and robots response. |
| STAGING_CLOUDINARY_UPLOADS, STAGING_CLOUDINARY_CLOUD_NAME | Keep disabled and blank. Only configure an isolated account after verification. |
| ADMIN_EMAIL | Legacy config may exist. It no longer grants privileges during registration. |

### Runtime and API map

Vite serves the React app. Redux calls Express under /api using a bearer token. MongoDB stores users, products, carts, wishlists and orders. Orders snapshot items, recipient, totals, payment references, fulfillment, history, tracking and queued notices. New fields are additive. Older orders have no reconstructed timeline. Check the user/idempotency uniqueness index and the new payment-reference, expiry and unread indexes on an isolated copy before promotion. Never drop existing indexes during release.

| Area | Routes below /api | Expected behavior |
|---|---|---|
| Identity | POST /users/register, /users/login, /admin/login and GET /users/profile, /auth/options | Public registration creates customers. Admin requires a verified role. Protect profile and order data. |
| Catalog | GET /products and /products/:id, POST /admin/products, PUT or DELETE /admin/products/:id and POST /upload | Public reads. Admin writes validate price, stock, file type, signature and 5 MB limit. Send previousStock when editing quantity. |
| Basket | /cart, /cart/merge and /wishlist | Per-account data. Merge guest items only after consent. |
| Checkout | GET /orders/options, POST /orders, GET /orders/myorders and /orders/:id | Submit product IDs, quantities, contact, address, chosen server method and a unique idempotency key per attempt. Reuse it for interrupted submissions. Server computes totals. |
| Payment | POST /payment/create-order, /payment/verify-payment, /payment/failed, /payment/reconcile and /payment/webhook | Match signed callback, order, captured INR amount and persisted state. The webhook uses the raw body with a separate signing secret. |
| Operations | GET /admin/orders and /admin/orders/unread, PUT /admin/orders/:id/read, /fulfillment or /cancellation under that ID, POST /admin/orders/:id/reconcile-payment | Admin only. Reconciliation reads provider state. It cannot initiate a refund. A conflict requires refresh. |

### Isolated verification and release sequence

1. Use Node 24 and MongoDB 8. Copy the backend and frontend example settings into their own ignored local .env files. Use a local development database, unrelated random signing secrets, APP_ENV development and ORDER_EMAIL_MODE sink. Start the backend with npm run dev --prefix backend and the storefront with npm run dev --prefix frontend. Never point development at the customer database.
2. Run node --test frontend/tests/*.test.js plus the tests below. Run `npm run verify:remaining --prefix backend -- --restore-drill` for TCP, the isolated replica set, archive restoration and root, frontend and backend npm audits. Record failures and exit codes. Local HTTP over IPC alone cannot prove hosting readiness.
3. Reuse the two Render staging services. Verify the API uses karigari_staging and a database-only user. Set the frontend origin to https://karigari-staging.onrender.com and VITE_API_URL to https://karigari-api-staging.onrender.com. Keep NODE_ENV production, APP_ENV staging, PAYMENTS_MODE test and ORDER_EMAIL_MODE sink. Set the callback to https://karigari-api-staging.onrender.com/api/auth/google/callback in the isolated Google web client. Enter secrets only through the host dashboard.
4. After staging approval, set `EXPECTED_REVISION` to the approved full 40-character commit and run `npm run smoke:staging --prefix backend`. Require all eight checks and matching API and shop revisions. Without the variable this command is diagnostic only. Check the hero, search, filters, cart, checkout, retry, account switch, new payment alert, shipment link, history and owner logout at 375, 768 and 1440 px. Restart the staging API during an unpaid reservation and reconcile after wake-up. Confirm stock restores exactly once.
5. In Razorpay TEST configure https://karigari-api-staging.onrender.com/api/payment/webhook for payment.captured, payment.failed, refund.created, refund.processed and refund.failed. Confirm successful delivery in provider logs and exactly one transition and notification pair. Test dismissal, failure, retry and a late event. For the blocked ₹1,000 refund, check the existing reference, balance and provider explanation before any approved TEST retry. Compare processed paise, customer status and net revenue. Never add real funds.
6. Before testing actual email, use only synthetic accounts, a verified sender and one approved MAIL_TEST_INBOX. Switch staging to test-inbox only with approval. Check customer and owner delivery, a reset link used once, failure retry and duplicate suppression. Return to sink after testing.
7. Require a fresh backup and restore drill, clean regression, owner acceptance and an approved release PR. Obtain separate decisions for merge, deployment, DNS and live activation. Preserve previous host revisions and secrets in provider settings. Smoke-test production with public reads only. Stop checkout and use the approved rollback if readiness, isolation, payment or stock integrity fails.

### Provision the first owner

Following an out-of-band identity check, identify the exact new Google-linked, passwordless user ID and database name. In the **intended, explicitly approved environment**, run from the backend:

```text
npm run owner:provision -- <verified-user-id> <expected-database-name> --check
npm run owner:provision -- <verified-user-id> <expected-database-name> --apply
```

The first command checks eligibility. The second grants the role to that specific account. The script refuses a database-name mismatch. No owner was created or elevated during this session. Verify a fresh owner login and a separate normal customer's denied access before handing over.

### Tests and rollback

In a clean checkout run `npm test --prefix backend` and `npm run lint --prefix frontend`. For a staging build set `VITE_API_URL=https://karigari-api-staging.onrender.com` and leave indexing off. Run `npm run build --prefix frontend` followed by `npm run verify:artifact --prefix backend`.

For the restore drill, put MongoDB 8 and Database Tools (mongod, mongodump and mongorestore) on PATH. The test starts its own loopback replica set, verifies its process ID, uses synthetic orders and restores the archive to a separate empty database. Record dump and restore times and the comparison of counts, document hashes and index names. A fixture pass still requires a separate rehearsal of the actual backup plan. Record the approved data-loss window, target recovery time, measured recovery time and latest recovered order.

Record frontend and API revisions, configuration names, a snapshot timestamp and the rollback operator before release. Rehearse rollback on staging first. Pause checkout, preserve payment events and revert both services to compatible, known-good revisions. Verify readiness, order totals, stock and shipment history. Check notification, late payment and refund alerts and confirm the operator receives them. A database restore requires separate authorization. Reconcile orders and provider captures received since the backup before reopening checkout. Confirm compatibility with any orders written by the newer release.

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

Render Free sleeps after 15 idle minutes, delaying the API and worker. Atlas M0 has 512 MB of storage and a limit of 100 operations per second. Recheck usage, backup availability and restore targets before launch. Vercel Pro starts at US$20 per month before additional usage. Vercel Hobby is restricted to personal or non-commercial use. If keeping Vercel for this shop, budget its eligible commercial plan separately. A carrier API and automated low-stock alerts are optional until order volume justifies them.

Sources: [Render Free](https://render.com/docs/free), [Atlas limits](https://www.mongodb.com/pricing), [Vercel pricing](https://vercel.com/pricing), [Render paid-service starting price](https://render.com/hosting/flask), [Render static sites](https://render.com/docs/static-sites), [Render TLS](https://render.com/docs/tls), [Atlas Flex costs](https://www.mongodb.com/docs/atlas/billing/atlas-flex-costs/), [Atlas daily snapshots](https://www.mongodb.com/docs/atlas/backup/cloud-backup/flex-cluster-backup/), [Vercel terms](https://vercel.com/legal/terms), [RBI exchange rates](https://rbi.org.in/).

### Acceptance and client decisions

- [ ] Nisha confirms the exact 12–24 hour cutoff, public contacts, business identity, custom-work evidence, approved photos and final privacy and ordering text. Keep the existing shipping and refund decisions.
- [ ] Verify Razorpay Test Mode checkout on mobile and desktop, including quantity edits, capture, reference, packing, manual tracking and delivery. Confirm COD is absent and the API rejects it.
- [ ] Prove simultaneous checkout for the final item and a retry after interruption on a real replica set. Exercise cancellation and legacy orders.
- [ ] Confirm sandbox capture, interruption, refund, replay, reconciliation and inventory reservation expiry. Keep checkout closed if any critical step fails. Never enable COD as a fallback.
- [ ] Verify uploaded photos after restart/redeployment, mail delivery to a test recipient under approved conditions, and successful backup restoration.
- [ ] Complete dependency/security scan, account access review, HTTPS/DNS checks, actual commercial costs and rollback rehearsal.
- [ ] Nisha independently operates the staged shop and signs off. Obtain separate production deployment and live-payment approval.

### Ownership and acceptance record

| Service | Current evidence | Required handover |
|---|---|---|
| GitHub | Development checkout and cached remote branch | Verify repository owner, team permissions and protected release branch. |
| Render, Vercel and Atlas | Render staging pair confirmed. Production accounts and current plans unverified. | Confirm client-controlled billing, recovery, backup access and an operator with rollback rights. |
| Razorpay | Client merchant account reported. TEST evidence only. | Verify client administrator, webhook control and reconciliation responsibility. |
| Cloudinary | Original assets in use | Confirm client ownership, retain originals and restrict changes until isolation is proven. |
| Resend, Google OAuth, domain and DNS | Account control and renewals unverified | Confirm verified sender, OAuth client ownership, registrar and DNS access. |
| Shop admin | Client access exercise outstanding | Invite the intended person, verify identity privately and test access before changing any roles. |

Use provider invitations and MFA. Confirm a second recovery route and a successful sign-in before any separately authorized transfer or access removal. Never include secrets in this record.

**Acceptance remains unsigned.** Record the accepted release and domain, completed customer and packing exercises, agreed exclusions, actual monthly costs, renewal owner, incident contact, maintenance scope and support period. Attach the approved test results and rollback record. No fees or support period are assumed.

Client representative __________  Developer __________  Release __________  Date __________

Accepted limitations and support agreement _______________________________________________
