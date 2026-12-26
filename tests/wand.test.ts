import { describe, expect, it } from "vitest";
import { TROPHIES } from "@/lib/game/trophies";
import type { GameState, Startup } from "@/lib/game/types";
import { WAND } from "@/lib/heim";
import { blockFarbe, wandView } from "@/lib/wand-view";
import { ownedGame, company } from "./helpers/owned";

const ALLE = WAND.spalten * WAND.zeilen;

function spiel(verkaeufe: number[], stuecke: number): GameState {
  const g = ownedGame(60, 4, 9_000_000);
  const s = g.state;
  const vor = company(s, g.id);
  s.trophies = TROPHIES.slice(0, stuecke).map((t) => ({ id: t.id, month: 5, seen: true }));
  verkaeufe.forEach((erloes, i) =>
    s.startups.push({ ...structuredClone(vor), id: `v${i}`, name: `Firma ${i}`, status: erloes > 0 ? "sold" : "dead", exitValue: erloes, playerCost: 1e6, history: [{ ...vor.history.at(-1)!, month: 10 }] } as Startup),
  );
  return s;
}
const echte = (l: ReturnType<typeof wandView>) => l.filter((f) => f.art === "deal" || f.art === "stueck");

describe("Vitrine im Arbeitszimmer", () => {
  it("fills one wall and never shows an insolvency", () => {
    const l = wandView(spiel([30e6, 0, 700e6], 3));
    expect(l).toHaveLength(ALLE);
    expect(echte(l)).toHaveLength(5);
    expect(l.filter((f) => f.art === "deal").map((f) => f.farbe).sort()).toEqual(["schwarz", "silber"]);
  });

  it("grows by another wall instead of dropping pieces, best sales first", () => {
    const preise = Array.from({ length: 45 }, (_, i) => (i + 1) * 1e6);
    const s = spiel(preise, TROPHIES.length);
    const l = wandView(s);
    expect(l.length % ALLE).toBe(0);
    expect(l.length).toBeGreaterThan(ALLE);
    expect(echte(l)).toHaveLength(45 + TROPHIES.length);
    expect(new Set(l.map((f) => f.id)).size).toBe(l.length);
    expect(l.slice(0, ALLE).some((f) => f.name === "Firma 44")).toBe(true);
    expect(l.slice(0, ALLE).some((f) => f.name === "Firma 0")).toBe(false);
  });

  it("keeps room for the next goals even when everything is full", () => {
    const l = wandView(spiel(Array(40).fill(2e6), 20));
    const ziele = l.slice(0, ALLE).filter((f) => f.art === "leer");
    expect(ziele.length).toBeGreaterThan(0);
    for (const z of ziele) expect(z.weit).toBeLessThan(1);
  });

  it("puts a new piece on the first wall and marks it", () => {
    const s = spiel(Array.from({ length: 45 }, (_, i) => (i + 1) * 1e6), 20);
    s.startups.find((x) => x.id === "v0")!.history.at(-1)!.month = s.month;
    expect(wandView(s).slice(0, ALLE).find((f) => f.name === "Firma 0")?.neu).toBe(true);
  });

  it("makes the block nobler with the price", () => {
    expect([1e6, 5e6, 20e6, 100e6, 500e6].map(blockFarbe)).toEqual(["weiss", "bronze", "silber", "gold", "schwarz"]);
  });
});
