import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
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
  resolvePostAuthDestination,
  sanitizeInternalRedirect,
  saveCheckoutIntent,
} from "../utils/checkoutRedirect";

const Login = () => {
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
    email: location.state?.verifiedEmail || "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setFormError("");
  };

  const validateForm = () => {
    const newErrors = {};
    const email = formData.email.trim();

    if (!email) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      newErrors.email = "Enter a valid email address";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validateForm()) return;

    const cleanEmail = formData.email.trim().toLowerCase();

    try {
      setLoading(true);
      setFormError("");
      const response = await login({
        email: cleanEmail,
        password: formData.password,
      });
      toast.success(response.message);
      const destination = resolvePostAuthDestination(
        searchParams.get("redirect"),
        location.state?.redirect,
        "/workspace"
      );
      navigate(destination, { replace: true });
    } catch (error) {
      const normalized = normalizeApiError(error, "Invalid email or password.");

      if (normalized.code === "EMAIL_VERIFICATION_REQUIRED") {
        const maskedEmail =
          normalized.details?.email || maskEmailClient(cleanEmail);
        const resendCooldownSeconds =
          Number(normalized.details?.retryAfterSeconds) || 60;

        savePendingVerification({
          email: cleanEmail,
          maskedEmail,
          resendCooldownSeconds,
          mode: "login",
          redirect: safeRedirect,
        });

        toast.success(normalized.message);
        const verifyQuery = new URLSearchParams({ email: cleanEmail });
        if (safeRedirect) verifyQuery.set("redirect", safeRedirect);
        navigate(
          `/verify-email?${verifyQuery.toString()}`,
          {
            state: {
              email: cleanEmail,
              maskedEmail,
              resendCooldownSeconds,
              mode: "login",
              redirect: safeRedirect,
            },
          }
        );
        return;
      }

      setFormError(normalized.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Enter your email and password to open your studio."
      backTo="/"
      backLabel="Back to home"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {checkoutPlan && (
          <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs text-muted-foreground">
            Sign in or create an account to continue to your{" "}
            <strong className="capitalize text-foreground">
              {checkoutPlan}
            </strong>{" "}
            plan checkout.
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {formError}
          </div>
        )}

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

        <div>
          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Enter your password"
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

          <div className="mt-2 flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button type="submit" loading={loading} className="w-full">
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 border-t border-border pt-5 text-center text-xs text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          to={
            safeRedirect
              ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
              : "/register"
          }
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
