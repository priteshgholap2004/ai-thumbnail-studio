import { InferenceClient } from "@huggingface/inference";
import { generatePollinationsImage } from "./pollinations.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { withTimeout } from "../utils/withTimeout.js";
import {
  clearProviderCooldown,
  isProviderInCooldown,
  markProviderCooldown,
} from "../utils/providerHealth.js";

const MODELS = [
  "black-forest-labs/FLUX.1-dev",
  "stabilityai/stable-diffusion-3.5-large",
  "stabilityai/stable-diffusion-xl-base-1.0",
];

const HF_PER_MODEL_TIMEOUT_MS = 18_000;
const HF_TOTAL_BUDGET_MS = 32_000;
const IMAGE_TOTAL_BUDGET_MS = 65_000;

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

export const generateThumbnailAI = async (
  enhancedPrompt,
  { aspectRatio = "16:9" } = {}
) => {
  const startedAt = Date.now();
  let lastError = null;

  if (process.env.HF_API_KEY && !isProviderInCooldown("huggingface")) {
    const client = new InferenceClient(process.env.HF_API_KEY);

    for (const model of MODELS) {
      const elapsed = Date.now() - startedAt;
      const remainingHf = HF_TOTAL_BUDGET_MS - elapsed;
      if (remainingHf <= 2000) break;

      try {
        const image = await withTimeout(
          (signal) =>
            client.textToImage(
              {
                model,
                inputs: enhancedPrompt,
              },
              { signal }
            ),
          Math.min(HF_PER_MODEL_TIMEOUT_MS, remainingHf),
          { label: "Image generation service" }
        );

        const arrayBuffer = await image.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        if (buffer.length > 512) {
          clearProviderCooldown("huggingface");
          return buffer;
        }
      } catch (err) {
        lastError = err;
        if (isHardHuggingFaceQuotaOrAuthError(err)) {
          markProviderCooldown("huggingface", 180_000);
          break;
        }
      }
    }
  }

  const remainingTotal = IMAGE_TOTAL_BUDGET_MS - (Date.now() - startedAt);
  try {
    return await generatePollinationsImage(enhancedPrompt, {
      aspectRatio,
      totalBudgetMs: Math.max(15_000, remainingTotal),
    });
  } catch (pollinationsError) {
    throw new AppError(
      503,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      "Image generation service is temporarily busy. Please try again in a few moments.",
      { cause: pollinationsError || lastError }
    );
  }
};
