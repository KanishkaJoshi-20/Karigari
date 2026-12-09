import axiosInstance from "../api/axiosConfig";

export const googleAuthService = {
  // Initiate Google login
  initiateGoogleLogin: () => {
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
    window.location.href = `${apiUrl}/api/auth/google`;
  },

  // Exchange single-use OAuth code for JWT and user info via POST body
  exchangeGoogleCode: async (code) => {
    const response = await axiosInstance.post("/auth/google/exchange", { code });
    return response.data;
  },

  // Handle OAuth callback and set token
  handleGoogleCallback: (token, userInfo) => {
    if (token) {
      localStorage.setItem("userToken", token);
      localStorage.setItem("userInfo", JSON.stringify(userInfo));
      return true;
    }
    return false;
  },

  // Verify token on mount
  verifyToken: async (token) => {
    try {
      const response = await axiosInstance.get("/users/profile", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data;
    } catch {
      localStorage.removeItem("userToken");
      localStorage.removeItem("userInfo");
      return null;
    }
  },
};