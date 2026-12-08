import { InferenceClient } from "@huggingface/inference";
import { generatePollinationsImage } from "./pollinations.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const MODELS = [
  "black-forest-labs/FLUX.1-dev",
  "stabilityai/stable-diffusion-3.5-large",
  "stabilityai/stable-diffusion-xl-base-1.0",
];

export const generateThumbnailAI = async (enhancedPrompt) => {
  let lastError = null;

  if (process.env.HF_API_KEY) {
    const client = new InferenceClient(process.env.HF_API_KEY);

    for (const model of MODELS) {
      try {
        const image = await client.textToImage({
          model,
          inputs: enhancedPrompt,
        });

        const arrayBuffer = await image.arrayBuffer();
        return Buffer.from(arrayBuffer);
      } catch (err) {
        lastError = err;
      }
    }
  }

  try {
    return await generatePollinationsImage(enhancedPrompt);
  } catch (pollinationsError) {
    throw new AppError(
      503,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      "Image generation service is temporarily busy. Please try again in a few moments.",
      { cause: pollinationsError || lastError }
    );
  }
};
