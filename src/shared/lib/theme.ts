export type Theme = "classic" | "teal";

export const THEMES: { id: Theme; label: string }[] = [
  { id: "classic", label: "Classic (blue)" },
  { id: "teal", label: "Teal" },
];

const KEY = "app-theme";

export function getStoredTheme(): Theme {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "teal" ? "teal" : "classic";
  } catch {
    return "classic";
  }
}

/** Puts the theme on <html data-theme="…"> (CSS in index.css does the rest). */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    /* private mode etc. — the theme just won't be remembered */
  }
  applyTheme(theme);
}
