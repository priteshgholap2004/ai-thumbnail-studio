import { useState } from "react";
import { FileText, Copy, Check } from "lucide-react";
import toast from "react-hot-toast";
import AssistantCard from "./AssistantCard";
import Button from "../../ui/Button";
import { AssistantSkeleton, EmptyState, ErrorState } from "../../shared/States";
import { useCreator } from "../../../context/creatorStore";
import { useThumbnail } from "../../../context/thumbnailStore";

const EMPTY_PROMPT_ERROR = "Please enter a video topic or prompt first.";

const DescriptionGenerator = () => {
  const {
    description,
    descriptionLoading,
    descriptionError,
    clearToolError,
    getDescription,
  } = useCreator();
  const { prompt } = useThumbnail();
  const [copied, setCopied] = useState(false);
  const [validationError, setValidationError] = useState("");

  const visibleValidationError =
    prompt.trim() && validationError === EMPTY_PROMPT_ERROR
      ? ""
      : validationError;

  const handleGenerate = async () => {
    if (descriptionLoading) return;

    if (!prompt.trim()) {
      setValidationError(EMPTY_PROMPT_ERROR);
      return;
    }

    try {
      setValidationError("");
      clearToolError("description");
      await getDescription(prompt.trim());
      toast.success("Description generated.");
    } catch {
      // Normalized error rendered inline via descriptionError
    }
  };

  const copyDescription = async () => {
    try {
      await navigator.clipboard.writeText(description);
      setCopied(true);
      toast.success("Description copied.");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  return (
    <AssistantCard
      icon={<FileText size={17} strokeWidth={1.75} aria-hidden="true" />}
      title="Video description"
      description="Generate a structured, SEO-friendly YouTube description."
    >
      <Button
        onClick={handleGenerate}
        loading={descriptionLoading}
        disabled={descriptionLoading}
        className="w-full sm:w-auto"
      >
        {!descriptionLoading && (
          <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>
          {descriptionLoading
            ? "Generating description..."
            : "Generate description"}
        </span>
      </Button>

      {visibleValidationError && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {visibleValidationError}
        </p>
      )}

      {descriptionLoading ? (
        <AssistantSkeleton rows={3} />
      ) : descriptionError ? (
        <ErrorState
          title={descriptionError.title}
          description={descriptionError.message}
          actionHint={descriptionError.actionHint}
          requestId={descriptionError.requestId}
          onRetry={
            descriptionError.retryable && prompt.trim()
              ? handleGenerate
              : undefined
          }
          className="mt-4 py-6"
        />
      ) : description ? (
        <div className="mt-5 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground break-words">
            {description}
          </p>

          <div className="mt-4 flex justify-end">
            <Button variant="secondary" size="sm" onClick={copyDescription}>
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
              <span>{copied ? "Copied" : "Copy description"}</span>
            </Button>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title="No description generated yet"
          description="Describe your video above and generate a structured YouTube description ready to copy."
          className="mt-5 py-8"
        />
      )}
    </AssistantCard>
  );
};

export default DescriptionGenerator;
