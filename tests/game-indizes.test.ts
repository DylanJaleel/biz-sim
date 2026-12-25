import { describe, expect, it } from "vitest";
import { INDEX, INDIZES, indexDef, indexMonat, indexView, istPruefung, naechstePruefung, passend, platz, rueckkaufSumme, schwelle, usaKosten } from "../lib/game/indizes";
import type { GameState, Notierung, Startup } from "../lib/game/types";
import { act } from "./helpers/owned";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;
const summe = (s: Startup) => s.stake + s.capTable.reduce((n, h) => n + h.pct, 0);

function boerse(kurs: number, extra: Partial<Notierung> = {}): GameState {
  const s = mitFirma({ revenue: 40e6, opex: 12e6, growth: 0.02, cash: 3e9 }, { stage: 5, paper: kurs });
  const x = firma(s);
  const rest = x.capTable.reduce((n, h) => n + h.pct, 0);
  x.stake = 50;
  x.capTable = [...x.capTable.map((h) => ({ ...h, pct: (h.pct * 25) / rest })), { id: "boerse", name: "Börse", kind: "investor", pct: 25 }];
  x.notiert = { seit: 1, start: kurs, kurs, aufschlag: 1.2, verlauf: [kurs], ausblick: "realistisch", basis: 1, tempo: 0.01, zahlen: 99, verfehlt: 0, geliefert: 0, ...extra };
  while (!istPruefung(s.month)) s.month++;
  return s;
}

describe("Aufstieg und Abstieg", () => {
  it("geprüft wird viermal im Jahr, dazwischen passiert nichts", () => {
    const s = boerse(2e9);
    expect(naechstePruefung(s.month) - s.month).toBe(3);
    s.month++;
    indexMonat(ctxFuer(s), []);
    expect(firma(s).notiert!.index).toBeUndefined();
  });

  it("jeder Index ist mit genug Börsenwert erreichbar, der höchste passende gewinnt", () => {
    for (const d of INDIZES) {
      const s = boerse(schwelle(d, 100) * 1.2, d.id === "sp500" ? { sitz: "usa" } : {});
      const vorher = firma(s).notiert!.kurs;
      const notes: string[] = [];
      indexMonat(ctxFuer(s), notes);
      expect(firma(s).notiert!.index!.id).toBe(d.id);
      expect(firma(s).notiert!.kurs).toBeGreaterThan(vorher);
      expect(notes.join()).toContain(d.name);
      expect(s.news[0]!.title).toContain(d.name);
    }
    expect(passend(firma(boerse(500e6)), 20)).toBeNull();
  });

  it("der S&P 500 verlangt einen Sitz in den USA und Gewinn", () => {
    expect(passend(firma(boerse(30e9)), 20)!.id).toBe("dax");
    const s = boerse(30e9, { sitz: "usa" });
    expect(passend(firma(s), 20)!.id).toBe("sp500");
    firma(s).metrics.opex = 1e9;
    expect(passend(firma(s), 20)).toBeNull();
  });

  it("wer zu klein wird, hat ein Quartal Zeit, dann steigt er ab", () => {
    const s = boerse(3e9, { index: { id: "mdax", seit: 5 } });
    indexMonat(ctxFuer(s), []);
    expect(firma(s).notiert!.index).toMatchObject({ id: "mdax", warn: s.month + 3 });
    expect(s.mails.some((m) => m.action === "indizes")).toBe(true);
    const gerettet = structuredClone(s);
    s.month += 3;
    indexMonat(ctxFuer(s), []);
    expect(firma(s).notiert!.index!.id).toBe("sdax");
    expect(firma(s).notiert!.kurs).toBeLessThan(3e9);
    gerettet.month += 3;
    firma(gerettet).notiert!.kurs = 4.2e9;
    indexMonat(ctxFuer(gerettet), []);
    expect(firma(gerettet).notiert!.index).toEqual({ id: "mdax", seit: 5 });
  });

  it("die Latte steigt mit den Jahren, und der Platz passt zum Wert", () => {
    const dax = indexDef("dax");
    expect(schwelle(dax, 96 + 120)).toBeGreaterThan(schwelle(dax, 96) * 1.4);
    expect(platz(dax, schwelle(dax, 50), 50)).toBe(40);
    expect(platz(dax, 1e12, 50)).toBe(1);
  });
});

describe("Was du tun kannst", () => {
  it("beim Tag mit den Fonds zählt, ob die Botschaft zu den Zahlen passt", () => {
    const s = boerse(3e9);
    const gut = act(s, { type: "indizes", startupId: ID, move: "tag", botschaft: "wachstum" });
    expect(firma(gut).notiert!.kurs).toBeGreaterThan(3e9);
    firma(s).metrics.growth = 0.001;
    const schlecht = act(s, { type: "indizes", startupId: ID, move: "tag", botschaft: "wachstum" });
    expect(firma(schlecht).notiert!.kurs).toBeLessThan(3e9);
    expect(() => act(gut, { type: "indizes", startupId: ID, move: "tag", botschaft: "gewinn" })).toThrow(/Wieder in 12/);
  });

  it("der Rückkauf hebt deinen Anteil, und alle Anteile bleiben hundert Prozent", () => {
    const s = boerse(3e9);
    const v = indexView(s, firma(s))!;
    const n = act(s, { type: "indizes", startupId: ID, move: "rueckkauf" });
    expect(firma(s).metrics.cash - firma(n).metrics.cash).toBe(rueckkaufSumme(firma(s)));
    expect(firma(n).stake).toBeCloseTo(v.rueckkauf.anteil, 5);
    expect(summe(firma(n))).toBeCloseTo(100, 5);
    expect(() => act(n, { type: "indizes", startupId: ID, move: "rueckkauf" })).toThrow();
  });

  it("der Weg nach Amerika kostet, was dort steht, und beendet die deutschen Indizes", () => {
    const s = boerse(12e9, { index: { id: "mdax", seit: 3 } });
    for (const weg of ["umzug", "zukauf"] as const) {
      const n = act(s, { type: "indizes", startupId: ID, move: "umzug", weg });
      expect(firma(s).metrics.cash - firma(n).metrics.cash).toBe(usaKosten(firma(s), weg));
      expect(firma(n).notiert).toMatchObject({ sitz: "usa" });
      expect(firma(n).notiert!.index).toBeUndefined();
      expect(n.reputation).toBe(weg === "umzug" ? s.reputation - 5 : s.reputation);
      expect(() => act(n, { type: "indizes", startupId: ID, move: "umzug", weg })).toThrow();
    }
    expect(() => act(boerse(INDEX.usa.ab / 2), { type: "indizes", startupId: ID, move: "umzug", weg: "umzug" })).toThrow(/Lohnt sich ab/);
  });
});

it("die Tabelle ist lückenlos sortiert, auch draußen und auf Platz eins", () => {
  for (const [kurs, extra] of [[200e6, {}], [900e6, {}], [5e9, { index: { id: "mdax", seit: 3 } }], [900e9, { index: { id: "stoxx", seit: 3 } }], [2e9, { sitz: "usa" }]] as [number, Partial<Notierung>][]) {
    const s = boerse(kurs, extra);
    const v = indexView(s, firma(s))!;
    expect(v.tabelle.filter((x) => x.du)).toHaveLength(1);
    const werte = v.tabelle.map((x) => x.wert);
    expect(werte).toEqual([...werte].sort((a, b) => b - a));
    expect(v.tabelle.map((x) => x.platz)).toEqual([...v.tabelle.map((x) => x.platz)].sort((a, b) => a - b));
    expect(JSON.stringify(v)).not.toMatch(/NaN|null,"text|undefined/);
  }
  expect(validAction({ type: "indizes", startupId: ID, move: "tag", botschaft: "gewinn" })).toBe(true);
  expect(validAction({ type: "indizes", startupId: ID, move: "umzug", weg: "mond" })).toBe(false);
});
