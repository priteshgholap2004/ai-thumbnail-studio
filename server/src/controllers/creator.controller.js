import crypto from "crypto";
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
import { CREDIT_COSTS, FEATURE_KEYS } from "../config/plans.config.js";
import {
  applyCreditDelta,
  reconcileFreeMonthlyCredits,
} from "../services/credit.service.js";
import { assertUserFeature } from "../services/entitlement.service.js";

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

async function withChargedCreatorAction(req, cost, label, fn) {
  const userId = req.user.userId;
  await reconcileFreeMonthlyCredits(userId).catch(() => null);
  await enforceCreatorQuota(req);

  const opId = crypto.randomUUID();
  const chargeRes = await applyCreditDelta({
    userId,
    type: "text_generation",
    delta: -cost,
    referenceId: opId,
    description: label,
    idempotencyKey: `creator_charge:${opId}`,
  });

  try {
    const result = await fn();
    return {
      result,
      credits: chargeRes.balance,
    };
  } catch (err) {
    await applyCreditDelta({
      userId,
      type: "generation_refund",
      delta: cost,
      referenceId: opId,
      description: `Refund for failed ${label}`,
      idempotencyKey: `creator_refund:${opId}`,
    }).catch(() => {});
    throw err;
  }
}

export const generateTitles = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  const { result, credits } = await withChargedCreatorAction(
    req,
    CREDIT_COSTS.TITLE_GENERATE,
    "Creator Assistant title generation",
    () =>
      generateTitlesService(prompt, {
        requestId: req.requestId || null,
      })
  );

  return res.status(200).json({
    success: true,
    data: result,
    credits,
  });
});

export const generateDescription = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  const { result, credits } = await withChargedCreatorAction(
    req,
    CREDIT_COSTS.DESCRIPTION_GENERATE,
    "Creator Assistant description generation",
    () =>
      generateDescriptionService(prompt, {
        requestId: req.requestId || null,
      })
  );

  return res.status(200).json({
    success: true,
    data: result,
    credits,
  });
});

export const generateTags = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  const { result, credits } = await withChargedCreatorAction(
    req,
    CREDIT_COSTS.TAGS_GENERATE,
    "Creator Assistant SEO tag generation",
    () =>
      generateTagsService(prompt, {
        requestId: req.requestId || null,
      })
  );

  return res.status(200).json({
    success: true,
    data: result,
    credits,
  });
});

export const generateEnhancedPrompt = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await enforceCreatorQuota(req);
  const { style, aspectRatio } = req.body;
  const enhanced = await generateEnhancedPromptService(
    prompt,
    style,
    aspectRatio,
    { requestId: req.requestId || null }
  );

  return res.status(200).json({
    success: true,
    data: enhanced,
  });
});

export const generateContentPackage = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await assertUserFeature(
    req.user.userId,
    FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT
  );

  const { result, credits } = await withChargedCreatorAction(
    req,
    CREDIT_COSTS.CONTENT_PACKAGE_GENERATE,
    "Creator Assistant full launch package",
    () =>
      generateContentPackageService(prompt, {
        requestId: req.requestId || null,
      })
  );

  return res.status(200).json({
    success: true,
    data: result,
    credits,
  });
});

export const generateBatchTitles = asyncHandler(async (req, res) => {
  const prompt = requirePrompt(req.body?.prompt);
  await assertUserFeature(req.user.userId, FEATURE_KEYS.BATCH_GENERATION);

  // Strictly bounded sequential workload (2..3 variations max) to protect free-tier quotas
  const count = Math.min(3, Math.max(2, Number(req.body?.count) || 2));
  const totalCost = count * CREDIT_COSTS.TITLE_GENERATE;

  const { result, credits } = await withChargedCreatorAction(
    req,
    totalCost,
    `Pro batch title variations (${count} sets)`,
    async () => {
      const sets = [];
      for (let i = 0; i < count; i += 1) {
        const angleHint =
          i === 0
            ? `${prompt} (curiosity and benefit angle)`
            : i === 1
              ? `${prompt} (direct, concise punchy angle)`
              : `${prompt} (story-driven results angle)`;
        const titles = await generateTitlesService(angleHint, {
          requestId: req.requestId || null,
        });
        sets.push(titles);
      }
      return sets;
    }
  );

  return res.status(200).json({
    success: true,
    data: result,
    credits,
  });
});
