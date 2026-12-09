# Production readiness tracker

**9 December 2026 · development branch · HOLD real orders and handover.** This document updates the 23 findings in the Phase 1 audit. “Implemented” means the code exists on this branch; production, browser and provider acceptance remain separate. The source snapshot is commit 4fed607. Nisha has no admin account and has not approved a shipping policy. Kanishka approved separate free staging resources with synthetic data.

| Audit ID | Priority | Development result | Evidence or remaining acceptance gate |
|---|---|---|---|
| K-01 Owner role | P0 | Implemented, locally checked | Customer-only public signup, verified Google identity, explicit owner provisioning. Role guard and signup tests pass. Verify the first owner sign-in on staging. |
| K-02 Payment integrity | P0 | Sandbox implementation, live disabled | Order binding, server amount, signature and capture checks. Fixture tests pass. Run real test-mode callback and webhook reconciliation. |
| K-03 Packing | P0 | Implemented | Recipient, phone, state and items captured on new orders; admin packing detail and manual tracking. Confirm owner can pack from a real fixture purchase on mobile. |
| K-04 Shipping | P0 | Owner decision pending | Conflicting free-shipping claims removed. Existing flat ₹50 remains provisional. Confirm boundary, zone and value before enabling orders. |
| K-05 Release baseline | P0 | Development baseline preserved | The Karigari Vercel production deployment and Render Karigari-1 last successful live deployment both point to 618a9ff on main. The only tracked change between that commit and the original local HEAD bf64481 is Interview_Prep.md. Configuration parity and a staging rollback rehearsal remain open. |
| K-06 Checkout contract | P1 | Implemented for Test Mode | Checkout options come from backend; buyer can resume from order details. Validate modal, dismissal, late capture and script-load failure on staging. |
| K-07 Payment operations | P1 | Partial | Raw signed callbacks, capture checks, duplicate-safe paid transition, order-level reconciliation and refund event summaries. Verify missed/out-of-order events, ambiguous gateway creation and the provider dashboard procedure; periodic reconciliation and live approval remain open. |
| K-08 Inventory and retries | P1 | Partial | Stable per-tab checkout key, replay response and fingerprint; transactional production checkout and pre-dispatch COD cancellation. Test final-unit concurrency, inventory after interruption, multi-device retries, prepaid reservation expiry and late captures before live payments. |
| K-09 Confirmation | P1 | Implemented | Owned order lookup replaces fallback ID. No automatic claim that a parcel shipped or email arrived. Browser error, empty, stale-session and deep-link checks pending. |
| K-10 Lifecycle | P1 | Partial | Unique KG reference derived from full ObjectId works for old/new orders. Separate fulfillment, tracking, COD collection and cancellation. Returns intake and merchant policy pending. |
| K-11 Alerts/support | P1 | Partial | Owner and buyer notices persisted with COD order, status-update events, retry/lease, idempotency key and visible status; opt-in test inbox or simulated sink. Contact routes to existing shop Instagram. Verify mailbox/domain, support identity and retry recovery with owner. |
| K-12 Product claims | P1 | Partial | Removed invented discount, mock ratings, static delivery date and blanket return statement on main detail page. Gift note reaches packing detail. Owner must review remaining merchandising copy and assets. |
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
| Browser E2E, console/network, mobile/tablet/desktop and assistive tech | Blocked | Local browser preview timed out in the audit. Loopback API testing subsequently passed. The Atlas staging cluster is active. A hosted staging application is still pending. |
| Current complete dependency scan | Blocked | Registry unavailable. Removed the previously matched Cloudinary package, but this is not a clean scan of the remaining dependency tree. |
| Razorpay gateway, interrupted callback, refund, mail, Cloudinary persistence, Google OAuth and restore rehearsal | Not Tested | No live service calls or real customer data used; use the approved staging checklist below. |

## Development preservation

On 9 December 2026, all 9,717 original source paths matched the saved baseline 4fed607 using Git content hashes. The development branch passed git fsck. A complete local Git bundle through 7c5458d passed git bundle verify. GitHub read access succeeded and confirmed main at 618a9ff. The development branch has its own Vercel preview exclusion.

## Staging provisioning record

| Component | Verified on 9 December 2026 | Next dependency |
|---|---|---|
| Render | Kanishka's workspace has a separate project named karigari-api-staging and an empty Staging environment. The connected Karigari repository offered only main. | Make the tested branch available, select the Free instance and record the service outbound IP ranges. |
| MongoDB Atlas | Separate project and cluster both named karigari-staging. Atlas showed Active and Free. AWS Mumbai, 512 MB, $0/hour. Sample data and automatic security setup were unchecked. | Configure database-scoped application access and the staging service IP allowlist before verifying connectivity. |
| Source | GitHub successfully returned the main branch at 618a9ff. The branch-only push stopped during Git Credential Manager startup, before ref updates. The development checkout now has origin configured; branch publication awaits authenticated push. | Verify the hosted commit before deploying the API. |
| Frontend and payments | The Vercel workspace containing karigari-sigma.vercel.app is on Hobby. No staging frontend URL or hosted Razorpay transaction has been verified. | Await the staging host choice, connect the API and run COD before the gateway tests. |

## Staging acceptance sequence

1. **Customer** — sign up a fixture, sign in/out, recover password in an isolated test inbox, sign in with Google, expire a session and verify guest/customer/admin boundaries. Open the app with old browser storage. Check account isolation on a shared device.
2. **Catalog** — seed more than 50 items. Search, sort and filter across pages, view real photos, exercise wishlist, retry failed loads, edit cart quantity, reload and remove. Verify zero stock and the final unit.
3. **COD** — enter a different recipient, add a gift note, inspect shipping quote, test incomplete input, pause network on submit, reload/retry, confirm a single order/stock change, and compare the reference and amount across owner/customer screens.
4. **Owner** — independently create/edit a product, upload an image, restart/redeploy staging and verify the identical secure URL. Pack a fixture, advance status, enter manual tracking and record COD collection. Cancel a second fixture before dispatch and verify one stock restoration. Check both inbox/sink statuses and failure handling.
5. **Payment** — enable only Test Mode; test success, decline, modal dismissal, interrupted verification, wrong amount/currency binding, duplicate and out-of-order signed events, provider downtime, late refund and reconciliation. No production funds, real refunds or customer notifications.
6. **Release** — run full clean-install checks, dependency review, narrow/wide viewport checks, keyboard navigation, error/empty/loading states, representative cold/warm latency and peak-order concurrency. Rehearse data restore and app rollback, record results and client sign-off.

Release acceptance requires closure of all P0s for the selected launch scope and P1s before client handover. Keep COD-only if prepaid verification or stock reservations are outstanding. The full launch, billing changes, production data operations and any live payment enablement require separate approval.
