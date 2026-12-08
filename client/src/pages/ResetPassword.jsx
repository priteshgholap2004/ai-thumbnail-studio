import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Lock, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { resetPassword } from "../services/auth.service";
import { normalizeApiError } from "../utils/errorNormalizer";
import AuthLayout from "../components/layout/AuthLayout";
import { Input } from "../components/ui/Input";
import Button from "../components/ui/Button";

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setFormError("");
  };

  const validate = () => {
    const next = {};
    if (!formData.password) {
      next.password = "New password is required";
    } else if (formData.password.length < 8) {
      next.password = "Minimum 8 characters";
    }
    if (!formData.confirmPassword) {
      next.confirmPassword = "Confirm your new password";
    } else if (formData.password !== formData.confirmPassword) {
      next.confirmPassword = "Passwords do not match";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setFormError("Reset token is missing from the URL.");
      return;
    }
    if (!validate()) return;

    try {
      setLoading(true);
      setFormError("");

      const res = await resetPassword(
        token,
        formData.password,
        formData.confirmPassword
      );

      toast.success(res.message);
      navigate("/login");
    } catch (error) {
      const normalized = normalizeApiError(error, "Failed to reset password.");
      setFormError(normalized.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Set new password"
      subtitle="Choose a new password for your account."
      backTo="/login"
      backLabel="Back to login"
      showShowcase={false}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="space-y-2 rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs text-danger"
          >
            <p className="font-medium">{formError}</p>
            <Link
              to="/forgot-password"
              className="inline-block font-medium underline underline-offset-4"
            >
              Request a new reset link
            </Link>
          </div>
        )}

        <Input
          label="New password"
          type={showPassword ? "text" : "password"}
          name="password"
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          placeholder="New password"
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
          placeholder="Confirm password"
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

        <Button type="submit" loading={loading} className="w-full">
          {loading ? "Updating..." : "Reset password"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default ResetPassword;
