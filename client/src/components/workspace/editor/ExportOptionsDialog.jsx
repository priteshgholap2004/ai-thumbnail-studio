import { useState } from "react";
import { Download, X } from "lucide-react";
import Dialog from "../../ui/Dialog";
import Button from "../../ui/Button";

const FORMATS = [
  { id: "png", label: "PNG (Lossless)" },
  { id: "jpeg", label: "JPEG (YouTube < 2MB friendly)" },
  { id: "webp", label: "WebP (Modern web)" },
];

const SCALES = [
  { value: 1, label: "1× Standard" },
  { value: 1.5, label: "1.5× High-res" },
  { value: 2, label: "2× Ultra HD" },
];

const ExportOptionsDialog = ({
  open,
  onClose,
  dimensions,
  defaultFilename = "png-studios-thumbnail",
  onExport,
}) => {
  const [format, setFormat] = useState("png");
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(0.92);
  const [filename, setFilename] = useState(defaultFilename);
  const [exporting, setExporting] = useState(false);

  const outWidth = Math.round((dimensions?.width || 1280) * scale);
  const outHeight = Math.round((dimensions?.height || 720) * scale);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (exporting) return;
    try {
      setExporting(true);
      await onExport({
        format,
        scale,
        quality: format === "png" ? 1 : quality,
        filename: filename.trim() || "png-studios-thumbnail",
      });
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="export-dialog-title"
      maxWidthClass="max-w-md"
      className="p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
        <div>
          <h2 id="export-dialog-title" className="text-base font-semibold text-foreground">
            Export thumbnail
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            Output dimensions: {outWidth} × {outHeight} px
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close export options"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleConfirm} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="export-filename"
            className="mb-1.5 block text-[13px] font-medium text-foreground"
          >
            File name
          </label>
          <input
            id="export-filename"
            type="text"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            maxLength={80}
            className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-foreground">
            Format
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormat(f.id)}
                aria-pressed={format === f.id}
                className={`flex items-center justify-between rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                  format === f.id
                    ? "border-foreground bg-surface-selected text-foreground"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <span>{f.label}</span>
                <span className="uppercase">{f.id}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-foreground">
            Resolution multiplier
          </span>
          <div className="grid grid-cols-3 gap-2">
            {SCALES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setScale(s.value)}
                aria-pressed={scale === s.value}
                className={`rounded-[var(--radius-md)] border px-2.5 py-2 text-xs font-medium tabular-nums cursor-pointer ${
                  scale === s.value
                    ? "border-foreground bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {format !== "png" && (
          <div>
            <div className="mb-1 flex items-center justify-between text-[13px]">
              <label htmlFor="export-quality" className="font-medium text-foreground">
                Compression quality
              </label>
              <span className="text-xs tabular-nums text-muted-foreground">
                {Math.round(quality * 100)}%
              </span>
            </div>
            <input
              id="export-quality"
              type="range"
              min="0.6"
              max="1"
              step="0.02"
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full accent-foreground cursor-pointer"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={exporting}>
            {!exporting && <Download size={15} strokeWidth={1.75} aria-hidden="true" />}
            <span>{exporting ? "Exporting..." : `Download .${format}`}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

export default ExportOptionsDialog;
