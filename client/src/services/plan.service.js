import api from "../api/axios";

export const FALLBACK_PLANS_CATALOG = {
  plans: [
    {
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
      planConfigured: true,
      features: [
        "basic_editor",
        "standard_templates",
        "content_scheduler",
        "basic_creator_assistant",
        "standard_export",
      ],
      highlights: [
        "10 monthly credits (resets monthly, expires at cycle end)",
        "AI thumbnail generation (3 credits each)",
        "Basic thumbnail editor & standard templates",
        "Basic Creator Assistant & Content Scheduler",
        "Thumbnail history & standard image exports",
      ],
    },
    {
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
      available: false,
      planConfigured: false,
      features: [
        "basic_editor",
        "standard_templates",
        "content_scheduler",
        "basic_creator_assistant",
        "standard_export",
        "premium_templates",
        "advanced_editor",
        "brand_kit",
        "advanced_creator_assistant",
        "high_res_export",
      ],
      highlights: [
        "150 monthly credits per billing cycle (expires monthly)",
        "Everything included in Free",
        "Premium templates & advanced thumbnail editor",
        "Channel Brand Kit integration",
        "Full AI Content Package Creator Assistant",
        "High-resolution 2× / 3× canvas exports",
      ],
    },
    {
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
      available: false,
      planConfigured: false,
      features: [
        "basic_editor",
        "standard_templates",
        "content_scheduler",
        "basic_creator_assistant",
        "standard_export",
        "premium_templates",
        "advanced_editor",
        "brand_kit",
        "advanced_creator_assistant",
        "high_res_export",
        "multiple_brand_kits",
        "batch_generation",
        "thumbnail_comparison",
        "custom_export_dimensions",
        "bulk_export",
      ],
      highlights: [
        "450 monthly credits per billing cycle (expires monthly)",
        "Everything included in Creator",
        "Multiple Brand Kits (switch between channels)",
        "Bounded batch content variation packs",
        "Thumbnail comparison & custom export sizes",
        "Bulk project export & advanced organization",
      ],
    },
  ],
  creditCosts: {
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
  },
  paymentConfig: {
    mode: "test",
    demoPaymentsEnabled: false,
    paymentsEnabled: false,
    livePaymentsEnabled: false,
    razorpayConfigured: false,
    totalBillingCycles: 12,
  },
};

export const getPublicPlans = async () => {
  const res = await api.get("/plans");
  return res.data?.data || FALLBACK_PLANS_CATALOG;
};

export const getBillingSummary = async () => {
  const res = await api.get("/billing/summary");
  return res.data?.data;
};

export const createRazorpaySubscription = async (planId) => {
  const res = await api.post("/payments/subscriptions", { planId });
  return res.data?.data;
};

export const verifyRazorpaySubscription = async (payload) => {
  const res = await api.post("/payments/subscriptions/verify", payload);
  return res.data;
};

export const cancelRazorpaySubscription = async () => {
  const res = await api.post("/payments/subscriptions/cancel");
  return res.data;
};

export const changeSubscriptionPlan = async (targetPlanId) => {
  const res = await api.post("/payments/subscriptions/change-plan", {
    targetPlanId,
  });
  return res.data;
};

export const reconcileSubscription = async (subscriptionId = null) => {
  const res = await api.post("/payments/subscriptions/reconcile", {
    subscriptionId,
  });
  return res.data;
};
