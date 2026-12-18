import mongoose from "mongoose";

export const SUBSCRIPTION_STATUSES = [
  "pending_auth",
  "active",
  "renewal_pending",
  "payment_failed",
  "halted",
  "scheduled_cancellation",
  "cancelled",
  "completed",
  "paused",
];

const subscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    planId: {
      type: String,
      enum: ["creator", "pro"],
      required: true,
    },
    razorpaySubscriptionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    razorpayPlanId: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: SUBSCRIPTION_STATUSES,
      default: "pending_auth",
      index: true,
    },
    currentPeriodStart: {
      type: Date,
      default: null,
    },
    currentPeriodEnd: {
      type: Date,
      default: null,
    },
    nextBillingDate: {
      type: Date,
      default: null,
    },
    cancelAtCycleEnd: {
      type: Boolean,
      default: false,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    pendingPlanId: {
      type: String,
      enum: ["free", "creator", "pro", null],
      default: null,
    },
    scheduledChangeAt: {
      type: Date,
      default: null,
    },
    totalCount: {
      type: Number,
      default: 12,
    },
    paidCount: {
      type: Number,
      default: 0,
    },
    remainingCount: {
      type: Number,
      default: 12,
    },
    shortUrl: {
      type: String,
      default: "",
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    paymentMode: {
      type: String,
      enum: ["demo", "test", "live"],
      default: "test",
    },
  },
  { timestamps: true }
);

subscriptionSchema.index({ user: 1, status: 1, createdAt: -1 });

const Subscription = mongoose.model("Subscription", subscriptionSchema);

export default Subscription;
