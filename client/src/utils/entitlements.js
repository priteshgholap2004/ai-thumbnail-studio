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

export const FEATURE_DETAILS = Object.freeze({
  [FEATURE_KEYS.PREMIUM_TEMPLATES]: {
    title: "Premium Studio Templates",
    requiredPlan: "creator",
    requiredPlanName: "Creator",
    priceInr: 99,
    description:
      "Unlock curated high-impact Creator templates alongside the full standard template library.",
  },
  [FEATURE_KEYS.ADVANCED_EDITOR]: {
    title: "Advanced Studio Tools",
    requiredPlan: "creator",
    requiredPlanName: "Creator",
    priceInr: 99,
    description:
      "Unlock one-click browser background cutout and advanced styling presets.",
  },
  [FEATURE_KEYS.BRAND_KIT]: {
    title: "Channel Brand Kit",
    requiredPlan: "creator",
    requiredPlanName: "Creator",
    priceInr: 99,
    description:
      "Save channel colors, typography presets, and watermark logos to apply across thumbnails.",
  },
  [FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT]: {
    title: "Full AI Launch Package",
    requiredPlan: "creator",
    requiredPlanName: "Creator",
    priceInr: 99,
    description:
      "Generate cohesive titles, opening hooks, thumbnail copy, description, and SEO tags in one click.",
  },
  [FEATURE_KEYS.HIGH_RES_EXPORT]: {
    title: "High-Resolution Canvas Export",
    requiredPlan: "creator",
    requiredPlanName: "Creator",
    priceInr: 99,
    description:
      "Render crisp 1.5× and 2× local canvas exports directly in PNG, JPEG, or WebP.",
  },
  [FEATURE_KEYS.MULTIPLE_BRAND_KITS]: {
    title: "Multiple Brand Kits",
    requiredPlan: "pro",
    requiredPlanName: "Pro",
    priceInr: 249,
    description:
      "Store and switch between up to 5 separate channel identities in one Pro workspace.",
  },
  [FEATURE_KEYS.BATCH_GENERATION]: {
    title: "Bounded Batch Content Variations",
    requiredPlan: "pro",
    requiredPlanName: "Pro",
    priceInr: 249,
    description:
      "Generate up to 3 varied Creator title angles in a single structured batch.",
  },
  [FEATURE_KEYS.THUMBNAIL_COMPARISON]: {
    title: "Side-by-Side Thumbnail Comparison",
    requiredPlan: "pro",
    requiredPlanName: "Pro",
    priceInr: 249,
    description:
      "Compare two candidate thumbnails side-by-side in light and dark feed simulations.",
  },
  [FEATURE_KEYS.CUSTOM_EXPORT_DIMENSIONS]: {
    title: "Custom Export Dimensions",
    requiredPlan: "pro",
    requiredPlanName: "Pro",
    priceInr: 249,
    description:
      "Specify exact custom output pixel dimensions when exporting from the Studio Editor.",
  },
  [FEATURE_KEYS.BULK_EXPORT]: {
    title: "Bulk Thumbnail Export",
    requiredPlan: "pro",
    requiredPlanName: "Pro",
    priceInr: 249,
    description:
      "Download multiple selected thumbnails from your library in a single workflow.",
  },
});

const PLAN_FEATURES_FALLBACK = {
  free: new Set([
    FEATURE_KEYS.BASIC_EDITOR,
    FEATURE_KEYS.STANDARD_TEMPLATES,
    FEATURE_KEYS.CONTENT_SCHEDULER,
    FEATURE_KEYS.BASIC_CREATOR_ASSISTANT,
    FEATURE_KEYS.STANDARD_EXPORT,
  ]),
  creator: new Set([
    FEATURE_KEYS.BASIC_EDITOR,
    FEATURE_KEYS.STANDARD_TEMPLATES,
    FEATURE_KEYS.CONTENT_SCHEDULER,
    FEATURE_KEYS.BASIC_CREATOR_ASSISTANT,
    FEATURE_KEYS.STANDARD_EXPORT,
    FEATURE_KEYS.PREMIUM_TEMPLATES,
    FEATURE_KEYS.ADVANCED_EDITOR,
    FEATURE_KEYS.BRAND_KIT,
    FEATURE_KEYS.ADVANCED_CREATOR_ASSISTANT,
    FEATURE_KEYS.HIGH_RES_EXPORT,
  ]),
  pro: new Set(Object.values(FEATURE_KEYS)),
};

export function resolveClientPlan(user) {
  if (!user) return "free";
  const raw = String(user.plan || "free").toLowerCase();
  if (raw !== "creator" && raw !== "pro") return "free";
  if (user.entitlementPeriodEnd) {
    const end = new Date(user.entitlementPeriodEnd);
    if (!Number.isNaN(end.getTime()) && end <= new Date()) {
      return "free";
    }
  }
  return raw;
}

export function hasFeature(user, featureKey) {
  if (Array.isArray(user?.features) && user.features.length > 0) {
    return user.features.includes(featureKey);
  }
  const plan = resolveClientPlan(user);
  return Boolean(PLAN_FEATURES_FALLBACK[plan]?.has(featureKey));
}
