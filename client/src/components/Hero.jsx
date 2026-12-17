import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Settings,
  Sparkles,
} from "lucide-react";
import heroPreviewData from "../constants/heroPreviewData";
import Button from "./ui/Button";
import Badge from "./ui/Badge";
import Container from "./ui/Container";
import { useAuth } from "../context/authStore";

const DEMO_NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "generator", label: "AI Thumbnail", icon: ImageIcon, active: true },
  { id: "assistant", label: "Creator Assistant", icon: Sparkles },
  { id: "history", label: "History", icon: History },
  { id: "settings", label: "Account", icon: Settings },
];

const Hero = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { user } = useAuth();
  const preview = heroPreviewData[selectedIndex];

  const handleTabKeyDown = (event, idx) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setSelectedIndex((idx + 1) % heroPreviewData.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSelectedIndex(
        (idx - 1 + heroPreviewData.length) % heroPreviewData.length
      );
    }
  };

  return (
    <section id="hero" className="border-b border-border py-12 sm:py-20 lg:py-24">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="neutral" className="mb-5 sm:mb-6">
            AI tools for YouTube creators
          </Badge>

          <h1 className="text-[clamp(32px,5.5vw,64px)] leading-[1.08] font-semibold tracking-[-0.04em] text-foreground">
            Create thumbnails that stand out.
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-[1.6] text-muted-foreground sm:mt-5 sm:text-[18px]">
            Generate YouTube thumbnails, titles, descriptions, and SEO tags in one
            intelligent workspace powered by Gemini and FLUX AI.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:mt-8 sm:flex-row">
            <Button
              to={user ? "/workspace" : "/register"}
              size="lg"
              className="w-full sm:w-auto"
            >
              <span>{user ? "Open workspace" : "Open studio"}</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>

            <a
              href="#how-it-works"
              className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-control-border bg-surface px-5 text-sm font-medium text-foreground transition-colors duration-[var(--duration-fast)] hover:bg-surface-hover sm:w-auto"
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Interactive Workspace Preview */}
        <div className="mt-10 sm:mt-16">
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground">
                  Interactive Workspace Preview
                </span>
                <span className="hidden text-xs text-subtle-foreground sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-muted-foreground">
                  Bundled sample assets
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Sample thumbnail presets"
                className="flex flex-wrap items-center gap-1"
              >
                {heroPreviewData.map((item, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.prompt}
                      id={`hero-tab-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="hero-preview-panel"
                      onClick={() => setSelectedIndex(idx)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`min-h-[32px] rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-surface-selected text-foreground"
                          : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                      }`}
                    >
                      {item.style}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              id="hero-preview-panel"
              role="tabpanel"
              aria-labelledby={`hero-tab-${selectedIndex}`}
              className="grid lg:grid-cols-[190px_300px_minmax(0,1fr)]"
            >
              {/* Simulated Studio Rail (Desktop) */}
              <div
                aria-hidden="true"
                className="hidden border-r border-border bg-surface-subtle p-3 lg:flex lg:flex-col lg:justify-between"
              >
                <div className="space-y-1">
                  <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-subtle-foreground">
                    Studio
                  </p>
                  {DEMO_NAV_ITEMS.map((nav) => {
                    const NavIcon = nav.icon;
                    return (
                      <div
                        key={nav.id}
                        className={`flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs ${
                          nav.active
                            ? "bg-surface-selected font-medium text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        <NavIcon size={14} strokeWidth={1.75} className="shrink-0" />
                        <span className="truncate">{nav.label}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-[var(--radius-md)] border border-border bg-surface px-2.5 py-2 text-[11px] text-muted-foreground">
                  3 credits / generation
                </div>
              </div>

              {/* Prompt & Configuration Pane */}
              <div className="flex flex-col justify-between border-b border-border bg-surface p-4 sm:p-5 lg:border-b-0 lg:border-r">
                <div className="space-y-4">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                      Prompt
                    </span>
                    <p className="mt-1.5 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2.5 text-sm text-foreground">
                      {preview.prompt}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                        Style
                      </span>
                      <p className="mt-1 truncate rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2 text-xs font-medium text-foreground">
                        {preview.style}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                        Aspect Ratio
                      </span>
                      <p className="mt-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2 text-xs font-medium tabular-nums text-foreground">
                        16:9
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                      Creator Assistant sample title
                    </span>
                    <p className="mt-1.5 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      {preview.sampleTitle}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Gemini + FLUX pipeline</span>
                    </span>
                    <Badge variant="success">
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>Sample Ready</span>
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Output Canvas */}
              <div className="min-w-0 bg-surface-subtle p-4 sm:p-6">
                <div className="overflow-hidden rounded-lg border border-border bg-surface">
                  <img
                    src={preview.image}
                    alt={`Sample YouTube thumbnail: ${preview.prompt}`}
                    width={1280}
                    height={720}
                    className="aspect-video w-full object-cover"
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Static sample output ({preview.style})</span>
                  </span>
                  <span>16:9 · High resolution</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default Hero;
