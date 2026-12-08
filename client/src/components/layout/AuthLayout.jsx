import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "../shared/BrandLogo";
import ThemeToggle from "../shared/ThemeToggle";
import heroPreviewData from "../../constants/heroPreviewData";

const AuthLayout = ({
  title,
  subtitle,
  backTo = "/",
  backLabel = "Back to home",
  children,
  showShowcase = true,
}) => {
  const showcaseItem = heroPreviewData[0];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#auth-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:border focus:border-border focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
      >
        Skip to content
      </a>

      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="rounded-[var(--radius-sm)] focus-visible:outline-2"
              aria-label="PNG Studios home"
            >
              <BrandLogo />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={backTo}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-[13px] font-medium text-muted-foreground transition-colors duration-[var(--duration-fast)] hover:bg-surface-hover hover:text-foreground"
            >
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{backLabel}</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        id="auth-main"
        className="mx-auto flex w-full max-w-[1200px] flex-1 items-center justify-center px-4 py-10 sm:px-6"
      >
        <div
          className={`w-full ${
            showShowcase
              ? "grid max-w-[960px] items-center gap-10 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]"
              : "max-w-[420px]"
          }`}
        >
          <div className="mx-auto w-full max-w-[420px] rounded-xl border border-border bg-surface p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-[24px] leading-[1.25] font-semibold tracking-[-0.02em] text-foreground">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </div>

            {children}
          </div>

          {showShowcase && (
            <aside
              aria-label="Workspace preview"
              className="hidden rounded-xl border border-border bg-surface-subtle p-6 lg:block"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-subtle-foreground">
                  Sample workspace output
                </span>
                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  {showcaseItem.style}
                </span>
              </div>

              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                <img
                  src={showcaseItem.image}
                  alt={`Example thumbnail: ${showcaseItem.prompt}`}
                  className="aspect-video w-full object-cover"
                />
              </div>

              <div className="mt-4 space-y-1.5">
                <p className="text-sm font-medium text-foreground">
                  {showcaseItem.prompt}
                </p>
                <p className="text-xs text-muted-foreground">
                  Generate thumbnails, video titles, descriptions, and SEO tags in one workspace.
                </p>
              </div>
            </aside>
          )}
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
