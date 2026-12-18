export const STATUS_OPTIONS = [
  { id: "idea", label: "Idea", variant: "neutral" },
  { id: "scripting", label: "Scripting", variant: "info" },
  { id: "thumbnail_ready", label: "Thumbnail Ready", variant: "warning" },
  { id: "scheduled", label: "Scheduled", variant: "neutral" },
  { id: "published", label: "Published", variant: "success" },
];

export const PLATFORM_OPTIONS = [
  { id: "youtube", label: "YouTube" },
  { id: "youtube_shorts", label: "YouTube Shorts" },
  { id: "instagram", label: "Instagram Reels" },
  { id: "linkedin", label: "LinkedIn Video" },
  { id: "other", label: "Other" },
];

export const EMPTY_PLANNER_FORM = {
  title: "",
  topic: "",
  description: "",
  notes: "",
  tagsText: "",
  platform: "youtube",
  scheduledDate: "",
  publishingTime: "",
  status: "idea",
  thumbnailId: "",
};

const DRAFT_STORAGE_KEY = "png_studios_planner_draft_v1";

export function parseTagsText(tagsText) {
  return String(tagsText || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export function formatTagsToText(tags) {
  if (!Array.isArray(tags)) return "";
  return tags.filter(Boolean).join(", ");
}

export function savePlannerDraft(formState) {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formState));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadPlannerDraft() {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return { ...EMPTY_PLANNER_FORM, ...parsed };
  } catch {
    return null;
  }
}

export function clearPlannerDraft() {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function buildPlannerPayload(formState) {
  const trimmedTitle = String(formState.title || "").trim();
  return {
    title: trimmedTitle,
    topic: String(formState.topic || "").trim(),
    description: String(formState.description || "").trim(),
    notes: String(formState.notes || "").trim(),
    tags: parseTagsText(formState.tagsText),
    platform: formState.platform || "youtube",
    scheduledDate: formState.scheduledDate || null,
    publishingTime: String(formState.publishingTime || "").trim(),
    status: formState.status || "idea",
    thumbnailId: formState.thumbnailId || null,
  };
}
