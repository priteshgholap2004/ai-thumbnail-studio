import { useState } from "react";
import {
  ArrowRight,
  Coins,
  History,
  Image as ImageIcon,
  ImageOff,
  Pencil,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ImageModal from "./ImageModal";
import { EmptyState, ErrorState, Skeleton } from "../shared/States";
import { useAuth } from "../../context/authStore";
import { useThumbnail } from "../../context/thumbnailStore";

const THUMBNAIL_COST = 3;

const formatShortDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const OverviewDashboard = ({ onNavigate }) => {
  const { user } = useAuth();
  const {
    history,
    historyLoading,
    historyError,
    fetchHistory,
    setThumbnail,
    setEditingThumbnail,
  } = useThumbnail();

  const [previewItem, setPreviewItem] = useState(null);
  const [failedIds, setFailedIds] = useState({});

  const credits = typeof user?.credits === "number" ? user.credits : 0;
  const remainingRuns = Math.floor(credits / THUMBNAIL_COST);
  const isLowCredits = credits < THUMBNAIL_COST;
  const recentThumbnails = history.slice(0, 4);
  const latestThumb = history[0] || null;
  const memberSince = formatShortDate(user?.createdAt);

  return (
    <div className="space-y-6">
      {/* Real workspace metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-subtle-foreground">
              Available credits
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-muted-foreground">
              <Coins size={16} strokeWidth={1.75} aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {credits}
            </span>
            {isLowCredits ? (
              <Badge variant="warning">Low balance</Badge>
            ) : (
              <Badge variant="neutral">
                {remainingRuns} {remainingRuns === 1 ? "generation" : "generations"} left
              </Badge>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Each thumbnail generation reserves {THUMBNAIL_COST} credits and refunds automatically if a provider fails.
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-subtle-foreground">
              Saved thumbnails
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-muted-foreground">
              <ImageIcon size={16} strokeWidth={1.75} aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            {historyLoading && history.length === 0 ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {history.length}
              </span>
            )}
            {latestThumb?.style && (
              <Badge variant="neutral">Latest: {latestThumb.style}</Badge>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Stored in Cloudinary with full-resolution preview, search, and prompt reuse.
          </p>
        </Card>

        <Card className="p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-subtle-foreground">
              Account status
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-muted-foreground">
              <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant={user?.isEmailVerified ? "success" : "warning"}>
              {user?.isEmailVerified ? "Email verified" : "Verification pending"}
            </Badge>
            {memberSince && (
              <span className="text-xs text-subtle-foreground">
                Joined {memberSince}
              </span>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="truncate text-xs text-muted-foreground">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline cursor-pointer"
            >
              <Settings size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        </Card>
      </div>

      {/* Studio Quick Actions */}
      <section aria-labelledby="overview-tools-heading" className="space-y-3">
        <h2
          id="overview-tools-heading"
          className="text-sm font-semibold tracking-tight text-foreground"
        >
          Studio tools
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="flex flex-col justify-between p-5">
            <div>
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
                <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                AI Thumbnail
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Enhance your idea with Gemini and generate full-colour artwork across 15 styles and 5 aspect ratios.
              </p>
            </div>
            <div className="mt-5">
              <Button
                size="sm"
                onClick={() => onNavigate("generator")}
                className="w-full sm:w-auto"
              >
                <span>Create thumbnail</span>
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </Card>

          <Card className="flex flex-col justify-between p-5">
            <div>
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
                <Sparkles size={18} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Creator Assistant
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Generate YouTube title variations, SEO-structured video descriptions, and tags from your topic.
              </p>
            </div>
            <div className="mt-5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onNavigate("assistant")}
                className="w-full sm:w-auto"
              >
                <span>Open assistant</span>
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </Card>

          <Card className="flex flex-col justify-between p-5">
            <div>
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
                <History size={18} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Thumbnail History
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Search previous generations by prompt or style, download high-resolution files, or load one back to edit.
              </p>
            </div>
            <div className="mt-5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onNavigate("history")}
                className="w-full sm:w-auto"
              >
                <span>Browse history</span>
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* Recent Thumbnails */}
      <section aria-labelledby="overview-recent-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="overview-recent-heading"
            className="text-sm font-semibold tracking-tight text-foreground"
          >
            Recent thumbnails
          </h2>

          {history.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("history")}
            >
              <span>View all ({history.length})</span>
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          )}
        </div>

        {historyLoading && history.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                <Skeleton className="aspect-video w-full rounded-none" />
                <div className="space-y-2 p-3.5">
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : historyError && history.length === 0 ? (
          <ErrorState
            title={historyError.title || "Could not load recent thumbnails"}
            description={historyError.message}
            actionHint={historyError.actionHint}
            requestId={historyError.requestId}
            onRetry={historyError.retryable ? fetchHistory : undefined}
          />
        ) : recentThumbnails.length === 0 ? (
          <EmptyState
            icon={ImageIcon}
            title="No thumbnails yet"
            description="Create your first thumbnail in the AI Thumbnail workspace to see recent results here."
            action={
              <Button onClick={() => onNavigate("generator")}>
                Create thumbnail
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentThumbnails.map((item) => {
              const imgFailed = Boolean(failedIds[item._id]);
              return (
                <Card key={item._id} className="flex flex-col overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setThumbnail(item);
                      setPreviewItem(item);
                    }}
                    aria-label={`Preview thumbnail: ${item.originalPrompt}`}
                    className="block w-full overflow-hidden border-b border-border bg-surface-subtle cursor-zoom-in"
                  >
                    {imgFailed ? (
                      <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground">
                        <ImageOff size={18} strokeWidth={1.75} aria-hidden="true" />
                        <span>Image unavailable</span>
                      </div>
                    ) : (
                      <img
                        src={item.imageUrl}
                        alt={
                          item.originalPrompt
                            ? `Thumbnail: ${item.originalPrompt.slice(0, 80)}`
                            : "Generated thumbnail"
                        }
                        loading="lazy"
                        onError={() =>
                          setFailedIds((prev) => ({ ...prev, [item._id]: true }))
                        }
                        className="aspect-video w-full object-cover"
                      />
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <p
                        title={item.originalPrompt}
                        className="line-clamp-2 text-xs font-medium leading-snug text-foreground"
                      >
                        {item.originalPrompt}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <Badge variant="neutral">{item.style || "Standard"}</Badge>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingThumbnail(item);
                          onNavigate("generator");
                        }}
                        aria-label={`Reuse prompt: ${item.originalPrompt}`}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
                      >
                        <Pencil size={12} strokeWidth={1.75} aria-hidden="true" />
                        <span>Reuse</span>
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <ImageModal
        image={previewItem}
        open={previewItem !== null}
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
};

export default OverviewDashboard;
