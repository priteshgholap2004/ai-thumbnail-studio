import mongoose from "mongoose";

const USAGE_TTL_SECONDS = 30 * 24 * 60 * 60;

const apiUsageLogSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    method: {
      type: String,
      required: true,
    },
    path: {
      type: String,
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ["auth", "user", "thumbnail", "creator", "planner", "admin", "other"],
      default: "other",
      index: true,
    },
    statusCode: {
      type: Number,
      required: true,
      index: true,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    errorCode: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

apiUsageLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: USAGE_TTL_SECONDS });
apiUsageLogSchema.index({ category: 1, createdAt: -1 });

const ApiUsageLog = mongoose.model("ApiUsageLog", apiUsageLogSchema);

export default ApiUsageLog;
