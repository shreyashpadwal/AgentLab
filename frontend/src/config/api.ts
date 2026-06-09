import axios from "axios";

const API_BASE_URL = "http://localhost:8000/api/v1";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor — attach JWT from localStorage (only if not already set)
apiClient.interceptors.request.use(
  (config) => {
    // Don't override if the request already has an explicit Authorization header
    if (config.headers.Authorization) {
      return config;
    }
    const stored = localStorage.getItem("auth-storage");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        // Support both access_token and accessToken
        const token =
          parsed?.state?.tokens?.access_token ||
          parsed?.state?.tokens?.accessToken;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // ignore parse errors
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — on 401, clear all auth state and redirect to login
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Clear stored token so we don't loop
      localStorage.removeItem("auth-storage");
      // Only redirect if not already on an auth page
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/register") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
