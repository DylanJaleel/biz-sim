import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { hausBlocker, monthlyCosts } from "../lib/game/lifestyle";
import { cityOf, LEIH, streckenKosten, travelOptions, vehicleOf, vonZuhause } from "../lib/game/travel";
import { parseAction } from "../lib/game/validate";
import { HAEUSER, hausErloes, jetFaktor, LANDEBAHN, MOEBEL, PLAETZE, stehtDa, wohnRead, type Platz } from "../lib/game/wohnen";
import type { GameAction, GameState } from "../lib/game/types";

function rich(): GameState {
  const s = newGame(5);
  Object.assign(s, { cash: 90_000_000, reputation: 80, familyOffice: 1, office: 3, month: 10 });
  return s;
}
const move = (s: GameState, a: object) => applyAction(s, { type: "lifestyle", ...a } as GameAction).state;
const close = (s: GameState) => applyAction(s, { type: "closeMonth" }).state;

describe("Häuser", () => {
  it("kaufen, einziehen, zurück ins Penthouse und verkaufen", () => {
    const vorher = rich();
    const s = move(vorher, { move: "haus", id: "stadt" });
    expect(vorher.cash - s.cash).toBe(9_500_000);
    expect(wohnRead(s).lives).toBe("stadt");
    expect(monthlyCosts(s).find((c) => c.id === "haus-stadt")?.amount).toBe(15_000);
    expect(netWorth(vorher) - netWorth(s)).toBe(9_500_000 - hausErloes(wohnRead(s).owned[0]!, s.month));
    expect(wohnRead(move(s, { move: "umzug", id: "penthouse" })).lives).toBeUndefined();
    const weg = move(s, { move: "hausWeg", id: "stadt" });
    expect(wohnRead(weg)).toMatchObject({ owned: [] });
    expect(wohnRead(weg).lives).toBeUndefined();
    expect(weg.cash - s.cash).toBe(Math.round(9_500_000 * 0.95));
  });

  it("nicht zweimal, nicht ohne Ruf oder Geld, kein Umzug in fremde Häuser", () => {
    const s = move(rich(), { move: "haus", id: "stadt" });
    expect(hausBlocker(s, "stadt")).toMatch(/schon/);
    expect(hausBlocker({ ...s, reputation: 20, rang: 20 }, "land")).toMatch(/Ruf/);
    expect(hausBlocker({ ...s, cash: 100 }, "land")).toMatch(/Konto/);
    expect(() => move(s, { move: "umzug", id: "land" })).toThrow();
    expect(() => move(s, { move: "hausWeg", id: "land" })).toThrow();
  });

  it("die Landebahn senkt nur in der Toskana die Flugkosten", () => {
    const s = rich();
    s.garage = ["jet"];
    const kosten = (x: GameState) => travelOptions(x, { ...x.gigs[0]!, client: "Family Office Thalberg, München" }).find((o) => o.mode === "jet")!.cost;
    const t = move(s, { move: "haus", id: "toskana" });
    expect(jetFaktor(s)).toBe(1);
    // Der Flug kostet nach Kilometern ab dem Haus, einfache Strecke, die eigene Bahn drückt den Preis.
    const ohneBahn = streckenKosten(vehicleOf("jet")!.trip, vonZuhause(t, cityOf(t.gigs[0]!)).km);
    expect(kosten(t)).toBe(Math.round(Math.round(ohneBahn / 2) * LANDEBAHN) + LEIH.fahrer.kosten);
    expect(kosten(move(t, { move: "umzug", id: "penthouse" }))).toBe(kosten(s));
  });

  it("einmal im Jahr ist Sommerfest, nur im bewohnten Haus", () => {
    let s = move(rich(), { move: "haus", id: "stadt" });
    let feste = 0;
    for (let i = 0; i < 12; i++) {
      s = close(s);
      feste += JSON.stringify(s.reports[0]).includes("Sommerfest") ? 1 : 0;
    }
    expect(feste).toBe(1);
  });
});

describe("Möbel", () => {
  it("jeder Platz hat genau ein Stück, das von Anfang an steht", () => {
    for (const p of Object.keys(PLAETZE) as Platz[]) expect(MOEBEL.filter((m) => m.platz === p && m.dabei)).toHaveLength(1);
    expect(new Set(MOEBEL.map((m) => m.id)).size).toBe(MOEBEL.length);
  });

  it("wird einmal bezahlt und danach umsonst getauscht", () => {
    const s = rich();
    const a = move(s, { move: "moebel", id: "sofa-camaleonda" });
    expect(s.cash - a.cash).toBe(29_000);
    expect(stehtDa(wohnRead(a), "sofa").id).toBe("sofa-camaleonda");
    const b = move(a, { move: "moebel", id: "sofa-rund" });
    expect(stehtDa(wohnRead(b), "sofa").id).toBe("sofa-rund");
    expect(move(b, { move: "moebel", id: "sofa-camaleonda" }).cash).toBe(a.cash);
    expect(() => move({ ...s, cash: 10 }, { move: "moebel", id: "sofa-minotti" })).toThrow();
  });
});

it("prüft Eingaben von außen", () => {
  const p = (a: object) => parseAction({ type: "lifestyle", ...a });
  for (const h of HAEUSER) expect(p({ move: "haus", id: h.id })).toMatchObject({ id: h.id });
  expect(p({ move: "umzug", id: "penthouse" })).not.toBeNull();
  for (const a of [{ move: "haus", id: "schloss" }, { move: "umzug" }, { move: "moebel", id: "thron" }, { move: "haus", id: "stadt", payer: 5 }]) expect(p(a)).toBeNull();
});
