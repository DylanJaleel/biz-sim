import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const WURZEL = "app/(app)";
const unter = (pfad: string) => readdirSync(pfad, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${pfad}/${d.name}`);

describe("Seiten", () => {
  it("jede Ebene mit Unterseiten baut verlassene Seiten ab, sonst sperren sie das Spiel", () => {
    const pruefe = (pfad: string) => {
      const kinder = unter(pfad);
      if (kinder.length > 0) expect(existsSync(`${pfad}/template.tsx`), pfad).toBe(true);
      kinder.forEach(pruefe);
    };
    pruefe(WURZEL);
  });
});
