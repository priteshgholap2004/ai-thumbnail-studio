import { useState } from "react";
import { Sparkles, Copy, Check } from "lucide-react";
import toast from "react-hot-toast";
import AssistantCard from "./AssistantCard";
import Button from "../../ui/Button";
import { useCreator } from "../../../context/creatorStore";
import { useThumbnail } from "../../../context/thumbnailStore";

const EMPTY_PROMPT_ERROR = "Please enter a video topic or prompt first.";

const TitleGenerator = () => {
  const { titles, titlesLoading, getTitles } = useCreator();
  const { prompt } = useThumbnail();
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [localError, setLocalError] = useState("");

  const visibleError =
    prompt.trim() && localError === EMPTY_PROMPT_ERROR ? "" : localError;

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setLocalError(EMPTY_PROMPT_ERROR);
      toast.error(EMPTY_PROMPT_ERROR);
      return;
    }

    try {
      setLocalError("");
      await getTitles(prompt);
      toast.success("Titles generated.");
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to generate titles.";
      setLocalError(msg);
      toast.error(msg);
    }
  };

  const copyTitle = async (title, index) => {
    try {
      await navigator.clipboard.writeText(title);
      setCopiedIndex(index);
      toast.success("Title copied.");
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  return (
    <AssistantCard
      icon={<Sparkles size={17} strokeWidth={1.75} aria-hidden="true" />}
      title="Video titles"
      description="Generate title options tailored to your topic."
    >
      <Button
        onClick={handleGenerate}
        loading={titlesLoading}
        disabled={titlesLoading}
        className="w-full sm:w-auto"
      >
        {!titlesLoading && <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />}
        <span>{titlesLoading ? "Generating titles..." : "Generate titles"}</span>
      </Button>

      {visibleError && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {visibleError}
        </p>
      )}

      {titles.length > 0 && (
        <div className="mt-5 space-y-2">
          {titles.map((title, index) => (
            <div
              key={`${index}-${title}`}
              className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3.5 py-2.5"
            >
              <p className="min-w-0 flex-1 text-sm text-foreground break-words">
                {title}
              </p>

              <button
                type="button"
                onClick={() => copyTitle(title, index)}
                aria-label={`Copy title: ${title}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
              >
                {copiedIndex === index ? (
                  <Check size={14} strokeWidth={2} className="text-success" aria-hidden="true" />
                ) : (
                  <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </AssistantCard>
  );
};

export default TitleGenerator;
