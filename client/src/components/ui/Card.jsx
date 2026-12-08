const Card = ({ children, className = "", ...props }) => {
  return (
    <div
      className={`rounded-xl border border-border bg-surface transition-colors duration-[var(--duration-fast)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
