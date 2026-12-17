import asyncHandler from "../utils/asyncHandler.js";
import {
  generateTitlesService,
  generateDescriptionService,
  generateTagsService,
  generateEnhancedPromptService,
  generateContentPackageService,
} from "../services/creator.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { enforceCreatorQuota } from "../utils/providerQuota.js";

function requirePrompt(prompt) {
  if (!prompt?.trim()) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Prompt is required."
    );
  }
  if (prompt.trim().length > 1000) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Prompt must be 1000 characters or fewer."
    );
  }
  return prompt.trim();
}

export const generateTitles = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await enforceCreatorQuota(req);
  const titles = await generateTitlesService(prompt);

  return res.status(200).json({
    success: true,
    data: titles,
  });
});

export const generateDescription = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await enforceCreatorQuota(req);
  const description = await generateDescriptionService(prompt);

  return res.status(200).json({
    success: true,
    data: description,
  });
});

export const generateTags = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await enforceCreatorQuota(req);
  const tags = await generateTagsService(prompt);

  return res.status(200).json({
    success: true,
    data: tags,
  });
});

export const generateEnhancedPrompt = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await enforceCreatorQuota(req);
  const { style, aspectRatio } = req.body;
  const enhanced = await generateEnhancedPromptService(
    prompt,
    style,
    aspectRatio
  );

  return res.status(200).json({
    success: true,
    data: enhanced,
  });
});

export const generateContentPackage = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await enforceCreatorQuota(req);
  const contentPackage = await generateContentPackageService(prompt);

  return res.status(200).json({
    success: true,
    data: contentPackage,
  });
});
