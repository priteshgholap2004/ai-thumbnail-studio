import axios from "axios";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const MODELS = ["flux", "klein", "sana", "zimage"];
const PER_MODEL_TIMEOUT_MS = 22_000;

export function isValidImageBuffer(buffer, contentType = "") {
  if (!Buffer.isBuffer(buffer) || buffer.length < 512) {
    return false;
  }
  if (contentType && !contentType.toLowerCase().startsWith("image/")) {
    return false;
  }
  // Check PNG, JPEG, GIF, or WebP magic bytes
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return isPng || isJpeg || isWebp;
}

const RATIO_DIMENSIONS = {
  "16:9": { width: 1280, height: 720 },
  "9:16": { width: 720, height: 1280 },
  "1:1": { width: 1024, height: 1024 },
  "4:5": { width: 960, height: 1200 },
  "3:2": { width: 1200, height: 800 },
};

export const generatePollinationsImage = async (
  prompt,
  { aspectRatio = "16:9", totalBudgetMs = 45_000 } = {}
) => {
  let lastError = null;
  const startedAt = Date.now();
  const dims = RATIO_DIMENSIONS[aspectRatio] || RATIO_DIMENSIONS["16:9"];

  for (const model of MODELS) {
    const remaining = totalBudgetMs - (Date.now() - startedAt);
    if (remaining <= 2000) break;

    try {
      const url =
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
        `?model=${model}` +
        `&width=${dims.width}` +
        `&height=${dims.height}` +
        `&nologo=true`;

      const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: Math.min(PER_MODEL_TIMEOUT_MS, remaining),
      });

      const buffer = Buffer.from(response.data);
      const contentType = response.headers?.["content-type"] || "";
      if (!isValidImageBuffer(buffer, contentType)) {
        throw new AppError(
          502,
          ERROR_CODES.AI_INVALID_RESPONSE,
          "Image provider returned an invalid image payload."
        );
      }

      return buffer;
    } catch (err) {
      lastError = err;
    }
  }

  throw (
    lastError ||
    new AppError(
      504,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      "Fallback image service timed out. Please try again."
    )
  );
};
