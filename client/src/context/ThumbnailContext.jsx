import { useState, useCallback, useRef } from "react";
import {
  generateThumbnail,
  getThumbnailHistory,
  deleteThumbnail,
} from "../services/thumbnail.service";
import { ThumbnailContext } from "./thumbnailStore";
import { normalizeApiError } from "../utils/errorNormalizer";

export const ThumbnailProvider = ({ children }) => {
  const [thumbnail, setThumbnail] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("Modern Creator");
  const [aspectRatio, setAspectRatio] = useState("16:9");

  const [thumbnailLoading, setThumbnailLoading] = useState(false);
  const [error, setError] = useState(null);
  const [editingThumbnail, setEditingThumbnail] = useState(null);

  const generateInFlight = useRef(false);

  const generate = async (override = null) => {
    if (generateInFlight.current) {
      return null;
    }

    try {
      generateInFlight.current = true;
      setThumbnailLoading(true);
      setError(null);

      const payload = override ?? {
        prompt,
        style,
        aspectRatio,
      };

      const res = await generateThumbnail(payload);
      setThumbnail(res.data);
      setHistory((prev) => [res.data, ...prev]);
      setEditingThumbnail(null);
      return res;
    } catch (err) {
      const normalized = normalizeApiError(
        err,
        "Failed to generate thumbnail."
      );
      setError(normalized);
      throw err;
    } finally {
      generateInFlight.current = false;
      setThumbnailLoading(false);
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
        prompt,
        setPrompt,
        style,
        setStyle,
        aspectRatio,
        setAspectRatio,
        thumbnailLoading,
        error,
        clearError,
        generate,
        regenerate,
        fetchHistory,
        removeThumbnail,
      }}
    >
      {children}
    </ThumbnailContext.Provider>
  );
};
