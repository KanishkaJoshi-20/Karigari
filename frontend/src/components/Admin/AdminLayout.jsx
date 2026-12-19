import { useEffect, useState } from "react";
import { FaBars } from "react-icons/fa";
import { Link, Outlet } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { adminLogin } from "../../redux/slices/authSlice";
import { toast } from "sonner";
import AdminSidebar from "./AdminSidebar";
import api from "../../api/axiosConfig";

const AdminLayout = () => {

  const dispatch = useDispatch();
  const { user, loading } = useSelector((state) => state.auth);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sandboxPayments, setSandboxPayments] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const isAdmin = user && user.isAdmin;

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    api.get("/orders/options", { signal: controller.signal })
      .then(({ data }) => setSandboxPayments(Boolean(data.sandboxPayments)))
      .catch(() => {});
    return () => controller.abort();
  }, [isAdmin]);

  const [attention, setAttention] = useState(null);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    let active;
    const check = () => {
      if (document.hidden) return;
      active?.abort();
      const controller = new AbortController();
      active = controller;
      api.get("/admin/orders/unread", { signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) { setUnread(data.count); setAttention(data.attention); } })
        .catch(() => { if (!controller.signal.aborted) setUnread(null); });
    };
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("orders:changed", check);
    return () => {
      active?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("orders:changed", check);
    };
  }, [isAdmin]);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      const result = await dispatch(adminLogin({ email, password })).unwrap();
      if (!result.user?.isAdmin) {
        toast.error("You are not authorized as admin");
      }
    } catch (err) {
      toast.error(err || "Login failed");
    }
  };

  // If not admin, show login form
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <form onSubmit={handleAdminLogin} className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md">
          <h1 className="text-2xl font-bold mb-2 text-center">Karigari Admin</h1>
          <p className="text-gray-500 text-center mb-6">Login to manage your business</p>

          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border p-3 rounded mb-4"
            placeholder="admin@karigari.com"
          />

          <label className="block text-sm font-medium mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border p-3 rounded mb-6"
            placeholder="••••••••"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gray-900 text-white py-3 rounded hover:bg-gray-800 transition disabled:opacity-50"
          >
            {loading ? "Logging in..." : "Login as Admin"}
          </button>
          <Link to="/login" className="mt-3 block text-center underline">Use Google sign-in</Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-gray-100">

      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center gap-4 bg-gray-900 text-white p-4">
        <button type="button" aria-label="Toggle admin menu" onClick={toggleSidebar}>
          <FaBars size={22} />
        </button>
        <span className="text-lg font-semibold">Karigari Admin</span>
      </div>

      {/* Sidebar */}
      <div
        className={`bg-gray-900 text-white w-64 min-h-screen absolute md:relative
        transform ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0 transition-transform duration-300 z-20`}
      >
        <AdminSidebar onClose={() => setIsSidebarOpen(false)} />
      </div>

      {/* Main Content */}
      <main className="flex-grow p-6 overflow-auto">
        {sandboxPayments && (
          <div role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-900 flex items-center justify-between gap-2">
            <span>Razorpay Test Mode Active — Test credentials only; no real money or live payments are processed.</span>
            <span className="shrink-0 rounded bg-amber-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wide">Test Mode</span>
          </div>
        )}
        <div role="status">
          {unread !== null && attention && Object.values(attention).some(n => n > 0) && (
            <Link to="/admin/orders" className="mb-4 block rounded bg-red-50 p-3 text-sm text-red-900 underline">
              Review orders · Refunds {attention.refunds} · Email issues {attention.mail} · Overdue reservations {attention.reservations} · Payment setup delays {attention.payments}
            </Link>
          )}
          {unread !== 0 && <Link to="/admin/orders" className="mb-4 block rounded bg-amber-50 p-3 text-sm underline">
            {unread === null ? "Payment alerts unavailable. Check orders manually." : "New payments (" + unread + ") · Review orders"}
          </Link>}
        </div>
        <Outlet />
      </main>

    </div>
  );
};

export default AdminLayout;
