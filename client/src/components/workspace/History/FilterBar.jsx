const FilterBar = ({ styles, selected, onSelect }) => {
  const options = ["All", ...styles];

  return (
    <div
      role="group"
      aria-label="Filter thumbnails by style"
      className="flex flex-wrap gap-1.5"
    >
      {options.map((style) => {
        const active = selected === style;
        return (
          <button
            key={style}
            type="button"
            onClick={() => onSelect(style)}
            aria-pressed={active}
            className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium transition-colors duration-[var(--duration-fast)] cursor-pointer ${
              active
                ? "border-foreground bg-primary text-primary-foreground"
                : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            }`}
          >
            {style}
          </button>
        );
      })}
    </div>
  );
};

export default FilterBar;
