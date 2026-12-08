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
    const isAuthCheckOrCredentialPost =
      requestUrl.includes("/users/login") ||
      requestUrl.includes("/users/register") ||
      requestUrl.includes("/users/profile");

    if (
      error?.response?.status === 401 &&
      !isAuthCheckOrCredentialPost &&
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
