import { NavLink, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import {
  FaTachometerAlt,
  FaBox,
  FaShoppingCart,
  FaUsers,
  FaTimes,
  FaSignOutAlt,
} from "react-icons/fa";
import { logout } from "../../redux/slices/authSlice";

const AdminSidebar = ({ onClose }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleSignOut = () => {
    dispatch(logout());
    onClose?.();
    toast.success("Signed out");
    navigate("/admin", { replace: true });
  };

  return (
    <div className="p-4 lg:p-5 relative flex flex-col min-h-dvh justify-between">
      <div>
        {/* Close button (mobile only) */}
        <button
          type="button"
          aria-label="Close admin menu"
          onClick={onClose}
          className="absolute top-4 right-4 md:hidden p-1 rounded"
        >
          <FaTimes size={20} />
        </button>

        <h2 className="text-2xl font-semibold tracking-tight mb-8">Karigari</h2>

        <nav aria-label="Admin navigation" className="flex flex-col gap-1.5">
          <NavLink to="/admin" end onClick={onClose} className={({ isActive }) => `flex items-center gap-3 px-3 py-3 rounded-default text-sm font-medium transition-colors ${isActive ? "bg-white/15 text-white" : "text-stone-300 hover:bg-white/10 hover:text-white"}`}>
            <FaTachometerAlt aria-hidden="true" /> Dashboard
          </NavLink>

          <NavLink to="/admin/products" onClick={onClose} className={({ isActive }) => `flex items-center gap-3 px-3 py-3 rounded-default text-sm font-medium transition-colors ${isActive ? "bg-white/15 text-white" : "text-stone-300 hover:bg-white/10 hover:text-white"}`}>
            <FaBox aria-hidden="true" /> Products
          </NavLink>

          <NavLink to="/admin/orders" onClick={onClose} className={({ isActive }) => `flex items-center gap-3 px-3 py-3 rounded-default text-sm font-medium transition-colors ${isActive ? "bg-white/15 text-white" : "text-stone-300 hover:bg-white/10 hover:text-white"}`}>
            <FaShoppingCart aria-hidden="true" /> Orders
          </NavLink>

          <NavLink to="/admin/users" onClick={onClose} className={({ isActive }) => `flex items-center gap-3 px-3 py-3 rounded-default text-sm font-medium transition-colors ${isActive ? "bg-white/15 text-white" : "text-stone-300 hover:bg-white/10 hover:text-white"}`}>
            <FaUsers aria-hidden="true" /> Users
          </NavLink>
        </nav>
      </div>

      <button
        type="button"
        onClick={handleSignOut}
        className="mt-8 flex items-center gap-3 p-2 rounded text-red-300 hover:bg-red-900/40 hover:text-white transition text-left"
      >
        <FaSignOutAlt aria-hidden="true" /> Sign Out
      </button>
    </div>
  );
};

export default AdminSidebar;
