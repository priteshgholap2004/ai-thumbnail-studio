import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { resolvePrimaryClientUrl } from "../utils/clientUrl.js";

const REQUEST_TIMEOUT_MS = 15000;

function getGoogleScriptConfig() {
  const provider = String(process.env.EMAIL_PROVIDER || "google_apps_script")
    .trim()
    .toLowerCase();

  if (provider !== "google_apps_script") {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service provider is not supported on this server."
    );
  }

  const url = process.env.GOOGLE_SCRIPT_URL?.trim();
  const secret = process.env.GOOGLE_SCRIPT_SECRET?.trim();

  if (!url || !secret) {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service is currently unavailable."
    );
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service is currently unavailable."
    );
  }

  if (parsed.protocol !== "https:") {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service is currently unavailable."
    );
  }

  return { url: parsed.toString(), secret };
}

function classifyScriptFailure({ status = 0, message = "", cause = undefined }) {
  const msg = String(message || "");

  if (
    status === 429 ||
    /service invoked too many times|daily.*quota|quota.*exceed|limit exceeded|too many.*email|rate.?limit/i.test(
      msg
    )
  ) {
    return new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      "Daily email sending limit reached. Please try again later.",
      { cause }
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    /unauthorized|invalid secret|forbidden|access denied/i.test(msg)
  ) {
    return new AppError(
      502,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email service authentication failed. Check server email configuration.",
      { cause }
    );
  }

  if (/invalid email|invalid recipient|recipient|bad address|mailbox/i.test(msg)) {
    return new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Unable to deliver email to the provided address. Please check the email and try again.",
      { cause }
    );
  }

  return new AppError(
    502,
    ERROR_CODES.EMAIL_SERVICE_ERROR,
    "Email delivery failed. Please try again shortly.",
    { cause }
  );
}

export const sendEmail = async ({ to, subject, html, text }) => {
  const { url, secret } = getGoogleScriptConfig();
  const recipient = String(to || "").trim();
  const emailSubject = String(subject || "").trim();
  const htmlBody = typeof html === "string" ? html : "";
  const textBody = typeof text === "string" ? text : "";

  if (!recipient || !emailSubject || (!htmlBody && !textBody)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Email recipient, subject, and message content are required."
    );
  }

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        secret,
        to: recipient,
        subject: emailSubject,
        text: textBody,
        html: htmlBody,
      }),
    });
  } catch (error) {
    const code = String(error?.code || error?.cause?.code || "").toUpperCase();
    const name = String(error?.name || "");
    if (
      name === "TimeoutError" ||
      name === "AbortError" ||
      code === "ETIMEDOUT" ||
      code === "ECONNREFUSED" ||
      code === "ECONNRESET" ||
      code === "ENOTFOUND" ||
      /fetch failed|timeout|timed out|aborted/i.test(String(error?.message || ""))
    ) {
      throw new AppError(
        503,
        ERROR_CODES.EMAIL_SERVICE_ERROR,
        "Email service timed out or could not connect. Please try again shortly.",
        { cause: error }
      );
    }
    throw new AppError(
      502,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email delivery failed. Please try again shortly.",
      { cause: error }
    );
  }

  const rawBody = await response.text().catch(() => "");
  let payload = null;
  if (rawBody) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const remoteMessage =
      typeof payload?.error === "string"
        ? payload.error
        : typeof payload?.message === "string"
          ? payload.message
          : rawBody.slice(0, 300);
    throw classifyScriptFailure({
      status: response.status,
      message: remoteMessage,
    });
  }

  if (!payload || typeof payload !== "object") {
    throw classifyScriptFailure({
      status: response.status,
      message: "Non-JSON response from email script",
    });
  }

  if (payload.success !== true) {
    const remoteMessage =
      typeof payload.error === "string"
        ? payload.error
        : typeof payload.message === "string"
          ? payload.message
          : "";
    throw classifyScriptFailure({
      status: response.status,
      message: remoteMessage,
    });
  }

  return payload;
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
