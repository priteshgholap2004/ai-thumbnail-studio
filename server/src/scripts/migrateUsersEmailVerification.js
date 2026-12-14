import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.model.js";

/**
 * Safely backfills `isEmailVerified: false` on legacy user records created
 * before OTP email verification was introduced, without deleting users,
 * modifying credits, altering thumbnail history, or marking users verified
 * without proof of email ownership.
 */
async function migrateUsersEmailVerification() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required to run the migration.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  try {
    const result = await User.updateMany(
      { isEmailVerified: { $exists: false } },
      {
        $set: {
          isEmailVerified: false,
          emailVerifiedAt: null,
        },
      }
    );

    console.log(
      `Migration complete: matched=${result.matchedCount ?? 0}, modified=${result.modifiedCount ?? 0}`
    );
  } finally {
    await mongoose.disconnect();
  }
}

migrateUsersEmailVerification().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
