import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { setGoogleUser } from "../redux/slices/authSlice";
import { googleAuthService } from "../services/googleAuthService";

// Prevent React StrictMode double-mount from consuming the single-use code twice
const inflightExchanges = new Map();

const exchangeOnce = (code) => {
  if (!inflightExchanges.has(code)) {
    const promise = googleAuthService
      .exchangeGoogleCode(code)
      .finally(() => {
        setTimeout(() => inflightExchanges.delete(code), 5000);
      });
    inflightExchanges.set(code, promise);
  }
  return inflightExchanges.get(code);
};

const AuthSuccess = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // StrictMode repeats the effect after the URL has already been cleared.
  const [code] = useState(() => new URLSearchParams(window.location.search).get("code"));
  useEffect(() => {
    const errorMsg = new URLSearchParams(window.location.search).get("error");

    if (errorMsg) {
      window.history.replaceState({}, document.title, window.location.pathname);
      toast.error("Google sign-in failed. Please try again.");
      navigate("/login", { replace: true });
      return;
    }

    if (!code) {
      navigate("/login", { replace: true });
      return;
    }

    // Remove the one-time code from the browser address bar immediately
    window.history.replaceState({}, document.title, window.location.pathname);

    let cancelled = false;
    exchangeOnce(code)
      .then((data) => {
        if (cancelled) return;
        if (!data?.token || !data?.user) {
          throw new Error("Invalid authentication response");
        }
        localStorage.setItem("userToken", data.token);
        dispatch(setGoogleUser(data.user));
        toast.success("Welcome! You're now logged in.");
        navigate("/", { replace: true });
      })
      .catch((error) => {
        if (cancelled) return;
        toast.error(error?.response?.data?.message || "Failed to complete login");
        navigate("/login", { replace: true });
      });

    return () => {
      cancelled = true;
    };
  }, [navigate, dispatch, code]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-500 mx-auto mb-4"></div>
        <p className="text-gray-600">Completing sign in...</p>
      </div>
    </div>
  );
};

export default AuthSuccess;