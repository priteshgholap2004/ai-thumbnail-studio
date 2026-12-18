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
import { redactString } from "../utils/redact.js";
import { CREDIT_COSTS } from "../config/plans.config.js";
import {
  applyCreditDelta,
  reconcileFreeMonthlyCredits,
} from "../services/credit.service.js";

const THUMBNAIL_COST = CREDIT_COSTS.THUMBNAIL_GENERATE;
const ACTIVE_JOB_WINDOW_MS = 90 * 1000;
const ACTIVE_JOB_STATUSES = ["pending", "generating", "uploading"];

export function buildDeterministicEnhancedPrompt(prompt, style, aspectRatio) {
  const safeStyle = style || "Modern Creator";
  const safeRatio = aspectRatio || "16:9";
  return `${prompt}, ${safeStyle} YouTube thumbnail style, ${safeRatio} wide framing, sharp foreground focal subject, high contrast cinematic lighting, clean room for overlay text, vibrant colors`;
}

async function refundReservedJobOnce(job) {
  if (!job?._id || !job?.user) return null;
  const charge = Number(job.creditsCharged || THUMBNAIL_COST);

  const locked = await GenerationJob.findOneAndUpdate(
    {
      _id: job._id,
      creditsFinalized: false,
      creditsRefunded: false,
    },
    {
      $set: {
        status: "failed",
        creditsRefunded: true,
        errorCode: job.errorCode || ERROR_CODES.REQUEST_TIMEOUT,
        errorMessage:
          job.errorMessage ||
          "Generation did not finish in time. Reserved credits were refunded.",
      },
    },
    { new: true }
  );

  if (locked && charge > 0) {
    await applyCreditDelta({
      userId: job.user,
      type: "generation_refund",
      delta: charge,
      referenceId: String(job._id),
      description: "Refund for incomplete or timed-out thumbnail generation",
      idempotencyKey: `gen_refund:${job._id}`,
    }).catch(() => {});
  }

  return locked || job;
}

async function reconcileStaleJobIfNeeded(job) {
  if (!job || !ACTIVE_JOB_STATUSES.includes(job.status)) {
    return job;
  }
  const updatedMs = new Date(job.updatedAt || job.createdAt || 0).getTime();
  if (Date.now() - updatedMs < ACTIVE_JOB_WINDOW_MS) {
    return job;
  }
  return await refundReservedJobOnce(job);
}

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

  const normalizedStyle = style || "Modern Creator";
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

      const reconciled = await reconcileStaleJobIfNeeded(existingByReq);
      if (ACTIVE_JOB_STATUSES.includes(reconciled.status)) {
        throw new AppError(
          409,
          ERROR_CODES.RATE_LIMITED,
          "This thumbnail generation request is already in progress."
        );
      }
    }
  }

  await reconcileFreeMonthlyCredits(userId).catch(() => null);
  await enforceThumbnailQuota(req);

  const recentActiveJob = await GenerationJob.findOne({
    user: userId,
    status: { $in: ACTIVE_JOB_STATUSES },
    updatedAt: { $gte: new Date(Date.now() - ACTIVE_JOB_WINDOW_MS) },
  });

  if (recentActiveJob) {
    throw new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      "A thumbnail is already generating for your account. Please wait for it to finish."
    );
  }

  // Atomically reserve credits via immutable credit ledger
  const reservationId = new mongoose.Types.ObjectId();
  const reservation = await applyCreditDelta({
    userId,
    type: "generation_reservation",
    delta: -THUMBNAIL_COST,
    referenceId: String(reservationId),
    description: `Thumbnail generation reservation (${normalizedStyle})`,
    idempotencyKey: clientRequestId
      ? `gen_reserve_req:${userId}:${clientRequestId}`
      : `gen_reserve:${reservationId}`,
  });
  const reservedUser = { credits: reservation.balance };

  let job = null;
  let creditHandled = false;

  try {
    job = await GenerationJob.create({
      user: userId,
      clientRequestId,
      prompt: trimmedPrompt,
      style: normalizedStyle,
      aspectRatio: normalizedRatio,
      status: "pending",
      creditsCharged: THUMBNAIL_COST,
      creditsFinalized: false,
      creditsRefunded: false,
      provider: process.env.IMAGE_PROVIDER || "cloudflare",
      model:
        process.env.CLOUDFLARE_IMAGE_MODEL ||
        "@cf/black-forest-labs/flux-2-klein-4b",
    });

    // Non-blocking prompt enhancement: any text failure falls back to deterministic template
    let enhancedPrompt;
    try {
      enhancedPrompt = await enhancePrompt(
        trimmedPrompt,
        normalizedStyle,
        normalizedRatio,
        { requestId: req.requestId || null }
      );
    } catch (enhanceErr) {
      console.warn(
        "[ENHANCE_FALLBACK]",
        JSON.stringify({
          requestId: req.requestId || null,
          code: enhanceErr?.code || "ENHANCE_FAILED",
          reason: redactString(String(enhanceErr?.message || "fallback")).slice(
            0,
            180
          ),
        })
      );
      enhancedPrompt = buildDeterministicEnhancedPrompt(
        trimmedPrompt,
        normalizedStyle,
        normalizedRatio
      );
    }

    await GenerationJob.updateOne(
      { _id: job._id },
      { $set: { status: "generating", enhancedPrompt } }
    );

    const imageBuffer = await generateThumbnailAI(enhancedPrompt, {
      aspectRatio: normalizedRatio,
      requestId: req.requestId || null,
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

    // Finalize credit deduction only once after image upload & DB persistence succeed
    await GenerationJob.updateOne(
      { _id: job._id },
      {
        $set: {
          status: "completed",
          thumbnail: thumbnail._id,
          creditsFinalized: true,
        },
      }
    );
    creditHandled = true;

    return res.status(201).json({
      success: true,
      message: "Thumbnail generated successfully",
      data: thumbnail,
      credits: reservedUser.credits,
      jobId: job._id,
    });
  } catch (err) {
    if (!creditHandled) {
      if (job?._id) {
        const refundedLock = await GenerationJob.findOneAndUpdate(
          {
            _id: job._id,
            creditsFinalized: false,
            creditsRefunded: false,
          },
          {
            $set: {
              status: "failed",
              creditsRefunded: true,
              errorCode: err?.code || ERROR_CODES.INTERNAL_ERROR,
              errorMessage: err?.isOperational
                ? err.message
                : "Thumbnail generation failed.",
            },
          },
          { new: true }
        ).catch(() => null);

        if (refundedLock) {
          await applyCreditDelta({
            userId,
            type: "generation_refund",
            delta: THUMBNAIL_COST,
            referenceId: String(job._id),
            description: "Refund for failed thumbnail generation",
            idempotencyKey: `gen_refund:${job._id}`,
          }).catch(() => {});
        }
      } else {
        // GenerationJob.create failed (e.g. duplicate key race) before persisting job
        await applyCreditDelta({
          userId,
          type: "generation_refund",
          delta: THUMBNAIL_COST,
          referenceId: String(reservationId),
          description: "Refund for unstarted generation job",
          idempotencyKey: `gen_refund_pre:${reservationId}`,
        }).catch(() => {});
      }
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
    })
      .sort({ createdAt: -1 })
      .populate("thumbnail");
  }

  if (job) {
    job = await reconcileStaleJobIfNeeded(job);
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

  let job = await GenerationJob.findOne({
    _id: jobId,
    user: userId,
  }).populate("thumbnail");

  if (!job) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Generation job not found.");
  }

  job = await reconcileStaleJobIfNeeded(job);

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
