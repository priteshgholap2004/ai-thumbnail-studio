import { useState } from "react";
import { Download, Trash2, Pencil, RotateCw, ImageOff, Star, Check } from "lucide-react";
import Card from "../../ui/Card";
import Badge from "../../ui/Badge";

const formatDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const HistoryCard = ({
  item,
  regenerating = false,
  selectable = false,
  selected = false,
  onToggleSelect,
  onToggleFavorite,
  onPreview,
  onDownload,
  onDelete,
  onEdit,
  onRegenerate,
}) => {
  const [imgError, setImgError] = useState(false);
  const createdLabel = formatDate(item.createdAt);

  return (
    <Card
      className={`relative flex flex-col overflow-hidden transition-colors ${
        selected ? "ring-2 ring-foreground" : ""
      }`}
    >
      <div className="relative">
        <button
          type="button"
          onClick={() =>
            selectable && onToggleSelect ? onToggleSelect(item._id) : onPreview(item)
          }
          aria-label={
            selectable
              ? `${selected ? "Deselect" : "Select"} thumbnail: ${item.originalPrompt}`
              : `Preview thumbnail: ${item.originalPrompt}`
          }
          className={`block w-full overflow-hidden border-b border-border bg-surface-subtle ${
            selectable ? "cursor-pointer" : "cursor-zoom-in"
          }`}
        >
        {imgError ? (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ImageOff size={20} strokeWidth={1.75} aria-hidden="true" />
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
            onError={() => setImgError(true)}
            className="aspect-video w-full object-cover"
          />
        )}
        </button>

        {selectable ? (
          <button
            type="button"
            onClick={() => onToggleSelect?.(item._id)}
            aria-label={selected ? "Deselect thumbnail" : "Select thumbnail"}
            aria-pressed={selected}
            className={`absolute top-2.5 left-2.5 flex h-7 w-7 items-center justify-center rounded-md border shadow-xs cursor-pointer ${
              selected
                ? "border-foreground bg-primary text-primary-foreground"
                : "border-white/40 bg-black/60 text-white hover:bg-black/80"
            }`}
          >
            {selected && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
          </button>
        ) : (
          onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(item)}
              aria-label={
                item.isFavorite ? "Remove from favorites" : "Add to favorites"
              }
              aria-pressed={Boolean(item.isFavorite)}
              title={item.isFavorite ? "Favorited" : "Favorite"}
              className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                item.isFavorite
                  ? "border-amber-400/60 bg-black/75 text-amber-300"
                  : "border-white/25 bg-black/55 text-white/80 hover:bg-black/75 hover:text-white"
              }`}
            >
              <Star
                size={14}
                strokeWidth={1.75}
                fill={item.isFavorite ? "currentColor" : "none"}
                aria-hidden="true"
              />
            </button>
          )
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3
            title={item.originalPrompt}
            className="line-clamp-2 text-sm font-medium leading-snug text-foreground"
          >
            {item.originalPrompt}
          </h3>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <Badge variant="neutral">{item.style}</Badge>
            <div className="flex items-center gap-2 text-xs text-subtle-foreground tabular-nums">
              <span>{item.aspectRatio}</span>
              {createdLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{createdLabel}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1.5 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label="Edit prompt in generator"
            title="Edit prompt"
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground sm:h-9 cursor-pointer"
          >
            <Pencil size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onRegenerate(item)}
            disabled={regenerating}
            aria-label="Regenerate thumbnail"
            title="Regenerate (3 credits)"
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed sm:h-9 cursor-pointer"
          >
            <RotateCw
              size={15}
              strokeWidth={1.75}
              className={regenerating ? "animate-spin" : ""}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onDownload(item)}
            aria-label="Download thumbnail"
            title="Download"
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground sm:h-9 cursor-pointer"
          >
            <Download size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(item)}
            aria-label="Delete thumbnail"
            title="Delete"
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-danger transition-colors hover:border-danger/30 hover:bg-danger-bg sm:h-9 cursor-pointer"
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
};

export default HistoryCard;
