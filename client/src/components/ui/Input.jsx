import { forwardRef, useId } from "react";

export const Input = forwardRef(
  (
    {
      label,
      helper,
      error,
      leftIcon,
      rightElement,
      id: providedId,
      className = "",
      wrapperClassName = "",
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const errorId = error ? `${id}-error` : undefined;
    const helperId = helper && !error ? `${id}-helper` : undefined;

    return (
      <div className={wrapperClassName}>
        {label && (
          <label
            htmlFor={id}
            className="mb-1.5 block text-[13px] font-medium text-foreground"
          >
            {label}
          </label>
        )}

        <div className="relative">
          {leftIcon && (
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle-foreground"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={id}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={errorId || helperId}
            className={`h-10 w-full rounded-[var(--radius-md)] border bg-surface text-sm text-foreground placeholder:text-subtle-foreground outline-none transition-colors duration-[var(--duration-fast)] disabled:cursor-not-allowed disabled:opacity-50 ${
              leftIcon ? "pl-10" : "px-3.5"
            } ${rightElement ? "pr-11" : "pr-3.5"} ${
              error
                ? "border-danger focus:border-danger"
                : "border-control-border focus:border-foreground"
            } ${className}`}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2">
              {rightElement}
            </div>
          )}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="mt-1.5 text-xs text-danger">
            {error}
          </p>
        ) : helper ? (
          <p id={helperId} className="mt-1.5 text-xs text-subtle-foreground">
            {helper}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export const Textarea = forwardRef(
  (
    {
      label,
      helper,
      error,
      labelRight,
      id: providedId,
      className = "",
      wrapperClassName = "",
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const errorId = error ? `${id}-error` : undefined;
    const helperId = helper && !error ? `${id}-helper` : undefined;

    return (
      <div className={wrapperClassName}>
        {(label || labelRight) && (
          <div className="mb-1.5 flex items-center justify-between gap-2">
            {label && (
              <label
                htmlFor={id}
                className="text-[13px] font-medium text-foreground"
              >
                {label}
              </label>
            )}
            {labelRight}
          </div>
        )}

        <textarea
          ref={ref}
          id={id}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={errorId || helperId}
          className={`min-h-[120px] w-full resize-y rounded-[var(--radius-md)] border bg-surface p-3.5 text-sm leading-relaxed text-foreground placeholder:text-subtle-foreground outline-none transition-colors duration-[var(--duration-fast)] disabled:cursor-not-allowed disabled:opacity-50 ${
            error
              ? "border-danger focus:border-danger"
              : "border-control-border focus:border-foreground"
          } ${className}`}
          {...props}
        />

        {error ? (
          <p id={errorId} role="alert" className="mt-1.5 text-xs text-danger">
            {error}
          </p>
        ) : helper ? (
          <p id={helperId} className="mt-1.5 text-xs text-subtle-foreground">
            {helper}
          </p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
