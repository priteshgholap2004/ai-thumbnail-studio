import crypto from "crypto";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { callGroqChat } from "./groq.service.js";
import {
  clearProviderCooldown,
  isProviderInCooldown,
  markProviderCooldown,
} from "../utils/providerHealth.js";
import {
  logProviderCall,
  mapProviderHttpError,
  TextResponseCache,
} from "../utils/aiRequest.js";

const OPTIONAL_GEMINI_MODEL = "gemini-3.1-flash-lite";
const GEMINI_TIMEOUT_MS = 10_000;
const CREATOR_BUDGET_MS = 18_000;
const ENHANCE_BUDGET_MS = 10_000;

const textCache = new TextResponseCache({
  maxEntries: 100,
  ttlMs: 10 * 60 * 1000,
});

function hashPrompt(kind, content) {
  return crypto
    .createHash("sha256")
    .update(`${kind}:${content}`)
    .digest("hex");
}

function isFailoverEligible(err) {
  if (!(err instanceof AppError)) return false;
  return (
    err.code === ERROR_CODES.AI_PROVIDER_UNAVAILABLE ||
    err.code === ERROR_CODES.AI_QUOTA_EXCEEDED ||
    err.code === ERROR_CODES.AI_NETWORK_ERROR ||
    err.code === ERROR_CODES.REQUEST_TIMEOUT ||
    err.code === ERROR_CODES.AI_INVALID_RESPONSE
  );
}

async function callOptionalGemini(
  instruction,
  { timeoutMs = GEMINI_TIMEOUT_MS, requestId = null } = {}
) {
  if (
    isProviderInCooldown("gemini-region") ||
    isProviderInCooldown("gemini")
  ) {
    throw new AppError(
      503,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      "Secondary AI text provider is currently cooling down."
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      ERROR_CODES.AI_AUTH_ERROR,
      "Secondary AI text provider is not configured."
    );
  }

  const model = process.env.GEMINI_TEXT_MODEL?.trim() || OPTIONAL_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: instruction }] }],
      }),
      signal: controller.signal,
    });

    const rawText = await res.text();
    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      const mapped = mapProviderHttpError({
        provider: "Gemini",
        status: res.status,
        bodyText: rawText,
        retryAfterHeader: res.headers.get("retry-after"),
      });

      logProviderCall({
        provider: "gemini",
        model,
        status: res.status,
        latencyMs,
        requestId,
        ok: false,
        errorMessage: mapped.error.message,
      });

      if (mapped.error.code === ERROR_CODES.AI_REGION_UNSUPPORTED) {
        markProviderCooldown("gemini-region", 180_000);
      } else if (mapped.dailyQuotaExhausted) {
        markProviderCooldown("gemini", 120_000);
      }

      throw mapped.error;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new AppError(
        502,
        ERROR_CODES.AI_INVALID_RESPONSE,
        "Secondary AI service returned an unreadable response."
      );
    }

    const parts = parsed?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts
          .map((p) => p?.text || "")
          .join("")
          .trim()
      : "";

    if (!text) {
      throw new AppError(
        502,
        ERROR_CODES.AI_INVALID_RESPONSE,
        "Secondary AI service returned an empty response."
      );
    }

    clearProviderCooldown("gemini");
    clearProviderCooldown("gemini-region");
    logProviderCall({
      provider: "gemini",
      model,
      status: res.status,
      latencyMs,
      requestId,
      ok: true,
    });

    return text;
  } catch (err) {
    if (err instanceof AppError) throw err;

    const latencyMs = Date.now() - startedAt;
    const isAbort = err?.name === "AbortError";
    const mappedErr = isAbort
      ? new AppError(
          504,
          ERROR_CODES.REQUEST_TIMEOUT,
          "Secondary AI text request timed out."
        )
      : new AppError(
          503,
          ERROR_CODES.AI_NETWORK_ERROR,
          "Unable to reach secondary AI text service."
        );

    logProviderCall({
      provider: "gemini",
      model,
      status: isAbort ? 504 : "NET_ERR",
      latencyMs,
      requestId,
      ok: false,
      errorMessage: err?.message || mappedErr.message,
    });

    throw mappedErr;
  } finally {
    clearTimeout(timer);
  }
}

async function generateTextWithFallback(
  instruction,
  {
    cacheKind = "text",
    systemPrompt = "You are a concise, expert assistant for YouTube creators.",
    timeoutMs = CREATOR_BUDGET_MS,
    maxTokens = 1400,
    temperature = 0.5,
    requestId = null,
    useCache = true,
  } = {}
) {
  const cacheKey = useCache ? hashPrompt(cacheKind, instruction) : null;
  if (cacheKey) {
    const cached = textCache.get(cacheKey);
    if (cached) return cached;
  }

  const preferred = (process.env.TEXT_PROVIDER || "groq").toLowerCase().trim();
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());

  let result = null;

  if (preferred !== "gemini") {
    try {
      result = await callGroqChat(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: instruction },
        ],
        {
          timeoutMs,
          maxTokens,
          temperature,
          requestId,
        }
      );
    } catch (err) {
      const canTryGeminiSecondary =
        hasGemini &&
        !isProviderInCooldown("gemini-region") &&
        !isProviderInCooldown("gemini") &&
        (isFailoverEligible(err) || !hasGroq);

      if (canTryGeminiSecondary) {
        try {
          result = await callOptionalGemini(instruction, {
            timeoutMs: Math.min(timeoutMs, GEMINI_TIMEOUT_MS),
            requestId,
          });
        } catch (geminiErr) {
          throw hasGroq ? err : geminiErr;
        }
      } else {
        throw err;
      }
    }
  } else {
    result = await callOptionalGemini(instruction, {
      timeoutMs,
      requestId,
    });
  }

  if (cacheKey && result) {
    textCache.set(cacheKey, result);
  }
  return result;
}

export function clearTextCache() {
  textCache.clear();
}

export const enhancePrompt = async (
  prompt,
  style,
  aspectRatio,
  { requestId = null } = {}
) => {
  const instruction = `
You are an expert YouTube thumbnail prompt engineer.
Convert the creator's idea below into a vivid, realistic, single-paragraph image generation prompt.

Rules:
- Preserve the core subject and concept.
- Specify clear foreground subject separation, dramatic lighting, rich contrast, and room for optional overlay text.
- Respect aspect ratio: ${aspectRatio || "16:9"}.
- Style preset: ${style || "Modern Creator"}.
- User Idea: ${prompt}

Return ONLY the enhanced prompt string.`;

  return await generateTextWithFallback(instruction, {
    cacheKind: "enhance",
    systemPrompt:
      "You write crisp visual image-generation prompts. Return only the prompt text.",
    timeoutMs: ENHANCE_BUDGET_MS,
    maxTokens: 600,
    temperature: 0.5,
    requestId,
  });
};

export const generateTitles = async (instruction, { requestId = null } = {}) => {
  return await generateTextWithFallback(instruction, {
    cacheKind: "creator",
    timeoutMs: CREATOR_BUDGET_MS,
    maxTokens: 1500,
    temperature: 0.5,
    requestId,
  });
};
