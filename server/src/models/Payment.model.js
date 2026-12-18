import mongoose from "mongoose";

export const PAYMENT_STATUSES = [
  "authorized",
  "captured",
  "failed",
  "refunded",
];

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      default: null,
      index: true,
    },
    planId: {
      type: String,
      enum: ["free", "creator", "pro"],
      required: true,
    },
    razorpayPaymentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    razorpaySubscriptionId: {
      type: String,
      default: null,
      index: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "INR",
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "captured",
      index: true,
    },
    billingPeriodStart: {
      type: Date,
      default: null,
    },
    billingPeriodEnd: {
      type: Date,
      default: null,
    },
    billingPeriodKey: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    creditsGranted: {
      type: Number,
      default: 0,
      min: 0,
    },
    creditAllocated: {
      type: Boolean,
      default: false,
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
    verifiedAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ status: 1, paymentMode: 1, createdAt: -1 });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
