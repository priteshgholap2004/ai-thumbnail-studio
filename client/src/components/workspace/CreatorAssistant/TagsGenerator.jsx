import { useState } from "react";
import { Hash, Copy, Check } from "lucide-react";
import toast from "react-hot-toast";
import AssistantCard from "./AssistantCard";
import Button from "../../ui/Button";
import { AssistantSkeleton, EmptyState, ErrorState } from "../../shared/States";
import { useThumbnail } from "../../../context/thumbnailStore";
import { useCreator } from "../../../context/creatorStore";

const EMPTY_PROMPT_ERROR = "Please enter a video topic or prompt first.";

const TagsGenerator = () => {
  const { prompt } = useThumbnail();
  const { tags, tagsLoading, tagsError, clearToolError, getTags } = useCreator();
  const [copied, setCopied] = useState(false);
  const [validationError, setValidationError] = useState("");

  const visibleValidationError =
    prompt.trim() && validationError === EMPTY_PROMPT_ERROR
      ? ""
      : validationError;

  const handleGenerate = async () => {
    if (tagsLoading) return;

    if (!prompt.trim()) {
      setValidationError(EMPTY_PROMPT_ERROR);
      return;
    }

    try {
      setValidationError("");
      clearToolError("tags");
      await getTags(prompt.trim());
      toast.success("Tags generated.");
    } catch {
      // Normalized error rendered inline via tagsError
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tags.join(", "));
      setCopied(true);
      toast.success("Tags copied.");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  return (
    <AssistantCard
      icon={<Hash size={17} strokeWidth={1.75} aria-hidden="true" />}
      title="SEO tags"
      description="Generate discoverability tags for YouTube Studio."
    >
      <Button
        onClick={handleGenerate}
        loading={tagsLoading}
        disabled={tagsLoading}
        className="w-full sm:w-auto"
      >
        {!tagsLoading && <Hash size={16} strokeWidth={1.75} aria-hidden="true" />}
        <span>{tagsLoading ? "Generating tags..." : "Generate tags"}</span>
      </Button>

      {visibleValidationError && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {visibleValidationError}
        </p>
      )}

      {tagsLoading ? (
        <AssistantSkeleton rows={2} />
      ) : tagsError ? (
        <ErrorState
          title={tagsError.title}
          description={tagsError.message}
          actionHint={tagsError.actionHint}
          requestId={tagsError.requestId}
          onRetry={
            tagsError.retryable && prompt.trim() ? handleGenerate : undefined
          }
          className="mt-4 py-6"
        />
      ) : tags.length > 0 ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag, index) => (
              <span
                key={`${index}-${tag}`}
                className="rounded-full border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-foreground"
              >
                {tag}
              </span>
            ))}
          </div>

          <Button variant="secondary" size="sm" onClick={handleCopy}>
            {copied ? (
              <Check
                size={14}
                strokeWidth={2}
                className="text-success"
                aria-hidden="true"
              />
            ) : (
              <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy all tags"}</span>
          </Button>
        </div>
      ) : (
        <EmptyState
          icon={Hash}
          title="No SEO tags generated yet"
          description="Generate comma-ready YouTube tags aligned with your thumbnail topic."
          className="mt-5 py-8"
        />
      )}
    </AssistantCard>
  );
};

export default TagsGenerator;
