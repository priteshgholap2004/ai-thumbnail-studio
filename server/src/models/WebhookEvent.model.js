import mongoose from "mongoose";

const webhookEventSchema = new mongoose.Schema(
  {
    providerEventId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["processing", "processed", "ignored", "failed"],
      default: "processing",
      index: true,
    },
    attempts: {
      type: Number,
      default: 1,
    },
    relatedSubscriptionId: {
      type: String,
      default: null,
      index: true,
    },
    relatedPaymentId: {
      type: String,
      default: null,
      index: true,
    },
    lastError: {
      type: String,
      default: "",
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const WebhookEvent = mongoose.model("WebhookEvent", webhookEventSchema);

export default WebhookEvent;
