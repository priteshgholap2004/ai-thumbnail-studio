import axios from "axios";
import { normalizeApiError } from "../utils/errorNormalizer";

export const AUTH_EXPIRED_EVENT = "png-studios:auth-expired";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api`,
  withCredentials: true,
  timeout: 90000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeApiError(error);
    error.normalizedError = normalized;

    const requestUrl = error?.config?.url || "";
    const isAuthEndpoint =
      requestUrl.includes("/login") ||
      requestUrl.includes("/register") ||
      requestUrl.includes("/verify-email") ||
      requestUrl.includes("/resend-otp") ||
      requestUrl.includes("/profile");

    const status = error?.response?.status;
    const isAuthOrUnverifiedBlock =
      status === 401 ||
      (status === 403 && normalized.code === "EMAIL_NOT_VERIFIED");

    if (
      isAuthOrUnverifiedBlock &&
      !isAuthEndpoint &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new CustomEvent(AUTH_EXPIRED_EVENT, { detail: normalized })
      );
    }

    return Promise.reject(error);
  }
);

export default api;
