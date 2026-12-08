import { createContext, useContext } from "react";

export const THEME_STORAGE_KEY = "png-studios-theme";
export const VALID_THEMES = ["light", "dark", "system"];

export const ThemeContext = createContext(null);

export const getStoredThemePreference = () => {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.includes(stored) ? stored : "system";
  } catch {
    return "system";
  }
};

export const getSystemTheme = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

export const resolveThemePreference = (preference) => {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  return getSystemTheme();
};

export const applyResolvedTheme = (resolved) => {
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  if (resolved === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
};
