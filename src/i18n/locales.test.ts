import { describe, expect, it } from "vitest";
import { en } from "./locales/en";
import { LOCALES } from "./index";
import { baseKeysOf, placeholdersOf } from "./translate";

/**
 * Every language added to LOCALES must be complete and consistent with
 * English. Add a language by creating `locales/<id>.ts` and listing it in
 * `index.ts`; this test then guards it automatically.
 */
describe("registered languages", () => {
  const modules = import.meta.glob("./locales/*.ts", { eager: true }) as Record<string, Record<string, Record<string, string>>>;
  const byId = Object.fromEntries(
    Object.entries(modules).map(([path, mod]) => [path.replace("./locales/", "").replace(".ts", ""), Object.values(mod).find((v) => typeof v === "object")!])
  );

  it("every registered language has a dictionary file", () => {
    for (const l of LOCALES) expect(byId[l.id], l.id).toBeDefined();
  });

  for (const l of LOCALES.filter((l) => l.id !== "en")) {
    it(`${l.id}: has every English key and the same {placeholders}`, () => {
      const dict = byId[l.id];
      const missing = baseKeysOf(en).filter((k) => !baseKeysOf(dict).includes(k));
      expect(missing, `missing in ${l.id}`).toEqual([]);
      for (const [key, value] of Object.entries(dict)) {
        const enKey = key in en ? key : key.replace(/_(zero|one|two|few|many)$/, "_other");
        const source = (en as Record<string, string>)[enKey];
        expect(source, `${l.id} has unknown key ${key}`).toBeDefined();
        expect(placeholdersOf(value), `${l.id}:${key} placeholders`).toEqual(placeholdersOf(source));
      }
    });
  }
});
