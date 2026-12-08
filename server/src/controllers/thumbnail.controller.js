import asyncHandler from "../utils/asyncHandler.js";
import { enhancePrompt } from "../services/gemini.service.js";
import { generateThumbnailAI } from "../services/thumbnail.service.js";
import { uploadImage, deleteImage } from "../services/cloudinary.service.js";
import Thumbnail from "../models/thumbnail.model.js";
import User from "../models/User.model.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

// Generate Thumbnail
export const generateThumbnail = asyncHandler(async (req, res) => {
  const { prompt, style, aspectRatio } = req.body;
  const user = await User.findById(req.user.userId);

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  if (user.credits < 3) {
    throw new AppError(
      400,
      ERROR_CODES.INSUFFICIENT_CREDITS,
      "Not enough credits"
    );
  }

  if (!prompt?.trim()) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Prompt is required"
    );
  }

  if (prompt.trim().length > 1000) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Prompt must be 1000 characters or fewer"
    );
  }

  let enhancedPrompt;
  try {
    enhancedPrompt = await enhancePrompt(
      prompt.trim(),
      style,
      aspectRatio
    );
  } catch (err) {
    // Fall back to structured user prompt if Gemini text enhancement is temporarily busy
    if (
      err?.code === ERROR_CODES.AI_PROVIDER_UNAVAILABLE ||
      err?.code === ERROR_CODES.AI_QUOTA_EXCEEDED ||
      err?.code === ERROR_CODES.AI_INVALID_RESPONSE ||
      err?.code === ERROR_CODES.AI_REGION_UNSUPPORTED
    ) {
      enhancedPrompt = `${prompt.trim()}, ${style || "Modern Creator"} YouTube thumbnail style, ${aspectRatio || "16:9"} composition, high contrast, sharp focus`;
    } else {
      throw err;
    }
  }

  const imageBuffer = await generateThumbnailAI(enhancedPrompt);
  const uploadedImage = await uploadImage(imageBuffer);

  const thumbnail = await Thumbnail.create({
    user: req.user.userId,
    originalPrompt: prompt.trim(),
    enhancedPrompt,
    imageUrl: uploadedImage.secure_url,
    publicId: uploadedImage.public_id,
    style,
    aspectRatio,
  });

  user.credits -= 3;
  await user.save();

  return res.status(201).json({
    success: true,
    message: "Thumbnail generated successfully",
    data: thumbnail,
    credits: user.credits,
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
