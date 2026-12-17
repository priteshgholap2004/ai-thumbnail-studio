import { useState } from "react";
import { Monitor, Smartphone, Moon, Sun, X } from "lucide-react";
import Dialog from "../../ui/Dialog";
import Button from "../../ui/Button";
import { Input } from "../../ui/Input";

const YouTubePreviewModal = ({
  open,
  onClose,
  previewDataUrl,
  defaultTitle = "How I Built an AI Thumbnail Studio from Scratch",
  channelName = "PNG Studios Creator",
}) => {
  const [videoTitle, setVideoTitle] = useState(defaultTitle);
  const [channel, setChannel] = useState(channelName);
  const [duration, setDuration] = useState("12:48");
  const [ytTheme, setYtTheme] = useState("dark");
  const [device, setDevice] = useState("desktop");

  const isDark = ytTheme === "dark";
  const surfaceBg = isDark ? "#0f0f0f" : "#ffffff";
  const cardText = isDark ? "#f1f1f1" : "#0f0f0f";
  const metaText = isDark ? "#aaaaaa" : "#606060";
  const placeholderBg = isDark ? "#272727" : "#f2f2f2";
  const borderColor = isDark ? "#2a2a2a" : "#e5e5e5";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="yt-preview-title"
      maxWidthClass="max-w-5xl"
      className="p-4 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 id="yt-preview-title" className="text-base font-semibold text-foreground">
            YouTube Preview Simulator
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Check text legibility, crop boundaries, and badge placement in real feed layouts.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close YouTube preview"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Controls */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          id="yt-sim-title"
          label="Simulated video title"
          value={videoTitle}
          onChange={(e) => setVideoTitle(e.target.value)}
          maxLength={100}
        />
        <Input
          id="yt-sim-channel"
          label="Channel name"
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          maxLength={50}
        />
        <Input
          id="yt-sim-duration"
          label="Duration badge"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          maxLength={10}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => setDevice("desktop")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
              device === "desktop"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Monitor size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Desktop feed + Up Next</span>
          </button>
          <button
            type="button"
            onClick={() => setDevice("mobile")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
              device === "mobile"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Smartphone size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Mobile feed</span>
          </button>
        </div>

        <div className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => setYtTheme("light")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
              ytTheme === "light"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sun size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>YouTube Light</span>
          </button>
          <button
            type="button"
            onClick={() => setYtTheme("dark")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
              ytTheme === "dark"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Moon size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>YouTube Dark</span>
          </button>
        </div>
      </div>

      {/* Simulated YouTube Frame */}
      <div
        className="mt-4 overflow-hidden rounded-xl border p-4 sm:p-6"
        style={{ backgroundColor: surfaceBg, borderColor }}
      >
        {device === "desktop" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            {/* Home Feed Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="relative overflow-hidden rounded-xl bg-black aspect-video">
                  {previewDataUrl && (
                    <img
                      src={previewDataUrl}
                      alt="Your thumbnail in YouTube desktop feed"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <span className="absolute right-2 bottom-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                    {duration || "12:48"}
                  </span>
                </div>
                <div className="mt-2.5 flex gap-3">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                    style={{ backgroundColor: placeholderBg, color: cardText }}
                  >
                    {(channel || "P").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p
                      className="line-clamp-2 text-sm font-semibold leading-snug"
                      style={{ color: cardText }}
                    >
                      {videoTitle || "Untitled Video"}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: metaText }}>
                      {channel || "Your Channel"}
                    </p>
                    <p className="text-xs" style={{ color: metaText }}>
                      14K views · 3 hours ago
                    </p>
                  </div>
                </div>
              </div>

              {/* Neighboring reference card */}
              <div className="opacity-65" aria-hidden="true">
                <div
                  className="aspect-video rounded-xl"
                  style={{ backgroundColor: placeholderBg }}
                />
                <div className="mt-2.5 flex gap-3">
                  <div
                    className="h-9 w-9 shrink-0 rounded-full"
                    style={{ backgroundColor: placeholderBg }}
                  />
                  <div className="flex-1 space-y-2 pt-0.5">
                    <div
                      className="h-3.5 w-11/12 rounded"
                      style={{ backgroundColor: placeholderBg }}
                    />
                    <div
                      className="h-3 w-2/3 rounded"
                      style={{ backgroundColor: placeholderBg }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Up-Next Sidebar Check */}
            <div className="space-y-3 border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5" style={{ borderColor }}>
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: metaText }}>
                Small-scale legibility check (Up Next)
              </p>

              <div className="flex gap-2.5">
                <div className="relative h-[94px] w-[168px] shrink-0 overflow-hidden rounded-lg bg-black">
                  {previewDataUrl && (
                    <img
                      src={previewDataUrl}
                      alt="Up Next compact thumbnail preview"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <span className="absolute right-1.5 bottom-1.5 rounded bg-black/85 px-1 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                    {duration || "12:48"}
                  </span>
                </div>
                <div className="min-w-0">
                  <p
                    className="line-clamp-2 text-xs font-semibold leading-snug"
                    style={{ color: cardText }}
                  >
                    {videoTitle || "Untitled Video"}
                  </p>
                  <p className="mt-1 text-[11px]" style={{ color: metaText }}>
                    {channel || "Your Channel"}
                  </p>
                  <p className="text-[11px]" style={{ color: metaText }}>
                    14K views
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-[375px] overflow-hidden rounded-xl border p-3" style={{ borderColor }}>
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
              {previewDataUrl && (
                <img
                  src={previewDataUrl}
                  alt="Your thumbnail in YouTube mobile feed"
                  className="h-full w-full object-cover"
                />
              )}
              <span className="absolute right-2 bottom-2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                {duration || "12:48"}
              </span>
            </div>
            <div className="mt-3 flex gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                style={{ backgroundColor: placeholderBg, color: cardText }}
              >
                {(channel || "P").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p
                  className="line-clamp-2 text-sm font-semibold leading-snug"
                  style={{ color: cardText }}
                >
                  {videoTitle || "Untitled Video"}
                </p>
                <p className="mt-1 text-xs" style={{ color: metaText }}>
                  {channel || "Your Channel"} · 14K views · 3h ago
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Done previewing
        </Button>
      </div>
    </Dialog>
  );
};

export default YouTubePreviewModal;
