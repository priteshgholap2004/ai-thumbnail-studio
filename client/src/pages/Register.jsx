import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, Lock, User, Eye, EyeOff, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/authStore";
import AuthLayout from "../components/layout/AuthLayout";
import { Input } from "../components/ui/Input";
import Button from "../components/ui/Button";
import { normalizeApiError } from "../utils/errorNormalizer";
import {
  maskEmailClient,
  savePendingVerification,
} from "../utils/verificationSession";
import {
  extractCheckoutPlanFromRedirect,
  sanitizeInternalRedirect,
  saveCheckoutIntent,
} from "../utils/checkoutRedirect";

const Register = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const safeRedirect = sanitizeInternalRedirect(
    searchParams.get("redirect") || location.state?.redirect || ""
  );
  const checkoutPlan = extractCheckoutPlanFromRedirect(safeRedirect);

  useEffect(() => {
    if (checkoutPlan) {
      saveCheckoutIntent(checkoutPlan);
    }
  }, [checkoutPlan]);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const navigate = useNavigate();
  const { register } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [retryCooldown, setRetryCooldown] = useState(0);

  useEffect(() => {
    if (retryCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setRetryCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryCooldown]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setFormError("");
    setCanRetry(false);
  };

  const validateForm = () => {
    const newErrors = {};
    const name = formData.name.trim();
    const email = formData.email.trim();

    if (!name) {
      newErrors.name = "Full name is required";
    }

    if (!email) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      newErrors.email = "Enter a valid email address";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 8) {
      newErrors.password = "Minimum 8 characters";
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Confirm your password";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const submitRegistration = async () => {
    if (loading || retryCooldown > 0 || !validateForm()) return;

    const cleanEmail = formData.email.trim().toLowerCase();

    try {
      setLoading(true);
      setFormError("");
      setCanRetry(false);

      const response = await register({
        ...formData,
        name: formData.name.trim(),
        email: cleanEmail,
      });

      const resendCooldownSeconds =
        Number(response.resendCooldownSeconds) || 60;
      const maskedEmail = response.email || maskEmailClient(cleanEmail);

      savePendingVerification({
        email: cleanEmail,
        maskedEmail,
        resendCooldownSeconds,
        mode: "register",
        redirect: safeRedirect,
      });

      toast.success(
        response.message || "Verification code sent to your email."
      );

      const verifyQuery = new URLSearchParams({ email: cleanEmail });
      if (safeRedirect) verifyQuery.set("redirect", safeRedirect);

      navigate(`/verify-email?${verifyQuery.toString()}`, {
        state: {
          email: cleanEmail,
          maskedEmail,
          resendCooldownSeconds,
          mode: "register",
          redirect: safeRedirect,
        },
      });
    } catch (error) {
      const normalized = normalizeApiError(error, "Registration failed.");
      setFormError(normalized.message);

      if (normalized.details?.retryAfterSeconds) {
        setRetryCooldown(Number(normalized.details.retryAfterSeconds));
      }

      if (
        normalized.retryable ||
        normalized.code === "OTP_RESEND_COOLDOWN"
      ) {
        setCanRetry(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitRegistration();
  };

  return (
    <AuthLayout
      title="Create account"
      subtitle="Set up your PNG Studios creator workspace."
      backTo="/"
      backLabel="Back to home"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {checkoutPlan && (
          <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs text-muted-foreground">
            Create and verify your account to continue to your{" "}
            <strong className="capitalize text-foreground">
              {checkoutPlan}
            </strong>{" "}
            plan checkout.
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="space-y-2.5 rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            <p>{formError}</p>

            {canRetry && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={loading}
                  disabled={loading || retryCooldown > 0}
                  onClick={submitRegistration}
                  className="tabular-nums"
                >
                  {!loading && (
                    <RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {retryCooldown > 0
                      ? `Retry in ${retryCooldown}s`
                      : "Retry sending code"}
                  </span>
                </Button>

                {formData.email.trim() && (
                  <Link
                    to={`/verify-email?email=${encodeURIComponent(
                      formData.email.trim().toLowerCase()
                    )}${safeRedirect ? `&redirect=${encodeURIComponent(safeRedirect)}` : ""}`}
                    className="text-xs font-medium text-foreground underline underline-offset-4"
                  >
                    Enter existing code
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        <Input
          label="Full name"
          type="text"
          name="name"
          autoComplete="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="Enter your name"
          error={errors.name}
          leftIcon={<User size={16} strokeWidth={1.75} />}
        />

        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="you@example.com"
          error={errors.email}
          leftIcon={<Mail size={16} strokeWidth={1.75} />}
        />

        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          name="password"
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          placeholder="Create a password"
          helper="Minimum 8 characters"
          error={errors.password}
          leftIcon={<Lock size={16} strokeWidth={1.75} />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-subtle-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              {showPassword ? (
                <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          }
        />

        <Input
          label="Confirm password"
          type={showConfirmPassword ? "text" : "password"}
          name="confirmPassword"
          autoComplete="new-password"
          value={formData.confirmPassword}
          onChange={handleChange}
          placeholder="Re-enter your password"
          error={errors.confirmPassword}
          leftIcon={<Lock size={16} strokeWidth={1.75} />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              aria-pressed={showConfirmPassword}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-subtle-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              {showConfirmPassword ? (
                <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          }
        />

        <Button
          type="submit"
          loading={loading}
          disabled={loading || retryCooldown > 0}
          className="w-full tabular-nums"
        >
          {loading
            ? "Sending verification code..."
            : retryCooldown > 0
            ? `Wait ${retryCooldown}s to retry`
            : "Create account"}
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-subtle-foreground">
          By creating an account, you agree to our{" "}
          <Link to="/terms" className="text-foreground underline-offset-4 hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="text-foreground underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </form>

      <p className="mt-6 border-t border-border pt-5 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link
          to={
            safeRedirect
              ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
              : "/login"
          }
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Register;
