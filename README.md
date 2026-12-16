# 🧶 Karigari - Full-Stack E-Commerce Platform for Handmade Crochet

**Release status · development candidate.** Real orders and client handover are pending staging verification, client policy decisions and release approval. Use the [current readiness tracker](docs/Production-Readiness.md) and [operator guide](docs/Handover.md) for current behavior and deployment instructions. The project overview below includes historical descriptions.


> **A professional full-stack e-commerce solution developed as a freelance project for a handmade crochet brand to establish online sales, manage inventory, process orders, and scale their artisan business.**

---

## 1. Project Title

**Karigari** — An innovative e-commerce platform enabling artisans to sell handcrafted crochet items directly to customers worldwide.

---

## 2. Project Overview

Karigari is a **freelance full-stack e-commerce project** built for a handmade crochet brand seeking to establish a professional online presence. The platform provides customers with an intuitive shopping experience while giving the business robust inventory management and order processing capabilities.

**Key Context:**
- **Type:** Freelance Project
- **Client:** Handmade Crochet Brand
- **Timeline:** Full-stack development from concept to deployment
- **Purpose:** Enable online sales, expand market reach, and streamline business operations

---

## 3. Problem Statement

Before Karigari, the crochet brand faced several business challenges:

- ❌ **No Online Presence:** Limited to physical stores, restricting customer reach
- ❌ **Manual Order Management:** Cumbersome process for tracking customer orders
- ❌ **Inventory Issues:** No centralized system to track product stock levels
- ❌ **Lost Revenue:** Inability to reach customers outside their immediate geographical area
- ❌ **Poor Customer Experience:** No self-service ordering or product browsing capability
- ❌ **Scalability Concerns:** Manual processes couldn't scale with business growth

---

## 4. Solution Provided

The development candidate includes the following features.

✅ **Full Digital Store Front** — Customers can browse, search, and discover products 24/7  
✅ **Secure Authentication** — User registration, login, and profile management  
✅ **Shopping Cart & Checkout** — Smooth purchasing flow with order placement  
✅ **Order Management System** — Admin dashboard to track and manage orders  
✅ **Inventory Management** — Real-time product availability tracking  
✅ **Payment Integration** — Razorpay integration for secure online payments  
✅ **Responsive Design** — Optimized for desktop, tablet, and mobile devices  
✅ **Admin Controls** — Powerful backend tools for managing products, users, and orders  

---

## 5. Key Features

### 🛍️ **Customer-Facing Features**
- **User Authentication** — Secure JWT-based signup/login with email validation
- **Google OAuth Integration** — Quick login via Google accounts
- **Product Catalog** — Browse all crochet items with detailed descriptions, pricing, and images
- **Advanced Search & Filter** — Find products by category, price range, and more
- **Shopping Cart** — Add/remove items, persistent cart using Redux + LocalStorage
- **Wishlist** — Save favorite items for later purchase
- **Order Placement** — Seamless checkout with shipping details capture
- **Order History** — View past orders and order status tracking
- **Product Reviews** — Customer feedback and ratings system

### 🔧 **Admin Features**
- **Admin Dashboard** — Centralized control panel for business operations
- **Product Management** — Create, update, delete, and bulk manage crochet products
- **Order Management** — View all orders, update order status, and track fulfillment
- **User Management** — Monitor customer accounts and activity
- **Image Upload** — Cloudinary integration for secure product image management
- **Analytics Dashboard** — Track sales and business metrics

### 📧 **System Features**
- **Email Notifications** — Automated order confirmations and status updates
- **Payment Processing** — Razorpay integration for secure transactions
- **Error Handling** — Comprehensive error responses and validation
- **Security** — Helmet.js, CORS protection, rate limiting, input validation

---

## 6. Tech Stack

### **Frontend**
| Technology | Purpose |
|-----------|---------|
| **React.js 18+** | UI library for building interactive user interfaces |
| **Vite** | Lightning-fast build tool and dev server |
| **Redux Toolkit** | State management for cart, auth, products |
| **Tailwind CSS** | Utility-first CSS for responsive design |
| **Axios** | HTTP client for API communication |
| **React Router** | Client-side routing and navigation |
| **Framer Motion** | Smooth animations and transitions |
| **Lucide React** | Icon library for UI components |
| **Sonner** | Toast notifications for user feedback |

### **Backend**
| Technology | Purpose |
|-----------|---------|
| **Node.js** | JavaScript runtime for server-side execution |
| **Express.js** | Web framework for building REST APIs |
| **MongoDB** | NoSQL database for storing products, orders, users |
| **Mongoose** | ODM for MongoDB data modeling and validation |
| **JWT (JSON Web Tokens)** | Stateless authentication |
| **Bcryptjs** | Password hashing and encryption |
| **Cloudinary** | Cloud storage for product images |
| **Razorpay API** | Payment gateway integration |
| **Passport.js** | OAuth authentication strategy |
| **Resend** | Email delivery when enabled. Staging defaults to simulated messages. |
| **Express Validator** | Input validation and sanitization |
| **Helmet.js** | Security headers middleware |
| **CORS** | Cross-Origin Resource Sharing |

### **Database**
- **MongoDB Atlas** — Cloud-hosted MongoDB for scalability and reliability

### **Deployment & DevOps**
- **Vercel** — Frontend and backend deployment platform
- **Environment Variables** — Secure configuration management

---

## 7. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React.js)                       │
│  ┌──────────┬──────────┬──────────┬──────────┬──────────┐       │
│  │  Pages   │Components│  Redux   │  Axios   │ Routing  │       │
│  │ (Auth,   │  (Cart,  │ (State   │ (HTTP)   │  (React  │       │
│  │Products, │Products, │Mgmt)     │          │ Router)  │       │
│  │ Orders)  │  Orders) │          │          │          │       │
│  └──────────┴──────────┴──────────┴──────────┴──────────┘       │
│                              ↓ API Calls (JSON)                   │
├─────────────────────────────────────────────────────────────────┤
│                    BACKEND (Node.js/Express)                      │
│  ┌──────────┬──────────┬──────────┬──────────┐                  │
│  │ Routes   │Controllers│Middleware│ Services│                  │
│  │ (/api/*) │ (Business │(Auth,    │(Payment,│                  │
│  │          │  Logic)   │ Validation│Email)  │                  │
│  └──────────┴──────────┴──────────┴──────────┘                  │
│                              ↓ Queries                            │
├─────────────────────────────────────────────────────────────────┤
│                  DATABASE (MongoDB Atlas)                         │
│  ┌──────────┬──────────┬──────────┬──────────┐                  │
│  │ Products │ Users    │ Orders   │ Payments │                  │
│  │ Collection│Collection│Collection│Collection│                  │
│  └──────────┴──────────┴──────────┴──────────┘                  │
│                                                                   │
│  External Services:                                             │
│  • Cloudinary API → Image Storage & CDN                         │
│  • Razorpay API → Payment Processing                            │
│  • Email Service → Notifications                                │
└─────────────────────────────────────────────────────────────────┘
```

**Flow:**
1. User interacts with React frontend
2. Components dispatch Redux actions or make Axios API calls
3. Backend receives requests, processes with controllers & services
4. Database queries/updates via Mongoose
5. Response sent back to frontend in JSON format
6. Frontend updates UI and state
7. External services (Razorpay, Cloudinary, Email) handle specialized tasks

---

## 8. Folder Structure

### 📂 **Frontend Structure** (`/frontend`)
```
frontend/
├── src/
│   ├── pages/                    # Page components
│   │   ├── Home.jsx
│   │   ├── CollectionPage.jsx    # Product listing
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── Profile.jsx
│   │   ├── WishlistPage.jsx
│   │   ├── CartPage.jsx
│   │   ├── Checkout.jsx
│   │   ├── OrderConfirmation.jsx
│   │   ├── MyOrderPage.jsx
│   │   ├── OrderDetailPage.jsx
│   │   ├── AdminHomePage.jsx     # Admin dashboard
│   │   ├── AdminProductsPage.jsx
│   │   ├── AdminOrdersPage.jsx
│   │   └── AdminUsersPage.jsx
│   ├── components/               # Reusable components
│   │   ├── Header.jsx
│   │   ├── Navbar.jsx
│   │   ├── Footer.jsx
│   │   ├── SearchBar.jsx
│   │   ├── Pagination.jsx
│   │   ├── Auth/                 # Authentication components
│   │   │   └── GoogleLoginButton.jsx
│   │   ├── Cart/                 # Cart components
│   │   │   ├── CartContents.jsx
│   │   │   └── Checkout.jsx
│   │   ├── Admin/                # Admin layout
│   │   │   ├── AdminLayout.jsx
│   │   │   └── AdminSidebar.jsx
│   │   └── Product/              # Product detail components
│   │       ├── ProductGallery.jsx
│   │       ├── ProductInfo.jsx
│   │       ├── ProductReviews.jsx
│   │       └── RelatedProducts.jsx
│   ├── redux/                    # State management
│   │   ├── store.js
│   │   └── slices/               # Redux slices
│   │       ├── authSlice.js
│   │       ├── cartSlice.js
│   │       ├── productSlice.js
│   │       └── orderSlice.js
│   ├── api/
│   │   └── axiosConfig.js        # Axios instance & interceptors
│   ├── services/
│   │   ├── paymentService.js
│   │   ├── googleAuthService.js
│   │   └── authService.js
│   ├── utils/
│   │   └── getImageUrl.js        # Image URL helper
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── public/
│   └── productImg/               # Product images directory
├── package.json
├── vite.config.js
└── vercel.json
```

### 📂 **Backend Structure** (`/backend`)
```
backend/
├── models/                       # MongoDB schemas
│   ├── User.js                   # User data model
│   ├── Product.js                # Product data model
│   ├── Order.js                  # Order data model
│   ├── Payment.js                # Payment tracking
│   ├── Cart.js                   # Shopping cart
│   └── Wishlist.js               # Wishlist items
├── routes/                       # API endpoints
│   ├── userRoutes.js             # User auth & profile
│   ├── productRoutes.js          # Product listing & details
│   ├── productAdminRoutes.js     # Admin product management
│   ├── cartRoutes.js             # Shopping cart operations
│   ├── checkoutRoutes.js         # Checkout process
│   ├── orderRoutes.js            # Order management
│   ├── adminOrderRoutes.js       # Admin order operations
│   ├── paymentRoutes.js          # Payment processing
│   ├── uploadRoutes.js           # Image upload
│   ├── googleAuthRoutes.js       # Google OAuth
│   └── wishlistRoutes.js         # Wishlist management
├── controllers/                  # Business logic
│   ├── userController.js
│   ├── productController.js
│   ├── orderController.js
│   ├── paymentController.js
│   └── googleAuthController.js
├── middleware/                   # Express middleware
│   ├── authMiddleware.js         # JWT verification
│   ├── errorMiddleware.js        # Error handling
│   ├── asyncHandler.js           # Async error wrapper
│   ├── upload.js                 # Multer file upload
│   └── validate.js               # Input validation
├── config/                       # Configuration files
│   ├── db.js                     # MongoDB connection
│   ├── cloudinary.js             # Cloudinary setup
│   ├── passport.js               # Passport OAuth config
│   └── razorpay.js               # Razorpay config
├── services/                     # External services
│   ├── razorpayServices.js       # Payment service
│   ├── emailService.js           # Email notifications
│   └── googleAuthService.js
├── utils/                        # Utility functions
│   ├── generateToken.js          # JWT token generation
│   ├── sendEmail.js              # Email sending
│   └── emailTemplates.js         # Email HTML templates
├── validators/                   # Input validation schemas
│   ├── userValidators.js
│   └── productValidators.js
├── data/
│   └── products.js               # Sample product data (seeding)
├── uploads/                      # Temporary upload directory
├── server.js                     # Express app entry point
├── seeder.js                     # Database seeding script
├── package.json
├── vercel.json
└── .env                          # Environment variables (not in git)
```

---

## 9. Local development

Use Node 24 and MongoDB 8. From the repository root, install the two applications separately.

```sh
npm ci --prefix backend
npm ci --prefix frontend
```

Copy [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) to the corresponding local .env files only if absent. Preserve any existing private settings. Generate independent signing secrets, use a local development database and leave payment and mail delivery disabled. Run `npm run dev --prefix backend` and `npm run dev --prefix frontend` in separate terminals.

After installing both apps, `npm run dev` at the repository root starts the API in watch mode and the Vite storefront together using Node 24. Ctrl+C stops both. The root launcher needs no third-party packages. Run `node --test tests/dev.test.mjs` to check its startup and shutdown with temporary fixtures.

## 10. Configuration

The local API listens on port 5000 and the web app on port 5173. Set `VITE_API_URL` to the API origin without /api. All Vite variables are public. Use the [operator guide](docs/Handover.md) for environment names, checks and deployment controls. Existing Cloudinary images are display-only in staging.

## 11. API endpoints

See the [route map](docs/Handover.md#runtime-and-api-map) and the Express routers in [backend/routes](backend/routes). Sections 12–14 retain historical implementation examples. Use the current code for authentication and checkout behavior.

---

## 12. Authentication Flow

### **Traditional Email/Password Authentication**

```
┌─────────────────────────────────────────────────────────────┐
│                   USER REGISTRATION                          │
├─────────────────────────────────────────────────────────────┤
│ 1. User fills signup form (name, email, password)            │
│ 2. Frontend sends POST /api/auth/signup                      │
│ 3. Backend validates input                                   │
│ 4. Password hashed with bcryptjs                             │
│ 5. User document created in MongoDB                          │
│ 6. JWT token generated                                       │
│ 7. Token sent to frontend & stored in localStorage           │
│ 8. Redirect to dashboard                                     │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   USER LOGIN                                 │
├─────────────────────────────────────────────────────────────┤
│ 1. User fills login form (email, password)                   │
│ 2. Frontend sends POST /api/auth/login                       │
│ 3. Backend finds user by email                               │
│ 4. Password compared with hashed password (bcryptjs)         │
│ 5. If match: JWT token generated                             │
│ 6. Token sent to frontend & stored in localStorage           │
│ 7. Redirect to home/dashboard                                │
│ 8. Subsequent requests include token in Authorization header │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   PROTECTED ROUTES                           │
├─────────────────────────────────────────────────────────────┤
│ 1. Frontend includes JWT in Authorization header             │
│    (Bearer {token})                                          │
│ 2. Backend authMiddleware verifies JWT                       │
│ 3. If valid: Decode token, get user ID                       │
│ 4. If invalid/expired: Return 401 Unauthorized               │
│ 5. If valid: Allow access to protected route                 │
│ 6. Refresh token endpoint for expired tokens                 │
└─────────────────────────────────────────────────────────────┘
```

### **Google OAuth Authentication**

```
┌─────────────────────────────────────────────────────────────┐
│              GOOGLE OAUTH 2.0 LOGIN FLOW                     │
├─────────────────────────────────────────────────────────────┤
│ 1. User clicks "Login with Google" button                    │
│ 2. Frontend opens Google OAuth consent screen                │
│ 3. User grants permissions                                   │
│ 4. Google redirects to callback URL with auth code           │
│ 5. Backend exchanges code for ID token                       │
│ 6. Backend extracts user data (email, name, picture)         │
│ 7. Check if user exists in MongoDB                           │
│    - If exists: Return JWT                                   │
│    - If new: Create user document, return JWT                │
│ 8. Frontend stores JWT and redirects to dashboard            │
│ 9. User logged in without storing password                   │
└─────────────────────────────────────────────────────────────┘
```

### **Token Management**

- **JWT Token:** 7-day expiration, stored in localStorage
- **Refresh Token:** Extended expiration, used to get new JWT when expired
- **Logout:** Token removed from localStorage (client-side)
- **Protected Routes:** Require valid JWT in Authorization header

---

## 13. Core Feature Deep Dive

### **A. Product Listing & Discovery**

**Frontend Flow:**
```jsx
// 1. CollectionPage fetches products on mount
useEffect(() => {
  dispatch(fetchProducts({ page, category, priceRange }))
}, [filters])

// 2. Products displayed in grid/list view
// 3. User can filter, search, sort products
// 4. Pagination for browsing multiple pages
```

**Backend Flow:**
```javascript
// GET /api/products
// 1. Query MongoDB with filters
// 2. Apply pagination (limit, skip)
// 3. Sort by price, rating, newest
// 4. Return JSON response with product data
```

**Key Database Queries:**
- Filter by category, price range, ratings
- Text search on product names and descriptions
- Pagination for performance (20 items per page)
- Image URLs from Cloudinary CDN

---

### **B. Shopping Cart Management**

**Frontend Implementation (Redux):**
```javascript
// Cart Slice in Redux
{
  items: [
    { 
      productId: "123",
      name: "Cozy Blanket",
      price: 999,
      quantity: 2,
      image: "url..."
    }
  ],
  totalPrice: 1998,
  totalItems: 2
}

// Actions:
// - addToCart(product)
// - removeFromCart(productId)
// - updateQuantity(productId, newQuantity)
// - clearCart()
```

**Persistence:**
- Cart stored in Redux state
- Synced with localStorage for persistence across sessions
- Server-side cart sync on login

**Backend Cart Management:**
- Optional: Server-side cart storage in MongoDB
- Validates product availability before checkout
- Applies discounts and tax calculations

---

### **C. Order Placement & Checkout**

**Checkout Flow:**

```
┌────────────────────────────────────────────────────────┐
│           CHECKOUT PROCESS (Step by Step)              │
├────────────────────────────────────────────────────────┤
│ Step 1: Review Cart Items                             │
│   • Display cart items, quantities, prices             │
│   • Show subtotal, taxes, shipping                     │
│   • Allow item modifications                           │
│                                                         │
│ Step 2: Shipping Address                              │
│   • Collect: Name, Address, City, Postal Code, Phone  │
│   • Validate address format                            │
│   • Calculate shipping cost                            │
│                                                         │
│ Step 3: Payment Method                                │
│   • Option: Razorpay payment gateway                   │
│   • Secure payment processing                          │
│                                                         │
│ Step 4: Confirm & Place Order                         │
│   • Create Order document in MongoDB                   │
│   • Deduct inventory (if needed)                       │
│   • Send confirmation email                            │
│   • Return Order ID & receipt                          │
│                                                         │
│ Step 5: Order Confirmation Page                       │
│   • Show Order ID, total amount, ETA                   │
│   • Provide order tracking link                        │
│   • Option to continue shopping                        │
└────────────────────────────────────────────────────────┘
```

**Backend Order Creation:**
```javascript
// POST /api/orders
// 1. Validate cart items & prices
// 2. Check product availability
// 3. Create Order document:
{
  orderId: "ORD_12345",
  userId: "user_id",
  items: [...],
  shippingAddress: {...},
  totalAmount: 2500,
  status: "pending",
  paymentStatus: "unpaid",
  createdAt: timestamp
}
// 4. Save to MongoDB
// 5. Send email confirmation
// 6. Clear user cart
// 7. Return order details
```

---

## 14. Challenges Faced & Solutions

### **Challenge 1: CORS (Cross-Origin Resource Sharing) Issues** ❌

**Problem:**
- Frontend (localhost:5173) could not communicate with Backend (localhost:5000)
- Browsers blocked requests due to Same-Origin Policy
- Error: `Access to XMLHttpRequest blocked by CORS policy`

**Root Cause:**
- Frontend and backend running on different origins (different ports)
- Backend didn't have CORS headers configured

**Solution Implemented:** ✅
```javascript
// Backend: Install and configure CORS
import cors from 'cors';

const corsOptions = {
  origin: [
    'http://localhost:5173',        // Development
    'https://yourdomain.com'        // Production
  ],
  credentials: true,                // Allow cookies/auth headers
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
```

**Outcome:** ✅ Successfully resolved all cross-origin requests

---

### **Challenge 2: API Integration & Axios Interceptors** ❌

**Problem:**
- Token expired mid-request
- Manual token handling in every API call
- Error handling inconsistent across components
- No automatic retry on token expiration

**Root Cause:**
- No centralized axios configuration
- Missing JWT refresh token logic
- Ad-hoc error handling in individual components

**Solution Implemented:** ✅
```javascript
// Frontend: Centralized Axios Config (api/axiosConfig.js)
import axios from 'axios';
import { refreshToken } from '../redux/authSlice';

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL
});

// Request interceptor: Add JWT token
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: Handle 401 & refresh token
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const newToken = await refreshToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return axiosInstance(originalRequest);
      } catch (err) {
        // Redirect to login
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
```

**Outcome:** ✅ Seamless token handling, automatic refresh, consistent error management

---

### **Challenge 3: State Management (Cart & Auth)** ❌

**Problem:**
- Cart state lost on page refresh
- Auth state not persisted
- Redundant state across components
- Difficult to sync cart between tabs

**Solution Implemented:** ✅
```javascript
// Redux store with persistence
import { configureStore } from '@reduxjs/toolkit';

const store = configureStore({
  reducer: {
    auth: authSlice,
    cart: cartSlice,
    products: productSlice,
    orders: orderSlice
  }
});

// Persist cart & auth to localStorage on change
store.subscribe(() => {
  const state = store.getState();
  localStorage.setItem('cart', JSON.stringify(state.cart));
  localStorage.setItem('auth', JSON.stringify(state.auth));
});

// Rehydrate on app load
const initialState = {
  cart: JSON.parse(localStorage.getItem('cart')) || {},
  auth: JSON.parse(localStorage.getItem('auth')) || {}
};
```

**Outcome:** ✅ Persistent state, synced across browser tabs, improved UX

---

### **Challenge 4: Image Management & Uploads** ❌

**Problem:**
- Large image files slowing down site
- Image storage consuming server disk space
- No CDN for fast delivery
- Complex file handling

**Solution Implemented:** ✅
```javascript
// Cloudinary Integration for Image Management
import cloudinary from 'cloudinary';

// Upload product image:
// 1. Frontend sends FormData with image
// 2. Backend uploads to Cloudinary
// 3. Cloudinary returns secure URL + transformations
// 4. Store URL in MongoDB (not the actual image)
// 5. Cloudinary serves images via CDN

const uploadImage = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', 'karigari_preset');
  
  const response = await axios.post(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    formData
  );
  
  return response.data.secure_url;
};
```

**Outcome:** ✅ Fast CDN delivery, scalable image hosting, reduced server load

---

### Payment integration

The server computes prices and shipping, selects the approved method and verifies captured payments. Staging uses Razorpay TEST only. Cash on delivery is unavailable for new orders. Test evidence and open refund checks are recorded in the private tracker.

## 15. Delivery status

Client acceptance, live payment verification and commercial launch remain pending. No production sales or conversion figures have been verified.

---

## 16. Future Improvements & Roadmap

### **Phase 2: Enhanced Features**

- [ ] **Email Notifications** — Send order updates, abandoned cart reminders
- [ ] **Advanced Analytics Dashboard** — Sales reports, customer insights, revenue trends
- [ ] **Product Customization** — Allow customers to customize colors, sizes
- [ ] **Subscription Orders** — Recurring shipments for regular customers
- [ ] **Loyalty Program** — Points system, discounts for repeat purchases
- [ ] **Live Chat Support** — Real-time customer assistance on website
- [ ] **Multiple Payment Gateways** — Stripe, PayPal in addition to Razorpay
- [ ] **Inventory Alerts** — Notify when stock is low, auto-reorder suggestions

### **Phase 3: Mobile & Accessibility**

- [ ] **Native Mobile App** — iOS & Android apps for easier shopping
- [ ] **SMS Notifications** — Order updates via text message
- [ ] **Accessibility Improvements** — WCAG compliance, screen reader support
- [ ] **Multi-language Support** — Support for regional languages
- [ ] **Progressive Web App (PWA)** — Install as app on mobile home screen

### **Phase 4: Marketing & Growth**

- [ ] **SEO Optimization** — Improve search rankings for "handmade crochet"
- [ ] **Email Marketing Automation** — Newsletters, promotional campaigns
- [ ] **Social Media Integration** — Share products on Instagram, Pinterest
- [ ] **Referral Program** — Customers refer friends, get discounts
- [ ] **Influencer Management** — Track influencer commissions
- [ ] **Content Marketing** — Blog with crochet tutorials, care tips

### **Phase 5: Advanced Features**

- [ ] **AI Product Recommendations** — "Customers also bought" suggestions
- [ ] **Augmented Reality** — Virtual try-on for crochet items (if applicable)
- [ ] **Batch Order Processing** — Bulk orders for corporate gifting
- [ ] **Inventory Forecasting** — Predict demand, optimize stock levels
- [ ] **Multi-vendor Support** — Allow other artisans to sell on platform
- [ ] **Marketplace Analytics** — Seller dashboards with detailed metrics

---

## 17. Screenshots Section

### **Homepage**
```
[Screenshot Placeholder: Hero section with featured products, search bar, navigation]
```

### **Product Listing Page**
```
[Screenshot Placeholder: Grid of crochet products with filters, pagination, sort options]
```

### **Product Detail Page**
```
[Screenshot Placeholder: Product image gallery, description, price, reviews, add to cart button]
```

### **Shopping Cart**
```
[Screenshot Placeholder: List of items in cart, quantities, prices, checkout button]
```

### **Checkout Page**
```
[Screenshot Placeholder: Shipping address form, payment method selection]
```

### **Order Confirmation**
```
[Screenshot Placeholder: Order ID, total amount, estimated delivery, order tracking link]
```

### **Admin Dashboard**
```
[Screenshot Placeholder: Dashboard with sales charts, recent orders, user stats]
```

### **Admin Products Management**
```
[Screenshot Placeholder: Table of products with edit/delete buttons, add product form]
```

### **Admin Orders Management**
```
[Screenshot Placeholder: Table of orders with status updates, customer details]
```

### **User Profile Page**
```
[Screenshot Placeholder: User info, order history, address management, logout button]
```

---

## 18. Release controls

Use the [staging and release procedure](docs/Handover.md#isolated-verification-and-release-sequence). Verify both Render staging services against the same approved revision. Production checkout starts disabled and paused. Keep `ENABLE_LIVE_PAYMENTS=false`. A code push does not authorize deployment, merging, DNS changes or activation.

See [payment controls](docs/Handover.md#payment-controls) before responding to an incident. A checkout pause leaves signed webhooks and reconciliation available when the gateway configuration is retained.

---

## 19. Handover

Use the [operator guide and acceptance record](docs/Handover.md) for owner access, verification, rollback and sign-off. Confirm support contacts privately with the client before publishing.

## License

This project is proprietary software. All rights reserved.
