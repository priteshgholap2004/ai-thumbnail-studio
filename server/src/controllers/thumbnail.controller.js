import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import { enhancePrompt } from "../services/gemini.service.js";
import { generateThumbnailAI } from "../services/thumbnail.service.js";
import { uploadImage, deleteImage } from "../services/cloudinary.service.js";
import Thumbnail from "../models/thumbnail.model.js";
import GenerationJob from "../models/GenerationJob.model.js";
import User from "../models/User.model.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { enforceThumbnailQuota } from "../utils/providerQuota.js";

const THUMBNAIL_COST = 3;
const ACTIVE_JOB_WINDOW_MS = 2 * 60 * 1000;
const ACTIVE_JOB_STATUSES = ["pending", "enhancing", "generating", "uploading"];

// Generate Thumbnail
export const generateThumbnail = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { prompt, style, aspectRatio } = req.body;
  const rawRequestId =
    typeof req.body?.clientRequestId === "string"
      ? req.body.clientRequestId.trim()
      : "";
  const clientRequestId =
    rawRequestId && rawRequestId.length <= 128 ? rawRequestId : null;

  if (!prompt?.trim()) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Prompt is required"
    );
  }

  const trimmedPrompt = prompt.trim();
  if (trimmedPrompt.length > 1000) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Prompt must be 1000 characters or fewer"
    );
  }

  const normalizedStyle = style || "bold";
  const normalizedRatio = aspectRatio || "16:9";

  if (clientRequestId) {
    const existingByReq = await GenerationJob.findOne({
      user: userId,
      clientRequestId,
    }).populate("thumbnail");

    if (existingByReq) {
      if (existingByReq.status === "completed" && existingByReq.thumbnail) {
        const currentUser = await User.findById(userId).select("credits");
        return res.status(200).json({
          success: true,
          message: "Thumbnail generated successfully",
          data: existingByReq.thumbnail,
          credits: currentUser?.credits,
          jobId: existingByReq._id,
          deduplicated: true,
        });
      }

      if (
        ACTIVE_JOB_STATUSES.includes(existingByReq.status) &&
        existingByReq.updatedAt >= new Date(Date.now() - ACTIVE_JOB_WINDOW_MS)
      ) {
        throw new AppError(
          409,
          ERROR_CODES.RATE_LIMITED,
          "This thumbnail generation request is already in progress."
        );
      }
    }
  }

  await enforceThumbnailQuota(req);

  const activeJob = await GenerationJob.findOne({
    user: userId,
    status: { $in: ACTIVE_JOB_STATUSES },
    updatedAt: { $gte: new Date(Date.now() - ACTIVE_JOB_WINDOW_MS) },
  });

  if (activeJob) {
    throw new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      "A thumbnail is already generating for your account. Please wait for it to finish."
    );
  }

  const reservedUser = await User.findOneAndUpdate(
    { _id: userId, credits: { $gte: THUMBNAIL_COST } },
    { $inc: { credits: -THUMBNAIL_COST } },
    { new: true }
  );

  if (!reservedUser) {
    const userExists = await User.exists({ _id: userId });
    if (!userExists) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
    }
    throw new AppError(
      400,
      ERROR_CODES.INSUFFICIENT_CREDITS,
      "Not enough credits"
    );
  }

  let job = null;
  try {
    job = await GenerationJob.create({
      user: userId,
      clientRequestId,
      prompt: trimmedPrompt,
      style: normalizedStyle,
      aspectRatio: normalizedRatio,
      status: "enhancing",
      creditsCharged: THUMBNAIL_COST,
    });

    let enhancedPrompt;
    try {
      enhancedPrompt = await enhancePrompt(
        trimmedPrompt,
        normalizedStyle,
        normalizedRatio
      );
    } catch (err) {
      // Fall back to structured user prompt if Gemini text enhancement is temporarily busy
      if (
        err?.code === ERROR_CODES.AI_PROVIDER_UNAVAILABLE ||
        err?.code === ERROR_CODES.AI_QUOTA_EXCEEDED ||
        err?.code === ERROR_CODES.AI_INVALID_RESPONSE ||
        err?.code === ERROR_CODES.AI_REGION_UNSUPPORTED
      ) {
        enhancedPrompt = `${trimmedPrompt}, ${normalizedStyle} YouTube thumbnail style, ${normalizedRatio} composition, high contrast, sharp focus`;
      } else {
        throw err;
      }
    }

    await GenerationJob.updateOne(
      { _id: job._id },
      { $set: { status: "generating", enhancedPrompt } }
    );

    const imageBuffer = await generateThumbnailAI(enhancedPrompt, {
      aspectRatio: normalizedRatio,
    });

    await GenerationJob.updateOne(
      { _id: job._id },
      { $set: { status: "uploading" } }
    );

    const uploadedImage = await uploadImage(imageBuffer);

    const thumbnail = await Thumbnail.create({
      user: userId,
      originalPrompt: trimmedPrompt,
      enhancedPrompt,
      imageUrl: uploadedImage.secure_url,
      publicId: uploadedImage.public_id,
      style: normalizedStyle,
      aspectRatio: normalizedRatio,
    });

    await GenerationJob.updateOne(
      { _id: job._id },
      { $set: { status: "completed", thumbnail: thumbnail._id } }
    );

    return res.status(201).json({
      success: true,
      message: "Thumbnail generated successfully",
      data: thumbnail,
      credits: reservedUser.credits,
      jobId: job._id,
    });
  } catch (err) {
    await User.updateOne(
      { _id: userId },
      { $inc: { credits: THUMBNAIL_COST } }
    ).catch(() => {});

    if (job?._id) {
      await GenerationJob.updateOne(
        { _id: job._id },
        {
          $set: {
            status: "failed",
            creditsRefunded: true,
            errorCode: err?.code || ERROR_CODES.INTERNAL_ERROR,
            errorMessage: err?.isOperational
              ? err.message
              : "Thumbnail generation failed.",
          },
        }
      ).catch(() => {});
    }

    if (err?.code === 11000) {
      throw new AppError(
        409,
        ERROR_CODES.RATE_LIMITED,
        "This generation request is already being processed."
      );
    }

    throw err;
  }
});

// Get Active or Client-Matched Generation Job
export const getActiveGenerationJob = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const clientRequestId =
    typeof req.query?.clientRequestId === "string"
      ? req.query.clientRequestId.trim()
      : "";

  let job = null;
  if (clientRequestId) {
    job = await GenerationJob.findOne({
      user: userId,
      clientRequestId,
    }).populate("thumbnail");
  } else {
    job = await GenerationJob.findOne({
      user: userId,
      status: { $in: ACTIVE_JOB_STATUSES },
      updatedAt: { $gte: new Date(Date.now() - ACTIVE_JOB_WINDOW_MS) },
    })
      .sort({ createdAt: -1 })
      .populate("thumbnail");
  }

  const currentUser = await User.findById(userId).select("credits");

  return res.status(200).json({
    success: true,
    data: job || null,
    credits: currentUser?.credits ?? null,
  });
});

// Get Specific Generation Job by ID
export const getGenerationJobById = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { jobId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid job ID.");
  }

  const job = await GenerationJob.findOne({
    _id: jobId,
    user: userId,
  }).populate("thumbnail");

  if (!job) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Generation job not found.");
  }

  const currentUser = await User.findById(userId).select("credits");

  return res.status(200).json({
    success: true,
    data: job,
    credits: currentUser?.credits ?? null,
  });
});

// Get All Thumbnails
export const getUserThumbnails = asyncHandler(async (req, res) => {
  const thumbnails = await Thumbnail.find({
    user: req.user.userId,
  }).sort({
    createdAt: -1,
  });

  return res.status(200).json({
    success: true,
    count: thumbnails.length,
    data: thumbnails,
  });
});

// Get Thumbnail By ID
export const getThumbnailById = asyncHandler(async (req, res) => {
  const thumbnail = await Thumbnail.findOne({
    _id: req.params.id,
    user: req.user.userId,
  });

  if (!thumbnail) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Thumbnail not found");
  }

  return res.status(200).json({
    success: true,
    data: thumbnail,
  });
});

// Delete Thumbnail
export const deleteThumbnail = asyncHandler(async (req, res) => {
  const thumbnail = await Thumbnail.findOne({
    _id: req.params.id,
    user: req.user.userId,
  });

  if (!thumbnail) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Thumbnail not found");
  }

  await deleteImage(thumbnail.publicId);
  await thumbnail.deleteOne();

  return res.status(200).json({
    success: true,
    message: "Thumbnail deleted successfully",
  });
});

// Toggle Favorite Thumbnail
export const toggleFavoriteThumbnail = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid thumbnail ID.");
  }

  const thumbnail = await Thumbnail.findOne({
    _id: req.params.id,
    user: req.user.userId,
  });

  if (!thumbnail) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Thumbnail not found");
  }

  thumbnail.isFavorite = !thumbnail.isFavorite;
  await thumbnail.save();

  return res.status(200).json({
    success: true,
    data: thumbnail,
  });
});
