import { describe, expect, it } from "vitest";
import { ANGEBOT, freiesGeld, hoechstpreis, stufeFuer, zielGroesse } from "../lib/game/angebot";
import { generateDeal } from "../lib/game/dealgen";
import { ctxOf, newGame, upgradeState } from "../lib/game/engine";
import { stepMonth } from "../lib/game/sim";
import { offerStartup } from "../lib/game/startups";
import { familyGrowth } from "../lib/game/ebitda";
import { targetDeal } from "../lib/game/lbo";
import { mitbieter } from "../lib/game/rivals";
import type { GameState, Startup } from "../lib/game/types";
import { act, close, company, ownedGame } from "./helpers/owned";

const reich = (seed: number, bar: number): GameState => {
  const s = newGame(seed);
  return { ...s, month: 40, reputation: 85, cash: bar } as GameState;
};
const wuerfel = (n: number) => {
  let x = n * 7919 + 1;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
};

describe("Angebote passen zu deinem freien Geld", () => {
  it("Vermögen in Firmen macht Angebote nicht größer, große kommen selten und gehen mit Partner", () => {
    const preise = Array.from({ length: 300 }, (_, i) => {
      const state = reich(i + 1, 40_000_000);
      const ctx = { ...ctxOf(state), worth: () => 900_000_000 };
      return zielGroesse(ctx, wuerfel(i + 1));
    });
    const normal = preise.filter((p) => p <= 40_000_000 * ANGEBOT.spanne[1] + 100_000);
    expect(normal.length / preise.length).toBeGreaterThan(0.8);
    expect(normal.length).toBeLessThan(preise.length);
    expect(Math.max(...preise)).toBeLessThanOrEqual(hoechstpreis(reich(1, 40_000_000)) + 100_000);
    expect(Math.min(...preise)).toBeGreaterThanOrEqual(ANGEBOT.min);
  });

  it("Geld in Depots zählt mit, privat und in der Holding", () => {
    const state = reich(1, 5_000_000);
    const vorher = freiesGeld(state);
    const nach = act(state, { type: "trade", assetId: "dividenden", amount: 4_000_000 });
    expect(nach.cash).toBeLessThan(1_100_000);
    expect(freiesGeld(nach)).toBeGreaterThan(vorher * 0.98);
  });

  it("wer Millionen hat, bekommt keine Pre-Seed- und Seed-Runden mehr", () => {
    const ctx = ctxOf(reich(3, 60_000_000));
    expect(stufeFuer(ctx, "preseed")).toBe("growth");
    expect(stufeFuer(ctx, "seed")).toBe("growth");
    expect(stufeFuer(ctx, "buyout")).toBe("buyout");
    expect(stufeFuer(ctxOf(reich(3, 100_000)), "seed")).toBe("seed");
  });

  it("das Wachstum im Angebot hält auch nach dem Kauf", () => {
    for (let i = 1; i < 60; i++) {
      const s = targetDeal(ctxOf(reich(i, 5_000_000)), wuerfel(i), { ev: 5_000_000, source: "market" });
      expect(Math.abs(familyGrowth(s.metrics) - s.metrics.growth)).toBeLessThan(0.006);
    }
  });
});

describe("Junge Firmen halten ihr Tempo", () => {
  const lauf = (schwung: number) => {
    let s: Startup = { ...offerStartup({ ...generateDeal(wuerfel(4), "growth", "tempo", 10, new Set()), schwung }, 10), status: "active", stake: 10 };
    s = { ...s, metrics: { ...s.metrics, cash: 50_000_000, topCustomer: 0.05 } };
    const start = s.metrics;
    for (let i = 0; i < 12; i++) s = stepMonth(s).startup;
    return { mal: s.metrics.revenue / start.revenue, vorgestellt: (1 + start.growth) ** 12, kosten: s.metrics.opex / start.opex };
  };
  it("im ersten Jahr nahe am vorgestellten Wachstum, gekauftes bricht ein, die Kosten wachsen mit", () => {
    const echt = lauf(1);
    const gekauft = lauf(0.15);
    expect(echt.mal).toBeGreaterThan(1 + (echt.vorgestellt - 1) * 0.8);
    expect(gekauft.mal - 1).toBeLessThan((echt.mal - 1) * 0.8);
    expect(echt.kosten).toBeGreaterThan(1.1);
    expect(echt.kosten).toBeLessThan(echt.mal);
  });

  it("alte Spielstände bekommen das Tempo genau einmal zurück", () => {
    const { state, id } = ownedGame(30);
    const jung: Startup = { ...offerStartup(generateDeal(wuerfel(9), "growth", "alt", 10, new Set()), 10), status: "active", stake: 20, joined: 12, push: undefined };
    const neu = upgradeState({ ...state, startups: [...state.startups, jung] });
    const p = company(neu, "alt").push!;
    expect(p.filter((x) => x.id === "schwung")).toHaveLength(1);
    expect(p[0]!.left).toBe(18);
    expect(company(neu, id).push ?? []).toHaveLength(0);
    expect(company(upgradeState(neu), "alt").push).toEqual(p);
  });
});

describe("Mitbieter", () => {
  it("melden sich erst, wenn du eine Firma prüfst, und nur einmal", () => {
    let gefecht = 0;
    for (let seed = 1; seed < 40; seed++) {
      let state = reich(seed, 20_000_000);
      const s = targetDeal(ctxOf(state), wuerfel(seed), { ev: 5_000_000, source: "market" });
      state = close(state);
      const vorher = state.startups.find((x) => x.id === s.id)!;
      expect(vorher.offer!.duel).toBeUndefined();
      expect(vorher.offer!.rival).toBeUndefined();
      if (vorher.status !== "offered") continue;
      const nach = act(state, { type: "examine", targetId: s.id, modules: ["financial"] });
      const o = nach.startups.find((x) => x.id === s.id)!.offer!;
      expect(o.gesehen).toBe(true);
      if (o.duel) gefecht++;
      const mails = nach.mails.length;
      mitbieter(ctxOf(nach), s.id);
      expect(nach.mails.length).toBe(mails);
    }
    expect(gefecht).toBeGreaterThan(3);
  });
});
