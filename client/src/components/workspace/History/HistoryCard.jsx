import { useState } from "react";
import { Download, Trash2, Pencil, RotateCw, ImageOff } from "lucide-react";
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
  onPreview,
  onDownload,
  onDelete,
  onEdit,
  onRegenerate,
}) => {
  const [imgError, setImgError] = useState(false);
  const createdLabel = formatDate(item.createdAt);

  return (
    <Card className="flex flex-col overflow-hidden">
      <button
        type="button"
        onClick={() => onPreview(item)}
        aria-label={`Preview thumbnail: ${item.originalPrompt}`}
        className="block w-full overflow-hidden border-b border-border bg-surface-subtle cursor-zoom-in"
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
            className="inline-flex h-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
          >
            <Pencil size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onRegenerate(item)}
            disabled={regenerating}
            aria-label="Regenerate thumbnail"
            title="Regenerate (3 credits)"
            className="inline-flex h-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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
            className="inline-flex h-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
          >
            <Download size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(item)}
            aria-label="Delete thumbnail"
            title="Delete"
            className="inline-flex h-9 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-danger transition-colors hover:border-danger/30 hover:bg-danger-bg cursor-pointer"
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
};

export default HistoryCard;
