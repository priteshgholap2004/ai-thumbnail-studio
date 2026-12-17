import { GoogleGenAI } from "@google/genai";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { classifyError } from "../middleware/error.middleware.js";
import { withTimeout } from "../utils/withTimeout.js";
import {
  clearProviderCooldown,
  isProviderInCooldown,
  markProviderCooldown,
} from "../utils/providerHealth.js";

const GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

const PER_MODEL_TIMEOUT_MS = 10_000;
const CREATOR_BUDGET_MS = 22_000;
const ENHANCE_BUDGET_MS = 15_000;

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new AppError(
      503,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      "The AI text service is currently unavailable. Please try again later."
    );
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

function isRetryableModelFailure(err) {
  const classified = classifyError(err);
  return (
    classified.code === ERROR_CODES.AI_PROVIDER_UNAVAILABLE ||
    classified.code === ERROR_CODES.AI_QUOTA_EXCEEDED ||
    classified.code === ERROR_CODES.AI_INVALID_RESPONSE
  );
}

async function callGemini(contents, { totalBudgetMs = CREATOR_BUDGET_MS } = {}) {
  if (isProviderInCooldown("gemini-region")) {
    throw new AppError(
      503,
      ERROR_CODES.AI_REGION_UNSUPPORTED,
      "The AI text service is currently unavailable from this server's region. Please try again later or contact support."
    );
  }

  const ai = getGeminiClient();
  const startedAt = Date.now();
  let lastError = null;

  for (const model of GEMINI_MODELS) {
    const elapsed = Date.now() - startedAt;
    const remainingBudget = totalBudgetMs - elapsed;
    if (remainingBudget <= 1000) {
      break;
    }

    const stepTimeout = Math.min(PER_MODEL_TIMEOUT_MS, remainingBudget);

    try {
      const response = await withTimeout(
        (signal) =>
          ai.models.generateContent({
            model,
            contents,
            config: { abortSignal: signal },
          }),
        stepTimeout,
        { label: "AI text service" }
      );

      const text = response?.text?.trim();
      if (!text) {
        throw new AppError(
          502,
          ERROR_CODES.AI_INVALID_RESPONSE,
          "The AI service returned an empty response. Please try again."
        );
      }
      clearProviderCooldown("gemini-region");
      return text;
    } catch (err) {
      lastError = err;
      const classified = classifyError(err);
      if (classified.code === ERROR_CODES.AI_REGION_UNSUPPORTED) {
        markProviderCooldown("gemini-region", 120_000);
        throw classified;
      }
      if (!isRetryableModelFailure(err)) {
        throw classified;
      }
    }
  }

  throw classifyError(
    lastError ||
      new AppError(
        504,
        ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        "The AI text service timed out. Please try again in a few moments."
      )
  );
}

export const enhancePrompt = async (prompt, style, aspectRatio) => {
  const instruction = `
    You are an expert YouTube thumbnail prompt engineer.

    Your job is to convert the user's idea into an AI image generation prompt.

    Requirements:

    - Preserve the original meaning.
    - Create a premium YouTube thumbnail.
    - Ultra realistic.
    - Cinematic lighting.
    - Vibrant colors.
    - High contrast.
    - Sharp focus.
    - Professional composition.
    - HDR quality.
    - Extremely detailed.
    - Eye-catching.
    - Viral click-worthy style.
    - Clear foreground and background separation.
    - Subject fills most of the frame.
    - Dramatic facial expression when applicable.
    - Large empty area for thumbnail text.

    IMPORTANT:

    The composition MUST strictly follow this aspect ratio:

    ${aspectRatio}

    If aspectRatio is 16:9, compose the image as a wide cinematic YouTube thumbnail.
    Do NOT create a square image.
    Do NOT crop important subjects.

    Typography:
    If appropriate, include 3-4 large bold words.
    The text must be huge, readable, high contrast and positioned professionally.

    Thumbnail Style:
    ${style}

    User Idea:
    ${prompt}

    Return ONLY the final image generation prompt.
    `;

  return await callGemini(instruction, { totalBudgetMs: ENHANCE_BUDGET_MS });
};

export const generateTitles = async (instruction) => {
  return await callGemini(instruction, { totalBudgetMs: CREATOR_BUDGET_MS });
};
