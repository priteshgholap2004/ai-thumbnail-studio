import { useEffect, useState } from "react";
import { Eraser, Sparkles, X } from "lucide-react";
import Dialog from "../../ui/Dialog";
import Button from "../../ui/Button";
import {
  hexToRgb,
  removeBackgroundFromUrl,
} from "../../../utils/backgroundRemover";

const BackgroundRemoverDialog = ({ open, onClose, sourceUrl, onApply }) => {
  const [mode, setMode] = useState("auto");
  const [tolerance, setTolerance] = useState(40);
  const [feather, setFeather] = useState(1);
  const [targetHex, setTargetHex] = useState("#ffffff");
  const [previewUrl, setPreviewUrl] = useState("");
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open || !sourceUrl) return undefined;
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      try {
        setProcessing(true);
        setErrorMsg("");
        const result = await removeBackgroundFromUrl(sourceUrl, {
          mode,
          tolerance,
          feather,
          targetRgb: mode === "chroma" ? hexToRgb(targetHex) : null,
        });
        if (!cancelled) {
          setPreviewUrl(result.dataUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err?.message ||
              "Could not process this image due to cross-origin restrictions."
          );
        }
      } finally {
        if (!cancelled) {
          setProcessing(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, sourceUrl, mode, tolerance, feather, targetHex]);

  const handleConfirm = () => {
    if (!previewUrl || processing) return;
    onApply(previewUrl);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="bg-remover-title"
      maxWidthClass="max-w-2xl"
      className="p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-subtle text-foreground">
            <Eraser size={16} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2 id="bg-remover-title" className="text-base font-semibold text-foreground">
              Background Remover
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Remove solid or edge-connected backgrounds locally in your browser.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close background remover"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={mode === "auto" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setMode("auto")}
          >
            Auto corner detection
          </Button>
          <Button
            variant={mode === "chroma" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setMode("chroma")}
          >
            Chroma color key
          </Button>

          {mode === "chroma" && (
            <div className="ml-auto flex items-center gap-2">
              <label
                htmlFor="bg-chroma-color"
                className="text-xs font-medium text-foreground"
              >
                Target color
              </label>
              <input
                id="bg-chroma-color"
                type="color"
                value={targetHex}
                onChange={(e) => setTargetHex(e.target.value)}
                className="h-8 w-10 rounded border border-control-border bg-surface p-0.5 cursor-pointer"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label
                htmlFor="bg-tolerance"
                className="font-medium text-foreground"
              >
                Color sensitivity
              </label>
              <span className="tabular-nums text-muted-foreground">
                {tolerance}
              </span>
            </div>
            <input
              id="bg-tolerance"
              type="range"
              min="8"
              max="90"
              step="2"
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
              className="w-full accent-foreground cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2">
            <span className="text-xs font-medium text-foreground">
              Edge softening
            </span>
            <button
              type="button"
              onClick={() => setFeather((f) => (f > 0 ? 0 : 1))}
              className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                feather > 0
                  ? "border-foreground bg-primary text-primary-foreground"
                  : "border-border bg-surface text-muted-foreground"
              }`}
            >
              {feather > 0 ? "On" : "Off"}
            </button>
          </div>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-danger/25 bg-danger-bg px-4 py-6 text-center text-xs text-danger"
          >
            {errorMsg}
          </div>
        ) : (
          <div
            className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-lg border border-border p-3"
            style={{
              backgroundImage:
                "linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)",
              backgroundSize: "16px 16px",
              backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
              backgroundColor: "#18181b",
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Background removal cutout preview"
                className="max-h-[300px] w-auto object-contain"
              />
            ) : (
              <span className="text-xs text-white/75">
                Processing preview...
              </span>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!previewUrl || processing || Boolean(errorMsg)}
            loading={processing}
          >
            {!processing && (
              <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>Apply transparent cutout</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

export default BackgroundRemoverDialog;
