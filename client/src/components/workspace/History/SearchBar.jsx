import { Search, X } from "lucide-react";

const SearchBar = ({ value, onChange }) => {
  return (
    <div className="relative">
      <label htmlFor="history-search" className="sr-only">
        Search thumbnails
      </label>

      <Search
        size={16}
        strokeWidth={1.75}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle-foreground"
        aria-hidden="true"
      />

      <input
        id="history-search"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search thumbnails by prompt or style..."
        className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface pl-10 pr-10 text-sm text-foreground placeholder:text-subtle-foreground outline-none transition-colors focus:border-foreground"
      />

      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-subtle-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
        >
          <X size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default SearchBar;
