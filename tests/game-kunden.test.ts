import { describe, expect, it } from "vitest";
import { KUNDEN, kundenMonat, kundenSatz, kundenView, kundenVon } from "../lib/game/kunden";
import { GRUENDE, STIMMEN, type Grund } from "../lib/game/kunden-texte";
import type { GameState, Metrics, Startup } from "../lib/game/types";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";
import { act } from "./helpers/owned";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;
function spiel(m: Partial<Metrics> = {}): GameState {
  const s = mitFirma({ revenue: 800_000, cash: 4e6, team: 50, morale: 70, grossMargin: 0.5, ...m }, { stage: 2, paper: 20e6 });
  const f = firma(s);
  f.metrics.axes = { management: 60, product: 60, market: 60, edge: 60, finance: 60, ...m.axes };
  const rest = f.capTable.reduce((n, h) => n + h.pct, 0);
  f.stake = 60;
  f.capTable = f.capTable.map((h) => ({ ...h, pct: (h.pct * 40) / rest }));
  return s;
}
const monate = (s: GameState, n: number, notes: string[] = []) => {
  for (let i = 0; i < n; i++) {
    s.month++;
    kundenMonat(ctxFuer(s), notes);
  }
  return s;
};
/** Bringt einen Grund zum Kippen, jeder auf seinem eigenen Weg. */
const KIPPT: Record<Grund, (s: GameState) => void> = {
  preis: (s) => (firma(s).metrics.grossMargin = 0.62),
  qualitaet: (s) => (firma(s).metrics.axes.product = 12),
  service: (s) => (firma(s).metrics.morale = 10),
  bekannt: (s) => (firma(s).metrics.axes.market = 10),
};

describe("Kundenstimmen", () => {
  it("eine gesunde Firma verliert niemanden, und jede Zahl hat Satz und Grund", () => {
    const s = monate(spiel(), 6);
    expect(firma(s).kunden!.offen).toBeUndefined();
    expect(firma(s).metrics.revenue).toBe(800_000);
    for (const z of kundenView(s, firma(s))!.zeilen) {
      expect(z.stimme.length).toBeGreaterThan(5);
      expect(z.warum).toMatch(/\d/);
    }
  });

  it("jeder Grund kippt aus seiner eigenen Ursache, kostet Umsatz und meldet sich per Post", () => {
    for (const g of GRUENDE) {
      const s = spiel();
      kundenMonat(ctxFuer(s), []);
      KIPPT[g](s);
      monate(s, 6);
      expect(firma(s).metrics.revenue, g).toBeLessThan(800_000);
      const mail = s.mails.find((m) => m.action === "kunden");
      expect(mail, g).toBeTruthy();
      expect(kundenView(s, firma(s))!.zeilen.find((z) => z.k === g)!.stufe).toBe("schlecht");
    }
  });

  it("alle zwölf Antworten gehen, und nach drei Monaten steht da, was sie brachten", () => {
    for (const g of GRUENDE)
      for (const wahl of [0, 1, 2] as const) {
        const s = spiel();
        kundenMonat(ctxFuer(s), []);
        KIPPT[g](s);
        while (!firma(s).kunden!.offen && s.month < 40) monate(s, 1);
        const k = firma(s).kunden!.offen!.k;
        expect(k).toBe(g);
        const vorher = firma(s).kunden!.werte[g];
        const x = act(s, { type: "kunden", startupId: ID, wahl });
        expect(() => act(x, { type: "kunden", startupId: ID, wahl })).toThrow();
        const notes: string[] = [];
        monate(x, 3, notes);
        expect(firma(x).kunden!.werte[g], `${g} ${wahl}`).toBeGreaterThan(vorher - 12);
        expect(notes.some((n) => n.includes("statt"))).toBe(true);
      }
  });

  it("wer nicht antwortet, bekommt es gesagt, und dieselbe Firma meldet sich nicht ständig", () => {
    const s = spiel();
    kundenMonat(ctxFuer(s), []);
    KIPPT.qualitaet(s);
    const notes: string[] = [];
    monate(s, 12, notes);
    expect(notes.filter((n) => n.includes("keine Antwort"))).toHaveLength(1);
    expect(s.mails.filter((m) => m.action === "kunden")).toHaveLength(1);
    expect(firma(s).kunden!.naechste).toBeGreaterThanOrEqual(s.month - 12 + KUNDEN.pause);
  });

  it("leere Kasse sperrt teure Antworten, eine geht immer", () => {
    for (const g of GRUENDE) {
      const s = spiel({ cash: 0 });
      firma(s).kunden = { ...kundenVon(firma(s)), offen: { k: g, bis: 99 } };
      expect(kundenView(s, firma(s))!.offen!.wege.some((w) => !w.sperre)).toBe(true);
    }
  });

  it("die Stimmen wechseln von Quartal zu Quartal", () => {
    const s = spiel();
    const saetze = new Set(Array.from({ length: 24 }, () => ((s.month += 3), kundenView(s, firma(s))!.zeilen.map((z) => z.stimme).join())));
    expect(saetze.size).toBeGreaterThan(15);
    const alle = Object.values(STIMMEN).flatMap((a) => Object.values(a).flatMap((d) => Object.values(d).flat()));
    expect(new Set(alle).size).toBe(alle.length);
    expect(kundenSatz(s, firma(s))).toMatch(/von 100/);
    expect(validAction({ type: "kunden", startupId: ID, wahl: 3 })).toBe(false);
  });
});
