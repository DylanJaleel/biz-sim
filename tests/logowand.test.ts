import { describe, expect, it } from "vitest";
import { firmenLogo, ZEICHENBREITE } from "@/lib/firmen-logo";
import { SECTORS } from "@/lib/game/dealgen";
import { aufWand, felder, WAND_FLAECHE } from "@/lib/logowand";

describe("Logowand", () => {
  it("liegt im Bild dort, wo die Wand steht", () => {
    // Eckpunkte aus der 3D-Szene.
    expect(aufWand(1.4, 3.1)[0]).toBeCloseTo(298.2, 0);
    expect(aufWand(18.4, 0.1)[1]).toBeCloseTo(508.3, 0);
  });

  it("zeigt jede Firma und dein Zeichen, nichts ragt über den Rand", () => {
    for (let n = 1; n <= 7; n++) {
      const f = felder(n);
      expect(new Set(f.map((x) => x.logo))).toEqual(new Set([-1, ...Array.from({ length: n }, (_, i) => i)]));
      expect(f.every((x) => x.z < WAND_FLAECHE.oben - 0.2 && x.z > WAND_FLAECHE.unten + 0.2)).toBe(true);
    }
  });

  it("gibt jeder Firma ein festes Logo, das Gewerbe steht klein darunter", () => {
    expect(firmenLogo("Dachdecker Haas", "Bau und Handwerk")).toMatchObject({ klein: "DACHDECKER" });
    expect(firmenLogo("Dachdecker Haas", "Bau und Handwerk").gross.toLowerCase()).toBe("haas");
    expect(firmenLogo("Palettepuls", "Logistik").klein).toBeUndefined();
    const namen = SECTORS.flatMap((s) => [...s.ideas, ...s.mittelstand].map((t) => [t.name.join(""), s.sector] as const));
    const arten = new Set(namen.map(([n, s]) => firmenLogo(n, s).schrift));
    expect(arten.size).toBe(Object.keys(ZEICHENBREITE).length);
    for (const [n, s] of namen) expect(firmenLogo(n, s).gross.length).toBeGreaterThan(1);
  });
});
