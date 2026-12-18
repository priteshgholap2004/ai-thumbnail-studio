import { useState } from "react";
import { Check, Copy, Package, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import AssistantCard from "./AssistantCard";
import Button from "../../ui/Button";
import { AssistantSkeleton, EmptyState, ErrorState } from "../../shared/States";
import UpgradeFeatureGate from "../../shared/UpgradeFeatureGate";
import { useAuth } from "../../../context/authStore";
import { useCreator } from "../../../context/creatorStore";
import { useThumbnail } from "../../../context/thumbnailStore";
import { FEATURE_KEYS, hasFeature } from "../../../utils/entitlements";

const EMPTY_PROMPT_ERROR = "Please enter a video topic or prompt first.";

const ContentPackageGenerator = () => {
  const { user } = useAuth();
  const { prompt } = useThumbnail();
  const canUseFullPackage = hasFeature(
    user,
    FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT
  );
  const {
    contentPackage,
    packageLoading,
    packageError,
    clearToolError,
    getContentPackage,
  } = useCreator();

  const [validationError, setValidationError] = useState("");
  const [copiedAll, setCopiedAll] = useState(false);

  const visibleValidationError =
    prompt.trim() && validationError === EMPTY_PROMPT_ERROR
      ? ""
      : validationError;

  const handleGenerate = async () => {
    if (packageLoading) return;
    if (!prompt.trim()) {
      setValidationError(EMPTY_PROMPT_ERROR);
      return;
    }

    try {
      setValidationError("");
      clearToolError("package");
      await getContentPackage(prompt.trim());
      toast.success("Full content package generated.");
    } catch {
      // Inline ErrorState displays packageError
    }
  };

  const handleCopyAll = async () => {
    if (!contentPackage) return;
    const textBlock = [
      "TITLES:",
      ...(contentPackage.titles || []).map((t, i) => `${i + 1}. ${t}`),
      "",
      "THUMBNAIL TEXT SUGGESTIONS:",
      ...(contentPackage.thumbnailTextSuggestions || []).map((t) => `- ${t}`),
      "",
      "OPENING HOOKS:",
      ...(contentPackage.hooks || []).map((h, i) => `${i + 1}. ${h}`),
      "",
      "DESCRIPTION:",
      contentPackage.description || "",
      "",
      "SEO TAGS:",
      (contentPackage.tags || []).join(", "),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(textBlock);
      setCopiedAll(true);
      toast.success("Entire content package copied.");
      window.setTimeout(() => setCopiedAll(false), 1600);
    } catch {
      toast.error("Could not copy content package.");
    }
  };

  if (!canUseFullPackage) {
    return <UpgradeFeatureGate featureKey={FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT} />;
  }

  return (
    <AssistantCard
      icon={<Package size={17} strokeWidth={1.75} aria-hidden="true" />}
      title="Complete YouTube launch package"
      description="Generate titles, opening hooks, short thumbnail text ideas, SEO description, and tags in a single call."
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={handleGenerate}
          loading={packageLoading}
          disabled={packageLoading}
          className="w-full sm:w-auto"
        >
          {!packageLoading && (
            <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            {packageLoading ? "Generating package..." : "Generate full package"}
          </span>
        </Button>

        {contentPackage && !packageLoading && (
          <Button variant="secondary" size="sm" onClick={handleCopyAll}>
            {copiedAll ? (
              <Check size={14} strokeWidth={2} className="text-success" aria-hidden="true" />
            ) : (
              <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copiedAll ? "Copied all" : "Copy full package"}</span>
          </Button>
        )}
      </div>

      {visibleValidationError && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {visibleValidationError}
        </p>
      )}

      {packageLoading ? (
        <AssistantSkeleton rows={5} />
      ) : packageError ? (
        <ErrorState
          title={packageError.title}
          description={packageError.message}
          actionHint={packageError.actionHint}
          requestId={packageError.requestId}
          onRetry={
            packageError.retryable && prompt.trim() ? handleGenerate : undefined
          }
          className="mt-4 py-6"
        />
      ) : contentPackage ? (
        <div className="mt-5 space-y-4">
          {contentPackage.thumbnailTextSuggestions?.length > 0 && (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-foreground">
                Thumbnail overlay text suggestions
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {contentPackage.thumbnailTextSuggestions.map((phrase, i) => (
                  <span
                    key={`${i}-${phrase}`}
                    className="rounded-[var(--radius-sm)] border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground"
                  >
                    {phrase}
                  </span>
                ))}
              </div>
            </div>
          )}

          {contentPackage.hooks?.length > 0 && (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-foreground">
                Opening video hooks (first 15 seconds)
              </p>
              <ul className="mt-2 space-y-1.5">
                {contentPackage.hooks.map((hook, i) => (
                  <li
                    key={`${i}-${hook}`}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {i + 1}. {hook}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {contentPackage.titles?.length > 0 && (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-foreground">
                Title ideas
              </p>
              <ul className="mt-2 space-y-1">
                {contentPackage.titles.map((t, i) => (
                  <li key={`${i}-${t}`} className="text-sm text-foreground">
                    {i + 1}. {t}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {contentPackage.description && (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-foreground">
                Description
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                {contentPackage.description}
              </p>
            </div>
          )}

          {contentPackage.tags?.length > 0 && (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-foreground">SEO tags</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {contentPackage.tags.map((tag, i) => (
                  <span
                    key={`${i}-${tag}`}
                    className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          icon={Package}
          title="No launch package generated yet"
          description="Generate titles, hooks, thumbnail overlay phrases, description, and SEO tags together from your video topic."
          className="mt-5 py-8"
        />
      )}
    </AssistantCard>
  );
};

export default ContentPackageGenerator;
