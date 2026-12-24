import { describe, expect, it } from "vitest";
import { applyAction, newGame, upgradeState } from "../lib/game/engine";
import { buyerReasons, directOfferChance, investorDeals, investorRank, investorTable, saleBlocker, withReason } from "../lib/game/grossdeals";
import { targetEv } from "../lib/game/lbo";
import type { ExitOffer, GameAction, GameState, Startup } from "../lib/game/types";

const act = (s: GameState, a: GameAction): GameState => applyAction(s, a).state;
const r05 = () => 0.5;
const start = (seed = 4): GameState => act(newGame(seed), { type: "invest", startupId: "pendelwerk" });
const firma = (s: GameState) => s.startups.find((x) => x.id === "pendelwerk")!;
const mit = (s: GameState, f: (x: Startup) => Startup): GameState => ({ ...s, startups: s.startups.map((x) => (x.id === "pendelwerk" ? f(x) : x)) });
const verkauf = (month: number, price: number, status: ExitOffer["status"] = "accepted"): ExitOffer => ({ id: `t${month}`, startupId: "pendelwerk", month, buyer: "Velocity", price, status });

describe("Rangliste der Investoren", () => {
  it("zählt eigene Käufe und Verkäufe aus dem Spielstand, auch in alten Spielständen", () => {
    const s = { ...start(), month: 14, exits: [verkauf(3, 60_000_000)] };
    const deals = investorDeals(s);
    expect(deals.some((d) => d.kind === "verkauf" && d.volume === 60_000_000)).toBe(true);
    expect(deals.some((d) => d.kind === "beteiligung")).toBe(true);
    expect(investorTable(s, 1).find((x) => x.me)!.volume).toBeGreaterThanOrEqual(60);
  });

  it("die Leiter beginnt klein, und ein guter Platz bringt direkte Angebote", () => {
    const klein = { ...start(), month: 14, exits: [verkauf(3, 30_000_000)] };
    const gross = { ...start(), month: 14, exits: [verkauf(3, 1_500_000_000)] };
    expect(investorRank(klein, 1)!).toBeLessThan(12);
    expect(investorRank(gross, 1)!).toBeLessThanOrEqual(4);
    expect(directOfferChance(gross)).toBeGreaterThan(directOfferChance(klein));
  });
});

describe("Übernahmen wachsen mit dem Vermögen", () => {
  it("bis 30 Mio. € Vermögen bleibt alles beim Alten, danach steigt die Grenze", () => {
    expect(targetEv(20_000_000, r05)).toBe(17_000_000);
    expect(targetEv(100_000_000, r05)).toBe(85_000_000);
    expect(targetEv(1_000_000_000, r05)).toBe(850_000_000);
    expect(targetEv(9_000_000_000, () => 0.99)).toBe(1_500_000_000);
  });
});

describe("Käufer mit Grund und Gedächtnis", () => {
  it("jeder Grund stimmt mit den Zahlen der Firma überein", () => {
    const s = mit(start(), (x) => ({ ...x, metrics: { ...x.metrics, growth: 0.04 } }));
    expect(buyerReasons(firma(s))[0]).toContain("4 %");
    const lahm = mit(start(), (x) => ({ ...x, metrics: { ...x.metrics, growth: 0 } }));
    expect(buyerReasons(firma(lahm)).join(" ")).not.toContain("wachst");
  });

  it("ein abgelehnter Käufer kommt wieder und muss mehr bieten", () => {
    let wieder = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s0 = start(seed);
      const s = { ...mit(s0, (x) => ({ ...x, metrics: { ...x.metrics, revenue: 400_000 } })), month: 12, exits: [verkauf(4, 2_000_000, "rejected")] };
      const o = withReason(s, firma(s), { id: "n", startupId: "pendelwerk", month: 12, buyer: "Hanse", price: 2_100_000, status: "open" });
      expect(o.reason!.length).toBeGreaterThan(20);
      if (o.buyer === "Velocity") {
        wieder++;
        expect(o.price).toBeGreaterThan(2_000_000);
      }
    }
    expect(wieder).toBeGreaterThan(5);
    expect(wieder).toBeLessThan(25);
  });
});

describe("Eigenes Bieterverfahren", () => {
  const bereit = (): GameState => {
    const s = start(7);
    return { ...mit(s, (x) => ({ ...x, joined: -8, stake: 60, metrics: { ...x.metrics, revenue: 500_000, cash: 5_000_000, trust: 80 } })), cash: 5_000_000, items: [], exits: [] };
  };

  it("bringt mehrere Gebote mit Begründung, das beste kommt zur Abstimmung", () => {
    let s = bereit();
    expect(saleBlocker(s, firma(s))).toBeNull();
    const cash = s.cash;
    s = act(s, { type: "verkauf", startupId: "pendelwerk", move: "start", process: "auction", buyers: "financial" });
    expect(s.cash).toBeLessThan(cash);
    expect(saleBlocker(s, firma(s))).toContain("läuft schon");
    for (let i = 0; i < 4 && s.exits.length === 0; i++) s = act({ ...s, items: [] }, { type: "closeMonth" });
    const offer = s.exits.find((e) => e.startupId === "pendelwerk")!;
    expect(offer.bids!.length).toBeGreaterThanOrEqual(2);
    expect(offer.price).toBe(offer.bids![0]!.price);
    expect(new Set(offer.bids!.map((b) => b.reason)).size).toBe(offer.bids!.length);
    expect(firma(s).verkauf).toBeUndefined();
  });

  it("ohne Mehrheit und Vertrauen geht es nicht", () => {
    const s = mit(bereit(), (x) => ({ ...x, stake: 12, metrics: { ...x.metrics, trust: 40 } }));
    expect(saleBlocker(s, firma(s))).toContain("Vertrauen");
  });

  it("ein Spielstand mit laufendem Verkauf lässt sich laden", () => {
    const s = act(bereit(), { type: "verkauf", startupId: "pendelwerk", move: "start", process: "auction", buyers: "strategic" });
    expect(upgradeState(JSON.parse(JSON.stringify(s))).startups.find((x) => x.id === "pendelwerk")!.verkauf).toBeDefined();
  });
});
