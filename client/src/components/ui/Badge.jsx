const badgeVariants = {
  neutral: "border-border bg-surface-subtle text-muted-foreground",
  success: "border-success/20 bg-success-bg text-success",
  warning: "border-warning/20 bg-warning-bg text-warning",
  danger: "border-danger/20 bg-danger-bg text-danger",
  info: "border-info/20 bg-info-bg text-info",
};

const Badge = ({ children, variant = "neutral", className = "" }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeVariants[variant] || badgeVariants.neutral} ${className}`}
    >
      {children}
    </span>
  );
};

export default Badge;
