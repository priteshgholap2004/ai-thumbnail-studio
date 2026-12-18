import { lazy, Suspense, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Calendar,
  CreditCard,
  History,
  Image,
  LayoutDashboard,
  Palette,
  PenTool,
  Receipt,
  Settings,
  Shield,
  Sparkles,
} from "lucide-react";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/shared/PageHeader";
import OverviewDashboard from "../components/workspace/OverviewDashboard";
import PromptForm from "../components/workspace/PromptForm";
import PreviewPanel from "../components/workspace/PreviewPanel";
import CreatorAssistant from "../components/workspace/CreatorAssistant/CreatorAssistant";
import BrandKitPanel from "../components/workspace/BrandKitPanel";
import ContentPlanner from "../components/workspace/ContentPlanner";
import HistoryGrid from "../components/workspace/History/HistoryGrid";
import BillingPanel from "../components/workspace/BillingPanel";
import AccountSettings from "../components/workspace/AccountSettings";
import AdminDashboard from "../components/workspace/AdminDashboard";
import { Skeleton } from "../components/shared/States";
import Button from "../components/ui/Button";
import { useThumbnail } from "../context/thumbnailStore";
import { useAuth } from "../context/authStore";

const ThumbnailEditor = lazy(() =>
  import("../components/workspace/editor/ThumbnailEditor")
);

const SECTION_META = {
  overview: {
    title: "Overview",
    description:
      "Monitor your available credits, recent thumbnails, and quick studio workflows.",
  },
  generator: {
    title: "AI Thumbnail",
    description:
      "Describe your video idea and generate a full-colour YouTube thumbnail.",
  },
  editor: {
    title: "Thumbnail Editor",
    description:
      "Customize thumbnails with text layers, visual templates, image overlays, YouTube feed preview, and multi-format export.",
  },
  assistant: {
    title: "Creator Assistant",
    description:
      "Generate video titles, descriptions, SEO tags, and complete launch packages.",
  },
  planner: {
    title: "Content Planner",
    description:
      "Plan upcoming uploads, track production status, and link thumbnails to your schedule.",
  },
  "brand-kit": {
    title: "Brand Kit",
    description:
      "Manage your channel colors, typography, and watermark logo across Studio tools.",
  },
  billing: {
    title: "Billing & Credits",
    description:
      "Compare plans, inspect your current-month credit balance, and manage billing.",
  },
  subscription: {
    title: "Subscription",
    description:
      "Review your active plan cycle, renewal schedule, and Razorpay test payments.",
  },
  usage: {
    title: "Usage History",
    description:
      "Audit every credit grant, AI deduction, and automatic failure refund.",
  },
  history: {
    title: "History",
    description:
      "Search, inspect, download, or reuse thumbnails you previously generated.",
  },
  settings: {
    title: "Account settings",
    description:
      "Manage your profile details, security password, theme preference, and credit summary.",
  },
  admin: {
    title: "Admin & API Monitoring",
    description:
      "Monitor system usage, endpoint latency, AI provider health, and user credits.",
  },
};

const VALID_SECTIONS = new Set(Object.keys(SECTION_META));

const Workspace = () => {
  const { history, fetchHistory } = useThumbnail();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSection = searchParams.get("section");
  const activeSection = VALID_SECTIONS.has(rawSection) ? rawSection : "overview";

  const handleSelectSection = (sectionId) => {
    const nextSection = VALID_SECTIONS.has(sectionId) ? sectionId : "overview";
    if (nextSection === "overview") {
      setSearchParams({}, { replace: false });
    } else {
      setSearchParams({ section: nextSection }, { replace: false });
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const navGroups = [
    {
      label: "Workspace",
      items: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "generator", label: "AI Thumbnail", icon: Image },
        { id: "editor", label: "Thumbnail Editor", icon: PenTool },
        { id: "assistant", label: "Creator Assistant", icon: Sparkles },
        { id: "planner", label: "Content Planner", icon: Calendar },
        {
          id: "history",
          label: "History",
          icon: History,
          badge: history.length > 0 ? history.length : undefined,
        },
      ],
    },
    {
      label: "Account",
      items: [
        { id: "brand-kit", label: "Brand Kit", icon: Palette },
        { id: "billing", label: "Billing & Credits", icon: CreditCard },
        { id: "subscription", label: "Subscription", icon: Receipt },
        { id: "usage", label: "Usage History", icon: History },
        { id: "settings", label: "Account settings", icon: Settings },
        ...(user?.role === "admin"
          ? [{ id: "admin", label: "Admin & Usage", icon: Shield }]
          : []),
      ],
    },
  ];

  const currentMeta = SECTION_META[activeSection] || SECTION_META.overview;

  return (
    <AppShell
      navGroups={navGroups}
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      sectionTitle={currentMeta.title}
    >
      <div className="space-y-6">
        <PageHeader
          title={
            activeSection === "overview" && user?.name
              ? `Welcome back, ${user.name.split(" ")[0]}`
              : currentMeta.title
          }
          description={currentMeta.description}
          actions={
            activeSection === "overview" ? (
              <Button size="sm" onClick={() => handleSelectSection("generator")}>
                Create thumbnail
              </Button>
            ) : activeSection === "generator" ? (
              history.length > 0 ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSelectSection("history")}
                >
                  View history ({history.length})
                </Button>
              ) : null
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleSelectSection("generator")}
              >
                New thumbnail
              </Button>
            )
          }
        />

        {activeSection === "overview" && (
          <OverviewDashboard onNavigate={handleSelectSection} />
        )}

        {activeSection === "generator" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
            <PromptForm />
            <PreviewPanel />
          </div>
        )}

        {activeSection === "editor" && (
          <Suspense
            fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}
          >
            <ThumbnailEditor />
          </Suspense>
        )}

        {activeSection === "assistant" && <CreatorAssistant />}

        {activeSection === "planner" && (
          <ContentPlanner
            onOpenGenerator={() => handleSelectSection("generator")}
            onOpenAssistant={() => handleSelectSection("assistant")}
          />
        )}

        {activeSection === "brand-kit" && (
          <BrandKitPanel
            onOpenEditor={() => handleSelectSection("editor")}
          />
        )}

        {activeSection === "history" && (
          <HistoryGrid
            onEditPrompt={() => {
              handleSelectSection("generator");
            }}
          />
        )}

        {(activeSection === "billing" ||
          activeSection === "subscription" ||
          activeSection === "usage") && (
          <BillingPanel
            key={activeSection}
            initialTab={
              activeSection === "subscription"
                ? "subscription"
                : activeSection === "usage"
                  ? "usage"
                  : "overview"
            }
          />
        )}

        {activeSection === "settings" && (
          <AccountSettings
            onCreateThumbnail={() => handleSelectSection("generator")}
          />
        )}

        {activeSection === "admin" && <AdminDashboard />}
      </div>
    </AppShell>
  );
};

export default Workspace;
