export const CREDIT_COSTS = Object.freeze({
  THUMBNAIL_GENERATE: 3,
  THUMBNAIL_REGENERATE: 3,
  TITLE_GENERATE: 1,
  DESCRIPTION_GENERATE: 1,
  TAGS_GENERATE: 1,
  CONTENT_PACKAGE_GENERATE: 2,
  ENHANCE_PROMPT: 0,
  EDITOR_USE: 0,
  DOWNLOAD: 0,
  TEMPLATE_USE: 0,
  PLANNER_USE: 0,
});

export const FEATURE_KEYS = Object.freeze({
  BASIC_EDITOR: "basic_editor",
  STANDARD_TEMPLATES: "standard_templates",
  CONTENT_SCHEDULER: "content_scheduler",
  BASIC_CREATOR_ASSISTANT: "basic_creator_assistant",
  STANDARD_EXPORT: "standard_export",
  PREMIUM_TEMPLATES: "premium_templates",
  ADVANCED_EDITOR: "advanced_editor",
  BRAND_KIT: "brand_kit",
  ADVANCED_CREATOR_ASSISTANT: "advanced_creator_assistant",
  HIGH_RES_EXPORT: "high_res_export",
  MULTIPLE_BRAND_KITS: "multiple_brand_kits",
  BATCH_GENERATION: "batch_generation",
  THUMBNAIL_COMPARISON: "thumbnail_comparison",
  CUSTOM_EXPORT_DIMENSIONS: "custom_export_dimensions",
  BULK_EXPORT: "bulk_export",
});

export const FEATURE_LABELS = Object.freeze({
  [FEATURE_KEYS.BASIC_EDITOR]: "Basic Thumbnail Editor",
  [FEATURE_KEYS.STANDARD_TEMPLATES]: "Standard Templates",
  [FEATURE_KEYS.CONTENT_SCHEDULER]: "Content Scheduler",
  [FEATURE_KEYS.BASIC_CREATOR_ASSISTANT]: "Creator Assistant (Titles, Descriptions, SEO Tags)",
  [FEATURE_KEYS.STANDARD_EXPORT]: "Standard PNG/JPG Canvas Exports",
  [FEATURE_KEYS.PREMIUM_TEMPLATES]: "Premium Creator Templates",
  [FEATURE_KEYS.ADVANCED_EDITOR]: "Advanced Studio Editor (Background Cutout & Presets)",
  [FEATURE_KEYS.BRAND_KIT]: "Channel Brand Kit",
  [FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT]: "Full AI Content Package Generator",
  [FEATURE_KEYS.HIGH_RES_EXPORT]: "2× / 3× High-Resolution Canvas Export",
  [FEATURE_KEYS.MULTIPLE_BRAND_KITS]: "Multiple Brand Kits (Up to 5 Channels)",
  [FEATURE_KEYS.BATCH_GENERATION]: "Bounded Batch Content Ideas",
  [FEATURE_KEYS.THUMBNAIL_COMPARISON]: "Side-by-Side Thumbnail Comparison",
  [FEATURE_KEYS.CUSTOM_EXPORT_DIMENSIONS]: "Custom Export Dimensions",
  [FEATURE_KEYS.BULK_EXPORT]: "Bulk Canvas & History Export",
});

const FREE_FEATURES = [
  FEATURE_KEYS.BASIC_EDITOR,
  FEATURE_KEYS.STANDARD_TEMPLATES,
  FEATURE_KEYS.CONTENT_SCHEDULER,
  FEATURE_KEYS.BASIC_CREATOR_ASSISTANT,
  FEATURE_KEYS.STANDARD_EXPORT,
];

const CREATOR_FEATURES = [
  ...FREE_FEATURES,
  FEATURE_KEYS.PREMIUM_TEMPLATES,
  FEATURE_KEYS.ADVANCED_EDITOR,
  FEATURE_KEYS.BRAND_KIT,
  FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT,
  FEATURE_KEYS.HIGH_RES_EXPORT,
];

const PRO_FEATURES = [
  ...CREATOR_FEATURES,
  FEATURE_KEYS.MULTIPLE_BRAND_KITS,
  FEATURE_KEYS.BATCH_GENERATION,
  FEATURE_KEYS.THUMBNAIL_COMPARISON,
  FEATURE_KEYS.CUSTOM_EXPORT_DIMENSIONS,
  FEATURE_KEYS.BULK_EXPORT,
];

export const PLAN_DEFINITIONS = Object.freeze({
  free: {
    id: "free",
    name: "Free",
    tagline: "Essential AI thumbnail studio for solo hobbyists.",
    pricePaise: 0,
    priceInr: 0,
    currency: "INR",
    billingInterval: "month",
    monthlyCredits: 10,
    highlighted: false,
    badge: "",
    displayOrder: 1,
    available: true,
    features: FREE_FEATURES,
    highlights: [
      "10 monthly credits (resets monthly, expires at cycle end)",
      "AI thumbnail generation (3 credits each)",
      "Basic thumbnail editor & standard templates",
      "Basic Creator Assistant & Content Scheduler",
      "Thumbnail history & standard image exports",
    ],
  },
  creator: {
    id: "creator",
    name: "Creator",
    tagline: "Built for consistent YouTube uploaders and growing channels.",
    pricePaise: 9900,
    priceInr: 99,
    currency: "INR",
    billingInterval: "month",
    monthlyCredits: 150,
    highlighted: true,
    badge: "Recommended",
    displayOrder: 2,
    available: true,
    features: CREATOR_FEATURES,
    highlights: [
      "150 monthly credits per billing cycle (expires monthly)",
      "Everything included in Free",
      "Premium templates & advanced thumbnail editor",
      "Channel Brand Kit integration",
      "Full AI Content Package Creator Assistant",
      "High-resolution 2× / 3× canvas exports",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For multi-channel creators, teams, and high-volume publishing.",
    pricePaise: 24900,
    priceInr: 249,
    currency: "INR",
    billingInterval: "month",
    monthlyCredits: 450,
    highlighted: false,
    badge: "Best Capacity",
    displayOrder: 3,
    available: true,
    features: PRO_FEATURES,
    highlights: [
      "450 monthly credits per billing cycle (expires monthly)",
      "Everything included in Creator",
      "Multiple Brand Kits (switch between channels)",
      "Bounded batch content variation packs",
      "Thumbnail comparison & custom export sizes",
      "Bulk project export & advanced organization",
    ],
  },
});

export function getRazorpayPlanIdForPlan(planId) {
  if (planId === "creator") {
    return String(process.env.RAZORPAY_CREATOR_PLAN_ID || "").trim() || null;
  }
  if (planId === "pro") {
    return String(process.env.RAZORPAY_PRO_PLAN_ID || "").trim() || null;
  }
  return null;
}

export function getPlanConfig(planId) {
  const key = String(planId || "free").trim().toLowerCase();
  const base = PLAN_DEFINITIONS[key] || null;
  if (!base) return null;
  return {
    ...base,
    razorpayPlanId: getRazorpayPlanIdForPlan(base.id),
  };
}

export function isValidPaidPlan(planId) {
  return planId === "creator" || planId === "pro";
}

export function getPaymentRuntimeFlags() {
  const paymentMode =
    String(process.env.PAYMENT_MODE || "test").trim().toLowerCase() || "test";
  const demoPaymentsEnabled =
    String(process.env.DEMO_PAYMENTS_ENABLED || "false").trim().toLowerCase() ===
    "true";
  const paymentsEnabled =
    String(process.env.PAYMENTS_ENABLED || "false").trim().toLowerCase() ===
    "true";
  const livePaymentsRequested =
    String(process.env.LIVE_PAYMENTS_ENABLED || "false")
      .trim()
      .toLowerCase() === "true";

  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  const isLiveKey = keyId.startsWith("rzp_live_");
  const isTestKey = keyId.startsWith("rzp_test_");
  const liveBlocked = livePaymentsRequested || isLiveKey || paymentMode !== "test";
  const razorpayConfigured =
    Boolean(keyId && keySecret) &&
    isTestKey &&
    !isLiveKey &&
    paymentMode === "test" &&
    !livePaymentsRequested;
  const checkoutEnabled =
    (demoPaymentsEnabled || paymentsEnabled) &&
    razorpayConfigured &&
    !liveBlocked;

  return {
    paymentMode,
    effectiveMode: demoPaymentsEnabled ? "demo" : paymentMode,
    demoPaymentsEnabled,
    paymentsEnabled,
    checkoutEnabled,
    livePaymentsEnabled: false,
    liveBlocked,
    razorpayConfigured,
    creatorPlanConfigured: Boolean(getRazorpayPlanIdForPlan("creator")),
    proPlanConfigured: Boolean(getRazorpayPlanIdForPlan("pro")),
    totalCount: Math.max(
      1,
      Math.min(120, Number(process.env.RAZORPAY_TOTAL_COUNT) || 12)
    ),
  };
}

export function getPublicPlansCatalog() {
  const flags = getPaymentRuntimeFlags();
  const plans = Object.values(PLAN_DEFINITIONS)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((plan) => ({
      id: plan.id,
      name: plan.name,
      tagline: plan.tagline,
      pricePaise: plan.pricePaise,
      priceInr: plan.priceInr,
      currency: plan.currency,
      billingInterval: plan.billingInterval,
      monthlyCredits: plan.monthlyCredits,
      highlighted: plan.highlighted,
      badge: plan.badge,
      displayOrder: plan.displayOrder,
      available:
        plan.id === "free"
          ? true
          : plan.available &&
            Boolean(getRazorpayPlanIdForPlan(plan.id)) &&
            flags.checkoutEnabled,
      planConfigured:
        plan.id === "free" ? true : Boolean(getRazorpayPlanIdForPlan(plan.id)),
      features: plan.features,
      featureLabels: plan.features.map((f) => ({
        key: f,
        label: FEATURE_LABELS[f] || f,
      })),
      highlights: plan.highlights,
    }));

  return {
    plans,
    creditCosts: CREDIT_COSTS,
    featureLabels: FEATURE_LABELS,
    paymentConfig: {
      mode: flags.demoPaymentsEnabled ? "demo" : "test",
      demoPaymentsEnabled: flags.demoPaymentsEnabled,
      paymentsEnabled: flags.checkoutEnabled,
      livePaymentsEnabled: false,
      razorpayConfigured: flags.razorpayConfigured,
      totalBillingCycles: flags.totalCount,
    },
  };
}
