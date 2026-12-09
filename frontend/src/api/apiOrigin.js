export const apiOrigin = (import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : window.location.origin)).replace(/\/+$/, "");
