const DRAFT_PREFIX = "png-studios-editor-draft-v1";

function getDraftKey(userId) {
  return `${DRAFT_PREFIX}:${userId || "guest"}`;
}

export function loadEditorDraft(userId) {
  try {
    const raw = window.localStorage.getItem(getDraftKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.canvasJson) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveEditorDraft(userId, draft) {
  try {
    const payload = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(getDraftKey(userId), JSON.stringify(payload));
    return { saved: true, savedAt: payload.savedAt };
  } catch (err) {
    if (err?.name === "QuotaExceededError") {
      return { saved: false, quotaExceeded: true };
    }
    return { saved: false };
  }
}

export function clearEditorDraft(userId) {
  try {
    window.localStorage.removeItem(getDraftKey(userId));
  } catch {
    // Ignore storage access errors
  }
}
