import mongoose from "mongoose";

const JOB_TTL_MS = 24 * 60 * 60 * 1000;

const generationJobSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        clientRequestId: {
            type: String,
            trim: true,
            maxlength: 128,
            default: null,
        },
        prompt: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000,
        },
        enhancedPrompt: {
            type: String,
            trim: true,
            default: null,
        },
        style: {
            type: String,
            required: true,
            trim: true,
            default: "bold",
        },
        aspectRatio: {
            type: String,
            required: true,
            trim: true,
            default: "16:9",
        },
        status: {
            type: String,
            enum: ["pending", "generating", "uploading", "completed", "failed"],
            default: "pending",
            index: true,
        },
        creditsCharged: {
            type: Number,
            default: 3,
            min: 0,
        },
        creditsFinalized: {
            type: Boolean,
            default: false,
        },
        creditsRefunded: {
            type: Boolean,
            default: false,
        },
        provider: {
            type: String,
            default: null,
        },
        model: {
            type: String,
            default: null,
        },
        thumbnail: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Thumbnail",
            default: null,
        },
        errorCode: {
            type: String,
            default: null,
        },
        errorMessage: {
            type: String,
            default: null,
        },
        expiresAt: {
            type: Date,
            default: () => new Date(Date.now() + JOB_TTL_MS),
        },
    },
    { timestamps: true }
);

generationJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
generationJobSchema.index({ user: 1, createdAt: -1 });
generationJobSchema.index(
    { user: 1, clientRequestId: 1 },
    {
        unique: true,
        partialFilterExpression: { clientRequestId: { $type: "string" } },
    }
);

const GenerationJob = mongoose.model("GenerationJob", generationJobSchema);

export default GenerationJob;
