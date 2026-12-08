import { useEffect, useState } from "react";
import { Sparkles, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useThumbnail } from "../../context/thumbnailStore";
import { useAuth } from "../../context/authStore";
import TemplatesBar from "./TemplatesBar";
import Card from "../ui/Card";
import Button from "../ui/Button";
import { Textarea } from "../ui/Input";
import { normalizeApiError } from "../../utils/errorNormalizer";

const STYLES = [
  "Modern Creator",
  "Cinematic",
  "MrBeast Style",
  "Gaming",
  "Tech & Coding",
  "Finance",
  "Business",
  "Documentary",
  "Podcast",
  "Luxury",
  "Minimal",
  "Dark Theme",
  "Neon",
  "Anime",
  "Realistic",
];

const ASPECT_RATIOS = [
  { value: "16:9", label: "16:9 — YouTube Thumbnail" },
  { value: "9:16", label: "9:16 — Shorts / Reels" },
  { value: "1:1", label: "1:1 — Square Post" },
  { value: "4:5", label: "4:5 — Portrait Post" },
  { value: "3:2", label: "3:2 — Blog Image" },
];

const CREDIT_COST = 3;

const PromptForm = () => {
  const {
    generate,
    fetchHistory,
    clearError,
    thumbnailLoading,
    prompt,
    setPrompt,
    style,
    setStyle,
    aspectRatio,
    setAspectRatio,
    editingThumbnail,
    setEditingThumbnail,
  } = useThumbnail();

  const { user, checkAuth } = useAuth();
  const [promptError, setPromptError] = useState("");
  const hasEnoughCredits = Boolean(user && user.credits >= CREDIT_COST);

  useEffect(() => {
    if (!editingThumbnail) return;
    setPrompt(editingThumbnail.originalPrompt || "");
    setStyle(editingThumbnail.style || "Modern Creator");
    setAspectRatio(editingThumbnail.aspectRatio || "16:9");
  }, [editingThumbnail, setPrompt, setStyle, setAspectRatio]);

  const handlePromptChange = (e) => {
    const value = e.target.value;
    setPrompt(value);
    if (value.trim() && promptError) {
      setPromptError("");
    }
    clearError();
  };

  const handleGenerate = async (e) => {
    e.preventDefault();

    if (thumbnailLoading) return;

    if (!prompt.trim()) {
      setPromptError("Please enter a prompt describing your thumbnail.");
      return;
    }

    if (prompt.trim().length > 1000) {
      setPromptError("Prompt must be 1000 characters or fewer.");
      return;
    }

    if (!hasEnoughCredits) {
      return;
    }

    try {
      setPromptError("");
      await generate();
      await checkAuth();
      setPrompt("");
      toast.success("Thumbnail generated successfully.");
    } catch (error) {
      const normalized = normalizeApiError(error);
      // Sync credits/history if timeout or network drop may have completed server-side
      if (normalized.mayHaveCompletedOnServer) {
        await Promise.allSettled([checkAuth(), fetchHistory()]);
      }
      // Inline error is rendered in PreviewPanel (no duplicate toast)
    }
  };

  return (
    <Card className="min-w-0 p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Configuration
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Describe your scene, choose a style, and select an aspect ratio.
          </p>
        </div>

        {editingThumbnail && (
          <button
            type="button"
            onClick={() => setEditingThumbnail(null)}
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline cursor-pointer"
          >
            Clear edit
          </button>
        )}
      </div>

      <form onSubmit={handleGenerate} noValidate className="space-y-4">
        <TemplatesBar
          onSelect={(value) => {
            setPrompt(value);
            setPromptError("");
            clearError();
          }}
        />

        <Textarea
          id="thumbnail-prompt"
          rows={5}
          maxLength={1000}
          value={prompt}
          onChange={handlePromptChange}
          error={promptError}
          label="Prompt"
          labelRight={
            <span className="text-xs tabular-nums text-subtle-foreground">
              {prompt.length} / 1000
            </span>
          }
          placeholder="Example: Developer at dual-monitor desk reacting to a live production deploy, crisp studio lighting"
          helper="More specific subject, lighting, and composition details produce stronger results."
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="thumbnail-style"
              className="mb-1.5 block text-[13px] font-medium text-foreground"
            >
              Style
            </label>
            <select
              id="thumbnail-style"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-foreground"
            >
              {STYLES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="thumbnail-ratio"
              className="mb-1.5 block text-[13px] font-medium text-foreground"
            >
              Aspect ratio
            </label>
            <select
              id="thumbnail-ratio"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-foreground"
            >
              {ASPECT_RATIOS.map((ratio) => (
                <option key={ratio.value} value={ratio.value}>
                  {ratio.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!hasEnoughCredits && user && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[var(--radius-md)] border border-warning/30 bg-warning-bg px-3 py-2.5 text-xs text-warning"
          >
            <AlertCircle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              You have {user.credits} credits remaining. Each thumbnail generation requires {CREDIT_COST} credits.
            </span>
          </div>
        )}

        <div className="pt-1">
          <Button
            type="submit"
            loading={thumbnailLoading}
            disabled={!hasEnoughCredits}
            className="w-full"
          >
            {!thumbnailLoading && (
              <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {thumbnailLoading
                ? "Generating thumbnail…"
                : !hasEnoughCredits
                ? "Not enough credits"
                : "Generate thumbnail"}
            </span>
          </Button>

          <p className="mt-2 text-center text-xs tabular-nums text-subtle-foreground">
            Uses {CREDIT_COST} credits per generation
          </p>
        </div>
      </form>
    </Card>
  );
};

export default PromptForm;
