import { useRef, useState } from "react";
import {
  generateTitles,
  generateDescription,
  generateTags,
  generateContentPackage,
} from "../services/creator.service";
import { CreatorContext } from "./creatorStore";
import { useAuth } from "./authStore";
import { normalizeApiError } from "../utils/errorNormalizer";

export const CreatorProvider = ({ children }) => {
  const { updateCredits } = useAuth();
  const [titles, setTitles] = useState([]);
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState([]);
  const [contentPackage, setContentPackage] = useState(null);

  const [titlesLoading, setTitlesLoading] = useState(false);
  const [descriptionLoading, setDescriptionLoading] = useState(false);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [packageLoading, setPackageLoading] = useState(false);

  const [titlesError, setTitlesError] = useState(null);
  const [descriptionError, setDescriptionError] = useState(null);
  const [tagsError, setTagsError] = useState(null);
  const [packageError, setPackageError] = useState(null);

  const titlesInFlight = useRef(false);
  const descriptionInFlight = useRef(false);
  const tagsInFlight = useRef(false);
  const packageInFlight = useRef(false);

  const getTitles = async (prompt) => {
    if (titlesInFlight.current) return null;
    try {
      titlesInFlight.current = true;
      setTitlesLoading(true);
      setTitlesError(null);
      const res = await generateTitles(prompt);
      setTitles(res.data || []);
      if (typeof res?.credits === "number") updateCredits(res.credits);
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
      if (typeof res?.credits === "number") updateCredits(res.credits);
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
      if (typeof res?.credits === "number") updateCredits(res.credits);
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

  const getContentPackage = async (prompt) => {
    if (packageInFlight.current) return null;
    try {
      packageInFlight.current = true;
      setPackageLoading(true);
      setPackageError(null);
      const res = await generateContentPackage(prompt);
      const pkg = res.data || null;
      setContentPackage(pkg);
      if (typeof res?.credits === "number") updateCredits(res.credits);
      if (pkg?.titles?.length) setTitles(pkg.titles);
      if (pkg?.description) setDescription(pkg.description);
      if (pkg?.tags?.length) setTags(pkg.tags);
      return pkg;
    } catch (err) {
      const normalized = normalizeApiError(
        err,
        "Failed to generate content package."
      );
      setPackageError(normalized);
      throw err;
    } finally {
      packageInFlight.current = false;
      setPackageLoading(false);
    }
  };

  const clearToolError = (tool) => {
    if (tool === "titles") setTitlesError(null);
    if (tool === "description") setDescriptionError(null);
    if (tool === "tags") setTagsError(null);
    if (tool === "package") setPackageError(null);
  };

  return (
    <CreatorContext.Provider
      value={{
        titles,
        description,
        tags,
        contentPackage,
        titlesLoading,
        descriptionLoading,
        tagsLoading,
        packageLoading,
        titlesError,
        descriptionError,
        tagsError,
        packageError,
        clearToolError,
        getTitles,
        getDescription,
        getTags,
        getContentPackage,
      }}
    >
      {children}
    </CreatorContext.Provider>
  );
};
