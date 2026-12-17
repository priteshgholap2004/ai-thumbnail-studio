import { AlertCircle } from "lucide-react";
import Button from "../ui/Button";

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center ${className}`}
    >
      {Icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-subtle text-muted-foreground">
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
};

export const ErrorState = ({
  title = "Something went wrong",
  description,
  actionHint,
  requestId,
  onRetry,
  retryLabel = "Try again",
  retryDisabled = false,
  secondaryAction,
  className = "",
}) => {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-xl border border-danger/25 bg-danger-bg/40 px-5 py-8 text-center sm:px-6 sm:py-10 ${className}`}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-danger-bg text-danger">
        <AlertCircle size={20} strokeWidth={1.75} aria-hidden="true" />
      </div>

      <h3 className="text-sm font-semibold text-foreground sm:text-base">
        {title}
      </h3>

      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {description}
        </p>
      )}

      {actionHint && (
        <p className="mt-1 max-w-md text-xs text-subtle-foreground">
          {actionHint}
        </p>
      )}

      {requestId && (
        <p className="mt-2 font-mono text-[11px] text-subtle-foreground">
          Reference: {requestId}
        </p>
      )}

      {(onRetry || secondaryAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <Button
              variant="secondary"
              size="sm"
              disabled={retryDisabled}
              onClick={onRetry}
            >
              {retryLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
};

export const Skeleton = ({ className = "" }) => {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-surface-hover ${className}`}
    />
  );
};

export const AssistantSkeleton = ({ rows = 3 }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Generating content"
      className="mt-5 space-y-2.5"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3"
        >
          <Skeleton className="h-4 w-11/12" />
          {idx === 0 && <Skeleton className="mt-2 h-3.5 w-2/3" />}
        </div>
      ))}
    </div>
  );
};
