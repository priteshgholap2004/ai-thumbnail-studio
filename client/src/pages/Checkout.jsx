import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Coins,
  CreditCard,
  Info,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import BrandLogo from "../components/shared/BrandLogo";
import ThemeToggle from "../components/shared/ThemeToggle";
import { ErrorState, Skeleton } from "../components/shared/States";
import {
  getBillingSummary,
  createRazorpaySubscription,
  verifyRazorpaySubscription,
  changeSubscriptionPlan,
} from "../services/plan.service";
import { loadRazorpayCheckoutScript } from "../utils/razorpayLoader";
import { useAuth } from "../context/authStore";
import { normalizeApiError } from "../utils/errorNormalizer";
import {
  clearCheckoutIntent,
  isValidPaidPlanId,
} from "../utils/checkoutRedirect";

const ACTIVE_SUB_STATUSES = new Set([
  "active",
  "renewal_pending",
  "scheduled_cancellation",
]);

const Checkout = () => {
  const { checkAuth } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawPlan = String(searchParams.get("plan") || "")
    .trim()
    .toLowerCase();
  const validPlanId = isValidPaidPlanId(rawPlan) ? rawPlan : null;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoResult, setDemoResult] = useState(null);

  const loadSummary = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getBillingSummary();
      setSummary(data);
    } catch (err) {
      setError(normalizeApiError(err, "Unable to load checkout summary."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    clearCheckoutIntent();
    if (!validPlanId) {
      navigate("/pricing", { replace: true });
      return undefined;
    }

    let active = true;
    (async () => {
      try {
        const data = await getBillingSummary();
        if (!active) return;
        setSummary(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to load checkout summary."));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [validPlanId, navigate]);

  if (!validPlanId) {
    return null;
  }

  const account = summary?.account || {};
  const subscription = summary?.subscription || null;
  const catalog = summary?.catalog || {};
  const selectedPlan = (catalog.plans || []).find((p) => p.id === validPlanId);
  const paymentConfig = catalog.paymentConfig || {};
  const isDemoMode = Boolean(paymentConfig.demoPaymentsEnabled);

  const currentPlanId = account.plan || "free";
  const hasRealActivePaidSub = Boolean(
    subscription &&
      !subscription.isDemo &&
      subscription.paymentMode !== "demo" &&
      ACTIVE_SUB_STATUSES.has(subscription.status)
  );
  const hasActiveDemoSub = Boolean(
    subscription &&
      (subscription.isDemo || subscription.paymentMode === "demo") &&
      ACTIVE_SUB_STATUSES.has(subscription.status)
  );
  const isSamePlanActive = Boolean(
    hasRealActivePaidSub && currentPlanId === validPlanId
  );
  const isPlanSwitch = Boolean(
    hasRealActivePaidSub && currentPlanId !== validPlanId
  );

  const handleConfirmCheckout = async () => {
    if (submitting) return;
    if (!paymentConfig.paymentsEnabled) {
      toast.error(
        "Test checkout is not configured yet. Add Razorpay Test Mode keys and enable test payments first."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isPlanSwitch) {
        const res = await changeSubscriptionPlan(validPlanId);
        await checkAuth();
        toast.success(
          res.message || `Plan switch to ${validPlanId} scheduled.`
        );
        navigate("/workspace?section=subscription");
        return;
      }

      const [RazorpayCtor, subOrder] = await Promise.all([
        loadRazorpayCheckoutScript(),
        createRazorpaySubscription(validPlanId),
      ]);

      const options = {
        key: subOrder.razorpayKeyId,
        subscription_id: subOrder.razorpaySubscriptionId,
        name: "PNG Studios",
        description: `${subOrder.planName} Plan (${selectedPlan?.monthlyCredits || ""} credits/month — Test Mode)`,
        prefill: {
          name: account.name || "",
          email: account.email || "",
        },
        notes: {
          planId: validPlanId,
          mode: isDemoMode ? "demo" : "test",
        },
        theme: {
          color: "#18181b",
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          },
        },
        handler: async (response) => {
          try {
            const verification = await verifyRazorpaySubscription({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_subscription_id: response.razorpay_subscription_id,
              razorpay_signature: response.razorpay_signature,
            });
            await checkAuth();
            if (verification?.data?.demoMode || isDemoMode) {
              const successMsg =
                verification.message ||
                "Test Payment Successful! No real money was deducted, and no additional credits have been allocated.";
              toast.success(successMsg);
              setDemoResult({
                message: successMsg,
                planId: validPlanId,
                paymentId: response.razorpay_payment_id,
              });
              setSubmitting(false);
              await loadSummary();
              return;
            }
            toast.success(
              verification.message ||
                "Subscription activated and credits added."
            );
            navigate("/workspace?section=subscription");
          } catch (verifyErr) {
            const normalized = normalizeApiError(
              verifyErr,
              "Payment signature verification failed."
            );
            toast.error(normalized.message);
            setSubmitting(false);
          }
        },
      };

      const rzpInstance = new RazorpayCtor(options);
      rzpInstance.on("payment.failed", (failure) => {
        toast.error(
          failure?.error?.description ||
            "Test payment failed. No credits were deducted or added."
        );
        setSubmitting(false);
      });
      rzpInstance.open();
    } catch (err) {
      if (err?.response?.data?.reauthorizationRequired) {
        toast.error(err.response.data.message);
      } else {
        const normalized = normalizeApiError(
          err,
          "Unable to start Razorpay test checkout."
        );
        toast.error(normalized.message);
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/pricing")}
            >
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Pricing</span>
            </Button>
            <BrandLogo />
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="neutral">
              {isDemoMode ? "Demo Checkout (Test Mode)" : "Test Mode"}
            </Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-4 py-8 sm:px-6 sm:py-12">
        {loading && !summary ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        ) : error && !summary ? (
          <ErrorState
            title={error.title || "Checkout unavailable"}
            description={error.message}
            actionHint={error.actionHint}
            requestId={error.requestId}
            onRetry={loadSummary}
          />
        ) : (
          <div className="space-y-6">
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
                  credits will become available when live payments are
                  officially launched.
                </p>
              </div>
            )}

            {demoResult && (
              <Card className="border-success/40 bg-success-bg p-5 text-sm text-foreground">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <p className="font-semibold text-success">
                      {demoResult.message}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Recorded under test payment{" "}
                      <span className="font-mono">{demoResult.paymentId}</span>{" "}
                      with 0 credits added and no plan upgrade applied.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => navigate("/workspace?section=subscription")}
                  >
                    View in Billing
                  </Button>
                </div>
              </Card>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            {/* Left: Plan review & recurring billing terms */}
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Review your {selectedPlan?.name || validPlanId}{" "}
                  {isDemoMode ? "demo checkout" : "subscription"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Signed in as <strong>{account.email}</strong>.{" "}
                  {isDemoMode
                    ? "Confirm details below to run a simulated Razorpay Test Mode checkout without modifying your account credits or plan."
                    : "Confirm your plan details before launching Razorpay Test Checkout."}
                </p>
              </div>

              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-xs text-subtle-foreground">
                      Current plan
                    </p>
                    <p className="mt-0.5 text-sm font-semibold capitalize text-foreground">
                      {account.planName || currentPlanId} ({account.credits ?? 0}{" "}
                      credits available)
                    </p>
                  </div>
                  <Badge variant="info">
                    Selected: {selectedPlan?.name || validPlanId}
                  </Badge>
                </div>

                {isSamePlanActive && (
                  <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">
                      You already have an active {selectedPlan?.name} subscription
                    </p>
                    <p className="mt-1">
                      Duplicate purchases are blocked automatically. Manage
                      renewal or cancellation from your Billing workspace.
                    </p>
                  </div>
                )}

                {isDemoMode && hasActiveDemoSub && !demoResult && (
                  <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">
                      Active demo checkout session detected ({subscription?.planId})
                    </p>
                    <p className="mt-1">
                      Only one active demo subscription per account is allowed at a
                      time. Cancel it from Subscription &amp; Payments in Billing if
                      you would like to test another checkout flow.
                    </p>
                  </div>
                )}

                {isPlanSwitch && (
                  <div className="rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3.5 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">
                      Switching from {account.planName} to {selectedPlan?.name}
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Plan switches take effect at the next billing boundary so
                      you are never double-charged. If your payment mandate
                      cannot be updated directly, reauthorization will be
                      requested cleanly.
                    </p>
                  </div>
                )}

                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">
                    Included in {selectedPlan?.name} Plan:
                  </p>
                  {(selectedPlan?.highlights || []).map((item) => (
                    <div key={item} className="flex items-start gap-2">
                      <Check
                        size={14}
                        strokeWidth={2}
                        className="mt-0.5 shrink-0 text-foreground"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5 space-y-2.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Recurring Billing Terms &amp; Credit Policy</span>
                </div>
                <ul className="list-disc space-y-1.5 pl-4 leading-relaxed">
                  <li>
                    Billed monthly in INR via Razorpay Subscriptions (configured
                    default: {paymentConfig.totalBillingCycles || 12} monthly
                    billing cycles; renewal or reauthorization available after).
                  </li>
                  <li>
                    Credits are allocated only after verified recurring payment
                    confirmation (never for mandate pre-authorization alone).
                  </li>
                  <li>
                    Monthly credits are valid for that particular billing month
                    only and expire at cycle end when your balance resets for
                    the next month (unused credits do not roll over).
                  </li>
                </ul>
              </Card>
            </div>

            {/* Right: Order summary & confirmation */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <CreditCard size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Order Summary</span>
                </div>
                <Badge variant="neutral">
                  {isDemoMode ? "Demo Mode" : "Test Mode"}
                </Badge>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Selected plan</span>
                  <span className="font-semibold text-foreground">
                    {selectedPlan?.name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {isDemoMode ? "Simulated plan credit grant" : "Monthly credit grant"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-foreground">
                    <Coins size={12} aria-hidden="true" />
                    {isDemoMode
                      ? `0 added in demo (${selectedPlan?.monthlyCredits} when live)`
                      : `${selectedPlan?.monthlyCredits} credits`}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2.5">
                  <span className="text-sm font-medium text-foreground">
                    {isDemoMode ? "Simulated charge" : "Monthly charge"}
                  </span>
                  <span className="text-lg font-semibold tabular-nums text-foreground">
                    ₹{selectedPlan?.priceInr}
                  </span>
                </div>
              </div>

              {!paymentConfig.paymentsEnabled && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-[var(--radius-md)] border border-warning/30 bg-warning-bg p-3 text-xs text-warning"
                >
                  <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    Test checkout is not configured yet on this server. Set test
                    Razorpay environment variables to complete sandbox payments.
                  </span>
                </div>
              )}

              <div className="space-y-2 pt-1">
                {isSamePlanActive || (isDemoMode && hasActiveDemoSub) ? (
                  <Button
                    className="w-full"
                    onClick={() => navigate("/workspace?section=subscription")}
                  >
                    Manage active subscription
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    loading={submitting}
                    disabled={submitting || !paymentConfig.paymentsEnabled}
                    onClick={handleConfirmCheckout}
                  >
                    {paymentConfig.paymentsEnabled
                      ? isDemoMode
                        ? "Try Demo Checkout"
                        : isPlanSwitch
                          ? `Schedule switch to ${selectedPlan?.name}`
                          : "Continue to Test Checkout"
                      : "Test checkout not configured"}
                  </Button>
                )}

                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => navigate("/workspace?section=billing")}
                >
                  Cancel &amp; return to Billing
                </Button>
              </div>
            </Card>
          </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Checkout;
