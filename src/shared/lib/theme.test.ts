import { beforeEach, describe, expect, it } from "vitest";
import { applyTheme, getStoredTheme, setTheme } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it("defaults to classic and ignores junk values", () => {
    expect(getStoredTheme()).toBe("classic");
    window.localStorage.setItem("app-theme", "neon");
    expect(getStoredTheme()).toBe("classic");
  });

  it("setTheme stores and applies; applyTheme only applies", () => {
    setTheme("teal");
    expect(getStoredTheme()).toBe("teal");
    expect(document.documentElement.dataset.theme).toBe("teal");
    applyTheme("classic");
    expect(document.documentElement.dataset.theme).toBe("classic");
    expect(getStoredTheme()).toBe("teal");
  });
});
