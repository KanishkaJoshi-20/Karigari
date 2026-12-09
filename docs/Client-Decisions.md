# Decisions for Nisha

Updated 9 December 2026. Kanishka can run the staging checks independently once the test accounts are configured. Record Nisha’s remaining answers here before publishing customer-facing terms or implementing pending business rules.

## Confirmed client business decisions (9 December 2026)

| Area | Confirmed requirement | Implementation status |
|---|---|---|
| Delivery coverage | Pan-India delivery and local delivery in Indore. | Not implemented yet (gap analysis recorded below; pending Indore fee clarification) |
| Shipping charges | Flat ₹70 shipping across India; free shipping on orders above ₹999. | Not implemented yet (code still uses provisional ₹50; pending exact ₹999 boundary) |
| Dispatch timelines | Ready-made items dispatched within 2–3 business days; customized / made-to-order products dispatched within 5–10 business days depending on design. | Not implemented yet (no product-type/lead-time field in DB/UI; `CustomCrochet.jsx` still states 7–14 days) |
| Cancellations | Orders can be cancelled within 12–24 hours or before dispatch / customization work begins. | Partial (admin pre-dispatch COD cancellation only; pending exact window & conditions) |
| Returns & exchanges | Accepted only for damaged, defective, or incorrect items, with an unboxing video. | Not implemented yet (pending return deadline & return shipping responsibility) |
| Refunds | Processed within 5–7 business days. | Partial (Razorpay webhook refund sync only; no policy page or COD/in-app refund workflow) |
| Support & contact | WhatsApp / Call: `7803963389`, `9009762041`; Support email: `kanakkhitoliya123@gmail.com`. | Partial (Topbar/Footer show `7803963389` only; `ContactUs.jsx` still has placeholders; pending primary WhatsApp selection) |

## Pending client clarifications

| Area | Decision or information needed | Status |
|---|---|---|
| Free shipping boundary | Confirm whether orders of **exactly ₹999** qualify for free shipping (`>= ₹999`) or only orders strictly above ₹999 (`> ₹999`). | Awaiting client |
| Indore local delivery | Confirm **Indore-specific delivery charges** (same ₹70 / free above ₹999 rule, reduced local fee, or local pickup). | Awaiting client |
| Cancellation rules | Confirm **exact cancellation window** (12 hours vs 24 hours), exact trigger for **"customization work begins"**, and prepaid vs COD refund/fee terms. | Awaiting client |
| Return deadline | Confirm **return request deadline** (e.g., within 24 hours, 48 hours, or 7 days of delivery) to submit an unboxing video. | Awaiting client |
| Custom order COD | Confirm **COD eligibility for customized products** (prepaid-only, COD allowed, or partial advance). | Awaiting client |
| Return shipping | Confirm **return shipping responsibility** (seller arranges/reimburses reverse pickup vs buyer pays) for damaged/defective/incorrect claims. | Awaiting client |
| Post-dispatch transit | Confirm **estimated delivery time after dispatch** (transit days for Indore local vs Pan-India) for checkout and order status messaging. | Awaiting client |
| Primary WhatsApp | Confirm **primary WhatsApp number** between `7803963389` and `9009762041` for `wa.me` links, Topbar, Footer, and Contact page. | Awaiting client |
| Hero image rights (K-25) | Confirm **commercial usage rights/licensing** for the restored homepage hero photograph (`frontend/src/assets/Hero-image.jpeg`, originally sourced from third-party URL `https://www.kheyo.com/wp-content/uploads/2024/09/03e017acthumbnail.jpeg`), or supply an original brand-owned photo to replace it. | Awaiting client |
| Store identity & policies | Confirm legal business name, registered/operating address in Indore, and approved public Privacy, Terms, Shipping, Cancellation, and Return & Refund policy text. | Awaiting Nisha |
| Ownership & operations | Nominate the owner-admin identity and the person responsible for hosting, domain, database, media, payments and mail accounts, renewals and alerts. Keep credentials in provider settings. | Awaiting Nisha |
| Launch scope | After acceptance testing, approve the launch payment methods, operating costs and go-live date. | Awaiting sign-off |

---

## Business requirements gap analysis

> [!IMPORTANT]
> Do not implement new shipping, cancellation, return, custom-order COD, or contact changes until the pending client clarifications above are confirmed.

### 1. Delivery coverage & shipping pricing
*Requirement: Pan-India delivery and local delivery in Indore; flat ₹70 shipping across India; free shipping on orders above ₹999.*

- **Existing implementation:**
  - [orderController.js](file:///c:/Karigari/Karigari-Development/backend/controllers/orderController.js#L11) hardcodes `FLAT_SHIPPING_RATE = 50` and assigns `shippingPrice = FLAT_SHIPPING_RATE` without inspecting order subtotal or address location.
  - [Checkout.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Cart/Checkout.jsx#L12) hardcodes `SHIPPING_COST = 50` and displays `Rs 50` for all carts and addresses.
  - [FeaturesSection.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Products/FeaturesSection.jsx#L15-L18), [ProductInfo.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/product/ProductInfo.jsx#L48), and [CartDrawer.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Layout/CartDrawer.jsx#L53-L55) show generic `"Shipping charges are shown at checkout"` copy.
- **Missing functionality:**
  - Server-authoritative threshold calculation (`₹70` vs `₹0` around ₹999), Indore local rate handling, India-only/serviceability validation on `shippingAddress`, shared shipping quote/rules exposure for the frontend, and free-shipping threshold indicator in cart/checkout.
- **Required modifications:**
  - **Backend:** Add a shared shipping calculation helper in `orderController.js` (and expose shipping rules via `/api/orders/options` or a `/api/orders/quote` endpoint); validate serviceable country/state/city/postal code formats.
  - **Frontend:** Replace hardcoded `SHIPPING_COST = 50` in `Checkout.jsx` with dynamic server-aligned calculation based on subtotal and city/Indore rule; update `CartDrawer.jsx`, `FeaturesSection.jsx`, `ProductInfo.jsx`, and a new Shipping Policy page.
- **Dependencies:** Client confirmation on **exact ₹999 threshold** (`>=` vs `>`) and **Indore-specific delivery charges**.
- **Acceptance criteria:** Cart/Checkout and persisted `Order.shippingPrice` match across subtotals below, equal to, and above ₹999 and across Indore vs rest-of-India addresses; unserviceable addresses are rejected with a clear validation error; unit and integration tests cover boundary totals.

### 2. Dispatch timelines & customized / made-to-order products
*Requirement: Ready-made items dispatched within 2–3 business days; customized or made-to-order products dispatched within 5–10 business days depending on design.*

- **Existing implementation:**
  - [product.js](file:///c:/Karigari/Karigari-Development/backend/models/product.js) stores only `name, image, brand, category, description, price, countInStock, rating, numReviews`—no product type (`ready-made` vs `customized`/`made-to-order`) or dispatch lead-time fields.
  - [productAdminRoutes.js](file:///c:/Karigari/Karigari-Development/backend/routes/productAdminRoutes.js) and [AdminProductsPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminProductsPage.jsx) have no UI or API support for product type or lead time.
  - [CustomCrochet.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/CustomCrochet.jsx#L6) is a static showcase page stating an outdated `"7–14 days"` estimate and linking to `/contact`.
  - [orderController.js](file:///c:/Karigari/Karigari-Development/backend/controllers/orderController.js#L47) and [Checkout.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Cart/Checkout.jsx#L183-L207) allow `COD` for every cart without checking item customization status.
- **Missing functionality:**
  - Product classification (`ready-made` vs `customized`) and dispatch SLA metadata in DB/Admin; order-item lead-time snapshot; accurate dispatch & post-dispatch transit messaging on product, custom-order, checkout, and order-detail screens; COD gating for customized items if required.
- **Required modifications:**
  - **Backend:** Extend `Product` schema, `productValidators.js`, and `productAdminRoutes.js` with `productType` / `isCustomizable` and `dispatchDaysMin`/`dispatchDaysMax`; snapshot lead-time/customization flag on `Order.orderItems`; enforce COD eligibility in `addOrderItems` and `/api/orders/options`.
  - **Frontend:** Add classification/lead-time controls to `AdminProductsPage.jsx`; update `CustomCrochet.jsx` (`5–10 business days`), `ProductInfo.jsx`, `Checkout.jsx` (payment-method eligibility & dispatch estimate), and `OrderDetailPage.jsx`.
- **Dependencies:** Client confirmation on **COD eligibility for customized products** and **estimated delivery time after dispatch**.
- **Acceptance criteria:** Admin can mark products as ready-made (`2–3 business days`) or customized (`5–10 business days`); storefront and checkout display matching dispatch & delivery windows; if customized items forbid COD, both Checkout UI and `POST /api/orders` enforce it.

### 3. Order cancellations
*Requirement: Orders can be cancelled within 12–24 hours or before dispatch / customization work begins.*

- **Existing implementation:**
  - [adminOrderRoutes.js](file:///c:/Karigari/Karigari-Development/backend/routes/adminOrderRoutes.js#L67-L95) provides `PUT /api/admin/orders/:id/cancellation` (admin-only), which restores stock transactionally **only** for unpaid `COD` orders before `Shipped`/`Delivered`.
  - [AdminOrdersPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminOrdersPage.jsx#L50-L55) exposes the admin cancel form for eligible unpaid COD orders.
  - [order.js](file:///c:/Karigari/Karigari-Development/backend/models/order.js#L82) tracks `fulfillmentStatus` (`Placed`, `Confirmed`, `Processing`, `Ready to ship`, `Shipped`, `Delivered`, `Cancelled`) with no explicit customization-started flag or `cancelledAt` timestamp.
  - [OrderDetailPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/OrderDetailPage.jsx) and [checkoutRoutes.js](file:///c:/Karigari/Karigari-Development/backend/routes/checkoutRoutes.js) provide **no** customer cancellation route/button and **no** prepaid order cancellation/refund trigger.
- **Missing functionality:**
  - Customer-facing cancellation flow (or guided request) enforcing the confirmed hour window and pre-dispatch/pre-customization rule; explicit `customizationStarted` state/step; prepaid cancellation + refund initiation workflow; public Cancellation Policy text.
- **Required modifications:**
  - **Backend:** Add cancellation eligibility helper (time window from `createdAt`, `fulfillmentStatus`, and customization state), customer `POST /api/orders/:id/cancel` (if self-service is enabled), `cancelledAt` / `cancelledBy` fields on `Order`, and prepaid refund handling in `adminOrderRoutes.js` / `paymentController.js`.
  - **Frontend:** Show cancellation cutoff & cancel action (or pre-filled support action) on `OrderDetailPage.jsx`; update `AdminOrdersPage.jsx` to mark customization-started state and handle prepaid cancellations; publish Cancellation Policy page.
- **Dependencies:** Client confirmation on **exact cancellation window (12h vs 24h)**, **exact definition/trigger of "customization work begins"**, and prepaid vs COD cancellation handling.
- **Acceptance criteria:** Eligible orders cancel cleanly and restore stock once; orders past the window, shipped, or with customization started are blocked with clear error feedback; prepaid cancellations trigger/track the corresponding refund.

### 4. Returns & exchanges (with unboxing video)
*Requirement: Returns or exchanges are accepted only for damaged, defective, or incorrect items, with an unboxing video.*

- **Existing implementation:**
  - [ProductInfo.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/product/ProductInfo.jsx#L61-L69) only displays `"For a question about a return, contact the shop with your order reference."`
  - Neither [order.js](file:///c:/Karigari/Karigari-Development/backend/models/order.js), [adminOrderRoutes.js](file:///c:/Karigari/Karigari-Development/backend/routes/adminOrderRoutes.js), [OrderDetailPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/OrderDetailPage.jsx), nor [AdminOrdersPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminOrdersPage.jsx) supports return/exchange requests, unboxing video evidence, or return lifecycle statuses.
- **Missing functionality:**
  - Return/exchange request model & workflow, post-delivery submission deadline check against `deliveredAt`, unboxing video upload or structured support-channel submission tracking, admin approval/rejection & exchange/restock handling, and public Return & Exchange Policy page.
- **Required modifications:**
  - **Backend:** Add `returnRequest` subdocument on `Order` (`status`, `type` return/exchange, `reason`, `videoUrl`/reference, `requestedAt`, `resolvedAt`) and customer/admin return routes enforcing `isDelivered` and the post-delivery deadline.
  - **Frontend:** Add Return & Exchange Policy page; add eligible post-delivery return request UI (or guided WhatsApp/email submission with KG order reference and unboxing video instructions) on `OrderDetailPage.jsx`; add return review controls in `AdminOrdersPage.jsx`.
- **Dependencies:** Client confirmation on **return request deadline**, **return shipping responsibility**, and whether unboxing videos are submitted via WhatsApp/email or uploaded directly in-app.
- **Acceptance criteria:** Customers see the damaged/defective/incorrect + unboxing video policy before purchase and on delivered orders; requests outside the confirmed post-delivery window are rejected; admin can review and resolve return/exchange claims per order.

### 5. Refunds (5–7 business days)
*Requirement: Refunds processed within 5–7 business days.*

- **Existing implementation:**
  - [paymentController.js](file:///c:/Karigari/Karigari-Development/backend/controllers/paymentController.js#L82-L100) syncs Razorpay `refund.created`, `refund.processed`, and `refund.failed` webhook events onto `Order.paymentResult` (`refundedAmount`, `refundStatus`).
  - [OrderDetailPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/OrderDetailPage.jsx#L87), [AdminOrdersPage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminOrdersPage.jsx#L40), and [AdminHomePage.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/AdminHomePage.jsx#L29) display `refundStatus`/`refundedAmount` and net them from dashboard payments received.
- **Missing functionality:**
  - Public Refund Policy page stating the `5–7 business days` processing SLA, COD refund method handling (e.g., UPI/bank payout for approved damaged-item COD returns), and admin UI to initiate/record refunds without leaving the admin console (or documented Razorpay dashboard SOP).
- **Required modifications:**
  - **Backend:** Optional admin refund initiation endpoint via Razorpay SDK + COD refund status/reference fields on `Order`.
  - **Frontend:** Add Refund Policy page and show expected `5–7 business days` timeline alongside pending refund statuses in `OrderDetailPage.jsx`.
- **Dependencies:** Client confirmation on **cancellation terms**, **return shipping responsibility**, and Razorpay live merchant setup.
- **Acceptance criteria:** Refund Policy clearly communicates `5–7 business days`; prepaid refund webhook tests pass; `OrderDetailPage.jsx` and `AdminHomePage.jsx` accurately reflect full/partial/pending refunds.

### 6. Support channels, contact details & public policy pages
*Requirement: WhatsApp/Call: 7803963389, 9009762041; Support email: kanakkhitoliya123@gmail.com; Indore location.*

- **Existing implementation:**
  - [Topbar.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Layout/Topbar.jsx) and [Footer.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/components/Common/Footer.jsx) show `7803963389` and `Indore, Madhya Pradesh`, but omit `9009762041`, `kanakkhitoliya123@gmail.com`, and policy page links.
  - [ContactUs.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/pages/ContactUs.jsx#L33-L54) contains **outdated placeholder data**: `hello@karigari.com`, `+91 99999 99999`, and `Jaipur, Rajasthan, India`.
  - [App.jsx](file:///c:/Karigari/Karigari-Development/frontend/src/App.jsx) has no public routes for Shipping, Cancellation, Return & Refund, Privacy, or Terms policies.
  - [orderNotifications.js](file:///c:/Karigari/Karigari-Development/backend/services/orderNotifications.js#L33) uses `ORDER_ALERT_EMAIL` and `EMAIL_FROM` from environment settings (requires staging/production alignment with `kanakkhitoliya123@gmail.com` or verified sender).
- **Missing functionality:**
  - Consistent real contact details across `ContactUs.jsx`, `Topbar.jsx`, `Footer.jsx`, and notification templates; dedicated public policy routes/pages.
- **Required modifications:**
  - **Frontend:** Update `ContactUs.jsx`, `Topbar.jsx`, and `Footer.jsx` with the confirmed primary WhatsApp link, both phone numbers (`7803963389`, `9009762041`), `kanakkhitoliya123@gmail.com`, and `Indore, Madhya Pradesh`; add policy routes in `App.jsx` and link them in `Footer.jsx` and `Checkout.jsx`.
  - **Backend / Config:** Align `ORDER_ALERT_EMAIL` / support footer in `emailTemplates.js` when live mail is configured.
- **Dependencies:** Client confirmation on **primary WhatsApp number** (`7803963389` vs `9009762041`) and approval of policy page text.
- **Acceptance criteria:** Zero placeholder contact values (`hello@karigari.com`, `99999 99999`, `Jaipur`) remain; primary WhatsApp link, both phone numbers, and support email render and work across mobile/tablet/desktop; all policy links resolve with HTTP 200.
