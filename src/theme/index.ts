import { useSyncExternalStore } from "react";

/**
 * Colour theme: "dark" (the original look), "light", or "auto" (follows the
 * phone's day/night setting). The choice is remembered; the resolved theme is
 * written to <html data-theme> where CSS picks the matching variable set, and
 * to <meta name="theme-color"> so the browser bar matches.
 */
export type ThemeChoice = "dark" | "light" | "auto";
export type ResolvedTheme = "dark" | "light";

/** A choice is listed but disabled while its screens are unfinished (ready: false). */
export const THEME_CHOICES: { id: ThemeChoice; ready: boolean }[] = [
  { id: "dark", ready: true },
  { id: "light", ready: true },
  { id: "auto", ready: true },
];

const STORAGE_KEY = "app-theme";
const BAR_COLOR: Record<ResolvedTheme, string> = { dark: "#050f24", light: "#c6d2e4" };

function isAvailable(id: unknown): id is ThemeChoice {
  return THEME_CHOICES.some((c) => c.id === id && c.ready);
}

function readStored(): ThemeChoice {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (isAvailable(v)) return v;
  } catch {
    /* storage blocked */
  }
  return "dark";
}

const media = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
let choice: ThemeChoice = typeof window === "undefined" ? "dark" : readStored();
const listeners = new Set<() => void>();

export function resolveTheme(c: ThemeChoice = choice): ResolvedTheme {
  if (c === "auto") return media?.matches ? "light" : "dark";
  return c;
}

function apply(): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme();
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR_COLOR[resolved]);
}

apply();
// "Auto" follows the phone live (e.g. the evening switch to night mode).
media?.addEventListener?.("change", () => {
  if (choice !== "auto") return;
  apply();
  listeners.forEach((l) => l());
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTheme(): ThemeChoice {
  return choice;
}

export function setTheme(next: ThemeChoice): void {
  if (!isAvailable(next) || next === choice) return;
  choice = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* not remembered, still applied */
  }
  apply();
  listeners.forEach((l) => l());
}

/** Re-renders the component when the theme choice changes. */
export function useTheme(): ThemeChoice {
  return useSyncExternalStore(subscribe, getTheme);
}
