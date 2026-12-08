import { useCallback, useEffect, useState } from "react";
import {
  THEME_STORAGE_KEY,
  ThemeContext,
  VALID_THEMES,
  applyResolvedTheme,
  getStoredThemePreference,
  getSystemTheme,
  resolveThemePreference,
} from "./themeStore";

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(() => getStoredThemePreference());
  const [systemTheme, setSystemTheme] = useState(() => getSystemTheme());

  const resolvedTheme = theme === "system" ? systemTheme : theme;

  useEffect(() => {
    applyResolvedTheme(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = (event) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };

    mediaQuery.addEventListener("change", handleMediaChange);
    return () => {
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next = VALID_THEMES.includes(event.newValue)
        ? event.newValue
        : "system";
      setThemeState(next);
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const setTheme = useCallback((nextPreference) => {
    const valid = VALID_THEMES.includes(nextPreference)
      ? nextPreference
      : "system";

    setThemeState(valid);
    applyResolvedTheme(resolveThemePreference(valid));

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
