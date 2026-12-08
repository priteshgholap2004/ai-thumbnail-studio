const ThemeCard = ({ title, icon, selected, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-[var(--radius-md)] border p-3 text-left transition-colors duration-[var(--duration-fast)] cursor-pointer ${
        selected
          ? "border-foreground bg-surface-selected"
          : "border-border bg-surface hover:bg-surface-hover"
      }`}
    >
      <div className="text-xl">{icon}</div>
      <p className="mt-2 text-xs font-medium text-foreground">{title}</p>
    </button>
  );
};

export default ThemeCard;
