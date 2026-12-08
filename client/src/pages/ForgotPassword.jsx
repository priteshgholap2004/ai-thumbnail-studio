import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import { forgotPassword } from "../services/auth.service";
import { normalizeApiError } from "../utils/errorNormalizer";
import AuthLayout from "../components/layout/AuthLayout";
import { Input } from "../components/ui/Input";
import Button from "../components/ui/Button";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError("Email is required");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const res = await forgotPassword(trimmedEmail);
      setConfirmation(res.message);
      toast.success(res.message);
      setEmail("");
    } catch (err) {
      const normalized = normalizeApiError(err, "Something went wrong.");
      setError(normalized.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email to receive a reset link."
      backTo="/login"
      backLabel="Back to login"
      showShowcase={false}
    >
      {confirmation ? (
        <div className="space-y-5">
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-3 rounded-[var(--radius-md)] border border-success/25 bg-success-bg p-3.5 text-sm text-success"
          >
            <CheckCircle2
              size={18}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{confirmation}</p>
          </div>

          <div className="flex flex-col gap-2">
            <Button to="/login" className="w-full">
              Return to sign in
            </Button>
            <Button
              variant="ghost"
              onClick={() => setConfirmation("")}
              className="w-full"
            >
              Try another email
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            placeholder="you@example.com"
            error={error}
            leftIcon={<Mail size={16} strokeWidth={1.75} />}
          />

          <Button type="submit" loading={loading} className="w-full">
            {loading ? "Sending reset link..." : "Send reset link"}
          </Button>
        </form>
      )}

      <p className="mt-6 border-t border-border pt-5 text-center text-xs text-muted-foreground">
        Remembered your password?{" "}
        <Link
          to="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default ForgotPassword;
