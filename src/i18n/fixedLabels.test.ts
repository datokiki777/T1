import { describe, expect, it } from "vitest";

/**
 * Size rule: no language may resize a button. A button whose label is a bare
 * `{t("key")}` takes its width from the translation, so it must use
 * <FixedLabel k="key" /> instead (English sets the size; longer words are cut
 * with a "." and listed in Settings -> Abbreviations automatically).
 * Truly intentional exceptions: add `data-raw-label` to the <button>.
 */
const BARE_LABEL = /<button\b((?:[^>]|=>)*)>\s*\{\s*(?:t|tr)\(\s*["'][^"']+["']\s*\)\s*\}\s*<\/button>/g;

export function findBareLabelButtons(source: string): string[] {
  return [...source.matchAll(BARE_LABEL)].filter((m) => !m[1].includes("data-raw-label")).map((m) => m[0].replace(/\s+/g, " ").slice(0, 90));
}

describe("fixed-size labels", () => {
  it("the scanner itself catches a bare translated label and honours the opt-out", () => {
    expect(findBareLabelButtons('<button onClick={() => go()}>{t("a.b")}</button>')).toHaveLength(1);
    expect(findBareLabelButtons('<button>\n  {tr("a.b")}\n</button>')).toHaveLength(1);
    expect(findBareLabelButtons('<button><FixedLabel k="a.b" /></button>')).toHaveLength(0);
    expect(findBareLabelButtons('<button data-raw-label>{t("a.b")}</button>')).toHaveLength(0);
  });

  it("every button in the app uses FixedLabel for its translated label", () => {
    const files = import.meta.glob(["../**/*.tsx", "!../**/*.test.tsx", "!../app/ErrorBoundary.tsx"], { eager: true, query: "?raw", import: "default" }) as Record<string, string>;
    const offenders = Object.entries(files).flatMap(([path, src]) => findBareLabelButtons(src).map((b) => `${path.replace("../", "src/")}: ${b}`));
    expect(offenders, "Use <FixedLabel k=\"...\" /> inside the button (or add data-raw-label if it must follow the text)").toEqual([]);
  });
});
