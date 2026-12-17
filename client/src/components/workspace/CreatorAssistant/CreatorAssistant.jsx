import { useState } from "react";
import TitleGenerator from "./TitleGenerator";
import DescriptionGenerator from "./DescriptionGenerator";
import TagsGenerator from "./TagsGenerator";
import ContentPackageGenerator from "./ContentPackageGenerator";
import PublishingChecklist from "./PublishingChecklist";
import Card from "../../ui/Card";
import { Textarea } from "../../ui/Input";
import { useThumbnail } from "../../../context/thumbnailStore";
import { useCreator } from "../../../context/creatorStore";

const TABS = [
  { id: "package", label: "Full Package" },
  { id: "titles", label: "Titles" },
  { id: "description", label: "Description" },
  { id: "tags", label: "SEO Tags" },
];

const CreatorAssistant = () => {
  const [activeTab, setActiveTab] = useState("titles");
  const { prompt, setPrompt } = useThumbnail();
  const { titles, description, tags, contentPackage } = useCreator();

  const readyMap = {
    package: Boolean(contentPackage),
    titles: titles.length > 0,
    description: description.length > 0,
    tags: tags.length > 0,
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <Textarea
          label="Video topic or prompt"
          labelRight={
            <span className="text-xs tabular-nums text-subtle-foreground">
              {prompt.length} / 1000
            </span>
          }
          rows={3}
          maxLength={1000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your video topic (synced with the AI Thumbnail prompt)..."
          helper="All Creator Assistant tools use this topic to generate titles, descriptions, and tags."
          className="min-h-[88px]"
        />
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <div
            role="tablist"
            aria-label="Creator Assistant tools"
            className="inline-flex flex-wrap gap-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-1"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-8 items-center gap-2 rounded-[6px] px-3 text-[13px] font-medium transition-colors duration-[var(--duration-fast)] cursor-pointer ${
                    selected
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>{tab.label}</span>
                  {readyMap[tab.id] && (
                    <span
                      aria-label="Generated"
                      className="h-1.5 w-1.5 rounded-full bg-success"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div role="tabpanel">
            {activeTab === "package" && <ContentPackageGenerator />}
            {activeTab === "titles" && <TitleGenerator />}
            {activeTab === "description" && <DescriptionGenerator />}
            {activeTab === "tags" && <TagsGenerator />}
          </div>
        </div>

        <PublishingChecklist />
      </div>
    </div>
  );
};

export default CreatorAssistant;
