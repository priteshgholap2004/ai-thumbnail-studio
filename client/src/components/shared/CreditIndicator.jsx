import { Coins } from "lucide-react";

const CreditIndicator = ({ credits, loading = false, className = "" }) => {
  const hasNumericCredits = typeof credits === "number";
  const isLow = hasNumericCredits && credits < 3;

  return (
    <div
      className={`inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border px-3 text-[13px] font-medium tabular-nums ${
        isLow
          ? "border-warning/30 bg-warning-bg text-warning"
          : "border-border bg-surface-subtle text-foreground"
      } ${className}`}
      title={
        isLow
          ? "Low credits (3 credits required per thumbnail generation)"
          : "Available generation credits"
      }
    >
      <Coins
        size={15}
        strokeWidth={1.75}
        className={isLow ? "text-warning" : "text-muted-foreground"}
        aria-hidden="true"
      />
      <span
        aria-label={
          loading || !hasNumericCredits ? "Credits loading" : `${credits} credits`
        }
      >
        {loading || !hasNumericCredits ? (
          "—"
        ) : (
          <>
            {credits}
            <span className="hidden min-[380px]:inline"> credits</span>
          </>
        )}
      </span>
    </div>
  );
};

export default CreditIndicator;
