# Production readiness tracker

**9 December 2026 · development branch · HOLD real orders and handover.** This document updates the 23 findings in the Phase 1 audit. “Implemented” means the code exists on this branch; production, browser and provider acceptance remain separate. The source snapshot is commit 4fed607. Nisha has no admin account and has not approved a shipping policy. Kanishka approved separate free staging resources with synthetic data.

| Audit ID | Priority | Development result | Evidence or remaining acceptance gate |
|---|---|---|---|
| K-01 Owner role | P0 | Implemented, locally checked | Customer-only public signup, verified Google identity, explicit owner provisioning. Role guard and signup tests pass. A disposable operator signed in and completed the hosted admin flow, then its admin role was removed and sessions revoked. Verify Nisha’s own first sign-in separately. |
| K-02 Payment integrity | P0 | Sandbox implementation, live disabled | Order binding, server amount, signature and capture checks. Fixture tests pass. Run real test-mode callback and webhook reconciliation. |
| K-03 Packing | P0 | Implemented | Recipient, phone, state and items captured on new orders; admin packing detail and manual tracking. The staging admin displayed the synthetic recipient, address, items and shipping and saved manual tracking. Nisha’s independent mobile packing test is still due. |
| K-04 Shipping | P0 | Owner decision pending | Conflicting free-shipping claims removed. Existing flat ₹50 remains provisional. Confirm boundary, zone and value before enabling orders. |
| K-05 Release baseline | P0 | Development baseline preserved | The Karigari Vercel production deployment and Render Karigari-1 last successful live deployment both point to 618a9ff on main. The only tracked change between that commit and the original local HEAD bf64481 is Interview_Prep.md. Configuration parity and a staging rollback rehearsal remain open. |
| K-06 Checkout contract | P1 | Implemented for Test Mode | Checkout options come from backend; buyer can resume from order details. Validate modal, dismissal, late capture and script-load failure on staging. |
| K-07 Payment operations | P1 | Partial | Raw signed callbacks, capture checks, duplicate-safe paid transition, order-level reconciliation and refund event summaries. Verify missed/out-of-order events, ambiguous gateway creation and the provider dashboard procedure; periodic reconciliation and live approval remain open. |
| K-08 Inventory and retries | P1 | Partial | Stable per-tab checkout key, replay response and fingerprint; transactional production checkout and pre-dispatch COD cancellation. Test final-unit concurrency, inventory after interruption, multi-device retries, prepaid reservation expiry and late captures before live payments. |
| K-09 Confirmation | P1 | Implemented | Owned order lookup replaces fallback ID. No automatic claim that a parcel shipped or email arrived. Browser error, empty, stale-session and deep-link checks pending. |
| K-10 Lifecycle | P1 | Partial | Unique KG reference derived from full ObjectId works for old/new orders. Separate fulfillment, tracking, COD collection and cancellation. Returns intake and merchant policy pending. |
| K-11 Alerts/support | P1 | Partial | Owner and buyer notices persisted with COD order, status-update events, retry/lease, idempotency key and visible status; opt-in test inbox or simulated sink. Contact routes to existing shop Instagram. Verify mailbox/domain, support identity and retry recovery with owner. |
| K-12 Product claims | P1 | Partial | Removed invented discount, mock ratings, static delivery date and blanket return statement on main detail page. Gift note reaches packing detail. Owner must review remaining merchandising copy and assets, including third-party hero image commercial rights (K-25). |
| K-13 Stock/cart | P1 | Partial | No zero-to-ten stock fallback; stock constraints on major add/quantity paths and server checks. Browser-local vs cross-device cart, repeat-add semantics and concurrent cart API writes need acceptance. |
| K-14 Discovery/admin visibility | P1 | Partial | Navbar search reaches API, keywords use literal matching, server applies maximum price before pagination, admin fetches all catalog pages. Test later pages in both interfaces and assess admin volume. |
| K-15 Images/dependencies | P1 | Partial | Removed affected Cloudinary SDK and adapter from backend manifest/lockfile. Direct signed provider upload validates size, declared type and bytes. Mock upload response verified. Real upload/restart, historical assets and a complete registry advisory scan are pending. |
| K-16 Hosting/recovery | P1 | Plan and readiness probe | API awaits MongoDB startup and exposes /ready. See Handover for costs, staging, alerts, backups and rollback. Verify real plans, restore point, recovery time, TLS and ownership. |
| K-17 Accounts/privacy | P1 | Partial | Expiring single-use recovery proof, password-change token invalidation, explicit OAuth state, customer-only signup, restricted admin projection, sanitized server errors and reduced logging. Staging OAuth, logout/expiry, recovery email and cross-account review remain. |
| K-18 Sales/scale | P1 | Partial | Dashboard totals recorded payments minus processed refunds; manual COD collection. Large order/user lists and date-based reconciliation still need work at volume. |
| K-19 Quality | P1 | Improved | Production build, lint, syntax and local regression tests. Disposable replica-set integration script included. Disposable replica-set integration run passed. Fresh CI install and full dependency scan are still required. |
| K-20 Policies | P1 | Owner decision pending | No refund period, delivery promise or legal identity assumed. Owner-approved privacy, terms, shipping, cancellation and refund pages are required before launch. |
| K-21 Usability/SEO | P2 | Partial | Route fallback, route code splitting, metadata, favicon type, robots rules, accessible admin action names and mobile product links. Still verify keyboard, screen reader and physical mobile/tablet; approved domain needed for canonical URLs, social image and sitemap. |
| K-22 Configuration | P2 | Partial | Environment matrix, test-mode gating, shared frontend API origin, optional OAuth startup and clearer validation messages. Full dependency/secret-history review and actual production config verification remain. |
| K-23 Carrier/alerts | P3 | Deferred by design | Manual courier details are implemented. Owner volume and budget should determine automated booking and low-stock alerts. |

## Test record

| Test group | Status | Evidence or next verification |
|---|---|---|
| Backend automated regressions | Passed | 24 Node tests/subtests exercised controllers, schema, role checks, token invalidation, upload representation, sandbox mode and duplicate capture event behavior. Model and gateway calls were simulated where indicated in the tests. |
| Express guest/health routing | Passed | In-process HTTP through actual middleware. Guest profile/history/admin orders/wishlist returned 401. Disconnected readiness returned 503. |
| Frontend production build and lint | Passed | Vite produced storefront and lazy route chunks. Entry bundle still exceeds the default 500 kB warning threshold. |
| Backend syntax / working-tree whitespace | Passed | JavaScript syntax checks and git diff --check. |
| Disposable MongoDB/HTTP purchase and dispatch | Passed | On 9 December the integration script ran with a writable temporary directory against its own local replica set. Registration, admin login, product creation, COD totals, duplicate submission, tracking, collection, cancellation and inventory assertions passed. This was an HTTP/API test. Hosted browser workflows still require the separate staging deployment. |
| Hosted browser checkout and fulfillment | Passed | Two synthetic COD orders exercised customer checkout, admin processing, manual tracking, COD collection, cancellation and customer history. See the staging results below. |
| Responsive and accessibility | Not Tested in full | Order detail fit the three viewport widths tested. A screen-reader and keyboard audit is pending. The cart remove button has no accessible name. |
| Current complete dependency scan | Blocked | Registry unavailable. Removed the previously matched Cloudinary package, but this is not a clean scan of the remaining dependency tree. |
| Razorpay gateway, interrupted callback, refund, mail, Cloudinary persistence, Google OAuth and restore rehearsal | Not Tested | No live service calls or real customer data used; use the approved staging checklist below. |

## Development preservation

On 9 December 2026, all 9,717 original source paths matched the saved baseline 4fed607 using Git content hashes. The development branch passed git fsck. A complete local Git bundle through 7c5458d passed git bundle verify. GitHub read access succeeded and confirmed main at 618a9ff. The development branch has its own Vercel preview exclusion.

## Staging provisioning record

| Component | Verified on 9 December 2026 | Next dependency |
|---|---|---|
| Render | Created the $0 API service karigari-api-staging, Singapore, in the Staging environment. Render checked out 38363bc, with manual deploys and /ready health checks. The first deployment failed before readiness. After the authorized allowlist change the retry at 38363bc reported MongoDB connected and Live. | Public /ready returned 200 and hosted COD customer and admin workflows passed. Restore and rollback rehearsal remains open. |
| MongoDB Atlas | Separate project and cluster both named karigari-staging. Atlas showed Active and Free. AWS Mumbai, 512 MB, $0/hour. Sample data and automatic security setup were unchecked. | Verified a staging-only SCRAM application user with readWrite on karigari_staging. Render has the staging connection setting. Added the two approved Singapore IP ranges for this project only. The API connected on redeploy. |
| Source | GitHub ls-remote verified development/production-readiness at 38363bc29f5c7138544fe013f991391864fcc13a, identical to local HEAD at publication. Remote main was still 618a9ff. | Both Render services showed Live on the same commit. |
| Frontend and payments | The Vercel workspace containing karigari-sigma.vercel.app is on Hobby. The free Render static site built commit 38363bc and went Live. Set /* to rewrite to /index.html and X-Robots-Tag to noindex, nofollow. Razorpay is disabled for COD testing. | The frontend and API communicated successfully. Hosted Razorpay and mailbox checks remain pending. |

## Hosted acceptance results — 9 December 2026

Storefront https://karigari-staging.onrender.com and API https://karigari-api-staging.onrender.com/ready. Both services deployed commit 38363bc. Staging uses synthetic records, simulated mail and disabled payments. The provisional shipping amount used below is a test value.

| Check | Result | Evidence |
|---|---|---|
| Readiness, browser routing and API origin | Passed | /ready and the catalogue returned 200 with the staging storefront origin allowed. A fresh /checkout request returned 200 HTML with noindex. Guest requests to profile, customer history and admin orders each returned 401. |
| Customer and admin sign-in | Passed | Created two synthetic accounts via the storefront, signed out and signed back in. Only the specifically provisioned QA operator used the admin panel. After testing, Atlas showed its isAdmin flag false and tokenVersion 1. |
| Admin product, navigation and cart | Passed | Created an item priced at ₹180 with stock 3. Catalogue pagination reached page 5 of 5 with the synthetic catalogue. A guest cart survived reload, updated from ₹100 to ₹200, and showed an empty state after removal. |
| Buyer checkout, order and confirmation | Passed | Incomplete delivery details kept checkout on the address step. Two units totalled ₹360 plus ₹50 shipping. The buyer received KG-37OQ5QQFW6GR4C1PEKF and opened the matching ₹410 order details. |
| Packing, delivery and collection | Passed | Admin confirmed, processed, packed, shipped and marked delivery. The buyer saw Delivered, Paid, ₹410 and QA Courier tracking QA-STAGE-001 after admin recorded collection. Placed notices for owner and customer showed simulated. |
| Cancellation and stock | Passed | A separate ₹230 order, KG-37OQ5UUDKZJVET3R4MF, was cancelled before dispatch. Buyer history showed Cancelled and Delivered on their respective orders. The original product returned to stock 1 in both admin and public catalogue. |
| Order detail layout | Passed for measured widths | At requested viewport widths 390, 768 and 1280 px, document width matched visible width with the tracking line present. No whole-page horizontal overflow was detected on this screen. |
| Cart icon accessibility (K-21, P2) | Failed | The trash icon for cart removal, search icon and drawer close button lacked accessible names. Add descriptive button labels and verify them by keyboard and accessible role. |
| Hosted last-unit race and order replay | Blocked | The additional staging check was started, but automatic approval review rejected retrieval of its result because of possible external telemetry. Execution effects are unverified. No retry or hosted pass recorded. The local duplicate-submit test is separate. |
| External integrations and handover | Not Tested | No hosted Razorpay payment, actual email delivery, staging media upload/restart, Google OAuth or backup restore was exercised in this run. Nisha’s shipping approval and owner acceptance remain outstanding. |

## Staging acceptance sequence

1. **Customer** — sign up a fixture, sign in/out, recover password in an isolated test inbox, sign in with Google, expire a session and verify guest/customer/admin boundaries. Open the app with old browser storage. Check account isolation on a shared device.
2. **Catalog** — seed more than 50 items. Search, sort and filter across pages, view real photos, exercise wishlist, retry failed loads, edit cart quantity, reload and remove. Verify zero stock and the final unit.
3. **COD** — enter a different recipient, add a gift note, inspect shipping quote, test incomplete input, pause network on submit, reload/retry, confirm a single order/stock change, and compare the reference and amount across owner/customer screens.
4. **Owner** — independently create/edit a product, upload an image, restart/redeploy staging and verify the identical secure URL. Pack a fixture, advance status, enter manual tracking and record COD collection. Cancel a second fixture before dispatch and verify one stock restoration. Check both inbox/sink statuses and failure handling.
5. **Payment** — enable only Test Mode; test success, decline, modal dismissal, interrupted verification, wrong amount/currency binding, duplicate and out-of-order signed events, provider downtime, late refund and reconciliation. No production funds, real refunds or customer notifications.
6. **Release** — run full clean-install checks, dependency review, narrow/wide viewport checks, keyboard navigation, error/empty/loading states, representative cold/warm latency and peak-order concurrency. Rehearse data restore and app rollback, record results and client sign-off.

Release acceptance requires closure of all P0s for the selected launch scope and P1s before client handover. Keep COD-only if prepaid verification or stock reservations are outstanding. The full launch, billing changes, production data operations and any live payment enablement require separate approval.


### K-25 · P1 · Homepage hero photograph fails to load

- **Feature and file** — Storefront homepage, `frontend/src/components/Layout/Hero.jsx` and `frontend/src/assets/Hero-image.jpeg`.
- **Third-party source and rights flag** — The original implementation (`e397e56`) and development commit `38363bc` referenced the third-party external URL `https://www.kheyo.com/wp-content/uploads/2024/09/03e017acthumbnail.jpeg`. **Client confirmation required:** because this photograph originated from an external third-party site (`kheyo.com`), Nisha and Kanishka must confirm commercial usage rights/licensing for Karigari or replace `frontend/src/assets/Hero-image.jpeg` with an original brand-owned photograph before production launch.
- **Evidence and impact** — Staging completed the hero image request with a decoded width of zero. The original Khe-Yo URL timed out / displayed Cloudflare error 522. The heading, overlay and Shop Now link remained visible. The featured collection photo and eight New Arrivals fixture images each decoded at 960 px. This was a failure of the external image dependency because the source used an absolute third-party URL not bundled by Vite. Production symptoms were reported by Kanishka.
- **Repair and dependency** — Recovered the exact original `1024x512` JPEG (`70,166` bytes) from the 13 September 2024 (`20240913040812`) Wayback Machine capture of the original URL and added it as `frontend/src/assets/Hero-image.jpeg`. Updated `frontend/src/components/Layout/Hero.jsx` to import and bundle it via Vite while preserving the overlay, typography, and responsive classes (`min-h-[340px] h-[55vh] md:h-[75vh] object-cover object-center`, `#2A2420` container fallback, and `1024x512` dimension attributes).
- **Complexity and acceptance** — Local `eslint .` and `vite build` passed, emitting `dist/assets/Hero-image-CS0QeiuB.jpeg` (`70.17 kB`). Local production-bundle browser preview confirmed HTTP 200 image delivery, centered hero composition, and zero page-level horizontal overflow at 390×844, 768×1024, and 1280×800. Recheck on the hosted staging website after redeploying before marking complete.
- **Status** — Implemented locally; hosted staging verification and client commercial-rights confirmation pending.

### K-26 · P2 · New Arrivals mobile carousel button overlap

- **Feature and file** — Storefront homepage carousel, `frontend/src/components/Products/NewArrivals.jsx`.
- **Evidence and impact** — On mobile (`390×844`), the absolute-positioned `<` / `>` scroll buttons (`right-0 top-1/2 -translate-y-1/2`) overlapped the centered subtitle text (`Discover our latest collection of handcrafted crochet items.`). Additionally, the scroll-state `useEffect` only ran on initial mount, leaving scroll button enabled/disabled states stale when products loaded asynchronously.
- **Repair and dependency** — Positioned the scroll button group in normal centered flow below the subtitle on mobile (`flex justify-center space-x-2` with `mb-4 md:mb-8` on `<p>`), while preserving the original right-aligned absolute layout at `md:` (`>= 768px`) tablet/desktop viewports (`md:absolute md:right-0 md:top-1/2 md:-translate-y-1/2`). Added `type="button"`, descriptive `aria-label`s, and `[products.length, loading]` + window `resize` handling in `useEffect`.
- **Complexity and acceptance** — Local `eslint .` and `vite build` passed. Local production-bundle browser preview with 5 sample products verified zero button/subtitle overlap, working left/right carousel scroll, and zero page-level horizontal overflow at 390×844, 768×1024, and 1280×800. Recheck on the hosted staging website after redeploying before marking complete.
- **Status** — Implemented locally; hosted staging verification pending.
