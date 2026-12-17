import asyncHandler from "../utils/asyncHandler.js";
import { sendEmail } from "../services/email.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

export const testEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email?.trim()) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Email is required");
  }

  await sendEmail({
    to: email.trim(),
    subject: "AI Thumbnail Studio Test Email",
    html: `
      <h2>Email Service Working</h2>
      <p>Your Gmail SMTP email integration is working correctly.</p>
      <p>This email was sent from your AI Thumbnail Studio backend.</p>
    `,
  });

  return res.status(200).json({
    success: true,
    message: "Email sent successfully.",
  });
});
