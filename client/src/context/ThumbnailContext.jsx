import { useState, useCallback, useRef, useEffect } from "react";
import {
  generateThumbnail,
  getActiveGenerationJob,
  getThumbnailHistory,
  deleteThumbnail,
  toggleFavoriteThumbnail,
} from "../services/thumbnail.service";
import { ThumbnailContext } from "./thumbnailStore";
import { useAuth } from "./authStore";
import { normalizeApiError } from "../utils/errorNormalizer";

const ACTIVE_REQUEST_STORAGE_KEY = "pngstudios_active_gen_request";
const ACTIVE_STAGES = new Set(["pending", "enhancing", "generating", "uploading"]);
const POLL_INTERVAL_MS = 2500;

function createRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readSavedRequestId() {
  try {
    return sessionStorage.getItem(ACTIVE_REQUEST_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function saveRequestId(requestId) {
  try {
    if (requestId) {
      sessionStorage.setItem(ACTIVE_REQUEST_STORAGE_KEY, requestId);
    }
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

function clearSavedRequestId() {
  try {
    sessionStorage.removeItem(ACTIVE_REQUEST_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export const ThumbnailProvider = ({ children }) => {
  const { user, updateCredits, checkAuth } = useAuth();

  const [thumbnail, setThumbnail] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("Modern Creator");
  const [aspectRatio, setAspectRatio] = useState("16:9");

  const [thumbnailLoading, setThumbnailLoading] = useState(false);
  const [generationStage, setGenerationStage] = useState(null);
  const [error, setError] = useState(null);
  const [editingThumbnail, setEditingThumbnail] = useState(null);
  const [editorTarget, setEditorTarget] = useState(null);

  const generateInFlight = useRef(false);
  const pollTimerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const applyCompletedJob = useCallback(
    (thumbnailDoc, nextCredits) => {
      clearSavedRequestId();
      if (!mountedRef.current) return;
      if (thumbnailDoc) {
        setThumbnail(thumbnailDoc);
        setHistory((prev) => [
          thumbnailDoc,
          ...prev.filter((item) => item._id !== thumbnailDoc._id),
        ]);
      }
      if (typeof nextCredits === "number") {
        updateCredits(nextCredits);
      }
      setEditingThumbnail(null);
      setError(null);
      setGenerationStage(null);
      setThumbnailLoading(false);
      generateInFlight.current = false;
    },
    [updateCredits]
  );

  const pollJobUntilSettled = useCallback(
    (clientRequestId, { deadlineMs = 95000 } = {}) => {
      const deadline = Date.now() + deadlineMs;

      return new Promise((resolve, reject) => {
        const tick = async () => {
          if (!mountedRef.current) {
            resolve(null);
            return;
          }

          try {
            const res = await getActiveGenerationJob(clientRequestId);
            if (!mountedRef.current) {
              resolve(null);
              return;
            }

            if (typeof res?.credits === "number") {
              updateCredits(res.credits);
            }

            const job = res?.data;
            if (!job) {
              clearSavedRequestId();
              setGenerationStage(null);
              setThumbnailLoading(false);
              generateInFlight.current = false;
              resolve(null);
              return;
            }

            if (job.status === "completed" && job.thumbnail) {
              applyCompletedJob(job.thumbnail, res.credits);
              resolve({
                success: true,
                recovered: true,
                data: job.thumbnail,
                credits: res.credits,
              });
              return;
            }

            if (job.status === "failed") {
              clearSavedRequestId();
              setGenerationStage(null);
              setThumbnailLoading(false);
              generateInFlight.current = false;
              const jobErr = new Error(
                job.errorMessage || "Thumbnail generation failed."
              );
              jobErr.normalizedError = {
                title: "Generation failed",
                message:
                  job.errorMessage ||
                  "Thumbnail generation failed. Deducted credits were refunded.",
                code: job.errorCode || "INTERNAL_ERROR",
                retryable: true,
                mayHaveCompletedOnServer: false,
              };
              setError(jobErr.normalizedError);
              reject(jobErr);
              return;
            }

            if (ACTIVE_STAGES.has(job.status)) {
              setThumbnailLoading(true);
              setGenerationStage(job.status);

              if (Date.now() < deadline) {
                pollTimerRef.current = setTimeout(tick, POLL_INTERVAL_MS);
                return;
              }

              setGenerationStage(null);
              setThumbnailLoading(false);
              generateInFlight.current = false;
              const timeoutErr = new Error(
                "Generation is still taking longer than expected."
              );
              timeoutErr.normalizedError = {
                title: "Request timed out",
                message:
                  "The thumbnail request is still processing or timed out. Check your history and credits before retrying.",
                code: "TIMEOUT",
                retryable: false,
                mayHaveCompletedOnServer: true,
              };
              setError(timeoutErr.normalizedError);
              reject(timeoutErr);
              return;
            }

            clearSavedRequestId();
            setGenerationStage(null);
            setThumbnailLoading(false);
            generateInFlight.current = false;
            resolve(null);
          } catch (pollErr) {
            if (!mountedRef.current) {
              resolve(null);
              return;
            }
            if (Date.now() < deadline) {
              pollTimerRef.current = setTimeout(tick, POLL_INTERVAL_MS);
              return;
            }
            setGenerationStage(null);
            setThumbnailLoading(false);
            generateInFlight.current = false;
            reject(pollErr);
          }
        };

        tick();
      });
    },
    [applyCompletedJob, updateCredits]
  );

  useEffect(() => {
    if (!user?._id) {
      clearSavedRequestId();
      return;
    }

    let cancelled = false;
    const savedRequestId = readSavedRequestId();

    (async () => {
      try {
        const res = await getActiveGenerationJob(savedRequestId || undefined);
        if (cancelled || !mountedRef.current) return;

        if (typeof res?.credits === "number") {
          updateCredits(res.credits);
        }

        const job = res?.data;
        if (!job) {
          clearSavedRequestId();
          return;
        }

        if (job.status === "completed" && job.thumbnail) {
          applyCompletedJob(job.thumbnail, res.credits);
          return;
        }

        if (job.status === "failed") {
          clearSavedRequestId();
          if (savedRequestId) {
            setError({
              title: "Generation failed",
              message:
                job.errorMessage ||
                "Thumbnail generation failed. Any deducted credits were refunded.",
              code: job.errorCode || "INTERNAL_ERROR",
              retryable: true,
              mayHaveCompletedOnServer: false,
            });
          }
          return;
        }

        if (ACTIVE_STAGES.has(job.status)) {
          generateInFlight.current = true;
          setThumbnailLoading(true);
          setGenerationStage(job.status);
          setError(null);
          await pollJobUntilSettled(
            job.clientRequestId || savedRequestId || undefined
          ).catch(() => {});
        }
      } catch {
        // Ignore transient startup resume errors
      }
    })();

    return () => {
      cancelled = true;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [user?._id, applyCompletedJob, updateCredits, pollJobUntilSettled]);

  const generate = async (override = null) => {
    if (generateInFlight.current) {
      return null;
    }

    const clientRequestId = createRequestId();
    let stageInterval = null;

    try {
      generateInFlight.current = true;
      setThumbnailLoading(true);
      setGenerationStage("enhancing");
      setError(null);
      saveRequestId(clientRequestId);

      const payload = {
        ...(override ?? {
          prompt,
          style,
          aspectRatio,
        }),
        clientRequestId,
      };

      stageInterval = setInterval(async () => {
        try {
          const statusRes = await getActiveGenerationJob(clientRequestId);
          if (!mountedRef.current) return;
          if (typeof statusRes?.credits === "number") {
            updateCredits(statusRes.credits);
          }
          const stage = statusRes?.data?.status;
          if (stage && ACTIVE_STAGES.has(stage)) {
            setGenerationStage(stage);
          }
        } catch {
          // Ignore transient status poll failure while main POST is active
        }
      }, POLL_INTERVAL_MS);

      const res = await generateThumbnail(payload);
      clearInterval(stageInterval);
      applyCompletedJob(res.data, res.credits);
      return res;
    } catch (err) {
      if (stageInterval) {
        clearInterval(stageInterval);
      }

      const normalized = normalizeApiError(
        err,
        "Failed to generate thumbnail."
      );

      if (normalized.mayHaveCompletedOnServer) {
        try {
          const recovered = await pollJobUntilSettled(clientRequestId, {
            deadlineMs: 45000,
          });
          if (recovered?.recovered) {
            return recovered;
          }
        } catch (recoveryErr) {
          if (recoveryErr?.normalizedError) {
            setError(recoveryErr.normalizedError);
            throw recoveryErr;
          }
        }
      }

      clearSavedRequestId();
      await checkAuth().catch(() => {});
      setError(normalized);
      setGenerationStage(null);
      setThumbnailLoading(false);
      generateInFlight.current = false;
      throw err;
    }
  };

  const regenerate = async (item) => {
    return await generate({
      prompt: item.originalPrompt,
      style: item.style,
      aspectRatio: item.aspectRatio,
    });
  };

  const fetchHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      setHistoryError(null);
      const res = await getThumbnailHistory();
      setHistory(res.data || []);
    } catch (err) {
      setHistoryError(
        normalizeApiError(err, "Failed to load thumbnail history.")
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const removeThumbnail = async (id) => {
    await deleteThumbnail(id);
    setHistory((prev) => prev.filter((item) => item._id !== id));
    if (thumbnail?._id === id) {
      setThumbnail(null);
    }
  };

  const toggleFavorite = async (id) => {
    const res = await toggleFavoriteThumbnail(id);
    const updated = res?.data;
    if (updated) {
      setHistory((prev) =>
        prev.map((item) => (item._id === id ? updated : item))
      );
      if (thumbnail?._id === id) {
        setThumbnail(updated);
      }
    }
    return updated;
  };

  const clearError = useCallback(() => setError(null), []);

  return (
    <ThumbnailContext.Provider
      value={{
        thumbnail,
        setThumbnail,
        history,
        setHistory,
        historyLoading,
        historyError,
        editingThumbnail,
        setEditingThumbnail,
        editorTarget,
        setEditorTarget,
        prompt,
        setPrompt,
        style,
        setStyle,
        aspectRatio,
        setAspectRatio,
        thumbnailLoading,
        generationStage,
        error,
        clearError,
        generate,
        regenerate,
        fetchHistory,
        removeThumbnail,
        toggleFavorite,
      }}
    >
      {children}
    </ThumbnailContext.Provider>
  );
};
