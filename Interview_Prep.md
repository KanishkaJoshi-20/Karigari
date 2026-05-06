# 🎤 Karigari — SDE Intern Interview Preparation

---

## STEP 1: Setting the Background

**Karigari** is a full-stack e-commerce web application built specifically for **handmade crochet products**.

### Problem It Solves
Artisans who make crochet items have no proper digital storefront. They rely on Instagram DMs or WhatsApp to take orders — which is completely unscalable, unprofessional, and hard to manage. Karigari gives them a production-grade store.

### Why I Chose This Project
It sits at the intersection of **real business impact** and **technical complexity**. It's not a toy CRUD app — it has authentication, payments, image management, order tracking, and an admin panel — things you'd see in a production system.

### Target Users
- **Customers** — browse and buy handcrafted crochet items
- **Store Admin** — manage products, track orders, handle inventory from one dashboard

---

## STEP 2: Tech Stack Explanation

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | React + Vite | Fast HMR, component-based, SPA routing |
| **State Management** | Redux Toolkit | Predictable global state for cart, auth, orders |
| **Backend** | Node.js + Express 5 | Non-blocking I/O, perfect for API-heavy apps |
| **Database** | MongoDB + Mongoose | Flexible schema for product variants, nested orders |
| **Auth** | JWT + Google OAuth (Passport.js) | Stateless auth + social login convenience |
| **Payments** | Razorpay | India-first payment gateway with strong webhook support |
| **Image Storage** | Cloudinary + Multer | Offloads image storage, CDN delivery globally |
| **Email** | Nodemailer | Async order confirmation emails |
| **Security** | Helmet, express-rate-limit, express-validator, CSRF | Production-grade security layer |

> **Why MERN over Django or Laravel?**  
> The entire stack is JavaScript — same language front to back. Reduces context switching and speeds up development significantly for a solo/small-team project.

---

## STEP 3: Explain the Action (Workflow)

### 🔐 User Registration & Auth
- User registers with email/password — password hashed with `bcryptjs` before storage
- Alternatively, sign in via **Google OAuth** using Passport.js
- Server issues a **JWT stored in an HTTP-only cookie**, validated on every protected route via `authMiddleware`

### 🛍️ Browsing & Cart
- Product catalog served from MongoDB
- `productSlice` in Redux fetches and caches products on the frontend
- Cart is **user-scoped** in `cartSlice` — clears on logout, loads from backend on login
- Prevents cart data leaking between different users

### ❤️ Wishlist
- Separate **MongoDB collection** linked to the user
- Implemented with Redux async thunks using **optimistic updates** — instant UI feedback while the server write happens in the background

### 💳 Checkout & Payment
1. Frontend calls backend → creates a **Razorpay order** with the amount
2. Razorpay returns an `order_id` → frontend opens Razorpay payment modal
3. After payment, Razorpay fires a **webhook** to `/api/payment/verify`
4. Backend verifies payment signature using **HMAC-SHA256**
5. Only on successful verification → order marked as `paid` in MongoDB

### 📧 Order Confirmation Email
- Fired **asynchronously** after order save using `setImmediate`
- Does not block the API response
- Fully formatted HTML email template with order summary via Nodemailer

### 🛠️ Admin Panel
- CRUD for products with Cloudinary image upload
- View and manage all orders and users
- Protected by `adminMiddleware` checking the `isAdmin` flag
- Only a **whitelisted admin email** can be elevated to admin role

### 🐛 Key Challenge Solved
When a user logged in via Google OAuth and then via normal login on the same account, Redux state was getting inconsistent — profile data wasn't merging correctly.

**Fix:** Normalized the user object on every auth response from the backend, ensuring a single source of truth regardless of auth method.

---

## STEP 4: Show the Result

### ✅ Final Outcome
A **production-ready e-commerce platform** with:
- Full shopping flow → browse → wishlist → cart → checkout → payment → confirmation email
- Role-based access — users vs. admin with protected routes
- Complete admin dashboard for product/order/user management
- Secure by default — rate limiting, input validation, CSRF protection, Helmet headers
- Images via Cloudinary CDN — faster load times vs. self-hosted

### 🚀 Future Improvements
1. **Redis caching** for product queries to reduce DB load
2. **Real-time order status** via WebSockets
3. **Search with Elasticsearch** for large product catalogs
4. **Microservices split** — separate payment service for independent scalability

---
---

# ❓ Interviewer Question Bank

## 📌 Warm-Up / Conversational Questions

1. **Why did you choose MongoDB over a relational database like PostgreSQL for this project?**
   *Answer:* E-commerce products often have highly variable attributes (e.g., sizes, colors, custom crochet requirements). MongoDB's schema-less document structure handles this polymorphic data naturally. Also, since Node.js/Express heavily uses JSON, storing data in BSON (JSON-like) makes serialization/deserialization seamless across the MERN stack.

2. **Walk me through what happens when a user adds a product to their cart.**
   *Answer:* The user clicks "Add to Cart", triggering a Redux action (`addToCart`). The action payload (product ID, name, price, image, qty) updates the global Redux state array `cart.cartItems`. The reducer then serializes the updated cart array and saves it to `localStorage`. This state persists across reloads without making constant API calls to the backend.

3. **How does your Google OAuth flow work end-to-end?**
   *Answer:* The frontend uses `@react-oauth/google` to let the user authenticate with Google, returning a Google credential token. This token is sent to our backend (`/api/users/google-login`). The backend uses the `google-auth-library` to securely verify the token's signature. If verified, the backend either finds the existing user or creates a new one, generates our own application JWT, and sends it back to the client for subsequent auth.

4. **Why Redux Toolkit over React Context API for state management?**
   *Answer:* Context API is great for low-frequency updates (like themes), but it triggers unnecessary re-renders for all consuming components whenever any state changes. Redux Toolkit provides fine-grained subscriptions. RTK also massively simplifies asynchronous logic with `createAsyncThunk` and eliminates the boilerplate compared to legacy Redux.

5. **What does your `authMiddleware` actually do?**
   *Answer:* The `protect` middleware extracts the JWT from the request headers (`Authorization: Bearer <token>`). It uses `jwt.verify()` to decode the token. If valid, it fetches the user from the database (excluding the password) and attaches it to `req.user`. It then calls `next()`. The `admin` middleware simply checks if `req.user && req.user.isAdmin` is true.

6. **How does Cloudinary fit into your image upload flow?**
   *Answer:* When an admin uploads an image, the frontend sends a `multipart/form-data` request. The Express backend uses `multer` to handle the incoming file buffer. We then upload this buffer directly to Cloudinary via their SDK. Cloudinary handles the storage and optimization, and returns a secure CDN URL, which we save in the MongoDB product document.

---

## 🔬 Deep Technical Follow-Up Questions

1. **JWT — Where do you store the JWT — localStorage or cookie? What are the security tradeoffs of each?**
   *Answer:* Currently, it's stored in `localStorage`.
   - *LocalStorage:* Easy to implement and immune to CSRF, but highly vulnerable to XSS (cross-site scripting). If an attacker runs malicious JS on the page, they can easily steal the token.
   - *HttpOnly Cookies:* Immune to XSS (JS cannot read it), but vulnerable to CSRF (Cross-Site Request Forgery). HttpOnly cookies are considered more secure, provided CSRF protection is implemented.

2. **Razorpay — How do you verify a payment isn't tampered with? Walk me through the HMAC-SHA256 signature verification.**
   *Answer:* When Razorpay succeeds on the frontend, it returns a `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. The backend recreates the signature by generating an HMAC SHA256 hex digest using `razorpay_order_id + "|" + razorpay_payment_id` combined with the Razorpay API Secret key. If the generated signature exactly matches the `razorpay_signature`, the payment is authentic.

3. **Async Email — Why `setImmediate` over `async/await` for the email? What's the difference between `setImmediate`, `process.nextTick`, and `setTimeout(fn, 0)`?**
   *Answer:* `async/await` blocks the API response until the email successfully sends. `setImmediate` queues the email task in the check phase of the Node event loop, allowing the Express API response to return immediately to the user.
   - `process.nextTick`: Executes immediately before the next event loop phase (highest priority, blocking).
   - `setTimeout(0)`: Executes in the timer phase.
   - `setImmediate`: Executes in the check phase (after I/O events).

4. **Redux Thunks — What's the difference between a Redux Thunk and Redux Saga? When would you prefer one over the other?**
   *Answer:* Thunks return a function instead of an action object, allowing side effects (like API calls). Sagas use ES6 Generators to run background watcher threads. Thunks are much easier to read and great for simple async logic (which fits RTK perfectly). Sagas are better for highly complex async flows (debouncing, racing, cancellation) but have a steep learning curve.

5. **Optimistic Updates — What happens if the wishlist API call fails after an optimistic update? How do you roll it back?**
   *Answer:* With an optimistic update, we update the UI immediately before the network resolves. If the `rejected` case of the thunk triggers (meaning the API call failed), we use `extraReducers` to revert the state back (e.g., removing the item from the wishlist array) and show an error toast to inform the user.

6. **Rate Limiting — How does `express-rate-limit` work? What happens if a user hits the limit?**
   *Answer:* It uses an in-memory store (or Redis for distributed systems) to count the number of requests from a specific IP address within a rolling timeframe. If the limit is breached, it intercepts the request and automatically responds with HTTP 429 (Too Many Requests) and specific `Retry-After` headers.

7. **Mongoose — What's the difference between `.save()` and `.findByIdAndUpdate()`? When would you use each?**
   *Answer:* `.save()` loads the document into memory, triggers all Mongoose validation, and runs middleware (like pre-save password hashing). `.findByIdAndUpdate()` runs the update directly in MongoDB, bypassing middleware completely (unless configured). Use `.save()` for creating/updating users where hooks are needed. Use `findByIdAndUpdate()` for atomic, performance-critical updates like decrementing stock.

8. **CSRF — How does the `csurf` middleware work with a cookie-based auth system?**
   *Answer:* It generates a unique, unpredictable token stored in a cookie (or session) and also passes it to the client. The client must include this exact token in a custom header (e.g., `X-CSRF-Token`) for state-changing requests (POST/PUT/DELETE). The server verifies the header matches the cookie token, proving the request originated from your actual frontend site.

---

## 🐛 Edge Case & Debugging Questions

1. **What happens if a user closes the browser right after Razorpay payment succeeds but before your webhook fires?**
   *Answer:* If we solely rely on the frontend sending a verification ping to the backend, the order remains "Not Paid". To fix this, we implement Razorpay Webhooks. Razorpay securely POSTs to our backend (`/api/payments/webhook`) on the `payment.captured` event. The backend verifies the webhook signature and marks the order as paid independently of the user's browser state.

2. **How do you handle the case where the same user is logged in on two devices and adds items to the cart on both?**
   *Answer:* Since the cart is currently stored in `localStorage`, it is local to the device. To sync it, we would need to create a `Cart` model in MongoDB. On login, we would merge the `localStorage` cart with the remote database cart, ensuring consistent state across all devices.

3. **If Cloudinary is down, can a user still upload a product image? How would you handle that gracefully?**
   *Answer:* If Cloudinary is down, the SDK upload fails. To handle this gracefully, the backend should catch the upload error and either fallback to saving the image to local disk storage (`/uploads`) temporarily, or return a clean 503 Service Unavailable error informing the admin to try again later.

4. **What happens if MongoDB is temporarily unreachable during an order creation? Does the user get charged?**
   *Answer:* If Razorpay creates the order but MongoDB fails to save it, the user might pay, but our system loses the record. Solution: Mongoose handles buffering reconnections, but for strict consistency, we save the order to MongoDB as "Pending" *before* generating the Razorpay payment intent. If the DB fails initially, we block the payment step entirely.

5. **How do you prevent the same user from submitting two orders simultaneously (double-click on checkout)?**
   *Answer:* On the frontend, disable the "Place Order" button and show a spinner immediately upon the first click. On the backend, use an idempotency key (a unique token generated for that checkout session) so the backend automatically rejects duplicate processing requests containing the same key.

6. **If Google changes its OAuth token format, what breaks in your system and how quickly would you detect it?**
   *Answer:* The `google-auth-library` would throw an `Invalid Token` error. We would detect it immediately if we have a centralized error logging system (like Sentry or Winston) tracking failed authentication attempts and spiking 401 errors.

7. **A user reports their order confirmation email never arrived — how would you debug this?**
   *Answer:* 
   1. Check the DB to ensure the order exists and the user's email was captured correctly without typos.
   2. Check server logs for Nodemailer errors (e.g., SMTP auth failure, timeout, or rate limiting).
   3. Check the email service provider dashboard (e.g., SendGrid/AWS SES/Gmail Workspace) for bounce, block, or spam placement reports.

8. **What happens to the cart when a product is deleted by the admin while it's in an active user's cart?**
   *Answer:* If the cart relies solely on `localStorage`, the item stays there. At checkout, the backend attempts to fetch the product by ID, which will return null, causing the backend to crash or throw an unexpected error. A robust fix involves validating all cart items against the active database when loading the checkout page, and automatically removing invalid/deleted items with a notification to the user.

---

*Generated for Karigari — Full Stack E-Commerce Project | SDE Intern Interview Prep*
