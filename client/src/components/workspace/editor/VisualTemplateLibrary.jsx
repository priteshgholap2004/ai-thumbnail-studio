import { useState } from "react";
import { Layers, Lock, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  EDITOR_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from "../../../constants/editorTemplates";
import Button from "../../ui/Button";
import Badge from "../../ui/Badge";
import { useAuth } from "../../../context/authStore";
import { FEATURE_KEYS, hasFeature } from "../../../utils/entitlements";

const VisualTemplateLibrary = ({ onApplyTemplate, hasBackgroundImage }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canUsePremiumTemplates = hasFeature(
    user,
    FEATURE_KEYS.PREMIUM_TEMPLATES
  );
  const [category, setCategory] = useState("All");

  const filtered =
    category === "All"
      ? EDITOR_TEMPLATES
      : EDITOR_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Filter visual templates by category"
        className="flex flex-wrap gap-1.5"
      >
        {TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={active}
              className={`min-h-[30px] rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "border-foreground bg-primary text-primary-foreground"
                  : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {filtered.map((template) => {
          const isPremium = template.tier === "premium";
          const locked = isPremium && !canUsePremiumTemplates;
          return (
          <div
            key={template.id}
            className="overflow-hidden rounded-lg border border-border bg-surface"
          >
            {/* Visual Thumbnail Layout Schematic Preview */}
            <div
              className="relative aspect-video w-full overflow-hidden border-b border-border p-3 flex flex-col justify-between select-none"
              style={{ backgroundColor: template.backgroundColor }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-block rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase"
                  style={{
                    backgroundColor: template.previewAccent,
                    color: "#09090b",
                  }}
                >
                  {template.category}
                </span>
                <span className="text-[10px] font-medium text-white/60 tabular-nums">
                  {template.aspectRatio}
                </span>
              </div>

              <div className="space-y-1">
                {template.layers
                  .filter((l) => l.type === "text")
                  .slice(0, 2)
                  .map((textLayer, idx) => (
                    <p
                      key={idx}
                      className={`truncate font-bold leading-tight text-white ${
                        idx === 0 ? "text-xs opacity-85" : "text-sm"
                      }`}
                    >
                      {String(textLayer.text).replace(/\n/g, " ")}
                    </p>
                  ))}
              </div>
            </div>

            <div className="p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="truncate text-xs font-semibold text-foreground">
                    {template.name}
                  </h4>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    {template.description}
                  </p>
                </div>
                <Badge variant={isPremium ? "info" : "neutral"} className="shrink-0">
                  {isPremium ? "Creator" : `${template.layers.length} layers`}
                </Badge>
              </div>

              {locked ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/checkout?plan=creator")}
                  className="w-full text-xs"
                >
                  <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Unlock with Creator</span>
                </Button>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {hasBackgroundImage && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        onApplyTemplate(template, { preserveBackground: true })
                      }
                      className="flex-1 text-xs"
                    >
                      <Layers size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Overlay</span>
                    </Button>
                  )}
                  <Button
                    variant={hasBackgroundImage ? "ghost" : "secondary"}
                    size="sm"
                    onClick={() =>
                      onApplyTemplate(template, { preserveBackground: false })
                    }
                    className="flex-1 text-xs"
                  >
                    <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>{hasBackgroundImage ? "Replace all" : "Apply template"}</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
};

export default VisualTemplateLibrary;
