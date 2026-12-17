import { useState } from "react";
import { Columns2, Moon, SlidersHorizontal, Sun, X } from "lucide-react";
import Dialog from "../../ui/Dialog";
import Button from "../../ui/Button";
import Badge from "../../ui/Badge";

const ThumbnailCompareModal = ({
  open,
  onClose,
  thumbnails = [],
  initialIds = [],
}) => {
  const defaultIdA = initialIds[0] || thumbnails[0]?._id || "";
  const defaultIdB =
    initialIds[1] || thumbnails[1]?._id || thumbnails[0]?._id || "";

  const [idA, setIdA] = useState(defaultIdA);
  const [idB, setIdB] = useState(defaultIdB);
  const [viewMode, setViewMode] = useState("side-by-side");
  const [ytDark, setYtDark] = useState(true);
  const [splitPercent, setSplitPercent] = useState(50);

  const itemA = thumbnails.find((t) => t._id === idA) || thumbnails[0] || null;
  const itemB = thumbnails.find((t) => t._id === idB) || thumbnails[1] || itemA;

  const surfaceBg = ytDark ? "#0f0f0f" : "#ffffff";
  const textColor = ytDark ? "#f1f1f1" : "#0f0f0f";
  const subColor = ytDark ? "#aaaaaa" : "#606060";
  const borderColor = ytDark ? "#2a2a2a" : "#e5e5e5";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="compare-modal-title"
      maxWidthClass="max-w-5xl"
      className="p-4 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
        <div>
          <h2 id="compare-modal-title" className="text-base font-semibold text-foreground">
            Compare Thumbnails (A / B)
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Compare contrast, framing, and small-scale readability side by side or with an interactive split slider.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close comparison"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Pickers & Controls */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="compare-select-a"
            className="mb-1 block text-xs font-medium text-foreground"
          >
            Thumbnail A
          </label>
          <select
            id="compare-select-a"
            value={itemA?._id || ""}
            onChange={(e) => setIdA(e.target.value)}
            className="h-9 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 text-xs text-foreground cursor-pointer"
          >
            {thumbnails.map((t) => (
              <option key={t._id} value={t._id}>
                {(t.originalPrompt || "Untitled").slice(0, 60)} ({t.style})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="compare-select-b"
            className="mb-1 block text-xs font-medium text-foreground"
          >
            Thumbnail B
          </label>
          <select
            id="compare-select-b"
            value={itemB?._id || ""}
            onChange={(e) => setIdB(e.target.value)}
            className="h-9 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 text-xs text-foreground cursor-pointer"
          >
            {thumbnails.map((t) => (
              <option key={t._id} value={t._id}>
                {(t.originalPrompt || "Untitled").slice(0, 60)} ({t.style})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => setViewMode("side-by-side")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
              viewMode === "side-by-side"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Columns2 size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Side by side</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("slider")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
              viewMode === "slider"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <SlidersHorizontal size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Split slider</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setYtDark((d) => !d)}
          className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-hover cursor-pointer"
        >
          {ytDark ? (
            <Sun size={13} aria-hidden="true" />
          ) : (
            <Moon size={13} aria-hidden="true" />
          )}
          <span>{ytDark ? "Switch to light surface" : "Switch to dark surface"}</span>
        </button>
      </div>

      {itemA && itemB && viewMode === "side-by-side" && (
        <div
          className="mt-4 grid grid-cols-1 gap-5 rounded-xl border p-4 sm:grid-cols-2 sm:p-5"
          style={{ backgroundColor: surfaceBg, borderColor }}
        >
          {[
            { label: "Concept A", item: itemA },
            { label: "Concept B", item: itemB },
          ].map(({ label, item }) => (
            <div key={label} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="neutral">{label}</Badge>
                <span className="text-xs tabular-nums" style={{ color: subColor }}>
                  {item.style} · {item.aspectRatio}
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border" style={{ borderColor }}>
                <img
                  src={item.imageUrl}
                  alt={`${label}: ${item.originalPrompt}`}
                  className="aspect-video w-full object-cover"
                />
              </div>
              <p className="line-clamp-2 text-xs font-semibold" style={{ color: textColor }}>
                {item.originalPrompt}
              </p>

              <div className="flex items-center gap-2.5 pt-1">
                <div className="h-14 w-[100px] shrink-0 overflow-hidden rounded-md border" style={{ borderColor }}>
                  <img
                    src={item.imageUrl}
                    alt={`${label} small preview`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="text-[11px]" style={{ color: subColor }}>
                  Small-scale mobile / Up Next view
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {itemA && itemB && viewMode === "slider" && (
        <div className="mt-4 space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-black select-none">
            <img
              src={itemB.imageUrl}
              alt={`Concept B: ${itemB.originalPrompt}`}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="absolute inset-y-0 left-0 overflow-hidden"
              style={{ width: `${splitPercent}%` }}
            >
              <img
                src={itemA.imageUrl}
                alt={`Concept A: ${itemA.originalPrompt}`}
                className="h-full max-w-none object-cover"
                style={{ width: `${(100 / Math.max(1, splitPercent)) * 100}%` }}
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-md"
              style={{ left: `${splitPercent}%` }}
            />
            <span className="absolute top-3 left-3 rounded bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">
              A · {itemA.style}
            </span>
            <span className="absolute top-3 right-3 rounded bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">
              B · {itemB.style}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">A</span>
            <input
              type="range"
              min="5"
              max="95"
              value={splitPercent}
              onChange={(e) => setSplitPercent(Number(e.target.value))}
              aria-label="Comparison split position"
              className="w-full accent-foreground cursor-pointer"
            />
            <span className="text-xs font-medium text-muted-foreground">B</span>
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Close comparison
        </Button>
      </div>
    </Dialog>
  );
};

export default ThumbnailCompareModal;
