const Loader = () => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-background text-foreground"
    >
      <div className="flex flex-col items-center gap-4">
        <div
          aria-hidden="true"
          className="h-9 w-9 animate-spin rounded-full border-2 border-border border-t-primary"
        />
        <div className="text-center">
          <p className="text-sm font-semibold text-foreground">PNG Studios</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Loading workspace...</p>
        </div>
      </div>
    </div>
  );
};

export default Loader;
