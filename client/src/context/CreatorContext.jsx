import { useRef, useState } from "react";
import {
  generateTitles,
  generateDescription,
  generateTags,
} from "../services/creator.service";
import { CreatorContext } from "./creatorStore";
import { normalizeApiError } from "../utils/errorNormalizer";

export const CreatorProvider = ({ children }) => {
  const [titles, setTitles] = useState([]);
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState([]);

  const [titlesLoading, setTitlesLoading] = useState(false);
  const [descriptionLoading, setDescriptionLoading] = useState(false);
  const [tagsLoading, setTagsLoading] = useState(false);

  const [titlesError, setTitlesError] = useState(null);
  const [descriptionError, setDescriptionError] = useState(null);
  const [tagsError, setTagsError] = useState(null);

  const titlesInFlight = useRef(false);
  const descriptionInFlight = useRef(false);
  const tagsInFlight = useRef(false);

  const getTitles = async (prompt) => {
    if (titlesInFlight.current) return null;
    try {
      titlesInFlight.current = true;
      setTitlesLoading(true);
      setTitlesError(null);
      const res = await generateTitles(prompt);
      setTitles(res.data || []);
      return res.data;
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to generate titles.");
      setTitlesError(normalized);
      throw err;
    } finally {
      titlesInFlight.current = false;
      setTitlesLoading(false);
    }
  };

  const getDescription = async (prompt) => {
    if (descriptionInFlight.current) return null;
    try {
      descriptionInFlight.current = true;
      setDescriptionLoading(true);
      setDescriptionError(null);
      const res = await generateDescription(prompt);
      setDescription(res.data || "");
      return res.data;
    } catch (err) {
      const normalized = normalizeApiError(
        err,
        "Failed to generate description."
      );
      setDescriptionError(normalized);
      throw err;
    } finally {
      descriptionInFlight.current = false;
      setDescriptionLoading(false);
    }
  };

  const getTags = async (prompt) => {
    if (tagsInFlight.current) return null;
    try {
      tagsInFlight.current = true;
      setTagsLoading(true);
      setTagsError(null);
      const res = await generateTags(prompt);
      setTags(res.data || []);
      return res.data;
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to generate tags.");
      setTagsError(normalized);
      throw err;
    } finally {
      tagsInFlight.current = false;
      setTagsLoading(false);
    }
  };

  const clearToolError = (tool) => {
    if (tool === "titles") setTitlesError(null);
    if (tool === "description") setDescriptionError(null);
    if (tool === "tags") setTagsError(null);
  };

  return (
    <CreatorContext.Provider
      value={{
        titles,
        description,
        tags,
        titlesLoading,
        descriptionLoading,
        tagsLoading,
        titlesError,
        descriptionError,
        tagsError,
        clearToolError,
        getTitles,
        getDescription,
        getTags,
      }}
    >
      {children}
    </CreatorContext.Provider>
  );
};
