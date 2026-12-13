import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import loginImage from "../assets/Login-image.jpeg";
import { useDispatch, useSelector } from "react-redux";
import { loginUser } from "../redux/slices/authSlice";
import { mergeGuestCart } from "../redux/slices/cartSlice";
import { readGuestCart } from "../utils/userScopedStorage";
import GoogleLoginButton from "../components/Auth/GoogleLoginButton";
import { toast } from "sonner";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mergeGuest, setMergeGuest] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { loading, error, user } = useSelector((state) => state.auth);
  const guestCount = readGuestCart().reduce((sum, item) => sum + (item.qty || 1), 0);

  useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [user, navigate]);

  // Handle OAuth error query param
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const errorMsg = searchParams.get("error");

    if (errorMsg) {
      toast.error("Google sign-in failed. Try again or use your original sign-in method.");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await dispatch(loginUser({ email, password })).unwrap();
      if (mergeGuest && guestCount > 0) {
        await dispatch(mergeGuestCart()).unwrap();
        toast.success("Guest cart items merged into your account.");
      }
    } catch {
      // Error state is handled in authSlice
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Side - Form */}
      <div className="w-full md:w-1/2 flex justify-center items-center p-8 md:p-12 bg-pink-50">
        <form onSubmit={handleSubmit} className="w-full max-w-md">
          <h2 className="text-3xl font-bold mb-2">Welcome Back</h2>
          <p className="text-gray-600 mb-8">
            Sign in to your account to continue
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500"
              required
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-pink-500 text-white py-2 rounded-lg hover:bg-pink-600 transition-colors disabled:opacity-50 font-medium mb-4"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

          {guestCount > 0 && (
            <label className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={mergeGuest}
                onChange={(e) => setMergeGuest(e.target.checked)}
                className="accent-pink-600"
              />
              <span>Merge my {guestCount} guest cart item{guestCount > 1 ? "s" : ""} into this account</span>
            </label>
          )}

          <Link className="block py-2 text-sm underline" to="/recover">Forgot password?</Link>
          <GoogleLoginButton isLoading={loading} />

          <p className="text-center mt-4 text-gray-600">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="text-pink-500 hover:underline font-medium"
            >
              Sign up
            </Link>
          </p>
        </form>
      </div>

      {/* Right Side - Image */}
      <div className="hidden md:block w-1/2">
        <img
          src={loginImage}
          alt="Login"
          className="w-full h-full object-cover"
        />
      </div>
    </div>
  );
};

export default Login;