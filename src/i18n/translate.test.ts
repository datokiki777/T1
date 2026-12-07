import { describe, expect, it } from "vitest";
import { baseKeysOf, interpolate, placeholdersOf, pluralCategory, translate } from "./translate";
import { en } from "./locales/en";

const dicts = {
  en: { hello: "Hello {name}", days_one: "{count} day", days_other: "{count} days", only_en: "English only" },
  ru: { hello: "Привет {name}", days_one: "{count} день", days_few: "{count} дня", days_other: "{count} дней" },
  ka: { hello: "გამარჯობა {name}", days_other: "{count} დღე" },
};

describe("translate", () => {
  it("interpolates params and leaves unknown placeholders visible", () => {
    expect(interpolate("A {x} B {y}", { x: 1 })).toBe("A 1 B {y}");
    expect(interpolate("plain")).toBe("plain");
  });

  it("uses the active language, then falls back to English, then to the key", () => {
    expect(translate(dicts, "en", "ka", "hello", { name: "Dato" })).toBe("გამარჯობა Dato");
    expect(translate(dicts, "en", "ka", "only_en")).toBe("English only");
    expect(translate(dicts, "en", "ka", "nope")).toBe("nope");
    expect(translate(dicts, "en", "xx", "hello", { name: "A" })).toBe("Hello A");
  });

  it("picks plural variants per language rules", () => {
    expect(translate(dicts, "en", "en", "days", { count: 1 })).toBe("1 day");
    expect(translate(dicts, "en", "en", "days", { count: 3 })).toBe("3 days");
    expect(translate(dicts, "en", "ru", "days", { count: 2 })).toBe("2 дня");
    expect(translate(dicts, "en", "ru", "days", { count: 5 })).toBe("5 дней");
    expect(translate(dicts, "en", "ru", "days", { count: 21 })).toBe("21 день");
    // A language whose dictionary only has `_other` always uses it.
    expect(translate(dicts, "en", "ka", "days", { count: 1 })).toBe("1 დღე");
  });

  it("pluralCategory follows Intl rules", () => {
    expect(pluralCategory("en", 1)).toBe("one");
    expect(pluralCategory("en", 0)).toBe("other");
  });

  it("helpers describe a dictionary", () => {
    expect(placeholdersOf("{b} and {a} and {a}")).toEqual(["a", "b"]);
    expect(baseKeysOf(dicts.en)).toEqual(["days", "hello", "only_en"]);
  });
});

describe("English dictionary", () => {
  it("has no empty strings, and plural groups always include _other", () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value.length, key).toBeGreaterThan(0);
    }
    const keys = Object.keys(en);
    for (const k of keys.filter((k) => k.endsWith("_one"))) {
      expect(keys, `${k} needs a matching _other`).toContain(k.replace(/_one$/, "_other"));
    }
  });
});
