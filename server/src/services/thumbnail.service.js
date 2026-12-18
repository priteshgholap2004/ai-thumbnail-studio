import { InferenceClient } from "@huggingface/inference";
import { generateCloudflareImage } from "./cloudflare.service.js";
import { generatePollinationsImage } from "./pollinations.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { withTimeout } from "../utils/withTimeout.js";
import {
  clearProviderCooldown,
  isProviderInCooldown,
  markProviderCooldown,
} from "../utils/providerHealth.js";

const HF_OPT_IN_MODELS = [
  "black-forest-labs/FLUX.1-dev",
  "stabilityai/stable-diffusion-xl-base-1.0",
];

function isHardHuggingFaceQuotaOrAuthError(err) {
  const status = err?.status || err?.statusCode || err?.httpResponse?.status;
  const msg = String(err?.message || "");
  return (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    /credit|quota|payment required|exceeded|unauthorized/i.test(msg)
  );
}

/**
 * Generates a thumbnail image buffer primarily using Cloudflare Workers AI
 * (@cf/black-forest-labs/flux-2-klein-4b) on free-tier infrastructure.
 * Hugging Face and Pollinations are disabled by default unless explicitly opted in.
 */
export const generateThumbnailAI = async (
  enhancedPrompt,
  { aspectRatio = "16:9", requestId = null } = {}
) => {
  const preferred = (process.env.IMAGE_PROVIDER || "cloudflare")
    .toLowerCase()
    .trim();

  if (preferred === "cloudflare") {
    try {
      return await generateCloudflareImage(enhancedPrompt, {
        aspectRatio,
        timeoutMs: 36_000,
        requestId,
      });
    } catch (cfErr) {
      // Never hide auth/permission/model config errors behind fallbacks
      if (
        cfErr?.code === ERROR_CODES.AI_AUTH_ERROR ||
        cfErr?.code === ERROR_CODES.AI_PERMISSION_DENIED ||
        cfErr?.code === ERROR_CODES.AI_MODEL_UNAVAILABLE ||
        cfErr?.code === ERROR_CODES.AI_QUOTA_EXCEEDED
      ) {
        throw cfErr;
      }

      if (process.env.ENABLE_POLLINATIONS_FALLBACK === "true") {
        return await generatePollinationsImage(enhancedPrompt, {
          aspectRatio,
          totalBudgetMs: 25_000,
        });
      }

      throw cfErr;
    }
  }

  // Optional explicitly-enabled Hugging Face path (disabled by default to keep strict free-tier compliance)
  if (
    preferred === "huggingface" &&
    process.env.ENABLE_HUGGINGFACE_FALLBACK === "true" &&
    process.env.HF_API_KEY &&
    !isProviderInCooldown("huggingface")
  ) {
    const client = new InferenceClient(process.env.HF_API_KEY);
    for (const model of HF_OPT_IN_MODELS) {
      try {
        const image = await withTimeout(
          (signal) =>
            client.textToImage(
              { model, inputs: enhancedPrompt },
              { signal }
            ),
          18_000,
          { label: "Image generation service" }
        );
        const buf = Buffer.from(await image.arrayBuffer());
        if (buf.length > 1024) {
          clearProviderCooldown("huggingface");
          return buf;
        }
      } catch (err) {
        if (isHardHuggingFaceQuotaOrAuthError(err)) {
          markProviderCooldown("huggingface", 180_000);
          break;
        }
      }
    }
  }

  if (process.env.ENABLE_POLLINATIONS_FALLBACK === "true") {
    return await generatePollinationsImage(enhancedPrompt, {
      aspectRatio,
      totalBudgetMs: 25_000,
    });
  }

  throw new AppError(
    503,
    ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
    "No active free-tier image provider is enabled or configured."
  );
};
