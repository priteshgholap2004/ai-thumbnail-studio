import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import PlannerItem, { PLANNER_STATUSES } from "../models/PlannerItem.model.js";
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

export const createPlannerItem = asyncHandler(async (req, res) => {
  const {
    title,
    topic = "",
    scheduledDate = null,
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
    scheduledDate: parsedDate,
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

  const { title, topic, scheduledDate, status, thumbnailId, notes } =
    req.body || {};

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
