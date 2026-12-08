import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";

const variantStyles = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-hover border border-transparent",
  secondary:
    "bg-surface text-foreground border border-control-border hover:bg-surface-hover",
  ghost:
    "bg-transparent text-muted-foreground hover:bg-surface-hover hover:text-foreground border border-transparent",
  destructive:
    "bg-danger-bg text-danger border border-danger/25 hover:bg-danger hover:text-primary-foreground",
  solidDestructive:
    "bg-danger text-white dark:text-zinc-950 border border-transparent hover:opacity-90",
};

const sizeStyles = {
  sm: "h-8 px-3 text-xs rounded-[var(--radius-md)] gap-1.5",
  md: "h-10 px-4 text-sm rounded-[var(--radius-md)] gap-2",
  lg: "h-11 px-5 text-sm rounded-[var(--radius-md)] gap-2",
  icon: "h-9 w-9 p-0 rounded-[var(--radius-md)]",
};

const Button = ({
  children,
  to,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) => {
  const baseClass =
    "inline-flex items-center justify-center font-medium transition-[background-color,border-color,color,opacity] duration-[var(--duration-fast)] ease-[var(--ease-ui)] cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";

  const classes = `${baseClass} ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
};

export default Button;
