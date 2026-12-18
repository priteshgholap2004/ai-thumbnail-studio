import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/ui/Button";
import {
  resendVerificationOtp,
  verifyEmailOtp,
} from "../services/auth.service";
import { normalizeApiError } from "../utils/errorNormalizer";
import {
  clearPendingVerification,
  loadPendingVerification,
  maskEmailClient,
  savePendingVerification,
} from "../utils/verificationSession";
import { sanitizeInternalRedirect } from "../utils/checkoutRedirect";

const OTP_LENGTH = 6;

function resolveInitialPending(routeState, searchParams) {
  const queryRedirect = sanitizeInternalRedirect(searchParams.get("redirect"));
  const stateRedirect = sanitizeInternalRedirect(routeState?.redirect);
  const stored = loadPendingVerification();
  const redirect = queryRedirect || stateRedirect || stored?.redirect || null;

  const routeEmail = routeState?.email;
  if (routeEmail) {
    const resendCooldownSeconds =
      Number(routeState?.resendCooldownSeconds) || 60;
    const mode = routeState?.mode === "login" ? "login" : "register";
    const email = routeEmail.trim().toLowerCase();
    const maskedEmail =
      routeState?.maskedEmail || maskEmailClient(routeEmail);

    savePendingVerification({
      email,
      maskedEmail,
      resendCooldownSeconds,
      mode,
      redirect,
    });

    return {
      email,
      maskedEmail,
      resendAvailableAt: Date.now() + resendCooldownSeconds * 1000,
      mode,
      redirect,
    };
  }

  const queryEmail = searchParams.get("email")?.trim().toLowerCase();
  if (queryEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(queryEmail)) {
    if (stored && stored.email === queryEmail) {
      return {
        ...stored,
        redirect: stored.redirect || redirect,
      };
    }
    const maskedEmail = maskEmailClient(queryEmail);
    savePendingVerification({
      email: queryEmail,
      maskedEmail,
      resendCooldownSeconds: 0,
      mode: "register",
      redirect,
    });
    return {
      email: queryEmail,
      maskedEmail,
      resendAvailableAt: 0,
      mode: "register",
      redirect,
    };
  }

  return stored;
}

const VerifyEmail = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [pending] = useState(() =>
    resolveInitialPending(location.state, searchParams)
  );
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [cooldown, setCooldown] = useState(() => {
    if (!pending?.resendAvailableAt) return 0;
    const diff = Math.ceil((pending.resendAvailableAt - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  });

  const inputRefs = useRef([]);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (pending?.email) {
      inputRefs.current[0]?.focus();
    }
  }, [pending?.email]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const otpValue = digits.join("");
  const isComplete = otpValue.length === OTP_LENGTH && /^\d{6}$/.test(otpValue);

  const handleDigitChange = (index, rawValue) => {
    const cleaned = rawValue.replace(/\D/g, "");
    setErrorMessage("");
    setSuccessMessage("");

    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, OTP_LENGTH).split("");
      setDigits((prev) => {
        const next = [...prev];
        chars.forEach((ch, offset) => {
          const targetIdx = index + offset;
          if (targetIdx < OTP_LENGTH) {
            next[targetIdx] = ch;
          }
        });
        return next;
      });
      const nextFocus = Math.min(index + chars.length, OTP_LENGTH - 1);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
      } else if (index > 0) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;

    const chars = pasted.slice(0, OTP_LENGTH).split("");
    const next = Array(OTP_LENGTH).fill("");
    chars.forEach((ch, i) => {
      next[i] = ch;
    });
    setDigits(next);
    setErrorMessage("");
    setSuccessMessage("");

    const focusIdx = Math.min(chars.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || submitting || !pending?.email) return;

    if (!isComplete) {
      setErrorMessage("Please enter all 6 digits of your verification code.");
      return;
    }

    try {
      submitLockRef.current = true;
      setSubmitting(true);
      setErrorMessage("");
      setSuccessMessage("");

      const res = await verifyEmailOtp({
        email: pending.email,
        otp: otpValue,
      });

      clearPendingVerification();
      toast.success(
        res.message || "Email verified successfully. You can now sign in."
      );
      const nextLoginUrl = pending.redirect
        ? `/login?redirect=${encodeURIComponent(pending.redirect)}`
        : "/login";
      navigate(nextLoginUrl, {
        replace: true,
        state: {
          verifiedEmail: pending.email,
          redirect: pending.redirect || null,
        },
      });
    } catch (error) {
      const normalized = normalizeApiError(
        error,
        "Invalid or expired verification code."
      );
      setErrorMessage(normalized.message);
      if (normalized.details?.retryAfterSeconds) {
        setCooldown(normalized.details.retryAfterSeconds);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || !pending?.email) return;

    try {
      setResending(true);
      setErrorMessage("");
      setSuccessMessage("");

      const res = await resendVerificationOtp({ email: pending.email });
      const nextCooldown = Number(res.resendCooldownSeconds) || 60;

      savePendingVerification({
        email: pending.email,
        maskedEmail: res.email || pending.maskedEmail,
        resendCooldownSeconds: nextCooldown,
        mode: pending.mode,
        redirect: pending.redirect,
      });

      setCooldown(nextCooldown);
      setDigits(Array(OTP_LENGTH).fill(""));
      setSuccessMessage(
        res.message || "A new verification code has been sent."
      );
      toast.success("Verification code sent.");
      inputRefs.current[0]?.focus();
    } catch (error) {
      const normalized = normalizeApiError(
        error,
        "Could not resend verification code."
      );
      setErrorMessage(normalized.message);
      if (normalized.details?.retryAfterSeconds) {
        setCooldown(normalized.details.retryAfterSeconds);
      }
    } finally {
      setResending(false);
    }
  };

  const handleChangeEmail = () => {
    clearPendingVerification();
    navigate(pending?.mode === "login" ? "/login" : "/register", {
      replace: true,
    });
  };

  if (!pending?.email) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="Start registration or sign in to receive a verification code."
        backTo="/register"
        backLabel="Back to register"
        showShowcase={false}
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-subtle text-muted-foreground">
            <Mail size={20} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-sm text-muted-foreground">
            No pending email verification session was found. Create an account
            or sign in to request a new 6-digit verification code.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Button to="/register" className="w-full">
              Create account
            </Button>
            <Button to="/login" variant="secondary" className="w-full">
              Sign in
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Enter the 6-digit verification code sent to your inbox."
      backTo={pending.mode === "login" ? "/login" : "/register"}
      backLabel={pending.mode === "login" ? "Back to sign in" : "Back to register"}
    >
      <div className="mb-5 flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <Mail
            size={15}
            strokeWidth={1.75}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="truncate font-medium text-foreground">
            {pending.maskedEmail}
          </span>
        </div>

        <button
          type="button"
          onClick={handleChangeEmail}
          className="shrink-0 font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline cursor-pointer"
        >
          Change email
        </button>
      </div>

      <form onSubmit={handleVerify} noValidate className="space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[var(--radius-md)] border border-success/25 bg-success-bg px-3.5 py-2.5 text-xs font-medium text-success"
          >
            {successMessage}
          </div>
        )}

        <div>
          <label
            htmlFor="otp-digit-0"
            className="mb-2 block text-[13px] font-medium text-foreground"
          >
            Verification code
          </label>

          <div
            role="group"
            aria-label="6-digit email verification code"
            className="grid grid-cols-6 gap-1.5 sm:gap-2.5"
          >
            {digits.map((digit, index) => (
              <input
                key={index}
                id={`otp-digit-${index}`}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                maxLength={1}
                value={digit}
                disabled={submitting}
                aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className={`h-11 w-full rounded-[var(--radius-md)] border bg-surface text-center font-mono text-lg font-semibold tabular-nums text-foreground outline-none transition-colors duration-[var(--duration-fast)] disabled:opacity-50 sm:h-12 ${
                  errorMessage
                    ? "border-danger focus:border-danger"
                    : "border-control-border focus:border-foreground"
                }`}
              />
            ))}
          </div>

          <p className="mt-2 text-xs text-subtle-foreground">
            This code expires in 5 minutes.
          </p>
        </div>

        <Button
          type="submit"
          loading={submitting}
          disabled={!isComplete || submitting}
          className="w-full"
        >
          {submitting ? "Verifying email…" : "Verify email"}
        </Button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-3 border-t border-border pt-5 text-center">
        <p className="text-xs text-muted-foreground">
          Didn&apos;t receive the code? Check spam or request a new one.
        </p>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={resending}
          disabled={cooldown > 0 || resending}
          onClick={handleResend}
          className="tabular-nums"
        >
          {!resending && (
            <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            {resending
              ? "Sending code…"
              : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : "Resend OTP"}
          </span>
        </Button>

        <p className="text-xs text-muted-foreground">
          Already verified?{" "}
          <Link
            to="/login"
            onClick={() => clearPendingVerification()}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default VerifyEmail;
