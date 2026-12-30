import { describe, expect, it } from "vitest";
import { firmenLogo, hausfarbe, HAUSFARBEN, hausname } from "@/lib/firmen-logo";
import { cockpitRows } from "@/lib/game/cockpit";
import { zeichenVon } from "@/lib/game/marke";
import { newGame } from "@/lib/game/engine";
import type { GameState } from "@/lib/game/types";

describe("Firmenzeichen", () => {
  it("schreibt am Haus eines Kunden nur den Eigennamen", () => {
    expect(["Family Office Thalberg", "Kanzlei Vogt & Partner", "Brenner Konzern", "Stadtsparkasse"].map(hausname)).toEqual(["THALBERG", "VOGT & PARTNER", "BRENNER", "STADTSPARKASSE"]);
  });

  it("bleibt je Firma immer gleich und verteilt die Hausfarben", () => {
    const namen = Array.from({ length: 200 }, (_, i) => `Firma ${i} Muster`);
    expect(firmenLogo("Palettepuls", "Logistik")).toEqual(firmenLogo("Palettepuls", "Logistik"));
    expect(namen.map(hausfarbe)).toEqual(namen.map(hausfarbe));
    expect(new Set(namen.map(hausfarbe)).size).toBe(HAUSFARBEN.length);
  });

  it("zeigt dein eigenes Zeichen nur bei Firmen, die ganz deinen Namen tragen", () => {
    const marke = { name: "Jaleel Ventures", zeichen: "dj", farbe: "nacht", firmen: { a: "voll", b: "zusatz" } } as unknown as GameState["marke"];
    expect(zeichenVon({ marke }, "a")?.zeichen).toBe("dj");
    expect(zeichenVon({ marke }, "b")).toBeNull();
    expect(zeichenVon({ marke: undefined } as Pick<GameState, "marke">, "a")).toBeNull();
  });

  it("gibt dem Portfolio Branche und Zeichen mit", () => {
    for (const r of cockpitRows(newGame(7))) expect(r.sector.length).toBeGreaterThan(2);
  });
});
