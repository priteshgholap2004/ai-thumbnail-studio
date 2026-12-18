import axios from "axios";
import { normalizeApiError } from "../utils/errorNormalizer";

export const AUTH_EXPIRED_EVENT = "png-studios:auth-expired";

const configuredApiUrl = String(import.meta.env.VITE_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

const isLocalBackendTarget =
  !configuredApiUrl ||
  configuredApiUrl.includes("localhost") ||
  configuredApiUrl.includes("127.0.0.1");

const apiBaseUrl =
  import.meta.env.DEV && isLocalBackendTarget
    ? "/api"
    : configuredApiUrl
      ? `${configuredApiUrl}/api`
      : "/api";

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  timeout: 30000,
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
