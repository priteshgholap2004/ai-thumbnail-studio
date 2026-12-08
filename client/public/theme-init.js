(function () {
  var STORAGE_KEY = "png-studios-theme";
  var preference = "system";

  try {
    var stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      preference = stored;
    }
  } catch {
    preference = "system";
  }

  var resolved = preference;
  if (preference === "system") {
    var mql =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    resolved = mql && mql.matches ? "dark" : "light";
  }

  var root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  if (resolved === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
})();
