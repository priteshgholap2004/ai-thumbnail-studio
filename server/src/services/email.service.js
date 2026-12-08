import { Resend } from "resend";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

function getResendClient() {
  if (!process.env.RESEND_API_KEY) {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service is currently unavailable."
    );
  }
  return new Resend(process.env.RESEND_API_KEY);
}

export const sendEmail = async ({ to, subject, html }) => {
  const resend = getResendClient();
  const { data, error } = await resend.emails.send({
    from: "AI Thumbnail Studio <onboarding@resend.dev>",
    to,
    subject,
    html,
  });

  if (error) {
    throw new AppError(
      502,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email delivery failed.",
      { cause: error }
    );
  }

  return data;
};
