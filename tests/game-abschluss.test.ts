import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { kostenBloecke, nachschub, reichweite, stilSperre } from "../lib/game/privat";
import { einkommensteuer, gehaltRechnung, lohnsteuer } from "../lib/game/privat-regeln";
import { abkuehlung } from "../lib/game/network-life";
import { TAX } from "../lib/game/tax";
import { takeoverOf } from "../lib/game/takeover";
import { inhaberLaune } from "../lib/game/privat";
import type { GameAction, GameState, MonthReport } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (s: GameState, a: GameAction): GameState => applyAction({ ...s, daysUsed: 0 }, a).state;
const ende = (s: GameState): { s: GameState; r: MonthReport } => {
  const n = act(s, { type: "closeMonth" });
  return { s: n, r: n.reports[0]! };
};
const summe = (r: MonthReport) => r.gruende!.reduce((n, g) => n + g.betrag, 0);

function mitHolding(seed = 5): GameState {
  const s = act({ ...newGame(seed), cash: 2_000_000 }, { type: "holding", move: "found" });
  s.holdings![0]!.cash = 1_000_000;
  s.holdings![0]!.profit = 900_000;
  return s;
}

describe("Monatsabschluss", () => {
  it("erklärt genau die Veränderung des Vermögens, viele Monate lang", () => {
    let s = mitHolding();
    for (let i = 0; i < 14; i++) {
      const vorher = s.stand?.worth;
      const { s: n, r } = ende(s);
      if (vorher !== undefined) expect(r.start).toBe(vorher);
      expect(Math.abs(summe(r) - (Math.round(r.worth!) - r.start!))).toBeLessThanOrEqual(1);
      expect(Math.abs(n.stand!.worth - netWorth(n))).toBeLessThanOrEqual(1);
      s = n;
    }
  });

  it("zählt auch, was du im Monat tust, und zeigt die Wege des Geldes", () => {
    let s = ende(mitHolding()).s;
    const h = s.holdings![0]!.id;
    s = act(s, { type: "holding", move: "distribute", holdingId: h, amount: 100_000 });
    s = act(s, { type: "holding", move: "deposit", holdingId: h, amount: 40_000 });
    const { s: n, r } = ende(s);
    expect(r.fluesse).toContainEqual(expect.objectContaining({ von: h, nach: "p", betrag: 100_000, was: "Ausschüttung", steuer: 26_375 }));
    expect(r.fluesse).toContainEqual(expect.objectContaining({ von: "p", nach: h, betrag: 40_000, was: "Einlage" }));
    expect(n.fluesse).toBeUndefined();
    const privat = r.konten!.find((k) => k.id === "p")!;
    expect(Math.abs(privat.geld - n.cash)).toBeLessThanOrEqual(1);
    const holding = r.konten!.find((k) => k.id === h)!;
    expect(holding.geld - holding.geldVorher).toBe(-60_000);
  });

  it("alte Spielstände ohne Vergleichsstand rechnen ab dem Abschluss", () => {
    const s = ende(mitHolding()).s;
    delete s.stand;
    for (const r of s.reports) for (const k of ["start", "gruende", "konten", "fluesse"] as const) delete r[k];
    const { r } = ende(s);
    expect(r.start).toBe(Math.round(r.worthBefore!));
    expect(Math.abs(summe(r) - (Math.round(r.worth!) - r.start!))).toBeLessThanOrEqual(1);
  });

  it("zeigt im Dezember das ganze Jahr", () => {
    let s = mitHolding();
    let jahr: MonthReport | undefined;
    for (let i = 0; i < 15; i++) {
      const x = ende(s);
      s = x.s;
      if (x.r.jahr) jahr = x.r;
    }
    expect(jahr?.jahr?.monate).toBe(12);
    expect(Math.abs(jahr!.jahr!.gruende.reduce((n, g) => n + g.betrag, 0) - (jahr!.jahr!.bis - jahr!.jahr!.von))).toBeLessThanOrEqual(12);
  });
});

describe("Privatfinanzen", () => {
  it("rechnet die Einkommensteuer nach Tarif, ohne Sprünge", () => {
    expect(einkommensteuer(12_348)).toBe(0);
    for (const x of [12_348, 17_799, 69_878, 277_825]) expect(Math.abs(einkommensteuer(x + 1) - einkommensteuer(x))).toBeLessThanOrEqual(2);
    expect(einkommensteuer(100_000)).toBeGreaterThan(30_000);
    expect(einkommensteuer(100_000)).toBeLessThan(34_000);
    const g = gehaltRechnung(10_000, TAX.corp, TAX.flat, 1_000_000);
    expect(g.netto).toBe(10_000 - lohnsteuer(10_000));
    expect(g.netto + g.spart).toBeGreaterThan(g.alsAusschuettung);
    expect(gehaltRechnung(10_000, TAX.corp, TAX.flat, 0).spart).toBe(0);
  });

  it("zahlt das Gehalt aus der Holding, behält die Lohnsteuer ein und senkt ihren Gewinn", () => {
    const basis = mitHolding();
    const h = basis.holdings![0]!.id;
    const ohne = ende(basis);
    const mit = ende(act(basis, { type: "privat", move: "gehalt", holdingId: h, betrag: 10_000 }));
    expect(mit.r.income!.gehalt).toBe(10_000 - lohnsteuer(10_000));
    expect(Math.round(mit.s.cash - ohne.s.cash)).toBe(10_000 - lohnsteuer(10_000));
    expect(ohne.s.holdings![0]!.cash - mit.s.holdings![0]!.cash).toBe(10_000);
    expect(ohne.s.holdings![0]!.profit - mit.s.holdings![0]!.profit).toBe(10_000);
    const zeilen = mit.s.tax!.years.at(-1)!.lines;
    expect(zeilen.find((l) => l.kind === "salary")).toMatchObject({ subject: "p", gross: 10_000, tax: lohnsteuer(10_000) });
    expect(mit.r.fluesse).toContainEqual(expect.objectContaining({ von: h, nach: "p", was: "Dein Gehalt", betrag: 10_000 }));
  });

  it("lässt das Gehalt ausfallen, wenn die Holding es nicht hat", () => {
    const s = act(mitHolding(), { type: "privat", move: "gehalt", holdingId: mitHolding().holdings![0]!.id, betrag: 20_000 });
    s.holdings![0]!.cash = 5_000;
    const { s: n, r } = ende(s);
    expect(r.income!.gehalt).toBeUndefined();
    expect(n.holdings![0]!.cash).toBe(5_000);
    expect(r.notes.join()).toContain("Dein Gehalt fällt aus");
  });

  it("der Lebensstil kostet und wirkt", () => {
    const basis = { ...mitHolding(), reputation: 60 };
    const gross = act(basis, { type: "privat", move: "stil", stil: "gross" });
    expect(ende(gross).r.income!.living).toBe(-45_000);
    expect(ende(gross).s.lifestyle!.lux.at(-1)!.a).toBeGreaterThanOrEqual(45_000);
    expect(abkuehlung(basis, 3)).toBe(4);
    expect(abkuehlung(gross, 3)).toBe(2);
    expect(inhaberLaune(basis)).toBe(0);
    expect(inhaberLaune(gross)).toBe(-8);
    expect(takeoverOf(basis.startups[0]!, inhaberLaune(act(basis, { type: "privat", move: "stil", stil: "bescheiden" }))).mood).toBe(65);
    expect(stilSperre(gross, "gehoben")).toMatch(/3 Monaten/);
    expect(() => act(gross, { type: "privat", move: "stil", stil: "gehoben" })).toThrow();
  });

  it("sagt, wie lange das Geld reicht, und schlägt Nachschub vor, den die Holding zahlen darf", () => {
    const s = { ...mitHolding(), cash: 20_000 };
    s.privat = { stil: "gehoben" };
    const w = netWorth(s);
    const r = reichweite(s, w);
    expect(r.kosten).toBe(kostenBloecke(s, w).reduce((n, b) => n + b.monat, 0) + s.loans.reduce((n, l) => n + l.payment, 0));
    expect(r.monate).toBe(Math.floor(20_000 / r.kosten));
    const n = nachschub(s, r)!;
    const danach = act(s, { type: "holding", move: "distribute", holdingId: n.holding!.id, amount: n.holding!.betrag });
    expect(reichweite(danach, w).monate).toBeGreaterThanOrEqual(12);
  });

  it("nimmt nur gültige Eingaben an", () => {
    expect(parseAction({ type: "privat", move: "stil", stil: "gross" })).toEqual({ type: "privat", move: "stil", stil: "gross" });
    expect(parseAction({ type: "privat", move: "stil", stil: "x" })).toBeNull();
    expect(parseAction({ type: "privat", move: "gehalt", holdingId: "h1", betrag: 999_999 })).toBeNull();
  });
});
