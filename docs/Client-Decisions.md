# Decisions for Nisha

Updated 9 December 2026. Business requirements below are **finalized** and supersede earlier tentative or conflicting notes. Do not implement business logic changes until the proposed phased implementation sequence is approved.

## Finalized client business decisions (9 December 2026)

| Area | Finalized requirement | Current codebase state |
|---|---|---|
| Delivery coverage | Pan-India delivery, including Indore. | Not enforced (checkout accepts any country string; `ContactUs.jsx` still mentions Jaipur). |
| Shipping charges | Flat ₹70 shipping for orders below ₹999; free shipping for orders of ₹999 and above. | Implemented (`backend/utils/shipping.js`, `orderController.js`, `Checkout.jsx`); locally verified at ₹998/₹999/₹1,000. Hosted staging verification pending. |
| Dispatch timelines | Ready-made products dispatched within 2–3 business days; customized products dispatched within 5–10 business days. Delivery duration varies; customers contact WhatsApp for further delivery queries. | No product-type or lead-time fields in DB/Admin; `CustomCrochet.jsx` still shows 7–14 days. |
| Payments | **Online payment through Razorpay only.** COD must **not** be available in the final website (existing COD testing was for development validation only). | Implemented Razorpay-only checkout, COD rejection on new orders (preserving historical COD records), Standard Checkout modal + `payment.failed`/cancel/retry, reservation expiry, and admin reconcile/cancel. Test Mode only; **awaiting manual credentials & hosted staging verification**. |
| Cancellations | Cancellation requests within 12–24 hours, subject to dispatch status; customized orders may be cancelled before customization work begins. Handle cancellation requests **manually through customer support** (do **not** introduce an arbitrary automatic cancellation cutoff). | Updated `adminOrderRoutes.js` and `AdminOrdersPage.jsx` so admin can manually cancel eligible pre-dispatch Razorpay orders (unpaid/paid) with stock restoration and refund-pending status; `OrderDetailPage.jsx` shows manual support CTA. Hosted staging verification pending. |
| Returns & exchanges | Eligible **only** for damaged, defective, or incorrect products. Customers must contact WhatsApp within **48 hours of delivery** with a clear unboxing video. Do **not** build a separate customer return request module. Return shipping arrangements are discussed directly between client and customer. | No policy page yet; `ProductInfo.jsx` has generic contact text; no unnecessary return module exists (keep it out of scope). |
| Refunds & consumer rights | Refunds processed within **5–7 business days**. Policy must **not** restrict mandatory consumer rights. | Webhook & admin reconciliation sync `refund.created/processed/failed` on `Order.paymentResult`; `OrderDetailPage.jsx` notes `5–7 business days`. Public Refund Policy page still pending. |
| Customer support | Primary WhatsApp: `+91 7803963389`; Secondary contact: `+91 9009762041`; Email: `kanakkhitoliya123@gmail.com`. | `Topbar.jsx` & `Footer.jsx` show `7803963389` only; `ContactUs.jsx` has placeholders (`hello@karigari.com`, `+91 99999 99999`, `Jaipur`); `emailTemplates.js` uses `EMAIL_USER`. |
| Homepage banner (`K-25`) | Client will provide an original photograph. Commercial usage rights issue remains **open** until the existing third-party image (`kheyo.com`) is replaced or permission is confirmed. | Bundled `frontend/src/assets/Hero-image.jpeg` (verified on staging `b4dc8f0`); awaiting client-supplied original file. |

## Remaining open client & operational items

| Area | Item needed | Status |
|---|---|---|
| Homepage banner (`K-25`) | Replace `frontend/src/assets/Hero-image.jpeg` with client-provided original photograph (or confirm commercial rights). | **Open — awaiting client photo** |
| Store identity & legal copy | Confirm legal/store name and Indore dispatch/business address for public Privacy, Terms, Shipping, Cancellation, and Return & Refund pages. | Awaiting Nisha |
| Ownership & access (`K-01`) | Nominate Nisha’s Google owner account and verify first admin sign-in on staging. | Awaiting Nisha |
| Live credentials & launch (`K-02`, `K-05`, `K-16`, `K-22`) | Client-owned hosting, database, Cloudinary, Resend mail domain, and live Razorpay merchant credentials; separate approval before enabling live payments or production deploy. | Awaiting sign-off |

---

## Gap analysis against finalized requirements

### 1. Shipping & delivery
- **Existing implementation:**
  - [orderController.js](file:///c:/Karigari/Karigari-Development/backend/controllers/orderController.js#L11) hardcodes `FLAT_SHIPPING_RATE = 50`; `addOrderItems` sets `shippingPrice = FLAT_SHIPPING_RATE` regardless of subtotal or country.
  - [Checkout.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Cart/Checkout.jsx#L12) hardcodes `SHIPPING_COST = 50` and computes `total = round2(subtotal + SHIPPING_COST)`.
  - [FeaturesSection.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Products/FeaturesSection.jsx#L15-L18), [ProductInfo.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/product/ProductInfo.jsx#L48), and [CartDrawer.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Layout/CartDrawer.jsx#L53-L55) show generic `"Shipping charges are shown at checkout"` copy.
  - [CustomCrochet.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/CustomCrochet.jsx#L6) states `"7–14 days"` instead of `5–10 business days`.
- **Missing functionality:**
  - Authoritative rule: `itemsSubtotal >= 999 ? 0 : 70` across India (including Indore); Pan-India address validation (country India / valid Indian PIN code check if enforced); free-shipping threshold indicator in cart/checkout; accurate dispatch timelines (`2–3` business days ready-made, `5–10` business days customized) and WhatsApp link (`+91 7803963389`) for delivery queries.
- **Required modifications:**
  - Shared shipping helper on backend (`calculateShipping(itemsSubtotal)`) + `/api/orders/options` returning shipping threshold/fee metadata; matching calculation & free-shipping progress/note in `Checkout.jsx` and `CartDrawer.jsx`; Pan-India address validation; dispatch timeline copy on `ProductInfo.jsx`, `CustomCrochet.jsx`, `FeaturesSection.jsx`, and `OrderDetailPage.jsx`.

### 2. Payments (Razorpay-only; no COD in final website)
- **Existing implementation:**
  - [orderController.js](file:///c:/Karigari/Karigari-Development/backend/controllers/orderController.js#L47) accepts `paymentMethod === "COD"` unconditionally and only allows `"RazorpayTest"` when `sandboxPaymentsEnabled()` is true (`APP_ENV` in `development/staging/test`, `PAYMENTS_MODE === "test"`, `rzp_test_*`).
  - [Checkout.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Cart/Checkout.jsx#L183-L207) initializes `paymentMethod` to `"COD"`, always displays the COD radio card, and redirects `RazorpayTest` orders to `/order/:id` to pay.
  - [Footer.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Common/Footer.jsx#L80-L86) displays `COD` in supported payment methods.
  - [razorpayServices.js](file:///c:/Karigari/Karigari-Development/backend/services/razorpayServices.js#L4-L22) currently only supports `RazorpayTest` (`rzp_test_*`), not a production `Razorpay` mode (`rzp_live_*` when separately enabled in production).
  - [orderNotifications.js](file:///c:/Karigari/Karigari-Development/backend/services/orderNotifications.js#L9-L12) and [adminOrderRoutes.js](file:///c:/Karigari/Karigari-Development/backend/routes/adminOrderRoutes.js#L43-L46) **only enqueue customer/owner notifications when `paymentMethod === "COD"`**.
- **Missing functionality:**
  - Removal of `COD` from final storefront checkout, order creation, and footer badges; clean Razorpay-only checkout flow (keeping Test Mode for staging while preventing live payments until approved); Razorpay order notifications triggered upon payment capture (and fulfillment updates for paid Razorpay orders); unpaid Razorpay reservation expiry/cleanup so abandoned checkouts do not permanently lock stock.
- **Required modifications:**
  - Update `Checkout.jsx` to default to and require online Razorpay payment (and remove COD option/copy for the final store, while preserving clean fail-closed messaging if gateway config is disabled); update `Footer.jsx` to remove `COD`.
  - Update `orderController.js` (`addOrderItems`), `razorpayServices.js`, and `paymentController.js` to reject `COD`, support Razorpay payment method cleanly (still gated by environment/test-mode safety), and enqueue `Placed`/confirmation notices on payment capture (`confirmCapture`) + fulfillment updates in `adminOrderRoutes.js`.
  - Add reservation expiry / abandoned-payment stock release (or payment-first / timed-expiry cleanup) so failed/dismissed Razorpay modal attempts do not strand inventory.
  - Update backend tests (`checkout.test.js`, `operations.test.js`, `testCheckoutIntegration.js`) for Razorpay-only validation and reservation release while preserving legacy order compatibility in admin/buyer views.

### 3. Cancellations (Manual support handling; no auto-cutoff)
- **Existing implementation:**
  - [adminOrderRoutes.js](file:///c:/Karigari/Karigari-Development/backend/routes/adminOrderRoutes.js#L67-L95) restricts `PUT /api/admin/orders/:id/cancellation` to **unpaid COD** orders (`order.paymentMethod !== "COD" || order.isPaid` throws 409).
  - [AdminOrdersPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminOrdersPage.jsx#L50-L55) hides the cancel form for non-COD or paid orders.
  - [OrderDetailPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/OrderDetailPage.jsx) shows `cancellationReason` if present, with no support cancellation guidance.
- **Missing functionality:**
  - Ability for admin/owner to manually cancel eligible **Razorpay** orders (unpaid abandoned orders, or paid orders before dispatch/customization work begins) with single-transaction stock restoration and refund coordination; clear manual support cancellation instructions (12–24h subject to dispatch status, before customization begins, via WhatsApp `+91 7803963389` or email) without any automatic cutoff timer.
- **Required modifications:**
  - Extend `PUT /api/admin/orders/:id/cancellation` and `AdminOrdersPage.jsx` so admin can cancel eligible pre-dispatch/pre-customization Razorpay orders (unpaid or paid), restore stock once, record `cancellationReason`, and note refund requirement (`5–7 business days`) when `isPaid` is true.
  - Display manual support cancellation guidance + WhatsApp/email link on `OrderDetailPage.jsx` and public Cancellation Policy page (no automatic cutoff logic).

### 4. Returns, exchanges, refunds & consumer rights
- **Existing implementation:**
  - [ProductInfo.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/product/ProductInfo.jsx#L61-L69) has a one-line accordion (`"For a question about a return, contact the shop with your order reference."`).
  - [paymentController.js](file:///c:/Karigari/Karigari-Development/backend/controllers/paymentController.js#L82-L100) syncs Razorpay refund webhooks (`refund.created`, `refund.processed`, `refund.failed`), displayed on `OrderDetailPage.jsx` and `AdminOrdersPage.jsx`.
- **Missing functionality:**
  - Public Return, Exchange & Refund Policy page and `ProductInfo.jsx` / `OrderDetailPage.jsx` copy covering: damaged/defective/incorrect-only eligibility, contacting WhatsApp (`+91 7803963389`) within **48 hours of delivery** with a clear **unboxing video**, direct client-customer return shipping discussion, **5–7 business days** refund timeline, and explicit **non-restriction of mandatory consumer rights**.
  - **Out of scope (explicitly excluded):** Do **not** build a separate in-app customer return request module or video-upload ticketing system.
- **Required modifications:**
  - Add public policy copy and WhatsApp CTA (`https://wa.me/917803963389`) with KG order reference guidance in `OrderDetailPage.jsx` (when delivered), `ProductInfo.jsx`, and policy pages. Keep Razorpay refund webhook sync as-is.

### 5. Customer support & product metadata
- **Existing implementation:**
  - [ContactUs.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/ContactUs.jsx#L33-L54) contains placeholders (`hello@karigari.com`, `+91 99999 99999`, `Jaipur, Rajasthan, India`).
  - [Footer.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Common/Footer.jsx#L44-L69) lacks `+91 9009762041`, `kanakkhitoliya123@gmail.com`, and policy page links.
  - [emailTemplates.js](file:///c:/Karigari/Karigari-Development/backend/utils/emailTemplates.js#L178) links `mailto:${process.env.EMAIL_USER}` instead of the verified support email.
  - [product.js](file:///c:/Karigari/Karigari-Development/backend/models/product.js) and [AdminProductsPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminProductsPage.jsx) do not distinguish ready-made (`2–3` business days) vs customized (`5–10` business days) products.
- **Required modifications:**
  - Replace all placeholders in `ContactUs.jsx`, update `Footer.jsx` and `emailTemplates.js` with `+91 7803963389`, `+91 9009762041`, `kanakkhitoliya123@gmail.com`, and `Indore, Madhya Pradesh`; add optional `fulfillmentType` (`ready-made` / `customized`) on `Product` and `AdminProductsPage.jsx` so product detail and checkout accurately show `2–3` vs `5–10` business days dispatch SLA.

---

## Dependency map: Shipping ↔ Checkout ↔ Order Creation ↔ Inventory ↔ Razorpay

```text
[Cart Items + Shipping Address]
   │
   ▼  (1) Shipping Calculation (Server-authoritative + matching UI preview)
   │      itemsSubtotal = sum(DB product.price * qty)
   │      shippingPrice = itemsSubtotal >= 999 ? 0 : 70   (Pan-India incl. Indore)
   │      totalPrice    = itemsSubtotal + shippingPrice
   ▼
[Checkout Step -> POST /api/orders]
   │  • Validates India shipping address & item stock
   │  • Rejects COD (Razorpay-only; test mode in staging until live approved)
   │  • Creates Order (isPaid: false) + atomically reserves/deducts countInStock
   │
   ├─────────────────────────────────────────────────────────────────┐
   ▼  (2) Razorpay Gateway Order                                     ▼  (3) Unpaid Reservation Expiry
[POST /api/payment/create-order]                             [Abandoned / Dismissed Modal]
   │  • Uses persisted order.totalPrice * 100 (paise)           • Must release reserved stock &
   │  • Binds amount, INR currency, receipt=order._id             mark expired if unpaid past TTL,
   ▼                                                              so abandoned checkouts never lock stock
[Razorpay Checkout Modal -> verify-payment / webhook]
   │  • matchesCapturedPayment checks exact totalPrice * 100
   │  • Sets isPaid=true, paidAt, razorpayPaymentId
   │  • Enqueues "Placed" customer & owner emails (fixing COD-only gate)
   ▼
[Admin Fulfillment & Manual Support Cancellation]
   • Fulfillment steps trigger customer notices (not COD-only)
   • Admin can manually cancel eligible pre-dispatch / pre-customization
     Razorpay orders, restore stock once, and coordinate 5–7 day refund
```

Key cross-module dependencies:
1. **Shipping calculation → Razorpay integrity:** `paymentController.js` (`createGatewayOrder` & `matchesCapturedPayment`) binds Razorpay's `amount` directly to `order.totalPrice * 100`. Therefore, the `₹70` / `₹999` free-shipping rule MUST be computed server-side at `Order` creation and mirrored identically in `Checkout.jsx` before payment starts.
2. **Razorpay-only → Inventory reservation:** Because `addOrderItems` deducts `Product.countInStock` when creating the `Order` before payment capture, removing COD makes **unpaid Razorpay reservation expiry/cancellation** mandatory; otherwise every dismissed Razorpay popup permanently locks product stock.
3. **Razorpay-only → Order notifications:** `orderNotifications.js` and `adminOrderRoutes.js` currently enqueue notices only for `COD`. Switching to Razorpay-only requires moving `"Placed"` notifications to payment capture (`confirmCapture`) and removing the `paymentMethod === "COD"` guard on fulfillment notifications.
4. **Manual cancellation → Paid Razorpay orders & stock:** `adminOrderRoutes.js` currently forbids cancelling paid or non-COD orders; manual support cancellations (`12–24h` before dispatch/customization) require permitting admin cancellation on eligible Razorpay orders with transactional stock restoration and refund status tracking.

---

## Phased implementation plan (awaiting approval)

### Phase 1 — Support channels, public policies & copy alignment
- **Scope:** Replace placeholders in `ContactUs.jsx` (`+91 7803963389` primary WhatsApp, `+91 9009762041`, `kanakkhitoliya123@gmail.com`, Indore); update `Footer.jsx` (add secondary phone, email, policy links, remove `COD` badge) and `emailTemplates.js`; update `CustomCrochet.jsx` (`5–10 business days`), `FeaturesSection.jsx`, `ProductInfo.jsx`, and `OrderDetailPage.jsx` (WhatsApp support CTA for delivery queries, manual cancellation, and 48h damaged/defective/incorrect + unboxing video returns); add public Policy routes (`Shipping`, `Cancellation`, `Return & Refund` with consumer-rights non-waiver, `Privacy`, `Terms`).
- **Acceptance criteria:** Zero placeholder contacts (`hello@karigari.com`, `99999 99999`, `Jaipur`) or `COD` badge remain; all policy routes return 200 and pass `eslint .`, `vite build`, and mobile/tablet/desktop layout checks; no separate return-request module is built.

### Phase 2 — Authoritative shipping rules & dispatch lead-time metadata
- **Scope:** Implement `itemsSubtotal >= 999 ? 0 : 70` (Pan-India including Indore) in a shared backend helper + `/api/orders/options` + `orderController.js` (`addOrderItems`), validate India shipping addresses, and mirror the exact rule and free-shipping message in `Checkout.jsx` and `CartDrawer.jsx`. Add optional `fulfillmentType` (`ready-made` 2–3 business days vs `customized` 5–10 business days) on `Product`, `AdminProductsPage.jsx`, `ProductInfo.jsx`, and `OrderDetailPage.jsx`.
- **Acceptance criteria:** Orders with `itemsSubtotal` of `₹998` charge `₹70` shipping; `₹999` and `₹1000` charge `₹0` shipping; Checkout UI and `Order.shippingPrice` match in every case; ready-made and customized items display `2–3` and `5–10` business days dispatch SLAs respectively; unit + integration tests pass on boundary totals.

### Phase 3 — Razorpay-only checkout, inventory reservation expiry & notifications
- **Scope:** Remove COD from customer checkout (`Checkout.jsx`) and reject `COD` in `addOrderItems` (while keeping existing historical COD orders readable in `OrderDetailPage` and `AdminOrdersPage`); gate Razorpay payment mode cleanly (`RazorpayTest` in staging; production live-mode plumbing kept disabled until separate approval); trigger customer/owner `"Placed"` notifications on Razorpay `confirmCapture` and fulfillment notifications for paid Razorpay orders; implement timed reservation expiry / release on unpaid abandoned Razorpay orders.
- **Acceptance criteria:** COD cannot be selected in UI or submitted via `POST /api/orders`; Razorpay Test Mode checkout binds the `₹70`/`₹999` total, captures payment, sends/queues confirmation notices, and releases stock if an unpaid order expires or is cancelled; backend test suite and disposable replica-set integration script pass.

### Phase 4 — Manual support cancellation for Razorpay orders & refund tracking
- **Scope:** Update `PUT /api/admin/orders/:id/cancellation` and `AdminOrdersPage.jsx` so admin can manually cancel eligible pre-dispatch / pre-customization Razorpay orders (unpaid or paid) with transactional stock restoration and clear refund-pending status (`5–7 business days` SLA displayed on `OrderDetailPage.jsx`), with **no** arbitrary automatic cancellation cutoff.
- **Acceptance criteria:** Admin can cancel an eligible pre-dispatch Razorpay order once (restoring stock once and recording reason); shipped/delivered or already-cancelled orders are rejected cleanly; Razorpay refund webhook (`refund.processed`) reconciles `Order.paymentResult` and `AdminHomePage` revenue totals.

### Phase 5 — Original hero banner & hosted staging acceptance
- **Scope:** Replace `frontend/src/assets/Hero-image.jpeg` once the client supplies the original photograph (closing `K-25`), run full staging acceptance (K-26/K-21/checkout/Razorpay Test Mode/webhook/expiry/cancellation/refund/OAuth/Cloudinary/mail), and verify mobile/tablet/desktop responsiveness before any promotion approval.
- **Acceptance criteria:** Original brand-owned hero image renders across viewports with `K-25` rights closed; all staging acceptance gates pass cleanly; live payments and production remain untouched until separate sign-off.
