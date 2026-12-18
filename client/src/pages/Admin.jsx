import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  Coins,
  CreditCard,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Receipt,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import BrandLogo from "../components/shared/BrandLogo";
import ThemeToggle from "../components/shared/ThemeToggle";
import Button from "../components/ui/Button";
import { ErrorState, Skeleton } from "../components/shared/States";
import AdminOverviewPanel from "../components/admin/AdminOverviewPanel";
import AdminUsersPanel from "../components/admin/AdminUsersPanel";
import {
  AdminAuditLogsPanel,
  AdminCreditsPanel,
  AdminGenerationsPanel,
  AdminPaymentsPanel,
  AdminSettingsPanel,
  AdminSubscriptionsPanel,
} from "../components/admin/AdminOperationsPanels";
import { getAdminOverview } from "../services/admin.service";
import { normalizeApiError } from "../utils/errorNormalizer";
import { useAuth } from "../context/authStore";

const ADMIN_ROUTES = [
  { id: "overview", path: "/admin", label: "Overview", icon: LayoutDashboard },
  { id: "users", path: "/admin/users", label: "Users", icon: Users },
  {
    id: "subscriptions",
    path: "/admin/subscriptions",
    label: "Subscriptions",
    icon: Receipt,
  },
  { id: "payments", path: "/admin/payments", label: "Payments", icon: CreditCard },
  { id: "credits", path: "/admin/credits", label: "Credits Ledger", icon: Coins },
  {
    id: "generations",
    path: "/admin/generations",
    label: "Generations",
    icon: ImageIcon,
  },
  {
    id: "audit-logs",
    path: "/admin/audit-logs",
    label: "Audit Logs",
    icon: FileText,
  },
  { id: "settings", path: "/admin/settings", label: "Settings", icon: Settings },
];

function resolveSectionFromPath(pathname) {
  const clean = pathname.replace(/\/+$/, "");
  const matched = ADMIN_ROUTES.find((r) => r.path === clean);
  return matched ? matched.id : "overview";
}

const Admin = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const activeSection = resolveSectionFromPath(location.pathname);

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAdminOverview();
      setOverview(res?.data || null);
    } catch (err) {
      setError(normalizeApiError(err, "Unable to load admin overview."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminOverview();
        if (!active) return;
        setOverview(res?.data || null);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load admin overview."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const currentMeta =
    ADMIN_ROUTES.find((r) => r.id === activeSection) || ADMIN_ROUTES[0];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface-subtle lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <Shield size={16} strokeWidth={1.75} className="text-foreground" aria-hidden="true" />
          <span className="text-sm font-semibold text-foreground">
            Admin Console
          </span>
        </div>

        <nav aria-label="Admin sections" className="flex-1 space-y-1 p-2.5">
          {ADMIN_ROUTES.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <Link
                key={item.id}
                to={item.path}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-[13px] transition-colors ${
                  active
                    ? "bg-surface-selected font-medium text-foreground"
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-start"
            onClick={() => navigate("/workspace")}
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Switch to Workspace</span>
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/workspace" className="lg:hidden">
              <BrandLogo compact />
            </Link>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <Activity size={15} className="hidden text-muted-foreground sm:inline" aria-hidden="true" />
              <span className="truncate font-semibold text-foreground">
                Admin · {currentMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/workspace")}
              className="lg:hidden"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Workspace</span>
            </Button>
            <ThemeToggle />
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {user?.email}
            </span>
          </div>
        </header>

        {/* Mobile / Tablet Admin Nav Strip */}
        <div className="flex gap-1 overflow-x-auto border-b border-border bg-surface-subtle px-4 py-2 lg:hidden">
          {ADMIN_ROUTES.map((item) => {
            const active = activeSection === item.id;
            return (
              <Link
                key={item.id}
                to={item.path}
                className={`shrink-0 rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeSection === "overview" && (
            loading && !overview ? (
              <Skeleton className="h-72 w-full rounded-xl" />
            ) : error && !overview ? (
              <ErrorState description={error.message} onRetry={loadOverview} />
            ) : (
              <AdminOverviewPanel overview={overview} onRefresh={loadOverview} />
            )
          )}

          {activeSection === "users" && (
            <AdminUsersPanel onDataChanged={loadOverview} />
          )}

          {activeSection === "subscriptions" && <AdminSubscriptionsPanel />}
          {activeSection === "payments" && <AdminPaymentsPanel />}
          {activeSection === "credits" && <AdminCreditsPanel />}
          {activeSection === "generations" && <AdminGenerationsPanel />}
          {activeSection === "audit-logs" && <AdminAuditLogsPanel />}
          {activeSection === "settings" && <AdminSettingsPanel />}
        </main>
      </div>
    </div>
  );
};

export default Admin;
