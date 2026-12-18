import {
  Activity,
  BarChart3,
  Coins,
  CreditCard,
  Image as ImageIcon,
  RefreshCw,
  Users,
} from "lucide-react";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

const AdminOverviewPanel = ({ overview, onRefresh }) => {
  const counts = overview?.counts || {};
  const breakdown = overview?.userBreakdown || {};
  const subs = overview?.subscriptions || {};
  const payments = overview?.payments || {};
  const credits = overview?.credits || {};
  const api24h = overview?.api24h || {};
  const providerHealth = overview?.providerHealth || {};
  const dailyGenerations = overview?.charts?.dailyGenerations || [];
  const planDistribution = overview?.charts?.planDistribution || [];

  const maxDailyTotal = Math.max(
    1,
    ...dailyGenerations.map((d) => Number(d.total || 0))
  );
  const maxPlanCount = Math.max(
    1,
    ...planDistribution.map((p) => Number(p.count || 0))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="neutral">
          {payments.demoPaymentsEnabled
            ? "Demo Checkout Active · Test Mode Only · Real Revenue: ₹0"
            : "Test Mode Environment · Real Revenue: ₹0"}
        </Badge>
        <Button variant="secondary" size="sm" onClick={onRefresh}>
          <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Refresh metrics</span>
        </Button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Users</span>
            <Users size={15} aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {counts.totalUsers ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            {counts.verifiedUsers ?? 0} verified · {counts.activeUsers ?? 0} active ·{" "}
            {counts.suspendedUsers ?? 0} suspended
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Subscriptions</span>
            <CreditCard size={15} aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {subs.active ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            Creator: {breakdown.creatorUsers ?? 0} · Pro: {breakdown.proUsers ?? 0} · Cancelled: {subs.cancelled ?? 0}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Simulated Revenue</span>
            <Badge variant="neutral">Real: ₹0</Badge>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            ₹{Math.round(Number(payments.testRevenuePaise || 0) / 100)}
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            {payments.capturedTestCount ?? 0} non-demo test · {payments.demoCapturedCount ?? 0} demo (₹
            {Math.round(Number(payments.demoSimulatedPaise || 0) / 100)}) · {payments.failedCount ?? 0} failed
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Credits Ledger</span>
            <Coins size={15} aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {credits.totalIssued ?? 0} issued
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            {credits.totalConsumed ?? 0} consumed across AI tools
          </p>
        </Card>
      </div>

      {/* Real Database-Backed Visualizations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon size={16} className="text-muted-foreground" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-foreground">
                7-Day AI Generations
              </h3>
            </div>
            <span className="text-xs tabular-nums text-subtle-foreground">
              {counts.totalThumbnails ?? 0} thumbnails · {counts.failedJobs ?? 0} failed jobs
            </span>
          </div>

          <div
            className="grid h-40 grid-cols-7 items-end gap-2 pt-2"
            role="img"
            aria-label="Bar chart of daily thumbnail generation jobs over the last 7 days"
          >
            {dailyGenerations.map((day) => {
              const heightPct = Math.round((Number(day.total || 0) / maxDailyTotal) * 100);
              return (
                <div key={day.day} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] tabular-nums text-subtle-foreground">
                    {day.total}
                  </span>
                  <div className="flex w-full flex-1 items-end rounded-[var(--radius-sm)] bg-surface-subtle p-1">
                    <div
                      className="w-full rounded-[3px] bg-foreground transition-all"
                      style={{
                        height: `${day.total > 0 ? Math.max(10, heightPct) : 4}%`,
                        opacity: day.total > 0 ? 1 : 0.2,
                      }}
                      title={`${day.day}: ${day.completed} completed, ${day.failed} failed`}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {day.day.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 size={16} className="text-muted-foreground" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-foreground">
                User Plan Distribution
              </h3>
            </div>
            <span className="text-xs tabular-nums text-subtle-foreground">
              24h API error rate: {api24h.errorRate ?? 0}%
            </span>
          </div>

          <div className="space-y-3.5">
            {planDistribution.map((row) => {
              const pct = Math.round((Number(row.count || 0) / maxPlanCount) * 100);
              return (
                <div key={row.plan} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{row.plan}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.count} user(s)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-foreground"
                      style={{ width: `${row.count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-border pt-4 text-xs">
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2">
              <p className="text-[11px] text-subtle-foreground">API Requests (24h)</p>
              <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                {api24h.totalRequests ?? 0} ({api24h.avgDurationMs ?? 0}ms avg)
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2">
              <p className="text-[11px] text-subtle-foreground">Provider Cooldowns</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Activity size={13} aria-hidden="true" />
                <span className="font-medium text-foreground">
                  {Object.values(providerHealth).some((p) => p?.coolingDown)
                    ? "Cooldown Active"
                    : "Healthy"}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AdminOverviewPanel;
