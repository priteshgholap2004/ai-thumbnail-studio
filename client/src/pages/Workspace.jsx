import { useEffect, useState } from "react";
import { Image, Sparkles, History } from "lucide-react";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/shared/PageHeader";
import PromptForm from "../components/workspace/PromptForm";
import PreviewPanel from "../components/workspace/PreviewPanel";
import CreatorAssistant from "../components/workspace/CreatorAssistant/CreatorAssistant";
import HistoryGrid from "../components/workspace/History/HistoryGrid";
import Button from "../components/ui/Button";
import { useThumbnail } from "../context/thumbnailStore";
import { useAuth } from "../context/authStore";

const SECTION_META = {
  generator: {
    title: "AI Thumbnail",
    description:
      "Describe your video idea and generate a full-colour YouTube thumbnail.",
  },
  assistant: {
    title: "Creator Assistant",
    description:
      "Generate video titles, descriptions, and SEO tags from your topic.",
  },
  history: {
    title: "History",
    description:
      "Search, inspect, download, or reuse thumbnails you previously generated.",
  },
};

const Workspace = () => {
  const { history, fetchHistory } = useThumbnail();
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState("generator");

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const navItems = [
    { id: "generator", label: "AI Thumbnail", icon: Image },
    { id: "assistant", label: "Creator Assistant", icon: Sparkles },
    {
      id: "history",
      label: "History",
      icon: History,
      badge: history.length > 0 ? history.length : undefined,
    },
  ];

  const currentMeta = SECTION_META[activeSection] || SECTION_META.generator;

  return (
    <AppShell
      navItems={navItems}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      sectionTitle={currentMeta.title}
    >
      <div className="space-y-6">
        <PageHeader
          title={
            activeSection === "generator" && user?.name
              ? `Welcome back, ${user.name.split(" ")[0]}`
              : currentMeta.title
          }
          description={currentMeta.description}
          actions={
            activeSection !== "generator" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveSection("generator")}
              >
                New thumbnail
              </Button>
            ) : history.length > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveSection("history")}
              >
                View history ({history.length})
              </Button>
            ) : null
          }
        />

        {activeSection === "generator" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
            <PromptForm />
            <PreviewPanel />
          </div>
        )}

        {activeSection === "assistant" && <CreatorAssistant />}

        {activeSection === "history" && (
          <HistoryGrid
            onEditPrompt={() => {
              setActiveSection("generator");
            }}
          />
        )}
      </div>
    </AppShell>
  );
};

export default Workspace;
