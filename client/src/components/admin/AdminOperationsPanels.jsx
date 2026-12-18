import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw, Search } from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { Input } from "../ui/Input";
import { EmptyState, ErrorState, Skeleton } from "../shared/States";
import {
  downloadAdminPaymentsCsv,
  getAdminAuditLogs,
  getAdminCreditsLedger,
  getAdminGenerations,
  getAdminPayments,
  getAdminSettings,
  getAdminSubscriptions,
  reconcileAdminSubscription,
} from "../../services/admin.service";
import { normalizeApiError } from "../../utils/errorNormalizer";

export const AdminSubscriptionsPanel = () => {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reconcilingId, setReconcilingId] = useState(null);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAdminSubscriptions({
        status: statusFilter !== "all" ? statusFilter : undefined,
      });
      setItems(res?.data || []);
    } catch (err) {
      setError(normalizeApiError(err, "Unable to load subscriptions."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminSubscriptions({
          status: statusFilter !== "all" ? statusFilter : undefined,
        });
        if (!active) return;
        setItems(res?.data || []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load subscriptions."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const handleReconcile = async (subId) => {
    try {
      setReconcilingId(subId);
      const res = await reconcileAdminSubscription(subId);
      toast.success(res.message || "Reconciled subscription.");
      await reload();
    } catch (err) {
      toast.error(normalizeApiError(err, "Reconciliation failed.").message);
    } finally {
      setReconcilingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter subscriptions by status"
          className="h-9 rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-xs text-foreground cursor-pointer"
        >
          <option value="all">All subscription statuses</option>
          <option value="active">Active</option>
          <option value="pending_auth">Pending auth</option>
          <option value="scheduled_cancellation">Scheduled cancellation</option>
          <option value="cancelled">Cancelled</option>
          <option value="halted">Halted</option>
        </select>

        <Button variant="secondary" size="sm" onClick={reload}>
          <RefreshCw size={13} aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </div>

      {loading && items.length === 0 ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : error && items.length === 0 ? (
        <ErrorState description={error.message} onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No subscriptions recorded"
          description="Razorpay Test Mode subscriptions will appear here."
        />
      ) : (
        <Card className="p-4 sm:p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 px-3">Plan</th>
                  <th className="py-2 px-3">Razorpay Sub ID</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Period End</th>
                  <th className="py-2 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((sub) => (
                  <tr key={sub._id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-foreground">{sub.user?.name || "—"}</p>
                      <p className="text-[11px] text-subtle-foreground">{sub.user?.email || ""}</p>
                    </td>
                    <td className="py-2.5 px-3 capitalize text-foreground">{sub.planId}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-muted-foreground">
                      {sub.razorpaySubscriptionId}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge variant={sub.status === "active" ? "success" : "neutral"}>
                        {sub.status} ({sub.isDemo || sub.paymentMode === "demo" ? "demo" : "test"})
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-muted-foreground">
                      {sub.currentPeriodEnd
                        ? new Date(sub.currentPeriodEnd).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={reconcilingId === sub._id}
                        onClick={() => handleReconcile(sub._id)}
                      >
                        Reconcile
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export const AdminPaymentsPanel = () => {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAdminPayments({
        search: search.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        mode: modeFilter !== "all" ? modeFilter : undefined,
      });
      setItems(res?.data || []);
    } catch (err) {
      setError(normalizeApiError(err, "Unable to load payments."));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, modeFilter]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminPayments({
          search: search.trim() || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          mode: modeFilter !== "all" ? modeFilter : undefined,
        });
        if (!active) return;
        setItems(res?.data || []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load payments."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [search, statusFilter, modeFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payment or sub ID..."
              leftIcon={<Search size={14} aria-hidden="true" />}
              aria-label="Search payments"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter payments by status"
            className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-xs text-foreground cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="captured">Captured</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            aria-label="Filter payments by mode"
            className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-xs text-foreground cursor-pointer"
          >
            <option value="all">All payment modes</option>
            <option value="demo">Demo only (0 credits)</option>
            <option value="non_demo">Non-demo test only</option>
          </select>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => downloadAdminPaymentsCsv(statusFilter, modeFilter)}
        >
          <Download size={14} aria-hidden="true" />
          <span>Export CSV</span>
        </Button>
      </div>

      {loading && items.length === 0 ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : error && items.length === 0 ? (
        <ErrorState description={error.message} onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No payments found"
          description="Verified Razorpay Test Mode subscription charges appear here."
        />
      ) : (
        <Card className="p-4 sm:p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
                  <th className="py-2 pr-3">Payment ID</th>
                  <th className="py-2 px-3">User</th>
                  <th className="py-2 px-3">Plan &amp; Amount</th>
                  <th className="py-2 px-3">Status &amp; Mode</th>
                  <th className="py-2 px-3">Credits Granted</th>
                  <th className="py-2 pl-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((p) => {
                  const isDemo = Boolean(p.isDemo || p.paymentMode === "demo");
                  return (
                    <tr key={p._id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-foreground">
                        <p>{p.razorpayPaymentId}</p>
                        <p className="text-subtle-foreground">{p.razorpaySubscriptionId}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-foreground">{p.user?.name || "—"}</p>
                        <p className="text-[11px] text-subtle-foreground">{p.user?.email || ""}</p>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-foreground">
                        <span className="capitalize">{p.planId}</span> · ₹
                        {Math.round(Number(p.amountPaise || 0) / 100)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              p.status === "captured"
                                ? "success"
                                : p.status === "failed"
                                  ? "danger"
                                  : "neutral"
                            }
                          >
                            {p.status} ({isDemo ? "demo" : p.paymentMode || "test"})
                          </Badge>
                          {isDemo && (
                            <Badge variant="neutral">Excluded from revenue</Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-foreground">
                        {isDemo
                          ? "0 (Demo)"
                          : p.creditAllocated
                            ? `+${p.creditsGranted}`
                            : "0 (Pending)"}
                      </td>
                      <td className="py-2.5 pl-3 tabular-nums text-muted-foreground">
                        {new Date(p.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export const AdminCreditsPanel = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminCreditsLedger();
        if (!active) return;
        setItems(res?.data || []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load credit ledger."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading && items.length === 0) return <Skeleton className="h-56 w-full rounded-xl" />;
  if (error && items.length === 0) return <ErrorState description={error.message} />;
  if (items.length === 0) {
    return (
      <EmptyState
        title="No credit transactions logged"
        description="Use Users -> Credits to perform audited manual credit adjustments."
      />
    );
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
              <th className="py-2 pr-3">Account</th>
              <th className="py-2 px-3">Type</th>
              <th className="py-2 px-3">Description</th>
              <th className="py-2 px-3 text-right">Amount</th>
              <th className="py-2 px-3 text-right">Balance</th>
              <th className="py-2 pl-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((tx) => (
              <tr key={tx._id}>
                <td className="py-2.5 pr-3">
                  <p className="font-medium text-foreground">{tx.user?.name || "—"}</p>
                  <p className="text-[11px] text-subtle-foreground">{tx.user?.email || ""}</p>
                </td>
                <td className="py-2.5 px-3">
                  <Badge variant={tx.amount > 0 ? "success" : "neutral"}>{tx.type}</Badge>
                </td>
                <td className="py-2.5 px-3 text-muted-foreground">{tx.description}</td>
                <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-foreground">
                  {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                  {tx.balanceBefore} → <strong className="text-foreground">{tx.balanceAfter}</strong>
                </td>
                <td className="py-2.5 pl-3 tabular-nums text-subtle-foreground">
                  {new Date(tx.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export const AdminGenerationsPanel = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminGenerations();
        if (!active) return;
        setItems(res?.data || []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load generation jobs."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading && items.length === 0) return <Skeleton className="h-56 w-full rounded-xl" />;
  if (error && items.length === 0) return <ErrorState description={error.message} />;
  if (items.length === 0) {
    return (
      <EmptyState
        title="No AI generations recorded"
        description="Thumbnail generation jobs and failure statuses appear here."
      />
    );
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
              <th className="py-2 pr-3">User</th>
              <th className="py-2 px-3">Prompt &amp; Aspect</th>
              <th className="py-2 px-3">Provider / Model</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 pl-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((job) => (
              <tr key={job._id}>
                <td className="py-2.5 pr-3">
                  <p className="font-medium text-foreground">{job.user?.name || "—"}</p>
                  <p className="text-[11px] text-subtle-foreground">{job.user?.email || ""}</p>
                </td>
                <td className="py-2.5 px-3 max-w-[280px]">
                  <p className="truncate text-foreground">{job.prompt}</p>
                  <p className="text-[11px] text-subtle-foreground">
                    {job.aspectRatio} · {job.style}
                  </p>
                </td>
                <td className="py-2.5 px-3 font-mono text-[11px] text-muted-foreground">
                  {job.provider} ({job.model})
                </td>
                <td className="py-2.5 px-3">
                  <Badge
                    variant={
                      job.status === "completed"
                        ? "success"
                        : job.status === "failed"
                          ? "danger"
                          : "neutral"
                    }
                  >
                    {job.status}
                  </Badge>
                </td>
                <td className="py-2.5 pl-3 tabular-nums text-subtle-foreground">
                  {new Date(job.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export const AdminAuditLogsPanel = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminAuditLogs();
        if (!active) return;
        setItems(res?.data || []);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load audit logs."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading && items.length === 0) return <Skeleton className="h-56 w-full rounded-xl" />;
  if (error && items.length === 0) return <ErrorState description={error.message} />;
  if (items.length === 0) {
    return (
      <EmptyState
        title="No audit events logged yet"
        description="Role changes, credit adjustments, suspensions, and reconciliations are logged here."
      />
    );
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
              <th className="py-2 pr-3">Action</th>
              <th className="py-2 px-3">Actor</th>
              <th className="py-2 px-3">Target</th>
              <th className="py-2 px-3">Reason</th>
              <th className="py-2 pl-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((log) => (
              <tr key={log._id}>
                <td className="py-2.5 pr-3">
                  <Badge variant="neutral">{log.action}</Badge>
                </td>
                <td className="py-2.5 px-3 text-muted-foreground">
                  {log.actorEmail || log.source || "admin"}
                </td>
                <td className="py-2.5 px-3 font-mono text-[11px] text-muted-foreground">
                  {log.targetType}:{log.targetId}
                </td>
                <td className="py-2.5 px-3 text-foreground">{log.reason}</td>
                <td className="py-2.5 pl-3 tabular-nums text-subtle-foreground">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export const AdminSettingsPanel = () => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminSettings();
        if (!active) return;
        setSettings(res?.data || null);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load platform settings."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading && !settings) return <Skeleton className="h-56 w-full rounded-xl" />;
  if (error && !settings) return <ErrorState description={error.message} />;

  const flags = settings?.paymentFlags || {};
  const ai = settings?.aiProviders || {};

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card className="p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold text-foreground">
          Razorpay Subscription Runtime Status
        </h3>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Payment Mode</span>
            <Badge variant="neutral">{flags.effectiveMode || flags.paymentMode || "test"}</Badge>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Public Demo Checkout</span>
            <Badge variant={flags.demoPaymentsEnabled ? "info" : "neutral"}>
              {flags.demoPaymentsEnabled ? "Enabled (0 credits granted)" : "Disabled"}
            </Badge>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Live Payments</span>
            <Badge variant="success">Strictly Disabled</Badge>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Test Keys Configured</span>
            <span className="font-medium text-foreground">
              {flags.razorpayConfigured ? "Yes (rzp_test_*)" : "Not configured"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Creator Plan ID Set</span>
            <span className="font-medium text-foreground">
              {flags.creatorPlanConfigured ? "Yes" : "No"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Pro Plan ID Set</span>
            <span className="font-medium text-foreground">
              {flags.proPlanConfigured ? "Yes" : "No"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Default Billing Cycles</span>
            <span className="font-medium tabular-nums text-foreground">
              {flags.totalBillingCycles || 12} months
            </span>
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold text-foreground">
          Free-Tier AI Providers &amp; Credit Costs
        </h3>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Text Provider</span>
            <span className="font-mono text-foreground">
              {ai.textProvider} ({ai.textModel})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Image Provider</span>
            <span className="font-mono text-foreground">
              {ai.imageProvider} ({ai.imageModel})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Thumbnail Generation Cost</span>
            <span className="font-semibold tabular-nums text-foreground">
              {settings?.creditCosts?.THUMBNAIL_GENERATE ?? 3} credits
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Title / Description / Tags</span>
            <span className="font-semibold tabular-nums text-foreground">
              {settings?.creditCosts?.TITLE_GENERATE ?? 1} credit each
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
};
