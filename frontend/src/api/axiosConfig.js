import axios from "axios";

import { apiOrigin } from "./apiOrigin";

export function getStoredAuthToken() {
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
  return token || null;
}

export function isTransientNetworkError(error) {
  if (!error || axios.isCancel(error)) return false;
  if (!error.response) {
    return (
      error.code === "ERR_NETWORK" ||
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT" ||
      /network|timeout|connection/i.test(error.message || "")
    );
  }
  return [502, 503, 504].includes(error.response.status);
}

const axiosInstance = axios.create({
  baseURL: apiOrigin + "/api",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor to add token to requests
axiosInstance.interceptors.request.use(
  (config) => {
    const token = getStoredAuthToken();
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
  (response) => {
    const sent = response.config.headers?.Authorization;
    if (sent && sent !== "Bearer " + getStoredAuthToken()) {
      throw new axios.CanceledError("Session changed. Please refresh.");
    }
    return response;
  },
  (error) => {
    const fieldErrors = error.response?.data?.errors;
    if (Array.isArray(fieldErrors) && !error.response.data.message) {
      error.response.data.message = fieldErrors.map(e => e.message).join(" ");
    }
    const hadAuthHeader = error.config?.headers?.Authorization === "Bearer " + getStoredAuthToken();
    if (error.response && error.response.status === 401 && hadAuthHeader) {
      localStorage.removeItem("userToken");
      localStorage.removeItem("userInfo");
      window.dispatchEvent(new CustomEvent("auth:unauthorized", { detail: error.response?.data?.message }));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
