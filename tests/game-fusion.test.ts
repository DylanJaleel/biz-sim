import { describe, expect, it } from "vitest";
import { fusionBlocker, fusionView, FUSION, vereint } from "../lib/game/fusion";
import { rivalen, rivalView, RIVALE, stakeMitGeld } from "../lib/game/rivalen";
import { netWorth, newGame, upgradeState } from "../lib/game/engine";
import { investorDeals } from "../lib/game/grossdeals";
import { annualEbitda } from "../lib/game/ebitda";
import { holdingList } from "../lib/game/tax";
import type { GameState, Startup } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { act, addDeal, close, company, ownedGame } from "./helpers/owned";

const summe = (s: Startup) => s.stake + s.capTable.reduce((x, h) => x + h.pct, 0);

/** Two family businesses, both owned outright, the second one smaller. */
function zwei(seed = 4): { state: GameState; a: string; b: string } {
  const { state, id } = ownedGame(20, seed, 9_000_000);
  const d = addDeal(state, 4_000_000);
  d.status = "active";
  d.joined = 16;
  d.stake = 90;
  d.capTable = [{ id: "ceo", name: "Alte Inhaberin", kind: "founder", pct: 10 }];
  const a = company(state, id);
  a.capTable = [];
  return { state, a: id, b: d.id };
}

describe("Zwei eigene Firmen zusammenlegen", () => {
  it("adds up both companies and swaps shares by value", () => {
    const { state, a, b } = zwei();
    const x = company(state, a);
    const y = company(state, b);
    expect(fusionBlocker(state, x, y)).toBeNull();
    expect(fusionBlocker(state, y, x)).toMatch(/größer/);
    const z = vereint(x, y);
    expect(z.metrics.revenue).toBeCloseTo(x.metrics.revenue + y.metrics.revenue);
    expect(z.metrics.cash).toBeCloseTo(x.metrics.cash + y.metrics.cash);
    expect(annualEbitda(z.metrics)).toBeCloseTo(annualEbitda(x.metrics) + annualEbitda(y.metrics), -2);
    expect(summe(z)).toBeCloseTo(100);
    expect(z.stake).toBeGreaterThan(90);
    expect(z.stake).toBeLessThan(100);
  });

  it("moves everything over, resolves later and never loses the money", () => {
    const { state, a, b } = zwei();
    state.holdings = [{ id: "h1", name: "Holding", since: 1, cash: 0, capital: 0, einlage: 0, profit: 0, companies: [a, b], contributed: { [b]: { month: 10, value: 5, basis: 3 } } }];
    state.loans.push({ id: "l1", startupId: b, label: "Kredit", balance: 1000, rate: 0.05, payment: 10 } as GameState["loans"][number]);
    const vorher = netWorth(state);
    let next = act(state, { type: "fusion", startupId: a, mit: b, modus: "dach", leitung: "a" });
    expect(company(next, b).status).toBe("merged");
    expect(company(next, b).stake).toBe(0);
    expect(next.loans[0]!.startupId).toBe(a);
    expect(holdingList(next)[0]!.companies).toEqual([a]);
    expect(holdingList(next)[0]!.contributed).toEqual({ [a]: { month: 10, value: 5, basis: 3 } });
    // Größere Firmen werden höher bewertet, verloren geht nichts.
    expect(netWorth(next)).toBeGreaterThan(vorher * 0.97);
    expect(fusionView(next, company(next, a))!.laeuft).toBeDefined();
    const opex = company(next, a).fusion!.spart;
    expect(opex).toBeGreaterThan(0);
    for (let i = 0; i < FUSION.modus.dach.months; i++) next = close(next);
    expect(company(next, a).fusion).toBeUndefined();
    expect(next.mails.some((m) => /Zusammenschluss mit/.test(m.subject))).toBe(true);
  });

  it("shows up as one company in the month report, never as a loss and a gain", () => {
    const z = zwei();
    const start = close(z.state);
    const [a, b] = start.stand!.firmen[z.a]![0] > start.stand!.firmen[z.b]![0] ? [z.a, z.b] : [z.b, z.a];
    const alt = start.stand!.firmen[a]![0] + start.stand!.firmen[b]![0];
    const next = close(act(start, { type: "fusion", startupId: a, mit: b, modus: "dach", leitung: "a" }));
    const r = next.reports[0]!;
    expect(r.gruende!.some((g) => g.id === `f:${b}`)).toBe(false);
    const zeile = r.gruende!.find((g) => g.id === `f:${a}`);
    if (zeile) {
      expect(zeile.was).toContain(company(next, b).name);
      expect(Math.abs(zeile.betrag)).toBeLessThan(alt * 0.4);
    }
    expect(Math.abs(r.gruende!.reduce((n, g) => n + g.betrag, 0) - (Math.round(r.worth!) - r.start!))).toBeLessThanOrEqual(1);
    // Alte Berichte mit der doppelten Zeile werden beim Laden zusammengelegt.
    const kaputt = structuredClone(next);
    kaputt.reports[0]!.gruende = [{ id: `f:${a}`, text: "A", betrag: 30 }, { id: `f:${b}`, text: "B", betrag: -20 }, { id: "rest", text: "Rest", betrag: 1 }];
    expect(upgradeState(kaputt).reports[0]!.gruende!.map((g) => [g.id, g.betrag])).toEqual([[`f:${a}`, 10], ["rest", 1]]);
  });

  it("needs three quarters of the votes, one owner and the same kind of company", () => {
    const { state, a, b } = zwei();
    company(state, b).stake = 60;
    expect(fusionBlocker(state, company(state, a), company(state, b))).toMatch(/drei Viertel/);
    company(state, b).stake = 90;
    state.holdings = [{ id: "h1", name: "Holding", since: 1, cash: 0, capital: 0, einlage: 0, profit: 0, companies: [a] }];
    expect(fusionBlocker(state, company(state, a), company(state, b))).toMatch(/Holding/);
    expect(() => act(state, { type: "fusion", startupId: a, mit: b, modus: "voll", leitung: "a" })).toThrow();
    expect(parseAction({ type: "fusion", startupId: a, mit: b, modus: "ganz", leitung: "a" })).toBeNull();
  });
});

function startup(): { state: GameState; id: string } {
  const state: GameState = { ...newGame(7), cash: 5_000_000, month: 14, reputation: 60 };
  const s = state.startups[0]!;
  Object.assign(s, { status: "active", joined: 2, stake: 40, capTable: [{ id: "ceo", name: "Gründerin", kind: "founder", pct: 60 }] });
  Object.assign(s.metrics, { revenue: 120_000, cash: 6_000_000, growth: 0.05, opex: 110_000, team: 20 });
  return { state, id: s.id };
}

describe("Ein Startup kauft einen Konkurrenten", () => {
  it("offers three different companies that stay the same within the half-year", () => {
    const { state, id } = startup();
    const s = company(state, id);
    const v = rivalView(state, s)!;
    expect(v.blocker).toBeNull();
    expect(v.liste.map((k) => k.art)).toEqual(["kunden", "technik", "not"]);
    expect(new Set(v.liste.map((k) => k.name)).size).toBe(3);
    expect(rivalen(state, s)).toEqual(rivalen(state, s));
  });

  it("pays with cash, shares or your money, and each way costs something else", () => {
    const { state, id } = startup();
    const s = company(state, id);
    const k = rivalen(state, s)[0]!;
    const kasse = company(act(state, { type: "rivale", startupId: id, rivalId: k.id, pay: "kasse" }), id);
    expect(kasse.stake).toBe(40);
    expect(kasse.metrics.cash).toBeCloseTo(6_000_000 - k.preis);
    const tausch = company(act(state, { type: "rivale", startupId: id, rivalId: k.id, pay: "anteile" }), id);
    expect(tausch.stake).toBeLessThan(40);
    expect(summe(tausch)).toBeCloseTo(100);
    const geld = act(state, { type: "rivale", startupId: id, rivalId: k.id, pay: "du" });
    expect(geld.cash).toBeCloseTo(state.cash - k.preis);
    expect(company(geld, id).stake).toBeCloseTo(stakeMitGeld(s, k.preis));
    expect(summe(company(geld, id))).toBeCloseTo(100);
    expect(company(geld, id).metrics.revenue).toBeCloseTo(120_000 + k.umsatz);
    expect(investorDeals(geld).some((d) => d.kind === "zukauf" && d.volume === k.preis)).toBe(true);
  });

  it("lets the holding pay and shows the outcome after four months", () => {
    const { state, id } = startup();
    state.holdings = [{ id: "h1", name: "Holding", since: 1, cash: 4_000_000, capital: 0, einlage: 0, profit: 0, companies: [id] }];
    const k = rivalen(state, company(state, id))[2]!;
    let next = act(state, { type: "rivale", startupId: id, rivalId: k.id, pay: "du" });
    expect(next.cash).toBe(state.cash);
    expect(next.holdings![0]!.cash).toBeCloseTo(4_000_000 - k.preis);
    expect(() => act(next, { type: "rivale", startupId: id, rivalId: rivalen(next, company(next, id))[0]!.id, pay: "kasse" })).toThrow(/verdaut/);
    for (let i = 0; i < RIVALE.zeigt + 1; i++) next = close(next);
    expect(next.mails.some((m) => m.subject.startsWith(`${k.name}: der Kauf`))).toBe(true);
  });
});
