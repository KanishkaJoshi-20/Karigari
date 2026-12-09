import axios from "axios";

import { apiOrigin } from "./apiOrigin";

const axiosInstance = axios.create({
  baseURL: apiOrigin + "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor to add token to requests
axiosInstance.interceptors.request.use(
  (config) => {
    let token = localStorage.getItem("userToken");
    if (!token) {
      const rawUser = localStorage.getItem("userInfo");
      if (rawUser) {
        try {
          const parsedUser = JSON.parse(rawUser);
          token = parsedUser?.token || token;
        } catch {
          token = null;
        }
      }
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor to handle responses and 401 Unauthorized errors
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const fieldErrors = error.response?.data?.errors;
    if (Array.isArray(fieldErrors) && !error.response.data.message) {
      error.response.data.message = fieldErrors.map(e => e.message).join(" ");
    }
    const hadAuthHeader = Boolean(error.config?.headers?.Authorization);
    if (error.response && error.response.status === 401 && hadAuthHeader) {
      localStorage.removeItem("userToken");
      localStorage.removeItem("userInfo");
      window.dispatchEvent(new CustomEvent("auth:unauthorized", { detail: error.response?.data?.message }));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
