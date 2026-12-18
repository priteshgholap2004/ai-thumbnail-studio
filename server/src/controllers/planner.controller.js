import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import PlannerItem, {
  PLANNER_PLATFORMS,
  PLANNER_STATUSES,
} from "../models/PlannerItem.model.js";
import Thumbnail from "../models/thumbnail.model.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

function validateObjectId(id, label = "ID") {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, `Invalid ${label}.`);
  }
}

export const getPlannerItems = asyncHandler(async (req, res) => {
  const items = await PlannerItem.find({ user: req.user.userId })
    .populate("thumbnail")
    .sort({ scheduledDate: 1, createdAt: -1 });

  return res.status(200).json({
    success: true,
    data: items,
  });
});

function normalizeTags(input) {
  if (Array.isArray(input)) {
    return input
      .map((tag) => String(tag || "").trim())
      .filter(Boolean)
      .slice(0, 20)
      .map((tag) => tag.slice(0, 40));
  }
  if (typeof input === "string") {
    return input
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 20)
      .map((tag) => tag.slice(0, 40));
  }
  return [];
}

function normalizePublishingTime(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Publishing time must use HH:MM (24-hour) format."
    );
  }
  return trimmed;
}

export const createPlannerItem = asyncHandler(async (req, res) => {
  const {
    title,
    topic = "",
    description = "",
    tags = [],
    platform = "youtube",
    scheduledDate = null,
    publishingTime = "",
    status = "idea",
    thumbnailId = null,
    notes = "",
  } = req.body || {};

  const trimmedTitle = String(title || "").trim();
  if (!trimmedTitle) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Video title is required."
    );
  }
  if (trimmedTitle.length > 140) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Title must be 140 characters or fewer."
    );
  }

  if (!PLANNER_STATUSES.includes(status)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid planner status."
    );
  }

  if (!PLANNER_PLATFORMS.includes(platform)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid publishing platform."
    );
  }

  const normalizedTime = normalizePublishingTime(publishingTime);

  let parsedDate = null;
  if (scheduledDate) {
    const d = new Date(scheduledDate);
    if (Number.isNaN(d.getTime())) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Invalid target publish date."
      );
    }
    parsedDate = d;
  }

  let linkedThumbnailId = null;
  if (thumbnailId) {
    validateObjectId(thumbnailId, "thumbnail ID");
    const ownedThumb = await Thumbnail.findOne({
      _id: thumbnailId,
      user: req.user.userId,
    });
    if (!ownedThumb) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, "Thumbnail not found.");
    }
    linkedThumbnailId = ownedThumb._id;
  }

  const created = await PlannerItem.create({
    user: req.user.userId,
    title: trimmedTitle,
    topic: String(topic || "").trim().slice(0, 1000),
    description: String(description || "").trim().slice(0, 2000),
    tags: normalizeTags(tags),
    platform,
    scheduledDate: parsedDate,
    publishingTime: normalizedTime,
    status,
    thumbnail: linkedThumbnailId,
    notes: String(notes || "").trim().slice(0, 1000),
  });

  const populated = await PlannerItem.findById(created._id).populate("thumbnail");

  return res.status(201).json({
    success: true,
    data: populated || created,
  });
});

export const updatePlannerItem = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, "planner item ID");

  const existing = await PlannerItem.findOne({
    _id: req.params.id,
    user: req.user.userId,
  });

  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Planner item not found.");
  }

  const {
    title,
    topic,
    description,
    tags,
    platform,
    scheduledDate,
    publishingTime,
    status,
    thumbnailId,
    notes,
  } = req.body || {};

  if (title !== undefined) {
    const trimmed = String(title || "").trim();
    if (!trimmed) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Video title is required."
      );
    }
    if (trimmed.length > 140) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Title must be 140 characters or fewer."
      );
    }
    existing.title = trimmed;
  }

  if (topic !== undefined) {
    existing.topic = String(topic || "").trim().slice(0, 1000);
  }

  if (description !== undefined) {
    existing.description = String(description || "").trim().slice(0, 2000);
  }

  if (tags !== undefined) {
    existing.tags = normalizeTags(tags);
  }

  if (platform !== undefined) {
    if (!PLANNER_PLATFORMS.includes(platform)) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Invalid publishing platform."
      );
    }
    existing.platform = platform;
  }

  if (publishingTime !== undefined) {
    existing.publishingTime = normalizePublishingTime(publishingTime);
  }

  if (notes !== undefined) {
    existing.notes = String(notes || "").trim().slice(0, 1000);
  }

  if (status !== undefined) {
    if (!PLANNER_STATUSES.includes(status)) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Invalid planner status."
      );
    }
    existing.status = status;
  }

  if (scheduledDate !== undefined) {
    if (!scheduledDate) {
      existing.scheduledDate = null;
    } else {
      const d = new Date(scheduledDate);
      if (Number.isNaN(d.getTime())) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          "Invalid target publish date."
        );
      }
      existing.scheduledDate = d;
    }
  }

  if (thumbnailId !== undefined) {
    if (!thumbnailId) {
      existing.thumbnail = null;
    } else {
      validateObjectId(thumbnailId, "thumbnail ID");
      const ownedThumb = await Thumbnail.findOne({
        _id: thumbnailId,
        user: req.user.userId,
      });
      if (!ownedThumb) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, "Thumbnail not found.");
      }
      existing.thumbnail = ownedThumb._id;
    }
  }

  await existing.save();
  const populated = await PlannerItem.findById(existing._id).populate(
    "thumbnail"
  );

  return res.status(200).json({
    success: true,
    data: populated || existing,
  });
});

export const deletePlannerItem = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, "planner item ID");

  const existing = await PlannerItem.findOne({
    _id: req.params.id,
    user: req.user.userId,
  });

  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Planner item not found.");
  }

  await existing.deleteOne();

  return res.status(200).json({
    success: true,
    message: "Planner item deleted.",
  });
});
