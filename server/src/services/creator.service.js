import {
  titlePrompt,
  descriptionPrompt,
  tagsPrompt,
  enhancePromptPrompt,
  contentPackagePrompt,
} from "../prompts/creator.prompts.js";
import { generateTitles } from "./gemini.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

export const generateTitlesService = async (prompt, options = {}) => {
  const instruction = titlePrompt(prompt);
  const result = await generateTitles(instruction, options);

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

export const generateDescriptionService = async (prompt, options = {}) => {
  const instruction = descriptionPrompt(prompt);
  const result = await generateTitles(instruction, options);
  return result.trim();
};

export const generateTagsService = async (prompt, options = {}) => {
  const instruction = tagsPrompt(prompt);
  const result = await generateTitles(instruction, options);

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
  aspectRatio,
  options = {}
) => {
  const instruction = enhancePromptPrompt(prompt, style, aspectRatio);
  const result = await generateTitles(instruction, options);
  return result.trim();
};

export const generateContentPackageService = async (topic, options = {}) => {
  const instruction = contentPackagePrompt(topic);
  const raw = await generateTitles(instruction, options);
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AppError(
      502,
      ERROR_CODES.AI_INVALID_RESPONSE,
      "Could not parse the AI content package response. Please try again."
    );
  }

  const normalizeList = (arr, limit) =>
    Array.isArray(arr)
      ? arr
          .map((item) => String(item || "").trim())
          .filter(Boolean)
          .slice(0, limit)
      : [];

  const titles = normalizeList(parsed?.titles, 5);
  const hooks = normalizeList(parsed?.hooks, 3);
  const thumbnailTextSuggestions = normalizeList(
    parsed?.thumbnailTextSuggestions,
    4
  );
  const description = String(parsed?.description || "").trim();
  const tags = normalizeList(parsed?.tags, 15);

  if (titles.length === 0 && !description && tags.length === 0) {
    throw new AppError(
      502,
      ERROR_CODES.AI_INVALID_RESPONSE,
      "AI returned an empty content package. Please try again."
    );
  }

  return {
    titles,
    hooks,
    thumbnailTextSuggestions,
    description,
    tags,
  };
};
