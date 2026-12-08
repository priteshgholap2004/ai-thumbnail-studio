const BrandLogo = ({ iconOnly = false, size = "md", className = "" }) => {
  const iconSize = size === "sm" ? 24 : 28;

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          className="fill-primary"
        />
        <path
          d="M8 20V8H13.5C15.7091 8 17.5 9.79086 17.5 12C17.5 14.2091 15.7091 16 13.5 16H10.5V20H8ZM10.5 13.6H13.3C14.2389 13.6 15 12.8837 15 12C15 11.1163 14.2389 10.4 13.3 10.4H10.5V13.6Z"
          className="fill-primary-foreground"
        />
        <rect
          x="18.5"
          y="17.5"
          width="2.5"
          height="2.5"
          rx="0.6"
          className="fill-primary-foreground"
        />
      </svg>

      {!iconOnly && (
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          PNG Studios
        </span>
      )}
    </span>
  );
};

export default BrandLogo;
