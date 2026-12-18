import nodemailer from "nodemailer";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { resolvePrimaryClientUrl } from "../utils/clientUrl.js";

const GMAIL_SMTP_CONFIG = Object.freeze({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

function getSmtpCredentials() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  if (!user || !pass) {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service is currently unavailable."
    );
  }

  return { user, pass };
}

export function getFromAddress() {
  const { user } = getSmtpCredentials();
  return {
    name: "PNG Studios",
    address: user,
  };
}

export function createSmtpTransporter() {
  const { user, pass } = getSmtpCredentials();
  return nodemailer.createTransport({
    ...GMAIL_SMTP_CONFIG,
    auth: {
      user,
      pass,
    },
  });
}

function mapSmtpError(error) {
  const code = String(error?.code || "").toUpperCase();
  const responseCode = Number(error?.responseCode) || 0;
  const msg = String(error?.message || error?.response || "");

  if (
    responseCode === 535 ||
    responseCode === 534 ||
    code === "EAUTH" ||
    /invalid login|username and password not accepted|application-specific password/i.test(
      msg
    )
  ) {
    return new AppError(
      502,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service authentication failed. Check Gmail SMTP credentials.",
      { cause: error }
    );
  }

  if (
    responseCode === 421 ||
    responseCode === 450 ||
    responseCode === 451 ||
    /daily user sending quota|too many|rate.?limit/i.test(msg)
  ) {
    return new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      "Email provider rate limit reached. Please wait a moment and try again.",
      { cause: error }
    );
  }

  if (
    code === "ETIMEDOUT" ||
    code === "ESOCKET" ||
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ENOTFOUND" ||
    /timeout|timed out/i.test(msg)
  ) {
    return new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service timed out or could not connect. Please try again shortly.",
      { cause: error }
    );
  }

  if (responseCode === 550 || responseCode === 553 || /recipient|mailbox|invalid address/i.test(msg)) {
    return new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Unable to deliver email to the provided address. Please check the email and try again.",
      { cause: error }
    );
  }

  return new AppError(
    502,
    ERROR_CODES.EMAIL_SERVICE_ERROR,
    "Email delivery failed. Please try again shortly.",
    { cause: error }
  );
}

export const sendEmail = async ({ to, subject, html, text }) => {
  const transporter = createSmtpTransporter();
  const from = getFromAddress();

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
      ...(text ? { text } : {}),
    });
    return info;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw mapSmtpError(error);
  } finally {
    if (typeof transporter.close === "function") {
      transporter.close();
    }
  }
};

export const buildVerificationEmailTemplate = ({
  otp,
  expiryMinutes = 5,
  email,
}) => {
  const safeOtp = String(otp).trim();
  const minutesLabel =
    expiryMinutes === 5 ? "five minutes" : `${expiryMinutes} minutes`;
  const clientOrigin = resolvePrimaryClientUrl();
  const verifyUrl = `${clientOrigin}/verify-email${
    email ? `?email=${encodeURIComponent(email)}` : ""
  }`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your email – PNG Studios</title>
</head>
<body style="margin:0;padding:0;background-color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,sans-serif;color:#18181b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fafafa;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #e4e4e7;">
              <span style="font-size:16px;font-weight:700;letter-spacing:-0.02em;color:#18181b;">PNG Studios</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:600;line-height:1.3;color:#18181b;">Welcome to PNG Studios!</h1>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#52525b;">Your email verification code is:</p>
              <div style="margin:0 0 20px 0;padding:16px 20px;background-color:#f4f4f5;border:1px solid #e4e4e7;border-radius:8px;text-align:center;">
                <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.28em;color:#18181b;">${safeOtp}</span>
              </div>
              <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#18181b;font-weight:500;">This code expires in ${minutesLabel}.</p>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#52525b;">Enter this code to verify your email address and activate your PNG Studios account.</p>
              <div style="margin:0 0 22px 0;text-align:center;">
                <a href="${verifyUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#18181b;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:11px 22px;border-radius:8px;">Open verification window</a>
              </div>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#62626c;border-top:1px solid #e4e4e7;padding-top:16px;">If you did not request this verification, please ignore this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    "Welcome to PNG Studios!",
    "",
    "Your email verification code is:",
    "",
    safeOtp,
    "",
    `This code expires in ${minutesLabel}.`,
    "",
    "Enter this code to verify your email address and activate your PNG Studios account.",
    "",
    `Verify here: ${verifyUrl}`,
    "",
    "If you did not request this verification, please ignore this email.",
  ].join("\n");

  return {
    subject: "Verify your email – PNG Studios",
    html,
    text,
  };
};

export const sendVerificationEmail = async ({ to, otp, expiryMinutes = 5 }) => {
  const template = buildVerificationEmailTemplate({
    otp,
    expiryMinutes,
    email: to,
  });
  return await sendEmail({
    to,
    subject: template.subject,
    html: template.html,
    text: template.text,
  });
};
