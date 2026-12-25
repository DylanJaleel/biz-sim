import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { FRAGE, HYPER, TRENDS, bieterFuer, hyperMonat, imHype, trendOf } from "../lib/game/hyper";
import { teilView } from "../lib/game/teilverkauf";
import type { GameState, Startup } from "../lib/game/types";
import { validAction } from "./helpers/hyper-spiel";
import { ctxFuer, mitFirma } from "./helpers/hyper-spiel";
import { companyValue, hypePreis } from "../lib/game/venture";
import { abschluesse } from "../lib/bilanz-view";

const firma = (state: GameState): Startup => state.startups.find((s) => s.id === "pendelwerk")!;

describe("Trends", () => {
  it("wechseln alle 30 Monate, nie zweimal derselbe, und kippen am Ende", () => {
    for (const seed of [1, 7, 42]) {
      const ids = Array.from({ length: 8 }, (_, i) => trendOf({ seed, month: i * HYPER.dauer }).trend.id);
      for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    }
    expect(trendOf({ seed: 1, month: 3 }).phase).toBe("kommt");
    expect(trendOf({ seed: 1, month: 10 }).phase).toBe("heiss");
    expect(trendOf({ seed: 1, month: 25 }).phase).toBe("kippt");
    expect(TRENDS.every((t) => t.sectors.length >= 2)).toBe(true);
  });
});

describe("Hype", () => {
  it("der Umsatz muss den Preis tragen, und ein hoher Preis überspringt Buchstaben", () => {
    const s = firma(mitFirma({ revenue: 20_000 }, { stage: 1, paper: 40_000_000 }));
    expect(hypePreis(s)).toBeNull();
    const gross = hypePreis(firma(mitFirma({ revenue: 6_000_000 }, { stage: 1, paper: 40_000_000 })))!;
    expect(gross.preis).toBeGreaterThan(1_000_000_000);
    expect(gross.stufe).toBe(5);
  });

  it("drei Angebote unterscheiden sich in Preis, Bedingungen und Geld für dich", () => {
    const b = bieterFuer(100_000_000, ["A", "B", "C", "D"], () => 0.5);
    expect(b[0]!.preMoney).toBeGreaterThan(b[1]!.preMoney);
    expect(b[0]!.pref).toBeGreaterThan(b[1]!.pref);
    expect(b[2]!.kauft).toBeGreaterThan(0);
    expect(new Set(b.map((x) => x.lead)).size).toBe(3);
  });

  it("jede Antwort hat Folgen, und ohne Antwort geht es trotzdem weiter", () => {
    for (const art of ["streit", "platzt"] as const) {
      for (const o of FRAGE[art].options) {
        const state = mitFirma({}, { stage: 3, paper: 200_000_000 }, { trend: "ki", since: 1, frage: { art, bis: 20 } });
        const next = applyAction(state, { type: "hype", startupId: "pendelwerk", wahl: o.id }).state;
        expect(firma(next).hyper!.frage).toBeUndefined();
        expect(next.mails.length).toBeGreaterThan(state.mails.length);
        expect(() => applyAction(next, { type: "hype", startupId: "pendelwerk", wahl: o.id })).toThrow(/nichts zu entscheiden/);
      }
      const spaet = mitFirma({}, { stage: 3, paper: 200_000_000 }, { trend: "ki", since: 1, frage: { art, bis: 5 } });
      const notes: string[] = [];
      hyperMonat(ctxFuer(spaet), notes);
      expect(firma(spaet).hyper!.frage).toBeUndefined();
      expect(notes.length).toBe(1);
    }
  });

  it("der Umbau macht die Firma selbsttragend", () => {
    const state = mitFirma({ revenue: 500_000, opex: 1_500_000, grossMargin: 0.6 }, { stage: 3, paper: 200_000_000 }, { trend: "ki", since: 1, vorbei: 19, frage: { art: "platzt", bis: 20 } });
    const s = firma(applyAction(state, { type: "hype", startupId: "pendelwerk", wahl: "umbau" }).state);
    expect(s.metrics.opex).toBeLessThan(s.metrics.revenue * s.metrics.grossMargin);
    expect(imHype(s)).toBe(false);
  });
});

describe("Anteile einzeln verkaufen", () => {
  it("bringt Geld, lässt die Firma im Portfolio und zählt in der Bilanz mit", () => {
    const state = mitFirma({}, { stage: 3, paper: 200_000_000, runde: 18 });
    const vorher = firma(state);
    const v = teilView(state, vorher)!;
    expect(v.sperre).toBeNull();
    const next = applyAction(state, { type: "teilverkauf", startupId: "pendelwerk", teil: 50 }).state;
    const s = firma(next);
    expect(s.stake).toBeCloseTo(vorher.stake / 2, 6);
    expect(next.cash - state.cash).toBeCloseTo(v.wahl[2]!.erloes, 0);
    expect(s.stake + s.capTable.reduce((n, h) => n + h.pct, 0)).toBeCloseTo(vorher.stake + vorher.capTable.reduce((n, h) => n + h.pct, 0), 6);
    expect(s.playerCost).toBeCloseTo((vorher.playerCost ?? 0) / 2, 6);
    expect(() => applyAction(next, { type: "teilverkauf", startupId: "pendelwerk", teil: 10 })).toThrow(/schon verkauft/);
    // Der Abschlag auf den Rundenpreis ist der einzige Verlust, und zwanzig Prozent Papier waren ohnehin nicht gezählt.
    expect(netWorth(next)).toBeGreaterThan(netWorth(state) * 0.8);
    const tot = { ...next, startups: next.startups.map((x) => (x.id === "pendelwerk" ? { ...x, status: "dead" as const } : x)) };
    expect(abschluesse(tot).find((x) => x.id === "pendelwerk")!.erloes).toBe(s.teile![0]!.erloes);
  });

  it("geht erst ab der Serie B und nur bis ein halbes Jahr nach der Runde", () => {
    expect(teilView(mitFirma({}, { stage: 1, paper: 20_000_000, runde: 18 }), firma(mitFirma({}, { stage: 1, paper: 20_000_000, runde: 18 })))!.sperre).toMatch(/Serie B/);
    const alt = mitFirma({}, { stage: 3, paper: 200_000_000, runde: 4 });
    expect(teilView(alt, firma(alt))!.sperre).toMatch(/halbes Jahr/);
    expect(companyValue(firma(alt))).toBe(200_000_000);
  });

  it("prüft die Eingaben", () => {
    expect(validAction({ type: "teilverkauf", startupId: "pendelwerk", teil: 25 })).toBe(true);
    expect(validAction({ type: "teilverkauf", startupId: "pendelwerk", teil: 99 })).toBe(false);
    expect(validAction({ type: "hype", startupId: "pendelwerk", wahl: "umbau" })).toBe(true);
    expect(validAction({ type: "hype", startupId: "pendelwerk", wahl: "x" })).toBe(false);
    expect(newGame(3).startups.every((s) => !s.hyper)).toBe(true);
  });
});
