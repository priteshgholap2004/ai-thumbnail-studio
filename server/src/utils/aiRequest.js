import { AppError } from "./AppError.js";
import { ERROR_CODES } from "./errorCodes.js";
import { redactString } from "./redact.js";

/**
 * Parses Retry-After header (seconds or HTTP-date) clamped safely to [minMs, maxMs].
 */
export function parseRetryAfterMs(headerVal, { minMs = 200, maxMs = 4000 } = {}) {
  if (!headerVal) return null;
  const numeric = Number(headerVal);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.min(maxMs, Math.max(minMs, Math.round(numeric * 1000)));
  }
  const timestamp = Date.parse(headerVal);
  if (!Number.isNaN(timestamp)) {
    const diff = timestamp - Date.now();
    if (diff > 0) {
      return Math.min(maxMs, Math.max(minMs, diff));
    }
  }
  return null;
}

/**
 * Exponential backoff with jitter clamped to remaining budget.
 */
export function computeBackoffMs(attempt, { baseMs = 400, maxMs = 3000 } = {}) {
  const exp = Math.min(maxMs, baseMs * Math.pow(2, attempt));
  const jitter = 0.5 + Math.random() * 0.5;
  return Math.round(exp * jitter);
}

export function sleepWithSignal(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(new DOMException("Aborted", "AbortError"));
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Maps upstream HTTP responses from Groq / Cloudflare / Gemini REST APIs into
 * typed non-leaky AppErrors and indicates whether transient retry is safe.
 */
export function mapProviderHttpError({
  provider,
  status,
  bodyText = "",
  retryAfterHeader = null,
}) {
  const msgLower = String(bodyText || "").toLowerCase();

  if (status === 401) {
    return {
      retryable: false,
      dailyQuotaExhausted: false,
      error: new AppError(
        502,
        ERROR_CODES.AI_AUTH_ERROR,
        `Upstream ${provider} credentials are invalid or missing.`,
        { isOperational: true }
      ),
    };
  }

  if (status === 403) {
    if (/location|region|country/i.test(msgLower)) {
      return {
        retryable: false,
        dailyQuotaExhausted: false,
        error: new AppError(
          503,
          ERROR_CODES.AI_REGION_UNSUPPORTED,
          `The ${provider} AI service is currently unavailable from this server's region.`,
          { isOperational: true }
        ),
      };
    }
    return {
      retryable: false,
      dailyQuotaExhausted: false,
      error: new AppError(
        503,
        ERROR_CODES.AI_PERMISSION_DENIED,
        `The ${provider} AI service denied access due to token permissions.`,
        { isOperational: true }
      ),
    };
  }

  if (status === 404 || (status === 400 && /model|decommissioned|not found|unsupported/i.test(msgLower))) {
    return {
      retryable: false,
      dailyQuotaExhausted: false,
      error: new AppError(
        502,
        ERROR_CODES.AI_MODEL_UNAVAILABLE,
        `The configured ${provider} AI model is unavailable or unsupported.`,
        { isOperational: true }
      ),
    };
  }

  if (status === 400 && /location is not supported/i.test(msgLower)) {
    return {
      retryable: false,
      dailyQuotaExhausted: false,
      error: new AppError(
        503,
        ERROR_CODES.AI_REGION_UNSUPPORTED,
        `The ${provider} AI service is currently unavailable from this server's region.`,
        { isOperational: true }
      ),
    };
  }

  if (status === 429) {
    const isDailyOrHardQuota =
      /daily|per day|tpd|rpd|insufficient|credit|exhausted|billing|exceeded your current quota/i.test(
        msgLower
      );
    const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
    return {
      retryable: !isDailyOrHardQuota,
      dailyQuotaExhausted: isDailyOrHardQuota,
      retryAfterMs,
      error: new AppError(
        429,
        ERROR_CODES.AI_QUOTA_EXCEEDED,
        isDailyOrHardQuota
          ? "Free AI tier quota has been exhausted. Please wait for the quota window to reset."
          : "AI service rate limit reached. Please wait a moment and try again.",
        { isOperational: true }
      ),
    };
  }

  if (status >= 500 && status <= 599) {
    return {
      retryable: true,
      dailyQuotaExhausted: false,
      retryAfterMs: parseRetryAfterMs(retryAfterHeader),
      error: new AppError(
        503,
        ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        `The ${provider} AI service is temporarily unavailable. Please try again shortly.`,
        { isOperational: true }
      ),
    };
  }

  return {
    retryable: false,
    dailyQuotaExhausted: false,
    error: new AppError(
      502,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      `The ${provider} AI request failed.`,
      { isOperational: true }
    ),
  };
}

export function logProviderCall({
  provider,
  model,
  status,
  latencyMs,
  requestId = null,
  ok = false,
  errorMessage = null,
}) {
  const payload = {
    timestamp: new Date().toISOString(),
    requestId,
    provider,
    model,
    status: status ?? (ok ? 200 : "ERR"),
    latencyMs,
    ok,
    ...(errorMessage ? { error: redactString(String(errorMessage)).slice(0, 240) } : {}),
  };
  if (ok) {
    console.info("[AI_PROVIDER]", JSON.stringify(payload));
  } else {
    console.warn("[AI_PROVIDER_ERROR]", JSON.stringify(payload));
  }
}

/**
 * Bounded in-memory LRU cache for repeatable text generations (keeps free tier quota intact).
 */
export class TextResponseCache {
  constructor({ maxEntries = 100, ttlMs = 10 * 60 * 1000 } = {}) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    // Refresh recency
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    if (!key || !value) return;
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  clear() {
    this.store.clear();
  }
}
