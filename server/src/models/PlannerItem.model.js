import mongoose from "mongoose";

export const PLANNER_STATUSES = [
  "idea",
  "scripting",
  "thumbnail_ready",
  "scheduled",
  "published",
];

export const PLANNER_PLATFORMS = [
  "youtube",
  "youtube_shorts",
  "instagram",
  "linkedin",
  "other",
];

const plannerItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    topic: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    tags: {
      type: [String],
      default: [],
    },
    platform: {
      type: String,
      enum: PLANNER_PLATFORMS,
      default: "youtube",
    },
    scheduledDate: {
      type: Date,
      default: null,
    },
    publishingTime: {
      type: String,
      trim: true,
      maxlength: 10,
      default: "",
    },
    status: {
      type: String,
      enum: PLANNER_STATUSES,
      default: "idea",
    },
    thumbnail: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Thumbnail",
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
  },
  { timestamps: true }
);

plannerItemSchema.index({ user: 1, scheduledDate: 1, createdAt: -1 });

const PlannerItem = mongoose.model("PlannerItem", plannerItemSchema);

export default PlannerItem;
