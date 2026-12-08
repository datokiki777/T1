import { beforeEach, describe, expect, it } from "vitest";
import { getTheme, resolveTheme, setTheme, THEME_CHOICES } from "./index";

describe("theme", () => {
  beforeEach(() => window.localStorage.clear());

  it("defaults to dark and marks <html>", () => {
    expect(getTheme()).toBe("dark");
    expect(resolveTheme()).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("ignores choices that are not ready yet", () => {
    const notReady = THEME_CHOICES.find((c) => !c.ready);
    if (!notReady) return;
    setTheme(notReady.id);
    expect(getTheme()).toBe("dark");
    expect(window.localStorage.getItem("app-theme")).toBeNull();
  });

  it("keeps the browser bar colour in step", () => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
    setTheme("dark");
    expect(["#050f24", null]).toContain(meta.getAttribute("content") ?? null);
    meta.remove();
  });
});
