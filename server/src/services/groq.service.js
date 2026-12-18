import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import {
  clearProviderCooldown,
  isProviderInCooldown,
  markProviderCooldown,
} from "../utils/providerHealth.js";
import {
  computeBackoffMs,
  logProviderCall,
  mapProviderHttpError,
  sleepWithSignal,
} from "../utils/aiRequest.js";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_STEP_TIMEOUT_MS = 12_000;

export async function callGroqChat(
  messages,
  {
    timeoutMs = 18_000,
    maxTokens = 1400,
    temperature = 0.5,
    requestId = null,
    maxRetries = 1,
  } = {}
) {
  if (isProviderInCooldown("groq")) {
    throw new AppError(
      429,
      ERROR_CODES.AI_QUOTA_EXCEEDED,
      "Primary AI text service is cooling down after reaching its limit. Please try again shortly."
    );
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      ERROR_CODES.AI_AUTH_ERROR,
      "Primary AI text provider credentials are not configured."
    );
  }

  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const startedAt = Date.now();
  let lastMappedError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const remaining = timeoutMs - (Date.now() - startedAt);
    if (remaining <= 1000) break;

    const controller = new AbortController();
    const stepMs = Math.min(GROQ_STEP_TIMEOUT_MS, remaining);
    const timer = setTimeout(() => controller.abort(), stepMs);
    const attemptStart = Date.now();

    try {
      const res = await fetch(GROQ_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages,
          reasoning_effort: "low",
          temperature,
          max_tokens: maxTokens,
        }),
        signal: controller.signal,
      });

      const rawText = await res.text();
      const latencyMs = Date.now() - attemptStart;

      if (!res.ok) {
        const mapped = mapProviderHttpError({
          provider: "Groq",
          status: res.status,
          bodyText: rawText,
          retryAfterHeader: res.headers.get("retry-after"),
        });

        logProviderCall({
          provider: "groq",
          model,
          status: res.status,
          latencyMs,
          requestId,
          ok: false,
          errorMessage: mapped.error.message,
        });

        if (mapped.dailyQuotaExhausted) {
          markProviderCooldown("groq", 120_000);
          throw mapped.error;
        }

        if (!mapped.retryable || attempt >= maxRetries) {
          if (res.status >= 500) {
            markProviderCooldown("groq", 30_000);
          }
          throw mapped.error;
        }

        lastMappedError = mapped.error;
        const waitMs = Math.min(
          mapped.retryAfterMs || computeBackoffMs(attempt),
          Math.max(0, timeoutMs - (Date.now() - startedAt) - 1500)
        );
        if (waitMs <= 100) {
          throw mapped.error;
        }
        await sleepWithSignal(waitMs);
        continue;
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        logProviderCall({
          provider: "groq",
          model,
          status: res.status,
          latencyMs,
          requestId,
          ok: false,
          errorMessage: "Invalid JSON response from Groq",
        });
        throw new AppError(
          502,
          ERROR_CODES.AI_INVALID_RESPONSE,
          "The AI text service returned a malformed response. Please try again."
        );
      }

      const content = parsed?.choices?.[0]?.message?.content;
      const cleaned = typeof content === "string" ? content.trim() : "";
      if (!cleaned) {
        logProviderCall({
          provider: "groq",
          model,
          status: res.status,
          latencyMs,
          requestId,
          ok: false,
          errorMessage: "Empty message content from Groq",
        });
        throw new AppError(
          502,
          ERROR_CODES.AI_INVALID_RESPONSE,
          "The AI text service returned an empty response. Please try again."
        );
      }

      clearProviderCooldown("groq");
      logProviderCall({
        provider: "groq",
        model,
        status: res.status,
        latencyMs,
        requestId,
        ok: true,
      });
      return cleaned;
    } catch (err) {
      if (err instanceof AppError) {
        if (
          err.code === ERROR_CODES.AI_AUTH_ERROR ||
          err.code === ERROR_CODES.AI_PERMISSION_DENIED ||
          err.code === ERROR_CODES.AI_MODEL_UNAVAILABLE ||
          (err.code === ERROR_CODES.AI_QUOTA_EXCEEDED && isProviderInCooldown("groq"))
        ) {
          throw err;
        }
        lastMappedError = err;
        if (attempt >= maxRetries) throw err;
        continue;
      }

      const latencyMs = Date.now() - attemptStart;
      const isAbort = err?.name === "AbortError";
      const mappedErr = isAbort
        ? new AppError(
            504,
            ERROR_CODES.REQUEST_TIMEOUT,
            "AI text generation timed out. Please try again shortly."
          )
        : new AppError(
            503,
            ERROR_CODES.AI_NETWORK_ERROR,
            "Unable to reach the AI text service. Please try again."
          );

      logProviderCall({
        provider: "groq",
        model,
        status: isAbort ? 504 : "NET_ERR",
        latencyMs,
        requestId,
        ok: false,
        errorMessage: err?.message || mappedErr.message,
      });

      lastMappedError = mappedErr;
      if (attempt >= maxRetries) {
        throw mappedErr;
      }

      const waitMs = Math.min(
        computeBackoffMs(attempt),
        Math.max(0, timeoutMs - (Date.now() - startedAt) - 1500)
      );
      if (waitMs <= 100) {
        throw mappedErr;
      }
      await sleepWithSignal(waitMs);
    } finally {
      clearTimeout(timer);
    }
  }

  throw (
    lastMappedError ||
    new AppError(
      504,
      ERROR_CODES.REQUEST_TIMEOUT,
      "AI text generation timed out. Please try again shortly."
    )
  );
}
