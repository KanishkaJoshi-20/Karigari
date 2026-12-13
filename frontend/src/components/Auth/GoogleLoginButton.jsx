import { apiOrigin } from "../../api/apiOrigin";
import { useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";

const GoogleLoginButton = ({ isLoading = false }) => {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(apiOrigin + "/api/auth/options", { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted) setEnabled(data?.google === true); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!enabled) return null;
  const handleGoogleLogin = () => {
    const apiUrl = apiOrigin;
    window.location.href = `${apiUrl}/api/auth/google`;
  };

  return (
    <button
      type="button"
      onClick={handleGoogleLogin}
      disabled={isLoading}
      className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
    >
      <FcGoogle size={20} />
      <span className="text-gray-700 font-medium">
        {isLoading ? "Signing in..." : "Continue with Google"}
      </span>
    </button>
  );
};

export default GoogleLoginButton;