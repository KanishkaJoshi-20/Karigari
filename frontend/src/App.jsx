const StorePolicies = lazy(() => import("./pages/StorePolicies"));
import React, { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { fetchWishlist } from './redux/slices/wishlistSlice'
import { fetchUserCart } from './redux/slices/cartSlice'
import UserLayout from './components/Layout/UserLayout'
import Home from './pages/Home'
import { Toaster, toast } from 'sonner'
import { logout } from './redux/slices/authSlice'
const Recover = lazy(() => import("./pages/Recover"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Profile = lazy(() => import("./pages/Profile"));
const CollectionPage = lazy(() => import("./pages/CollectionPage"));
const ProductDetails = lazy(() => import("./components/Products/ProductDetails"));
const WishlistPage = lazy(() => import("./pages/WishlistPage"));
const Checkout = lazy(() => import("./components/Cart/Checkout"));
const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation"));
const OrderDetailPage = lazy(() => import("./pages/OrderDetailPage"));
const MyOrders = lazy(() => import("./pages/MyOrderPage"));
const AdminLayout = lazy(() => import('./components/Admin/AdminLayout'));
const AdminHomePage = lazy(() => import('./pages/AdminHomePage'));
const AdminProductsPage = lazy(() => import('./pages/AdminProductsPage'));
const AdminOrdersPage = lazy(() => import('./pages/AdminOrdersPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const CustomCrochet = lazy(() => import('./pages/CustomCrochet'));
const GiftBuilder = lazy(() => import('./pages/GiftBuilder'));
const AboutUs = lazy(() => import("./pages/AboutUs"));
const ContactUs = lazy(() => import("./pages/ContactUs"));
const AuthSuccess = lazy(() => import("./pages/AuthSuccess"));
import ErrorBoundary from './components/ErrorBoundary'

function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const names = { collections: "Shop", product: "Product details", login: "Sign in", register: "Register",
      checkout: "Checkout", profile: "Profile", wishlist: "Wishlist", "my-orders": "My orders",
      order: "Order details", "order-confirmation": "Order confirmation", policies: "Store policies",
      about: "About us", contact: "Contact", "custom-crochet": "Custom orders", admin: "Admin",
      "gift-builder": "Gift builder", recover: "Recover account" };
    const name = names[pathname.split("/")[1]];
    document.title = (name ? name + " | " : "") + "Karigari by Nisha Khitoliya";
  }, [pathname]);
  return null;
}

function App() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    const handleUnauthorized = () => {
      dispatch(logout());
      toast.error("Session expired. Please sign in again.");
    };

    const syncSession = event => {
      if (event.key === "userToken" || event.key === null) window.location.reload();
    };
    window.addEventListener("storage", syncSession);
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("storage", syncSession);
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [dispatch]);

  useEffect(() => {
    if (user?._id && localStorage.getItem("userToken")) {
      dispatch(fetchWishlist());
      dispatch(fetchUserCart());
    }
  }, [dispatch, user?._id]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <PageTitle />
        <Toaster position="top-right" />
      <Suspense fallback={<p className="p-6">Loading page...</p>}>
      <Routes>
        <Route path='/' element={<UserLayout />}>
          <Route index element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/recover" element={<Recover />} />
          <Route path="/register" element={<Register />} />
          <Route path="/auth-success" element={<AuthSuccess />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/collections/:collection" element={<CollectionPage />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-confirmation" element={<OrderConfirmation />} />
          <Route path="/order/:id" element={<OrderDetailPage />} />
          <Route path="/my-orders" element={<MyOrders />} />
          <Route path="/custom-crochet" element={<CustomCrochet />} />
          <Route path="/gift-builder" element={<GiftBuilder />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/policies" element={<StorePolicies />} />
          <Route path="/contact" element={<ContactUs />} />
        </Route>
        <Route path='/admin' element={<AdminLayout />}>
          <Route index element={<AdminHomePage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="users" element={<AdminUsersPage />} />
        </Route>
        <Route path="*" element={<div className="p-8">Page not found. <a className="underline" href="/">Return to the shop</a></div>} />
      </Routes>
      </Suspense>
    </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
