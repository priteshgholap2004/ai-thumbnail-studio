import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Coins,
  HelpCircle,
  Info,
  Minus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Container from "../ui/Container";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import {
  FALLBACK_PLANS_CATALOG,
  getPublicPlans,
} from "../../services/plan.service";
import { saveCheckoutIntent } from "../../utils/checkoutRedirect";
import { useAuth } from "../../context/authStore";

const COMPARISON_ROWS = [
  {
    label: "Monthly price (INR)",
    free: "₹0",
    creator: "₹99 / mo",
    pro: "₹249 / mo",
  },
  {
    label: "Monthly credits",
    free: "10 / mo",
    creator: "150 / mo",
    pro: "450 / mo",
  },
  {
    label: "Monthly credit validity",
    free: "Current month only",
    creator: "Current billing cycle",
    pro: "Current billing cycle",
  },
  {
    label: "AI thumbnail generation (3 cr each)",
    free: true,
    creator: true,
    pro: true,
  },
  {
    label: "Basic editor, standard templates & scheduler",
    free: true,
    creator: true,
    pro: true,
  },
  {
    label: "Creator Assistant (titles, descriptions, tags)",
    free: true,
    creator: true,
    pro: true,
  },
  {
    label: "Premium templates & advanced canvas tools",
    free: false,
    creator: true,
    pro: true,
  },
  {
    label: "Channel Brand Kit & 2×/3× canvas export",
    free: false,
    creator: true,
    pro: true,
  },
  {
    label: "Full AI launch package generator",
    free: false,
    creator: true,
    pro: true,
  },
  {
    label: "Multiple Brand Kits (up to 5 channels)",
    free: false,
    creator: false,
    pro: true,
  },
  {
    label: "Bounded batch content & comparison tools",
    free: false,
    creator: false,
    pro: true,
  },
  {
    label: "Custom export dimensions & bulk export",
    free: false,
    creator: false,
    pro: true,
  },
];

const PRICING_FAQS = [
  {
    q: "Do unused credits expire at the end of the month?",
    a: "Yes. Monthly credits are valid for that particular monthly cycle only and expire at the end of the month when your balance resets for the new cycle (unused credits do not roll over).",
  },
  {
    q: "How many credits does each action consume?",
    a: "Generating or regenerating an AI thumbnail uses 3 credits (prompt enhancement is included at 0 extra cost). Generating titles, descriptions, or SEO tags uses 1 credit each. The canvas editor, downloads, templates, and content scheduler cost 0 credits.",
  },
  {
    q: "What happens if AI generation fails or times out?",
    a: "Reserved credits are automatically refunded whenever thumbnail generation or AI text generation fails. You only spend credits for completed results.",
  },
  {
    q: "How do cancellations and downgrades work?",
    a: "Paid plans cancel cleanly at the end of your current billing period. Your existing credits, thumbnails, templates, and scheduled content stay accessible after returning to the Free plan.",
  },
  {
    q: "Is billing live right now?",
    a: "Subscriptions currently run in Razorpay Test Mode only for sandbox evaluation and verification. Real-money charges and live keys are disabled.",
  },
];

function renderComparisonCell(val) {
  if (typeof val === "boolean") {
    return val ? (
      <span className="inline-flex items-center justify-center text-foreground">
        <Check size={16} strokeWidth={2} aria-label="Included" />
      </span>
    ) : (
      <span className="inline-flex items-center justify-center text-subtle-foreground">
        <Minus size={15} strokeWidth={1.75} aria-label="Not included" />
      </span>
    );
  }
  return <span className="text-xs font-medium text-foreground">{val}</span>;
}

const PricingSection = ({ compact = false, id = "pricing" }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState(FALLBACK_PLANS_CATALOG);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getPublicPlans();
        if (active && data?.plans?.length) {
          setCatalog(data);
        }
      } catch {
        // Retain deterministic fallback catalog cleanly
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const currentPlanId = user?.plan || "free";
  const isDemoMode = Boolean(catalog?.paymentConfig?.demoPaymentsEnabled);

  const handleSelectPlan = (plan) => {
    if (plan.id === "free") {
      navigate(user ? "/workspace" : "/register");
      return;
    }

    if (!user) {
      saveCheckoutIntent(plan.id);
      const checkoutTarget = `/checkout?plan=${encodeURIComponent(plan.id)}`;
      navigate(`/login?redirect=${encodeURIComponent(checkoutTarget)}`);
      return;
    }

    navigate(`/checkout?plan=${encodeURIComponent(plan.id)}`);
  };

  return (
    <section id={id} className="border-t border-border py-14 sm:py-20">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="neutral" className="mb-3">
            Simple monthly billing in INR
          </Badge>
          <h2 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.025em] text-foreground sm:text-[36px]">
            Choose the right plan for your creativity.
          </h2>
          <p className="mt-3 text-sm leading-[1.6] text-muted-foreground sm:text-base">
            Transparent monthly credit allowances valid for each active month.
            Start free or unlock studio-grade branding and higher monthly credit
            capacity.
          </p>
        </div>

        {isDemoMode && (
          <div
            role="status"
            className="mx-auto mt-6 flex max-w-3xl items-start gap-2.5 rounded-xl border border-border bg-surface-subtle p-4 text-xs leading-relaxed text-foreground"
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

        {/* Three Pricing Cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3 md:items-stretch">
          {catalog.plans.map((plan) => {
            const isCurrent = Boolean(user && currentPlanId === plan.id);
            const isHighlighted = Boolean(plan.highlighted);

            let ctaLabel = isDemoMode ? "Try Demo Checkout" : `Choose ${plan.name}`;
            if (plan.id === "free") {
              ctaLabel = user
                ? isCurrent
                  ? "Current plan"
                  : "Included in account"
                : "Start free";
            } else if (!isDemoMode && isCurrent) {
              ctaLabel = "Manage plan";
            }

            return (
              <Card
                key={plan.id}
                className={`flex flex-col justify-between p-6 transition-colors ${
                  isHighlighted
                    ? "border-foreground ring-1 ring-foreground"
                    : "border-border"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">
                        {plan.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {plan.tagline}
                      </p>
                    </div>
                    {plan.badge && (
                      <Badge variant={isHighlighted ? "info" : "neutral"}>
                        {plan.badge}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-5 flex items-baseline gap-1.5 border-b border-border pb-5">
                    <span className="text-3xl font-semibold tracking-tight tabular-nums text-foreground">
                      ₹{plan.priceInr}
                    </span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                    <span className="ml-auto inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-surface-subtle px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">
                      <Coins size={12} aria-hidden="true" />
                      {plan.monthlyCredits} credits/mo
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs text-muted-foreground">
                    {plan.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check
                          size={14}
                          strokeWidth={2}
                          className="mt-0.5 shrink-0 text-foreground"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4">
                  <Button
                    variant={isHighlighted ? "primary" : "secondary"}
                    className="w-full"
                    disabled={isCurrent && plan.id === "free"}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {ctaLabel}
                  </Button>
                  {plan.id !== "free" && (
                    <p className="mt-2 text-center text-[11px] text-subtle-foreground">
                      Monthly INR subscription · Cancel anytime
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Credit Usage & Monthly Expiry Strip */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Coins size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Transparent credit costs</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Thumbnails cost <strong>3 credits</strong> (prompt enhancement
              included). Titles, descriptions, and SEO tags cost{" "}
              <strong>1 credit</strong> each. Editing, templates, downloads, and
              scheduling cost <strong>0 credits</strong>.
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Valid per monthly cycle</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Monthly credits are valid for that particular month only and
              expire at cycle end when your balance resets for the next month.
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Flexible cancellation &amp; refunds</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Failed AI generations never cost credits. Subscriptions cancel
              cleanly at cycle end without removing saved thumbnails or
              projects.
            </p>
          </Card>
        </div>

        {compact ? (
          <div className="mt-8 flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-5 py-4 sm:flex-row">
            <p className="text-xs text-muted-foreground">
              Want full plan feature breakdowns, billing cycle rules, and FAQs?
            </p>
            <Button to="/pricing" variant="secondary" size="sm">
              Compare all plans
            </Button>
          </div>
        ) : (
          <>
            {/* Test Mode Disclosure */}
            <div className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-4 text-xs text-muted-foreground">
              <Info
                size={16}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-foreground"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-foreground">
                  Razorpay Test Mode Environment
                </p>
                <p className="mt-1 leading-relaxed">
                  Paid subscriptions operate exclusively in Razorpay Test Mode (
                  <code className="text-foreground">PAYMENT_MODE=test</code>,{" "}
                  live payments disabled). Monthly free-tier credits (10/month)
                  continue reconciling automatically without charge.
                </p>
              </div>
            </div>

            {/* Detailed Plan Comparison Table */}
            <div className="mt-12">
              <h3 className="text-lg font-semibold text-foreground">
                Plan comparison
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Every allowance and studio capability across Free, Creator, and
                Pro.
              </p>

              <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-surface">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle text-xs font-semibold text-foreground">
                      <th className="px-4 py-3">Capability</th>
                      <th className="px-4 py-3 text-center">Free</th>
                      <th className="px-4 py-3 text-center">Creator</th>
                      <th className="px-4 py-3 text-center">Pro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.label} className="hover:bg-surface-hover/50">
                        <td className="px-4 py-3 text-muted-foreground">
                          {row.label}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {renderComparisonCell(row.free)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {renderComparisonCell(row.creator)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {renderComparisonCell(row.pro)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* FAQ Section */}
            <div className="mt-12">
              <div className="flex items-center gap-2">
                <HelpCircle
                  size={18}
                  strokeWidth={1.75}
                  className="text-muted-foreground"
                  aria-hidden="true"
                />
                <h3 className="text-lg font-semibold text-foreground">
                  Frequently asked questions
                </h3>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {PRICING_FAQS.map((item) => (
                  <Card key={item.q} className="p-5">
                    <h4 className="text-sm font-semibold text-foreground">
                      {item.q}
                    </h4>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {item.a}
                    </p>
                  </Card>
                ))}
              </div>
            </div>
          </>
        )}
      </Container>
    </section>
  );
};

export default PricingSection;
