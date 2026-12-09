import React, { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { fetchWishlist } from './redux/slices/wishlistSlice'
import UserLayout from './components/Layout/UserLayout'
import Home from './pages/Home'
import { Toaster, toast } from 'sonner'
import { logout } from './redux/slices/authSlice'
import { clearCart } from './redux/slices/cartSlice'
import Recover from "./pages/Recover";
import Login from './pages/Login'
import Register from './pages/Register'
import Profile from './pages/Profile'
import CollectionPage from './pages/CollectionPage'
import ProductDetails from './components/Products/ProductDetails'
import WishlistPage from './pages/WishlistPage'
import Checkout from './components/Cart/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import OrderDetailPage from './pages/OrderDetailPage'
import MyOrders from './pages/MyOrderPage'
const AdminLayout = lazy(() => import('./components/Admin/AdminLayout'));
const AdminHomePage = lazy(() => import('./pages/AdminHomePage'));
const AdminProductsPage = lazy(() => import('./pages/AdminProductsPage'));
const AdminOrdersPage = lazy(() => import('./pages/AdminOrdersPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const CustomCrochet = lazy(() => import('./pages/CustomCrochet'));
const GiftBuilder = lazy(() => import('./pages/GiftBuilder'));
import AboutUs from './pages/AboutUs'
import ContactUs from './pages/ContactUs'
import AuthSuccess from './pages/AuthSuccess'
import ErrorBoundary from './components/ErrorBoundary'

function App() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    const handleUnauthorized = () => {
      dispatch(logout());
      dispatch(clearCart());
      toast.error("Session expired. Please sign in again.");
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [dispatch]);

  useEffect(() => {
    if (user) {
      dispatch(fetchWishlist());
    }
  }, [dispatch, user]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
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