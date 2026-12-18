import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Coins,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Shield,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { ErrorState, Skeleton } from "../shared/States";
import { useAuth } from "../../context/authStore";
import {
  getAdminOverview,
  getAdminUsage,
  getAdminUsers,
  setAdminUserCredits,
  setAdminUserRole,
} from "../../services/admin.service";
import { normalizeApiError } from "../../utils/errorNormalizer";

const USAGE_CATEGORIES = [
  "all",
  "auth",
  "thumbnail",
  "creator",
  "planner",
  "user",
  "admin",
];

const AdminDashboard = () => {
  const { user, checkAuth } = useAuth();
  const isAdmin = user?.role === "admin";

  const [overview, setOverview] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [usageLogs, setUsageLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [userSearch, setUserSearch] = useState("");
  const [creditDrafts, setCreditDrafts] = useState({});
  const [savingUserId, setSavingUserId] = useState(null);

  const [usageCategory, setUsageCategory] = useState("all");
  const [errorsOnly, setErrorsOnly] = useState(false);

  const loadAll = useCallback(
    async ({ search = userSearch, category = usageCategory, errs = errorsOnly } = {}) => {
      if (!isAdmin) return;
      try {
        setLoading(true);
        setError(null);
        const [ovRes, usrRes, usgRes] = await Promise.all([
          getAdminOverview(),
          getAdminUsers(search),
          getAdminUsage({ category, errorsOnly: errs }),
        ]);
        setOverview(ovRes?.data || null);
        const fetchedUsers = usrRes?.data || [];
        setUsersList(fetchedUsers);
        setCreditDrafts(
          Object.fromEntries(fetchedUsers.map((u) => [u._id, u.credits]))
        );
        setUsageLogs(usgRes?.data || []);
      } catch (err) {
        setError(normalizeApiError(err, "Failed to load admin telemetry."));
      } finally {
        setLoading(false);
      }
    },
    [isAdmin, userSearch, usageCategory, errorsOnly]
  );

  useEffect(() => {
    if (!isAdmin) {
      return undefined;
    }
    let active = true;
    (async () => {
      try {
        const [ovRes, usrRes, usgRes] = await Promise.all([
          getAdminOverview(),
          getAdminUsers(""),
          getAdminUsage({ category: "all", errorsOnly: false }),
        ]);
        if (!active) return;
        setOverview(ovRes?.data || null);
        const fetchedUsers = usrRes?.data || [];
        setUsersList(fetchedUsers);
        setCreditDrafts(
          Object.fromEntries(fetchedUsers.map((u) => [u._id, u.credits]))
        );
        setUsageLogs(usgRes?.data || []);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Failed to load admin telemetry."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <ErrorState
        title="Administrator access required"
        description="Your account does not have administrator permissions for system monitoring and user management."
      />
    );
  }

  const handleSaveCredits = async (targetUser) => {
    const nextVal = Number(creditDrafts[targetUser._id]);
    if (!Number.isInteger(nextVal) || nextVal < 0) {
      toast.error("Credits must be a non-negative integer.");
      return;
    }
    try {
      setSavingUserId(targetUser._id);
      const res = await setAdminUserCredits(targetUser._id, nextVal);
      if (res?.data) {
        setUsersList((prev) =>
          prev.map((u) => (u._id === targetUser._id ? res.data : u))
        );
        if (String(targetUser._id) === String(user?._id)) {
          await checkAuth();
        }
      }
      toast.success("Credits updated.");
    } catch (err) {
      toast.error(normalizeApiError(err, "Could not update credits.").message);
    } finally {
      setSavingUserId(null);
    }
  };

  const handleRoleChange = async (targetUser, nextRole) => {
    try {
      setSavingUserId(targetUser._id);
      const res = await setAdminUserRole(targetUser._id, nextRole);
      if (res?.data) {
        setUsersList((prev) =>
          prev.map((u) => (u._id === targetUser._id ? res.data : u))
        );
      }
      toast.success("Role updated.");
    } catch (err) {
      toast.error(normalizeApiError(err, "Could not update role.").message);
    } finally {
      setSavingUserId(null);
    }
  };

  const handleUsageFilter = async (nextCategory, nextErrorsOnly) => {
    setUsageCategory(nextCategory);
    setErrorsOnly(nextErrorsOnly);
    try {
      const usgRes = await getAdminUsage({
        category: nextCategory,
        errorsOnly: nextErrorsOnly,
      });
      setUsageLogs(usgRes?.data || []);
    } catch (err) {
      toast.error(normalizeApiError(err, "Failed to filter usage logs.").message);
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((slot) => (
            <Card key={slot} className="space-y-3 p-5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-7 w-16" />
            </Card>
          ))}
        </div>
        <Card className="space-y-3 p-5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-32 w-full" />
        </Card>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <ErrorState
        title={error.title || "Could not load admin dashboard"}
        description={error.message}
        requestId={error.requestId}
        onRetry={() => loadAll()}
      />
    );
  }

  const counts = overview?.counts || {};
  const api24h = overview?.api24h || {};
  const providerHealth = overview?.providerHealth || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(providerHealth).map(([name, info]) => (
            <Badge
              key={name}
              variant={info.healthy ? "success" : "warning"}
            >
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>
                {name}:{" "}
                {info.healthy
                  ? "Healthy"
                  : `Cooldown ${info.cooldownSecondsRemaining}s`}
              </span>
            </Badge>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button to="/admin" size="sm">
            <Shield size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Open Admin Console</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => loadAll()}
          >
            {!loading && <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />}
            <span>Refresh metrics</span>
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-subtle-foreground">
            <span className="font-medium uppercase tracking-wider">Users</span>
            <Users size={16} aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {counts.totalUsers ?? 0}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {counts.verifiedUsers ?? 0} email verified
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-subtle-foreground">
            <span className="font-medium uppercase tracking-wider">
              Thumbnails
            </span>
            <ImageIcon size={16} aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {counts.totalThumbnails ?? 0}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {counts.totalPlannerItems ?? 0} planned videos
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-subtle-foreground">
            <span className="font-medium uppercase tracking-wider">
              Generation jobs
            </span>
            <Shield size={16} aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {counts.totalJobs ?? 0}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {counts.failedJobs ?? 0} failed (auto-refunded)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-subtle-foreground">
            <span className="font-medium uppercase tracking-wider">
              24h API traffic
            </span>
            <Activity size={16} aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {api24h.totalRequests ?? 0}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {api24h.errorRate ?? 0}% error rate · {api24h.avgDurationMs ?? 0}ms avg
          </p>
        </Card>
      </div>

      {/* Top Endpoints + Recent Usage Monitoring */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">
            24h Endpoint Summary
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Request volume, failures, and average response duration.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-subtle-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Endpoint</th>
                  <th className="py-2 px-2 text-right font-medium">Calls</th>
                  <th className="py-2 px-2 text-right font-medium">Errors</th>
                  <th className="py-2 pl-2 text-right font-medium">Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(api24h.topEndpoints || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-muted-foreground">
                      No API traffic recorded in the last 24 hours.
                    </td>
                  </tr>
                ) : (
                  api24h.topEndpoints.map((ep) => (
                    <tr key={ep.endpoint}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-foreground">
                        {ep.endpoint}
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-foreground">
                        {ep.count}
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-muted-foreground">
                        {ep.errors}
                      </td>
                      <td className="py-2 pl-2 text-right tabular-nums text-muted-foreground">
                        {ep.avgDurationMs}ms
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                API Usage Monitoring Logs
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Latest 50 API calls across categories.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter usage category"
                value={usageCategory}
                onChange={(e) => handleUsageFilter(e.target.value, errorsOnly)}
                className="h-8 rounded-[var(--radius-sm)] border border-control-border bg-surface px-2 text-xs text-foreground cursor-pointer"
              >
                {USAGE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "all" ? "All categories" : cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleUsageFilter(usageCategory, !errorsOnly)}
                aria-pressed={errorsOnly}
                className={`h-8 rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium cursor-pointer ${
                  errorsOnly
                    ? "border-foreground bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                }`}
              >
                Errors only
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-[280px] space-y-1.5 overflow-y-auto pr-1">
            {usageLogs.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No matching API logs found.
              </p>
            ) : (
              usageLogs.map((log) => {
                const isErr = Number(log.statusCode) >= 400;
                return (
                  <div
                    key={log._id}
                    className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border bg-surface-subtle px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] text-foreground">
                        {log.method} {log.path}
                      </p>
                      <p className="text-[11px] text-subtle-foreground">
                        {log.category}
                        {log.errorCode ? ` · ${log.errorCode}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] tabular-nums text-subtle-foreground">
                        {log.durationMs}ms
                      </span>
                      <Badge variant={isErr ? "danger" : "neutral"}>
                        {log.statusCode}
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* User Management */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              User &amp; Credit Management
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Inspect registered users, adjust credit balances, or grant administrator roles.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadAll({ search: userSearch });
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-subtle-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name or email..."
                aria-label="Search users"
                className="h-9 rounded-[var(--radius-md)] border border-control-border bg-surface pl-8 pr-3 text-xs text-foreground focus-visible:outline-2"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm">
              Search
            </Button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-subtle-foreground">
              <tr>
                <th className="py-2 pr-3 font-medium">User</th>
                <th className="py-2 px-2 font-medium">Status</th>
                <th className="py-2 px-2 font-medium">Role</th>
                <th className="py-2 pl-2 text-right font-medium">Credits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {usersList.map((u) => {
                const isSelf = String(u._id) === String(user?._id);
                const busy = savingUserId === u._id;
                return (
                  <tr key={u._id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-foreground">{u.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {u.email}
                      </p>
                    </td>
                    <td className="py-2.5 px-2">
                      <Badge variant={u.isEmailVerified ? "success" : "warning"}>
                        {u.isEmailVerified ? "Verified" : "Pending"}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role || "user"}
                        disabled={busy || isSelf}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        className="h-8 rounded-[var(--radius-sm)] border border-control-border bg-surface px-2 text-xs text-foreground disabled:opacity-50 cursor-pointer"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Coins size={13} className="text-muted-foreground" aria-hidden="true" />
                        <input
                          type="number"
                          min="0"
                          max="100000"
                          aria-label={`Credits for ${u.email}`}
                          value={creditDrafts[u._id] ?? u.credits}
                          onChange={(e) =>
                            setCreditDrafts((prev) => ({
                              ...prev,
                              [u._id]: e.target.value,
                            }))
                          }
                          className="h-8 w-20 rounded-[var(--radius-sm)] border border-control-border bg-surface px-2 text-right text-xs tabular-nums text-foreground"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={
                            busy || Number(creditDrafts[u._id]) === Number(u.credits)
                          }
                          onClick={() => handleSaveCredits(u)}
                        >
                          Save
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default AdminDashboard;
