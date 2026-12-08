import {
  titlePrompt,
  descriptionPrompt,
  tagsPrompt,
  enhancePromptPrompt,
} from "../prompts/creator.prompts.js";
import { generateTitles } from "./gemini.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

export const generateTitlesService = async (prompt) => {
  const instruction = titlePrompt(prompt);
  const result = await generateTitles(instruction);

  const titles = result
    .split("\n")
    .map((line) => line.replace(/^\d+\.\s*/, "").trim())
    .filter(Boolean);

  if (titles.length === 0) {
    throw new AppError(
      502,
      ERROR_CODES.AI_INVALID_RESPONSE,
      "Could not generate usable titles from the AI response. Please try again."
    );
  }

  return titles;
};

export const generateDescriptionService = async (prompt) => {
  const instruction = descriptionPrompt(prompt);
  const result = await generateTitles(instruction);
  return result.trim();
};

export const generateTagsService = async (prompt) => {
  const instruction = tagsPrompt(prompt);
  const result = await generateTitles(instruction);

  const tags = result
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  if (tags.length === 0) {
    throw new AppError(
      502,
      ERROR_CODES.AI_INVALID_RESPONSE,
      "Could not generate usable SEO tags from the AI response. Please try again."
    );
  }

  return tags;
};

export const generateEnhancedPromptService = async (
  prompt,
  style,
  aspectRatio
) => {
  const instruction = enhancePromptPrompt(prompt, style, aspectRatio);
  const result = await generateTitles(instruction);
  return result.trim();
};
