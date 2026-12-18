import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Check,
  Coins,
  CreditCard,
  History,
  Info,
  Receipt,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { EmptyState, ErrorState, Skeleton } from "../shared/States";
import {
  cancelRazorpaySubscription,
  getBillingSummary,
  reconcileSubscription,
} from "../../services/plan.service";
import { normalizeApiError } from "../../utils/errorNormalizer";
import { useAuth } from "../../context/authStore";

const TX_TYPE_LABELS = {
  registration_reward: "Welcome Bonus",
  monthly_free_allocation: "Free Monthly Grant",
  monthly_credit_expiry: "Monthly Expiry",
  subscription_allocation: "Subscription Credits",
  image_generation: "Thumbnail Generation",
  text_generation: "Creator Assistant",
  generation_reservation: "Generation Reservation",
  generation_refund: "Failure Refund",
  admin_addition: "Admin Grant",
  admin_deduction: "Admin Adjustment",
  payment_reversal: "Payment Reversal",
};

const SUB_STATUS_META = {
  active: { label: "Active", variant: "success" },
  pending_auth: { label: "Pending Authorization", variant: "warning" },
  renewal_pending: { label: "Renewal Pending", variant: "warning" },
  payment_failed: { label: "Payment Failed", variant: "danger" },
  halted: { label: "Halted", variant: "danger" },
  scheduled_cancellation: { label: "Cancels at Cycle End", variant: "warning" },
  cancelled: { label: "Cancelled", variant: "neutral" },
  completed: { label: "Completed", variant: "neutral" },
  paused: { label: "Paused", variant: "neutral" },
};

function formatDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const BillingPanel = ({ initialTab = "overview" }) => {
  const { updateUser, checkAuth } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedPlanParam = searchParams.get("selectedPlan") || "";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  const loadBilling = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getBillingSummary();
      setSummary(data);
      if (data?.account) {
        updateUser((prev) =>
          prev
            ? {
                ...prev,
                credits: data.account.credits,
                plan: data.account.plan,
                entitlementPeriodEnd: data.account.entitlementPeriodEnd,
                nextFreeCreditAt: data.account.nextFreeCreditAt,
                features: data.account.features,
              }
            : prev
        );
      }
    } catch (err) {
      setError(normalizeApiError(err, "Could not load billing summary."));
    } finally {
      setLoading(false);
    }
  }, [updateUser]);

  const handleCloseCancelDialog = useCallback(() => {
    setCancelConfirmOpen(false);
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const data = await getBillingSummary();
        if (!active) return;
        setSummary(data);
        setError(null);
        if (data?.account) {
          updateUser((prev) =>
            prev
              ? {
                  ...prev,
                  credits: data.account.credits,
                  plan: data.account.plan,
                  entitlementPeriodEnd: data.account.entitlementPeriodEnd,
                  nextFreeCreditAt: data.account.nextFreeCreditAt,
                  features: data.account.features,
                }
              : prev
          );
        }
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Could not load billing summary."));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [updateUser]);

  if (loading && !summary) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((slot) => (
            <Card key={slot} className="p-4 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-16" />
            </Card>
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (error && !summary) {
    return (
      <ErrorState
        title={error.title || "Billing unavailable"}
        description={error.message}
        actionHint={error.actionHint}
        requestId={error.requestId}
        onRetry={loadBilling}
      />
    );
  }

  const handleReconcile = async () => {
    if (reconciling || !subscription?._id) return;
    try {
      setReconciling(true);
      const res = await reconcileSubscription(subscription._id);
      await Promise.all([loadBilling(), checkAuth()]);
      toast.success(res.message || "Subscription synchronized.");
    } catch (err) {
      toast.error(normalizeApiError(err, "Unable to sync subscription.").message);
    } finally {
      setReconciling(false);
    }
  };

  const handleConfirmCancelSubscription = async () => {
    if (cancelling) return;
    try {
      setCancelling(true);
      const res = await cancelRazorpaySubscription();
      setCancelConfirmOpen(false);
      await Promise.all([loadBilling(), checkAuth()]);
      toast.success(res.message || "Subscription scheduled for cancellation.");
    } catch (err) {
      toast.error(
        normalizeApiError(err, "Unable to cancel subscription.").message
      );
    } finally {
      setCancelling(false);
    }
  };

  const account = summary?.account || {};
  const subscription = summary?.subscription || null;
  const creditsSummary = summary?.creditsSummary || {};
  const payments = summary?.payments || [];
  const transactions = creditsSummary?.transactions || [];
  const plans = summary?.catalog?.plans || [];
  const paymentConfig = summary?.catalog?.paymentConfig || {};
  const isDemoMode = Boolean(paymentConfig.demoPaymentsEnabled);

  const subMeta = subscription
    ? SUB_STATUS_META[subscription.status] || {
        label: subscription.status,
        variant: "neutral",
      }
    : null;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Current plan</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-xl font-semibold text-foreground">
              {account.planName || "Free"}
            </span>
            <Badge variant={account.plan === "free" ? "neutral" : "info"}>
              ₹{account.priceInr ?? 0}/mo
            </Badge>
          </div>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            {account.monthlyAllocation ?? 10} credits per cycle
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Available credits
          </p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-foreground">
            {creditsSummary.available ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            Valid for current month (no rollover)
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Total credits received
          </p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-foreground">
            {creditsSummary.totalReceived ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            Grants, bonuses &amp; refunds
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Total credits consumed
          </p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-foreground">
            {creditsSummary.totalConsumed ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-subtle-foreground">
            Images &amp; AI text generations
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Billing sections"
        className="inline-flex flex-wrap gap-1 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-1"
      >
        {[
          { id: "overview", label: "Plans & Overview", icon: Sparkles },
          { id: "subscription", label: "Subscription & Payments", icon: CreditCard },
          { id: "usage", label: "Credit Ledger", icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-xs font-medium cursor-pointer ${
                active
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Entitlement Cycle Status */}
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Entitlement cycle &amp; billing status
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {account.plan === "free"
                    ? `Free Plan receives 10 monthly credits automatically on your monthly anniversary (${formatDate(account.nextFreeCreditAt)}).`
                    : `Paid subscription status: ${subMeta?.label || "Active"} · Period ${formatDate(account.entitlementPeriodStart)} – ${formatDate(account.entitlementPeriodEnd)}.`}
                </p>
              </div>
              <Badge variant="neutral">
                {isDemoMode ? "Demo Checkout (Test Mode)" : "Test Mode Environment"}
              </Badge>
            </div>
          </Card>

          {isDemoMode && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-subtle p-4 text-xs leading-relaxed text-foreground"
            >
              <Info
                size={16}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <p>
                Our payment system is currently in testing. You can try the
                subscription checkout for free. Premium benefits and additional
                credits will become available when live payments are officially
                launched.
              </p>
            </div>
          )}

          {/* Plan Selection Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = account.plan === plan.id;
              const isPreselected =
                selectedPlanParam && selectedPlanParam === plan.id && !isCurrent;

              return (
                <Card
                  key={plan.id}
                  className={`flex flex-col justify-between p-5 ${
                    isPreselected || (plan.highlighted && !selectedPlanParam)
                      ? "border-foreground ring-1 ring-foreground"
                      : "border-border"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-semibold text-foreground">
                          {plan.name}
                        </h4>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {plan.monthlyCredits} monthly credits
                        </p>
                      </div>
                      {isCurrent ? (
                        <Badge variant="success">Current</Badge>
                      ) : plan.badge ? (
                        <Badge variant="neutral">{plan.badge}</Badge>
                      ) : null}
                    </div>

                    <p className="mt-4 text-2xl font-semibold tabular-nums text-foreground">
                      ₹{plan.priceInr}
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}
                        / month
                      </span>
                    </p>

                    <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                      {plan.highlights.slice(0, 5).map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check
                            size={13}
                            strokeWidth={2}
                            className="mt-0.5 shrink-0 text-foreground"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 pt-3 border-t border-border">
                    {isCurrent ? (
                      <Button variant="secondary" size="sm" disabled className="w-full">
                        Active Plan
                      </Button>
                    ) : plan.id === "free" ? (
                      <p className="text-center text-[11px] text-muted-foreground">
                        Cancel paid renewal to return to Free at cycle end.
                      </p>
                    ) : !paymentConfig.paymentsEnabled ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled
                        className="w-full"
                      >
                        Test checkout not yet configured
                      </Button>
                    ) : (
                      <Button
                        variant={plan.highlighted ? "primary" : "secondary"}
                        size="sm"
                        className="w-full"
                        onClick={() =>
                          navigate(`/checkout?plan=${encodeURIComponent(plan.id)}`)
                        }
                      >
                        {isDemoMode
                          ? "Try Demo Checkout"
                          : account.plan === "pro" && plan.id === "creator"
                            ? "Switch to Creator"
                            : `Upgrade to ${plan.name}`}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {!paymentConfig.paymentsEnabled && (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-subtle p-4 text-xs text-muted-foreground">
              <Info
                size={16}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-foreground"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                Razorpay Test Mode keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
                `PAYMENTS_ENABLED=true`) have not been configured on this server
                yet. Existing free-tier credits and ledger accounting continue
                working normally.
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === "subscription" && (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Subscription details
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Manage recurring Razorpay Test Mode billing and renewal state.
                </p>
              </div>
              {subMeta ? (
                <Badge variant={subMeta.variant}>{subMeta.label}</Badge>
              ) : (
                <Badge variant="neutral">Free Plan</Badge>
              )}
            </div>

            {subscription ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-subtle-foreground">Subscribed plan</p>
                    <p className="mt-1 font-semibold capitalize text-foreground">
                      {subscription.planId}
                      {(subscription.isDemo || subscription.paymentMode === "demo") && (
                        <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                          (Demo · No credits granted)
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-subtle-foreground">Subscription ID</p>
                    <p className="mt-1 font-mono text-[11px] text-foreground break-all">
                      {subscription.razorpaySubscriptionId}
                    </p>
                  </div>
                  <div>
                    <p className="text-subtle-foreground">Current billing period</p>
                    <p className="mt-1 font-medium text-foreground">
                      {formatDate(subscription.currentPeriodStart)} –{" "}
                      {formatDate(subscription.currentPeriodEnd)}
                    </p>
                  </div>
                  <div>
                    <p className="text-subtle-foreground">Next renewal date</p>
                    <p className="mt-1 font-medium text-foreground">
                      {subscription.cancelAtCycleEnd
                        ? "Cancels at cycle end"
                        : formatDate(subscription.nextBillingDate)}
                    </p>
                  </div>
                </div>

                {subscription.pendingPlanId && (
                  <p className="rounded-[var(--radius-md)] border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
                    Scheduled plan switch to{" "}
                    <strong className="capitalize text-foreground">
                      {subscription.pendingPlanId}
                    </strong>{" "}
                    on {formatDate(subscription.scheduledChangeAt)}.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  {paymentConfig.paymentsEnabled && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={reconciling}
                      disabled={reconciling}
                      onClick={handleReconcile}
                    >
                      <RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Sync status</span>
                    </Button>
                  )}

                  {["active", "renewal_pending"].includes(subscription.status) &&
                    !subscription.cancelAtCycleEnd && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCancelConfirmOpen(true)}
                      >
                        Cancel at cycle end
                      </Button>
                    )}
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  You do not have an active paid Razorpay subscription. Your Free
                  tier allocates 10 credits each month (next cycle:{" "}
                  <strong>{formatDate(account.nextFreeCreditAt)}</strong>).
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate("/pricing")}
                >
                  Explore Creator &amp; Pro
                </Button>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt size={16} strokeWidth={1.75} className="text-muted-foreground" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-foreground">
                  Payment history
                </h3>
              </div>
              <span className="text-xs text-subtle-foreground">
                Test Mode INR transactions
              </span>
            </div>

            {payments.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No payments recorded yet"
                description="Verified test-mode Razorpay subscription payments will appear here with credit grant confirmation."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
                      <th className="py-2 pr-3">Payment ID</th>
                      <th className="py-2 px-3">Plan</th>
                      <th className="py-2 px-3">Amount</th>
                      <th className="py-2 px-3">Credits</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 pl-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {payments.map((p) => {
                      const isDemoPayment = Boolean(
                        p.isDemo || p.paymentMode === "demo"
                      );
                      return (
                        <tr key={p._id}>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-foreground">
                            {p.razorpayPaymentId}
                          </td>
                          <td className="py-2.5 px-3 capitalize text-foreground">
                            {p.planId}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-foreground">
                            ₹{Math.round(Number(p.amountPaise || 0) / 100)}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-foreground">
                            {isDemoPayment ? "0 (Demo)" : `+${p.creditsGranted}`}
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge
                              variant={
                                p.status === "captured"
                                  ? "success"
                                  : p.status === "failed"
                                    ? "danger"
                                    : "neutral"
                              }
                            >
                              {p.status} ({isDemoPayment ? "demo" : "test"})
                            </Badge>
                          </td>
                          <td className="py-2.5 pl-3 tabular-nums text-muted-foreground">
                            {formatDateTime(p.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === "usage" && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Coins size={16} strokeWidth={1.75} className="text-muted-foreground" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-foreground">
                Credit transaction ledger
              </h3>
            </div>
            <span className="text-xs text-subtle-foreground">
              Last {transactions.length} entries
            </span>
          </div>

          {transactions.length === 0 ? (
            <EmptyState
              icon={History}
              title="No credit transactions yet"
              description="Monthly grants, AI generation charges, and automatic refunds are logged immutably here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 px-3">Description</th>
                    <th className="py-2 px-3 text-right">Change</th>
                    <th className="py-2 px-3 text-right">Balance</th>
                    <th className="py-2 pl-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactions.map((tx) => {
                    const positive = Number(tx.amount) > 0;
                    return (
                      <tr key={tx._id}>
                        <td className="py-2.5 pr-3">
                          <Badge variant={positive ? "success" : "neutral"}>
                            {TX_TYPE_LABELS[tx.type] || tx.type}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground">
                          {tx.description}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                            positive ? "text-success" : "text-foreground"
                          }`}
                        >
                          {positive ? `+${tx.amount}` : tx.amount}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                          {tx.balanceBefore} → <strong className="text-foreground">{tx.balanceAfter}</strong>
                        </td>
                        <td className="py-2.5 pl-3 tabular-nums text-subtle-foreground">
                          {formatDateTime(tx.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Dialog
        open={cancelConfirmOpen}
        onClose={handleCloseCancelDialog}
        titleId="cancel-subscription-title"
        maxWidthClass="max-w-md"
        className="p-5 sm:p-6"
      >
        <h3
          id="cancel-subscription-title"
          className="text-base font-semibold text-foreground"
        >
          Cancel recurring subscription?
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Your paid subscription will remain active until{" "}
          <strong>{formatDate(subscription?.currentPeriodEnd)}</strong>. After
          the cycle ends, unused credits from the ended period expire, your
          account returns to the Free monthly cycle cleanly, and all saved
          thumbnails and scheduled items remain yours.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setCancelConfirmOpen(false)}
          >
            Keep subscription
          </Button>
          <Button
            type="button"
            size="sm"
            loading={cancelling}
            disabled={cancelling}
            onClick={handleConfirmCancelSubscription}
          >
            Confirm cancellation
          </Button>
        </div>
      </Dialog>
    </div>
  );
};

export default BillingPanel;
