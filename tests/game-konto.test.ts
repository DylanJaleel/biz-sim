import { describe, expect, it } from "vitest";
import { summeBuch } from "../lib/game/kasse";
import { auszuegeVon, kontoLage } from "../lib/game/konto";
import { lohnsteuer } from "../lib/game/privat-regeln";
import { gehaelterOf } from "../lib/game/privat";
import { nextFundBlocker } from "../lib/game/funds";
import { holdingsOf } from "../lib/game/tax";
import { parseAction } from "../lib/game/validate";
import type { GameState } from "../lib/game/types";
import { act, close, ownedGame } from "./helpers/owned";

/** Zwei Holdings mit Geld, eine davon mit Depot. */
function zweiHoldings(): GameState {
  let { state } = ownedGame(20, 4, 9_000_000);
  state.cash = 5_000_000;
  state = act(state, { type: "holding", move: "found" });
  state.daysUsed = 0;
  state = act(state, { type: "holding", move: "found" });
  const [a, b] = holdingsOf(state);
  a!.cash = 2_000_000;
  a!.einlage = 1_200_000;
  a!.profit = 700_000;
  b!.cash = 1_000_000;
  b!.depot = { units: { tech: 10_000_000 / state.market.prices.tech }, invested: { tech: 10_000_000 } };
  // Von Hand gesetzte Beträge zählen als Anfangsbestand.
  delete state.auszug;
  state.daysUsed = 0;
  return state;
}

describe("Kontoauszug", () => {
  it("erklärt jede Bewegung und trennt Kurse vom Konto", () => {
    const s = close(zweiHoldings());
    const b = holdingsOf(s)[1]!;
    const z = auszuegeVon(s, b.id)[0]!;
    expect(z.geld[1] - z.geld[0]).toBe(summeBuch(z.buch));
    expect(z.kurse).not.toBe(0);
    // Ohne Kauf ändert nur der Kurs das Depot, das Konto merkt davon nichts.
    expect(z.gekauft).toBe(0);
    expect(z.depot[1] - z.depot[0]).toBe(z.kurse);
  });

  it("nennt eine Überweisung auf beiden Seiten beim Namen", () => {
    let s = zweiHoldings();
    const [a, b] = holdingsOf(s);
    s = close(act(s, { type: "holding", move: "transfer", holdingId: a!.id, toId: b!.id, amount: 300_000 }));
    const zeile = (id: string) => auszuegeVon(s, id)[0]!.buch.find((x) => x.was === "Darlehen")?.betrag;
    expect(zeile(a!.id)).toBe(-300_000);
    expect(zeile(b!.id)).toBe(300_000);
  });

  it("teilt das Konto in Gewinne, Einlagen und Gebundenes", () => {
    const s = zweiHoldings();
    const l = kontoLage(s, holdingsOf(s)[0]!);
    expect(l).toMatchObject({ gewinn: 700_000, einlage: 1_200_000, gebunden: 100_000 });
    expect(l.zuviel).toBe(2_000_000 - l.reserve);
  });
});

describe("Wer bezahlt wen", () => {
  it("eine Holding übernimmt die Gehälter deines Teams", () => {
    const s = zweiHoldings();
    s.team = [{ id: "t1", name: "Marlene Voss", salary: 12_000, hired: 10, mandates: [] } as never];
    const h = holdingsOf(s)[0]!;
    const privat = close(s);
    const holding = close(act(s, { type: "privat", move: "lohn", holdingId: h.id }));
    expect(holding.cash - privat.cash).toBeCloseTo(12_000, -1);
    expect(holding.reports[0]!.income!.teamHolding).toBe(-12_000);
    expect(auszuegeVon(holding, h.id)[0]!.buch.find((x) => x.was === "Gehälter deines Teams")?.betrag).toBe(-12_000);
  });

  it("springt privat ein, wenn der Holding das Geld fehlt", () => {
    let s = zweiHoldings();
    s.team = [{ id: "t1", name: "Marlene Voss", salary: 12_000, hired: 10, mandates: [] } as never];
    s = act(s, { type: "privat", move: "lohn", holdingId: holdingsOf(s)[0]!.id });
    s.holdings![0]!.cash = 500;
    const r = close(s).reports[0]!;
    expect(r.income!.salaries).toBe(-12_000);
    expect(r.notes.some((n) => n.includes("hast du sie privat bezahlt"))).toBe(true);
  });

  it("zahlt Gehalt aus zwei Holdings, versteuert wird die Summe", () => {
    let s = zweiHoldings();
    const [a, b] = holdingsOf(s);
    s = act(s, { type: "privat", move: "gehalt", holdingId: a!.id, betrag: 10_000 });
    s = act(s, { type: "privat", move: "gehalt", holdingId: b!.id, betrag: 20_000 });
    expect(gehaelterOf(s)).toHaveLength(2);
    expect(close(s).reports[0]!.income!.gehalt).toBeCloseTo(30_000 - lohnsteuer(30_000), -1);
    expect(() => act(s, { type: "privat", move: "gehalt", holdingId: a!.id, betrag: 50_000 })).toThrow();
    expect(gehaelterOf(act(s, { type: "privat", move: "gehalt", holdingId: a!.id, betrag: 0 }))).toHaveLength(1);
  });

  it("nimmt nur gültige Eingaben an", () => {
    expect(parseAction({ type: "privat", move: "lohn", holdingId: "p" })).toEqual({ type: "privat", move: "lohn", holdingId: "p" });
    expect(parseAction({ type: "privat", move: "lohn" })).toBeNull();
  });
});

describe("Fonds", () => {
  it("der nächste ist nach fünf Jahren möglich, auch wenn der alte nicht voll investiert ist", () => {
    const { state } = ownedGame(20);
    state.fund = { name: "Fonds I", size: 7_900_000, cash: 6_000_000, invested: 1_500_000, raised: 10 } as never;
    expect(nextFundBlocker(state)).toContain("spätestens in 50 Monaten");
    state.month = 71;
    expect(nextFundBlocker(state)).toBeNull();
  });
});
