import { describe, expect, it } from "vitest";
import { AMOUNTS_AUTO_HIDE_AFTER_MS, shouldHideAmountsAfterAbsence } from "./amountsPrivacy";

describe("shouldHideAmountsAfterAbsence", () => {
  it("is 2 minutes", () => {
    expect(AMOUNTS_AUTO_HIDE_AFTER_MS).toBe(120_000);
  });

  it("keeps amounts after a short absence, hides after a longer one", () => {
    expect(shouldHideAmountsAfterAbsence(1000, 1000 + 30_000)).toBe(false);
    expect(shouldHideAmountsAfterAbsence(1000, 1000 + 120_000)).toBe(false); // exactly 2 min: still ok
    expect(shouldHideAmountsAfterAbsence(1000, 1000 + 120_001)).toBe(true);
  });

  it("does nothing when the app never left the screen", () => {
    expect(shouldHideAmountsAfterAbsence(null, 999_999_999)).toBe(false);
  });
});
