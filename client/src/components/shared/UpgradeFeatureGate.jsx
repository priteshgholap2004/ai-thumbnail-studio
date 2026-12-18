import { Lock, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { FEATURE_DETAILS } from "../../utils/entitlements";

const UpgradeFeatureGate = ({
  featureKey,
  compact = false,
  className = "",
}) => {
  const navigate = useNavigate();
  const detail = FEATURE_DETAILS[featureKey] || {
    title: "Paid Studio Feature",
    requiredPlan: "creator",
    requiredPlanName: "Creator",
    priceInr: 99,
    description:
      "Upgrade your monthly plan to unlock this creator workflow.",
  };

  const targetCheckout = `/checkout?plan=${encodeURIComponent(detail.requiredPlan)}`;

  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs ${className}`}
      >
        <div className="flex items-start gap-2 min-w-0">
          <Lock
            size={14}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-foreground"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-semibold text-foreground">
              {detail.title} · {detail.requiredPlanName} (₹{detail.priceInr}/mo)
            </p>
            <p className="mt-0.5 text-muted-foreground">{detail.description}</p>
          </div>
        </div>
        <Button size="sm" onClick={() => navigate(targetCheckout)}>
          Upgrade to {detail.requiredPlanName}
        </Button>
      </div>
    );
  }

  return (
    <Card className={`p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
            <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {detail.title}
              </h3>
              <Badge variant="info">
                {detail.requiredPlanName} · ₹{detail.priceInr}/mo
              </Badge>
            </div>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-muted-foreground">
              {detail.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/pricing")}
          >
            Compare plans
          </Button>
          <Button size="sm" onClick={() => navigate(targetCheckout)}>
            <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Upgrade to {detail.requiredPlanName}</span>
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default UpgradeFeatureGate;
