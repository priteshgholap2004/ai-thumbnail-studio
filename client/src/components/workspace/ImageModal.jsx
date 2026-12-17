import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Download, ImageOff, PenTool } from "lucide-react";
import toast from "react-hot-toast";
import Dialog from "../ui/Dialog";
import Button from "../ui/Button";
import Badge from "../ui/Badge";
import { useThumbnail } from "../../context/thumbnailStore";

const ImageModal = ({ image, open, onClose }) => {
  const navigate = useNavigate();
  const { setEditorTarget } = useThumbnail();
  const [downloading, setDownloading] = useState(false);
  const [failedUrl, setFailedUrl] = useState(null);

  const imgError = Boolean(image?.imageUrl && failedUrl === image.imageUrl);

  const downloadImage = async () => {
    if (!image || downloading) return;
    try {
      setDownloading(true);
      const response = await fetch(image.imageUrl);
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const filename = `PNG-Studios-${(image.originalPrompt || "thumbnail")
        .split(" ")
        .slice(0, 5)
        .join("-")}.jpg`;

      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not download thumbnail image.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      open={Boolean(open && image)}
      onClose={onClose}
      titleId="image-modal-title"
      maxWidthClass="max-w-4xl"
      className="p-4 sm:p-5"
    >
      {image && (
        <div>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="image-modal-title"
                className="truncate text-sm font-semibold text-foreground"
              >
                {image.originalPrompt || "Thumbnail Preview"}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {image.style && <Badge variant="neutral">{image.style}</Badge>}
                {image.aspectRatio && (
                  <span className="tabular-nums">{image.aspectRatio}</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-surface-subtle p-2">
            {imgError ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <ImageOff size={24} strokeWidth={1.75} aria-hidden="true" />
                <p>Image could not be loaded.</p>
              </div>
            ) : (
              <img
                src={image.imageUrl}
                alt={image.originalPrompt || "Generated thumbnail"}
                onError={() => setFailedUrl(image.imageUrl)}
                className="max-h-[68vh] w-full rounded object-contain"
              />
            )}
          </div>

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {!imgError && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditorTarget(image);
                  onClose();
                  navigate("/workspace?section=editor");
                }}
              >
                <PenTool size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Edit in Studio</span>
              </Button>
            )}
            <Button
              variant="primary"
              loading={downloading}
              onClick={downloadImage}
            >
              {!downloading && (
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{downloading ? "Downloading…" : "Download image"}</span>
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
};

export default ImageModal;
