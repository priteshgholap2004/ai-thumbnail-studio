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

const DEFAULT_CF_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const CF_REQUEST_TIMEOUT_MS = 28_000;

export const RATIO_DIMENSIONS = {
  "16:9": { width: 1280, height: 720 },
  "9:16": { width: 720, height: 1280 },
  "1:1": { width: 1024, height: 1024 },
  "4:5": { width: 960, height: 1200 },
  "3:2": { width: 1200, height: 800 },
};

export function parseImageDimensions(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return null;

  // PNG
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return {
      format: "png",
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  // JPEG SOF0/SOF1/SOF2
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) break;
      const marker = buf[i + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const segLen = buf.readUInt16BE(i + 2);
      if (segLen < 2) break;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return {
          format: "jpeg",
          height: buf.readUInt16BE(i + 5),
          width: buf.readUInt16BE(i + 7),
        };
      }
      i += 2 + segLen;
    }
    return { format: "jpeg", width: null, height: null };
  }

  // WebP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { format: "webp", width: null, height: null };
  }

  return null;
}

export function validateGeneratedImage(buffer, expectedDims) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 1024) {
    return { valid: false, reason: "Image buffer empty or too small" };
  }
  const meta = parseImageDimensions(buffer);
  if (!meta) {
    return { valid: false, reason: "Unsupported or corrupted image signature" };
  }
  if (meta.width && meta.height && expectedDims?.width && expectedDims?.height) {
    const actualRatio = meta.width / meta.height;
    const expectedRatio = expectedDims.width / expectedDims.height;
    const ratioDrift = Math.abs(actualRatio - expectedRatio) / expectedRatio;
    if (ratioDrift > 0.08) {
      return {
        valid: false,
        reason: `Aspect ratio mismatch (${meta.width}x${meta.height} vs ${expectedDims.width}x${expectedDims.height})`,
      };
    }
  }
  return { valid: true, meta };
}

export async function generateCloudflareImage(
  prompt,
  {
    aspectRatio = "16:9",
    timeoutMs = 36_000,
    requestId = null,
    maxRetries = 1,
  } = {}
) {
  if (isProviderInCooldown("cloudflare")) {
    throw new AppError(
      429,
      ERROR_CODES.AI_QUOTA_EXCEEDED,
      "Image generation free-tier quota is cooling down. Please wait a few moments and try again."
    );
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new AppError(
      503,
      ERROR_CODES.AI_AUTH_ERROR,
      "Cloudflare Workers AI credentials are not configured on the server."
    );
  }

  const model =
    process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || DEFAULT_CF_IMAGE_MODEL;
  const dims = RATIO_DIMENSIONS[aspectRatio] || RATIO_DIMENSIONS["16:9"];
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;

  const startedAt = Date.now();
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const remaining = timeoutMs - (Date.now() - startedAt);
    if (remaining <= 2000) break;

    const controller = new AbortController();
    const stepMs = Math.min(CF_REQUEST_TIMEOUT_MS, remaining);
    const timer = setTimeout(() => controller.abort(), stepMs);
    const attemptStart = Date.now();

    try {
      const form = new FormData();
      form.append("prompt", prompt);
      form.append("width", String(dims.width));
      form.append("height", String(dims.height));

      // Do NOT set Content-Type manually so fetch sets the multipart boundary
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
        body: form,
        signal: controller.signal,
      });

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      const latencyMs = Date.now() - attemptStart;

      if (!res.ok) {
        const errBody = await res.text();
        const mapped = mapProviderHttpError({
          provider: "Cloudflare Workers AI",
          status: res.status,
          bodyText: errBody,
          retryAfterHeader: res.headers.get("retry-after"),
        });

        logProviderCall({
          provider: "cloudflare",
          model,
          status: res.status,
          latencyMs,
          requestId,
          ok: false,
          errorMessage: mapped.error.message,
        });

        if (mapped.dailyQuotaExhausted) {
          markProviderCooldown("cloudflare", 180_000);
          throw mapped.error;
        }

        if (!mapped.retryable || attempt >= maxRetries) {
          if (res.status >= 500) {
            markProviderCooldown("cloudflare", 30_000);
          }
          throw mapped.error;
        }

        lastError = mapped.error;
        const waitMs = Math.min(
          mapped.retryAfterMs || computeBackoffMs(attempt, { baseMs: 600 }),
          Math.max(0, timeoutMs - (Date.now() - startedAt) - 2000)
        );
        if (waitMs <= 100) throw mapped.error;
        await sleepWithSignal(waitMs);
        continue;
      }

      let imageBuffer;
      if (contentType.includes("application/json")) {
        const json = await res.json();
        if (json?.success === false || !json?.result?.image) {
          const cfErrMsg =
            json?.errors?.[0]?.message || "Cloudflare Workers AI returned no image.";
          logProviderCall({
            provider: "cloudflare",
            model,
            status: res.status,
            latencyMs,
            requestId,
            ok: false,
            errorMessage: cfErrMsg,
          });
          throw new AppError(
            502,
            ERROR_CODES.AI_INVALID_RESPONSE,
            "Image generation service returned an invalid response. Please try again."
          );
        }
        imageBuffer = Buffer.from(json.result.image, "base64");
      } else if (contentType.startsWith("image/")) {
        imageBuffer = Buffer.from(await res.arrayBuffer());
      } else {
        throw new AppError(
          502,
          ERROR_CODES.AI_INVALID_RESPONSE,
          "Image generation service returned an unexpected format. Please try again."
        );
      }

      const check = validateGeneratedImage(imageBuffer, dims);
      if (!check.valid) {
        logProviderCall({
          provider: "cloudflare",
          model,
          status: res.status,
          latencyMs,
          requestId,
          ok: false,
          errorMessage: check.reason,
        });
        throw new AppError(
          502,
          ERROR_CODES.AI_INVALID_RESPONSE,
          "Generated image could not be validated. Please try again."
        );
      }

      clearProviderCooldown("cloudflare");
      logProviderCall({
        provider: "cloudflare",
        model,
        status: res.status,
        latencyMs,
        requestId,
        ok: true,
      });

      return imageBuffer;
    } catch (err) {
      if (err instanceof AppError) {
        if (
          err.code === ERROR_CODES.AI_AUTH_ERROR ||
          err.code === ERROR_CODES.AI_PERMISSION_DENIED ||
          err.code === ERROR_CODES.AI_MODEL_UNAVAILABLE ||
          err.code === ERROR_CODES.AI_INVALID_RESPONSE ||
          (err.code === ERROR_CODES.AI_QUOTA_EXCEEDED &&
            isProviderInCooldown("cloudflare"))
        ) {
          throw err;
        }
        lastError = err;
        if (attempt >= maxRetries) throw err;
        continue;
      }

      const latencyMs = Date.now() - attemptStart;
      const isAbort = err?.name === "AbortError";
      const mappedErr = isAbort
        ? new AppError(
            504,
            ERROR_CODES.REQUEST_TIMEOUT,
            "Image generation timed out. Please try again in a few moments."
          )
        : new AppError(
            503,
            ERROR_CODES.AI_NETWORK_ERROR,
            "Unable to reach Cloudflare image generation service. Please try again."
          );

      logProviderCall({
        provider: "cloudflare",
        model,
        status: isAbort ? 504 : "NET_ERR",
        latencyMs,
        requestId,
        ok: false,
        errorMessage: err?.message || mappedErr.message,
      });

      lastError = mappedErr;
      if (attempt >= maxRetries) {
        throw mappedErr;
      }

      const waitMs = Math.min(
        computeBackoffMs(attempt, { baseMs: 600 }),
        Math.max(0, timeoutMs - (Date.now() - startedAt) - 2000)
      );
      if (waitMs <= 100) throw mappedErr;
      await sleepWithSignal(waitMs);
    } finally {
      clearTimeout(timer);
    }
  }

  throw (
    lastError ||
    new AppError(
      504,
      ERROR_CODES.REQUEST_TIMEOUT,
      "Image generation timed out. Please try again."
    )
  );
}
