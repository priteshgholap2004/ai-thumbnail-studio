import { useState } from "react";
import { FileText, Copy, Check } from "lucide-react";
import toast from "react-hot-toast";
import AssistantCard from "./AssistantCard";
import Button from "../../ui/Button";
import { useCreator } from "../../../context/creatorStore";
import { useThumbnail } from "../../../context/thumbnailStore";

const EMPTY_PROMPT_ERROR = "Please enter a video topic or prompt first.";

const DescriptionGenerator = () => {
  const { description, descriptionLoading, getDescription } = useCreator();
  const { prompt } = useThumbnail();
  const [copied, setCopied] = useState(false);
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
      await getDescription(prompt);
      toast.success("Description generated.");
    } catch (err) {
      const msg =
        err.response?.data?.message || "Failed to generate description.";
      setLocalError(msg);
      toast.error(msg);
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
        {!descriptionLoading && <FileText size={16} strokeWidth={1.75} aria-hidden="true" />}
        <span>
          {descriptionLoading
            ? "Generating description..."
            : "Generate description"}
        </span>
      </Button>

      {visibleError && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {visibleError}
        </p>
      )}

      {description && (
        <div className="mt-5 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground break-words">
            {description}
          </p>

          <div className="mt-4 flex justify-end">
            <Button variant="secondary" size="sm" onClick={copyDescription}>
              {copied ? (
                <Check size={14} strokeWidth={2} className="text-success" aria-hidden="true" />
              ) : (
                <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? "Copied" : "Copy description"}</span>
            </Button>
          </div>
        </div>
      )}
    </AssistantCard>
  );
};

export default DescriptionGenerator;
