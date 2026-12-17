import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, ImageIcon, Loader2, Maximize2, PenTool } from "lucide-react";
import toast from "react-hot-toast";
import { useThumbnail } from "../../context/thumbnailStore";
import { useAuth } from "../../context/authStore";
import ImageModal from "./ImageModal";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { ErrorState } from "../shared/States";
import { normalizeApiError } from "../../utils/errorNormalizer";

const RATIO_CLASS_MAP = {
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16] max-h-[420px] mx-auto",
  "1:1": "aspect-square max-h-[420px] mx-auto",
  "4:5": "aspect-[4/5] max-h-[420px] mx-auto",
  "3:2": "aspect-[3/2]",
};

const STAGE_META = {
  pending: {
    badge: "Queued…",
    title: "Preparing generation…",
    description: "Reserving credits and initializing your request.",
  },
  enhancing: {
    badge: "Enhancing…",
    title: "Enhancing prompt…",
    description: "Refining composition, lighting, and contrast details.",
  },
  generating: {
    badge: "Rendering…",
    title: "Generating image…",
    description: "Creating your high-resolution thumbnail artwork.",
  },
  uploading: {
    badge: "Saving…",
    title: "Saving thumbnail…",
    description: "Uploading image and syncing your gallery.",
  },
};

const PreviewPanel = () => {
  const {
    thumbnail,
    thumbnailLoading,
    generationStage,
    error,
    aspectRatio,
    prompt,
    generate,
    fetchHistory,
    setPrompt,
    setEditorTarget,
  } = useThumbnail();
  const navigate = useNavigate();
  const { user, checkAuth } = useAuth();

  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [syncingStatus, setSyncingStatus] = useState(false);
  const [failedUrl, setFailedUrl] = useState(null);

  const imgError = Boolean(thumbnail?.imageUrl && failedUrl === thumbnail.imageUrl);
  const activeRatio = thumbnail?.aspectRatio || aspectRatio || "16:9";
  const ratioClass = RATIO_CLASS_MAP[activeRatio] || "aspect-video";
  const activeStageMeta = STAGE_META[generationStage] || {
    badge: "Generating…",
    title: "Generating thumbnail…",
    description: "Enhancing prompt and rendering your image.",
  };

  const downloadImage = async () => {
    if (!thumbnail || downloading) return;

    try {
      setDownloading(true);
      const response = await fetch(thumbnail.imageUrl);
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const filename = `PNG-Studios-${(thumbnail.originalPrompt || "thumbnail")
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

  const handleCheckLatest = async () => {
    if (syncingStatus) return;
    try {
      setSyncingStatus(true);
      await Promise.allSettled([checkAuth(), fetchHistory()]);
      toast.success("Refreshed latest credits and history.");
    } finally {
      setSyncingStatus(false);
    }
  };

  const handleRetry = async () => {
    if (!prompt.trim() || thumbnailLoading) return;
    if (!user || user.credits < 3) {
      toast.error("You need at least 3 credits to generate a thumbnail.");
      return;
    }

    try {
      await generate();
      await checkAuth();
      setPrompt("");
      toast.success("Thumbnail generated successfully.");
    } catch (err) {
      const normalized = normalizeApiError(err);
      if (normalized.mayHaveCompletedOnServer) {
        await Promise.allSettled([checkAuth(), fetchHistory()]);
      }
    }
  };

  const canRetry = Boolean(
    error?.retryable &&
      !error?.mayHaveCompletedOnServer &&
      prompt.trim() &&
      user?.credits >= 3
  );

  return (
    <Card className="min-w-0 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Preview</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Generated output renders in full colour without cropping.
          </p>
        </div>

        <div aria-live="polite">
          {thumbnailLoading ? (
            <Badge variant="warning">{activeStageMeta.badge}</Badge>
          ) : error ? (
            <Badge variant="danger">Failed</Badge>
          ) : thumbnail ? (
            <Badge variant="success">Ready</Badge>
          ) : (
            <Badge variant="neutral">Idle</Badge>
          )}
        </div>
      </div>

      <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-dashed border-border bg-surface-subtle p-4 sm:min-h-[360px]">
        {thumbnailLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center gap-3 text-center"
          >
            <Loader2
              size={28}
              strokeWidth={1.75}
              className="animate-spin text-foreground"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                {activeStageMeta.title}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeStageMeta.description}
              </p>
            </div>
          </div>
        ) : error ? (
          <ErrorState
            title={error.title || "Generation failed"}
            description={error.message}
            actionHint={error.actionHint}
            requestId={error.requestId}
            onRetry={canRetry ? handleRetry : undefined}
            retryLabel="Retry generation"
            retryDisabled={thumbnailLoading}
            secondaryAction={
              error.mayHaveCompletedOnServer ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={syncingStatus}
                  onClick={handleCheckLatest}
                >
                  Check history &amp; credits
                </Button>
              ) : null
            }
            className="w-full max-w-md border-0 bg-transparent py-6"
          />
        ) : thumbnail ? (
          imgError ? (
            <ErrorState
              title="Image unavailable"
              description="The generated image could not be loaded. Try downloading or regenerating."
              className="w-full max-w-md border-0 bg-transparent py-6"
            />
          ) : (
            <div className={`w-full overflow-hidden rounded-lg border border-border bg-surface ${ratioClass}`}>
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Open full-size thumbnail preview"
                className="group relative block h-full w-full cursor-zoom-in focus-visible:outline-2"
              >
                <img
                  src={thumbnail.imageUrl}
                  alt={thumbnail.originalPrompt || "Generated thumbnail"}
                  onError={() => setFailedUrl(thumbnail.imageUrl)}
                  className="h-full w-full object-contain"
                />
              </button>
            </div>
          )
        ) : (
          <div className="flex max-w-xs flex-col items-center text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
              <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              No thumbnail generated yet
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Enter a prompt on the left and select Generate thumbnail to preview
              your image here.
            </p>
          </div>
        )}
      </div>

      {thumbnail && !thumbnailLoading && !error && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-subtle px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
              <Badge variant="neutral">{thumbnail.style}</Badge>
              <span className="tabular-nums">{thumbnail.aspectRatio}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!imgError && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditorTarget(thumbnail);
                      navigate("/workspace?section=editor");
                    }}
                  >
                    <PenTool size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Open in Editor</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setOpen(true)}
                  >
                    <Maximize2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Expand</span>
                  </Button>
                </>
              )}
              <Button
                variant="primary"
                size="sm"
                loading={downloading}
                onClick={downloadImage}
              >
                {!downloading && (
                  <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{downloading ? "Downloading…" : "Download"}</span>
              </Button>
            </div>
          </div>

          {thumbnail.enhancedPrompt && (
            <div className="rounded-lg border border-border bg-surface-subtle p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                Enhanced prompt
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {thumbnail.enhancedPrompt}
              </p>
            </div>
          )}
        </div>
      )}

      <ImageModal
        image={thumbnail}
        open={open}
        onClose={() => setOpen(false)}
      />
    </Card>
  );
};

export default PreviewPanel;
