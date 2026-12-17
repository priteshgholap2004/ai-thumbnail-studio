import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeApiError } from "../src/utils/errorNormalizer.js";
import {
  EDITOR_DIMENSIONS,
  EDITOR_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from "../src/constants/editorTemplates.js";
import {
  clearEditorDraft,
  loadEditorDraft,
  saveEditorDraft,
} from "../src/utils/editorDrafts.js";
import {
  hexToRgb,
  processBackgroundRemovalImageData,
} from "../src/utils/backgroundRemover.js";

describe("Client Utility Suites", () => {
  it("normalizes backend, timeout, and network errors without leaking raw internals", () => {
    const timeoutErr = normalizeApiError({
      code: "ECONNABORTED",
      message: "timeout of 110000ms exceeded",
    });
    assert.equal(timeoutErr.code, "TIMEOUT");
    assert.equal(timeoutErr.mayHaveCompletedOnServer, true);

    const apiErr = normalizeApiError({
      response: {
        status: 503,
        data: {
          code: "AI_REGION_UNSUPPORTED",
          message: "Gemini region unavailable",
          requestId: "req-123",
        },
      },
    });
    assert.equal(apiErr.code, "AI_REGION_UNSUPPORTED");
    assert.equal(apiErr.requestId, "req-123");
  });

  it("validates editor templates and aspect dimensions", () => {
    assert.ok(EDITOR_TEMPLATES.length >= 6);
    for (const tpl of EDITOR_TEMPLATES) {
      assert.ok(TEMPLATE_CATEGORIES.includes(tpl.category));
      assert.ok(EDITOR_DIMENSIONS[tpl.aspectRatio]);
    }
  });

  it("persists and isolates local editor drafts safely", () => {
    const map = new Map();
    globalThis.window = {
      localStorage: {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        removeItem: (k) => map.delete(k),
      },
    };

    const res = saveEditorDraft("u1", {
      aspectRatio: "16:9",
      backgroundColor: "#18181b",
      canvasJson: { objects: [{ type: "i-text", text: "Test" }] },
    });
    assert.equal(res.saved, true);
    assert.equal(loadEditorDraft("u1").canvasJson.objects[0].text, "Test");
    assert.equal(loadEditorDraft("u2"), null);
    clearEditorDraft("u1");
    assert.equal(loadEditorDraft("u1"), null);
  });

  it("removes edge-connected background pixels while keeping center subject opaque", () => {
    const w = 8;
    const h = 8;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const center = x >= 2 && x <= 5 && y >= 2 && y <= 5;
        data[i] = center ? 10 : 255;
        data[i + 1] = center ? 10 : 255;
        data[i + 2] = center ? 10 : 255;
        data[i + 3] = 255;
      }
    }
    const out = processBackgroundRemovalImageData(
      { width: w, height: h, data },
      { mode: "auto", tolerance: 25, feather: 0 }
    );
    assert.equal(out.data[3], 0);
    assert.equal(out.data[(4 * w + 4) * 4 + 3], 255);
    assert.deepEqual(hexToRgb("#18181b"), { r: 24, g: 24, b: 27 });
  });
});
