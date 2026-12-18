import mongoose from "mongoose";
import bcrypt from "bcrypt";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    credits: {
      type: Number,
      default: 10,
      min: 0,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    plan: {
      type: String,
      enum: ["free", "creator", "pro"],
      default: "free",
      index: true,
    },
    accountStatus: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    suspensionReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    entitlementPeriodStart: {
      type: Date,
      default: null,
    },
    entitlementPeriodEnd: {
      type: Date,
      default: null,
    },
    freeCycleAnchorDay: {
      type: Number,
      min: 1,
      max: 31,
      default: null,
    },
    nextFreeCreditAt: {
      type: Date,
      default: null,
      index: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    resetPasswordToken: {
      type: String,
    },
    resetPasswordExpire: {
      type: Date,
    },
    brandKit: {
      channelName: { type: String, trim: true, maxlength: 60, default: "" },
      tagline: { type: String, trim: true, maxlength: 120, default: "" },
      primaryColor: { type: String, trim: true, default: "#18181b" },
      accentColor: { type: String, trim: true, default: "#38bdf8" },
      textColor: { type: String, trim: true, default: "#ffffff" },
      fontFamily: {
        type: String,
        trim: true,
        default: "Inter, system-ui, sans-serif",
      },
      logoDataUrl: { type: String, default: "" },
    },
    brandKits: {
      type: [
        {
          id: { type: String, required: true },
          channelName: { type: String, trim: true, maxlength: 60, default: "" },
          tagline: { type: String, trim: true, maxlength: 120, default: "" },
          primaryColor: { type: String, trim: true, default: "#18181b" },
          accentColor: { type: String, trim: true, default: "#38bdf8" },
          textColor: { type: String, trim: true, default: "#ffffff" },
          fontFamily: {
            type: String,
            trim: true,
            default: "Inter, system-ui, sans-serif",
          },
          logoDataUrl: { type: String, default: "" },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre("save", async function () {
  // Skip re-hashing if password wasn't modified or was pre-hashed during pending registration
  if (!this.isModified("password") || this.$locals?.passwordAlreadyHashed) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (password) {
  return await bcrypt.compare(password, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
