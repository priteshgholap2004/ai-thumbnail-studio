import { Coins, Sparkles, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Dialog from "../ui/Dialog";
import Button from "../ui/Button";
import Badge from "../ui/Badge";

const InsufficientCreditsModal = ({
  open,
  onClose,
  currentBalance = 0,
  requiredCredits = 3,
  userPlan = "free",
  nextRenewalDate = null,
  onOpenBilling,
}) => {
  const navigate = useNavigate();
  const isPro = String(userPlan).toLowerCase() === "pro";
  const shortfall = Math.max(0, Number(requiredCredits) - Number(currentBalance));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="insufficient-credits-title"
      maxWidthClass="max-w-md"
      className="p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-warning/30 bg-warning-bg text-warning">
            <Coins size={16} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2
              id="insufficient-credits-title"
              className="text-base font-semibold text-foreground"
            >
              More credits required
            </h2>
            <p className="text-xs text-muted-foreground">
              Account credit balance is below this action&apos;s cost.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close credit dialog"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 space-y-4 text-xs">
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-subtle p-3 text-center">
          <div>
            <p className="text-[11px] text-subtle-foreground">Available</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
              {currentBalance}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-subtle-foreground">Required</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
              {requiredCredits}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-subtle-foreground">Shortfall</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-warning">
              {shortfall}
            </p>
          </div>
        </div>

        {isPro ? (
          <div className="rounded-lg border border-border bg-surface p-3.5 text-muted-foreground space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Pro Plan Active</span>
              <Badge variant="neutral">450 credits/mo</Badge>
            </div>
            <p className="leading-relaxed">
              You are already on our highest plan (Pro). Your next monthly
              credit allocation arrives upon renewal
              {nextRenewalDate
                ? ` on ${new Date(nextRenewalDate).toLocaleDateString()}`
                : ""}
              . Canvas editing, templates, downloads, and content scheduling
              remain available at 0 credits.
            </p>
          </div>
        ) : (
          <div className="space-y-2 rounded-lg border border-border bg-surface p-3.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Sparkles size={14} aria-hidden="true" />
              <span>Upgrade for higher monthly credits</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {userPlan === "free"
                ? "Creator provides 150 credits/month for ₹99, and Pro provides 450 credits/month for ₹249 (valid per monthly cycle, no rollover)."
                : "Upgrade to Pro for 450 monthly credits (₹249/month) valid for each monthly billing cycle, plus multi-brand kits and batch workflows."}
            </p>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-subtle-foreground">
          Note: Account credits are separate from temporary global AI provider
          rate or quota limits. Failed generations are always refunded
          automatically.
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onClose();
              navigate("/pricing");
            }}
          >
            View pricing page
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              if (onOpenBilling) {
                onOpenBilling();
              } else {
                navigate("/workspace?section=billing");
              }
            }}
          >
            {isPro ? "Open Billing" : "Upgrade Plan"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

export default InsufficientCreditsModal;
