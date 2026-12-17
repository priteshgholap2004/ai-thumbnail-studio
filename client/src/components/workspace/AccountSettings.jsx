import { useState } from "react";
import {
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Palette,
  ShieldCheck,
  User,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { Input } from "../ui/Input";
import ThemeToggle from "../shared/ThemeToggle";
import { Skeleton } from "../shared/States";
import { useAuth } from "../../context/authStore";
import { useTheme } from "../../context/themeStore";
import {
  changeUserPassword,
  updateProfileName,
} from "../../services/auth.service";
import { normalizeApiError } from "../../utils/errorNormalizer";

const formatMemberDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const AccountSettings = ({ onCreateThumbnail }) => {
  const { user, loading: authLoading, updateUser, logout } = useAuth();
  const { preference, resolvedTheme } = useTheme();

  // Profile form state
  const [name, setName] = useState(user?.name || "");
  const [nameError, setNameError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordBannerError, setPasswordBannerError] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  if (authLoading && !user) {
    return (
      <div className="max-w-3xl space-y-6">
        <Card className="space-y-4 p-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
        <Card className="space-y-4 p-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-10 w-full" />
        </Card>
      </div>
    );
  }

  const trimmedName = name.trim();
  const nameUnchanged = trimmedName === (user?.name || "").trim();

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (profileSaving) return;

    if (!trimmedName) {
      setNameError("Full name is required.");
      return;
    }
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setNameError("Full name must be between 2 and 60 characters.");
      return;
    }

    try {
      setProfileSaving(true);
      setNameError("");
      const res = await updateProfileName(trimmedName);
      if (res?.user) {
        updateUser(res.user);
        setName(res.user.name || trimmedName);
      }
      toast.success("Profile updated.");
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to update profile.");
      setNameError(normalized.message);
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordSaving) return;

    const nextErrors = {};
    if (!currentPassword) {
      nextErrors.currentPassword = "Enter your current password.";
    }
    if (!newPassword) {
      nextErrors.newPassword = "Enter a new password.";
    } else if (newPassword.length < 8) {
      nextErrors.newPassword = "New password must be at least 8 characters.";
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword =
        "New password must differ from your current password.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirm your new password.";
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "New passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      setPasswordBannerError("");
      return;
    }

    try {
      setPasswordSaving(true);
      setPasswordErrors({});
      setPasswordBannerError("");
      await changeUserPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully.");
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to update password.");
      setPasswordBannerError(normalized.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  const credits = typeof user?.credits === "number" ? user.credits : 0;

  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile Details */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle text-base font-semibold text-foreground">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-foreground">
                Profile
              </h2>
              <p className="text-xs text-muted-foreground">
                Manage your display name and verified account details.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={user?.isEmailVerified ? "success" : "warning"}>
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>
                {user?.isEmailVerified ? "Email verified" : "Unverified"}
              </span>
            </Badge>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="settings-name"
              label="Full name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError("");
              }}
              error={nameError}
              leftIcon={<User size={16} strokeWidth={1.75} aria-hidden="true" />}
              placeholder="Your name"
            />

            <Input
              id="settings-email"
              label="Email address"
              type="email"
              value={user?.email || ""}
              disabled
              readOnly
              leftIcon={<Mail size={16} strokeWidth={1.75} aria-hidden="true" />}
              helper="Verified sign-in address"
            />
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-subtle-foreground">
              Member since {formatMemberDate(user?.createdAt)}
            </span>

            <Button
              type="submit"
              size="sm"
              loading={profileSaving}
              disabled={profileSaving || nameUnchanged}
              className="w-full sm:w-auto"
            >
              {profileSaving ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Appearance & Theme */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
              <Palette size={17} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Appearance
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Choose Light, Dark, or follow your operating system theme ({preference === "system" ? `currently ${resolvedTheme}` : preference}).
              </p>
            </div>
          </div>

          <ThemeToggle mode="segmented" className="w-fit shrink-0" />
        </div>
      </Card>

      {/* Credits & Plan Summary */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
              <Coins size={17} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Credits &amp; usage
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                You currently have{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {credits} credits
                </span>{" "}
                available. Each thumbnail generation uses 3 credits; Creator Assistant tools remain included.
              </p>
            </div>
          </div>

          {onCreateThumbnail && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onCreateThumbnail}
              className="w-full shrink-0 sm:w-auto"
            >
              Open generator
            </Button>
          )}
        </div>
      </Card>

      {/* Security / Change Password */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3 border-b border-border pb-4">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
            <ShieldCheck size={17} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Security
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Update your account password. Minimum 8 characters required.
            </p>
          </div>
        </div>

        {passwordBannerError && (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-xs text-danger"
          >
            {passwordBannerError}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} noValidate className="mt-5 space-y-4">
          <Input
            id="settings-current-password"
            label="Current password"
            type={showCurrent ? "text" : "password"}
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              if (passwordErrors.currentPassword) {
                setPasswordErrors((p) => ({ ...p, currentPassword: "" }));
              }
              if (passwordBannerError) setPasswordBannerError("");
            }}
            error={passwordErrors.currentPassword}
            leftIcon={<Lock size={16} strokeWidth={1.75} aria-hidden="true" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                aria-label={showCurrent ? "Hide current password" : "Show current password"}
                className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
            placeholder="Enter current password"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="settings-new-password"
              label="New password"
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (passwordErrors.newPassword) {
                  setPasswordErrors((p) => ({ ...p, newPassword: "" }));
                }
                if (passwordBannerError) setPasswordBannerError("");
              }}
              error={passwordErrors.newPassword}
              leftIcon={<Lock size={16} strokeWidth={1.75} aria-hidden="true" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                  className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              }
              placeholder="Minimum 8 characters"
            />

            <Input
              id="settings-confirm-password"
              label="Confirm new password"
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (passwordErrors.confirmPassword) {
                  setPasswordErrors((p) => ({ ...p, confirmPassword: "" }));
                }
                if (passwordBannerError) setPasswordBannerError("");
              }}
              error={passwordErrors.confirmPassword}
              leftIcon={<Lock size={16} strokeWidth={1.75} aria-hidden="true" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  aria-label={
                    showConfirm
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              }
              placeholder="Re-enter new password"
            />
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={logout}
              className="w-full text-danger hover:bg-danger-bg hover:text-danger sm:w-auto"
            >
              <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Sign out of workspace</span>
            </Button>

            <Button
              type="submit"
              size="sm"
              loading={passwordSaving}
              disabled={passwordSaving}
              className="w-full sm:w-auto"
            >
              {passwordSaving ? "Updating..." : "Update password"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default AccountSettings;
