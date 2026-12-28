import { describe, expect, it } from "vitest";
import { applyAction, daysLeft, newGame } from "../lib/game/engine";
import { freeCashFlow, reach } from "../lib/game/lbo";
import { eventCost, EVENTS } from "../lib/game/network-events";
import { alleWege, anreise, CITIES, HELI, JET_MIETE, streckenKosten, vehicleOf, vonZuhause, wegZumNotar } from "../lib/game/travel";
import type { GameState, Startup } from "../lib/game/types";
import { act, addDeal, ownedGame } from "./helpers/owned";
import { kassenText } from "../components/game/format";
import { etappen, fahrtVon } from "../lib/reise";
import { WELT } from "../lib/welt";
import { vorfahrtFuer } from "../lib/vorfeld-view";

function spiel(garage: string[], haus?: "toskana" | "modern"): GameState {
  const state = newGame(7);
  state.cash = 5_000_000;
  state.garage = garage;
  if (haus) state.lifestyle = { ...(state.lifestyle ?? {}), wohnen: { owned: [{ id: haus, bought: 0, paid: 1 }], lives: haus, moebel: [], steht: {} } } as GameState["lifestyle"];
  return state;
}

describe("Wege ab dem Haus, in dem du wohnst", () => {
  it("rechnet nach Kilometern", () => {
    const golf = vehicleOf("kompakt")!.trip;
    expect(streckenKosten(golf, 15)).toBe(golf.local);
    expect(streckenKosten(golf, 450)).toBe(golf.national);
    expect(streckenKosten(golf, 1_600)).toBeGreaterThan(golf.international);
  });

  it("Köln liegt von der Toskana aus weit weg, auch für Fernflüge zählt der Wohnort", () => {
    const daheim = spiel([]);
    const toskana = spiel([], "toskana");
    expect(vonZuhause(toskana, CITIES.koeln!).km).toBeGreaterThan(1_000);
    expect(vonZuhause(toskana, CITIES.dubai!).km).toBeLessThan(vonZuhause(daheim, CITIES.dubai!).km);
  });

  it("nimmt den Wagen in der Gegend und den Jet erst, wenn er sich lohnt", () => {
    const daheim = spiel(["m4", "g700"]);
    expect(anreise(daheim, CITIES.koeln!).mode).toBe("car");
    expect(anreise(daheim, CITIES.frankfurt!).mode).toBe("car");
    expect(anreise(daheim, CITIES.berlin!).id).toBe("g700");
    expect(anreise(spiel(["m4", "g700"], "toskana"), CITIES.koeln!).id).toBe("g700");
  });

  it("zum Notar kostet es nur, wer weit weg wohnt", () => {
    expect(wegZumNotar(spiel(["g700"])).nah).toBe(true);
    expect(fahrtVon(wegZumNotar(spiel(["g700"]))).kosten).toBeUndefined();
    const fern = fahrtVon(wegZumNotar(spiel(["g700"], "modern")));
    expect(fern.km).toBeGreaterThan(1_500);
    expect(fern.kosten).toBeGreaterThan(1_000);
    expect(fern.jet).toBe("g700");
  });

  it("der Kauf aus Marbella bucht Reise und Tage mit, aus Köln nicht", () => {
    const kauf = (haus?: "modern", bar = 40_000_000) => {
      const { state } = ownedGame(20);
      Object.assign(state, { cash: bar, garage: ["g700"], reputation: 90, lifestyle: haus ? spiel([], haus).lifestyle : state.lifestyle });
      state.holdings = [];
      const id = addDeal(state, 6_000_000).id;
      return { vor: state, nach: act(state, { type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, gefragt: [] }) };
    };
    const nah = kauf();
    const fern = kauf("modern");
    const weg = wegZumNotar(fern.vor);
    expect(Math.round(nah.nach.cash - fern.nach.cash)).toBe(weg.cost);
    expect(daysLeft(nah.nach) - daysLeft(fern.nach)).toBe(weg.days);
    const preis = nah.vor.cash - nah.nach.cash;
    expect(() => kauf("modern", preis + 10)).toThrow(/Anreise zum Notar/);
  });

  it("Einladungen kosten ab dem Mittelmeer mehr als ab Köln", () => {
    const def = EVENTS.find((e) => e.id === "startup_nacht")!;
    expect(eventCost(spiel(["g700"], "modern"), def, false).money).toBeGreaterThan(eventCost(spiel(["g700"]), def, false).money);
  });

  it("zeigt die Maschine, die dir gehört", () => {
    const ziel = { name: "Berlin" };
    const start = (id: string) => etappen("jet", ziel, id)[0]!.bild.img;
    expect(new Set(["jetkarte", "jet", "g700"].map(start)).size).toBe(3);
    const vor = (id: string) => vorfahrtFuer(spiel([id]), { id, mode: "jet" })!.maschine;
    expect([vor("jetkarte"), vor("jet"), vor("g700")]).toEqual(["jet", "challenger", "g700"]);
  });
});

describe("Kasse", () => {
  const firma = (cash: number, bank: number): Startup =>
    ({ metrics: { cash, revenue: 1_000_000, grossMargin: 0.5, opex: 400_000, debt: 0 }, lbo: { bank, rate: 0.06, payment: 150_000, vendors: [], earnouts: [] } }) as unknown as Startup;

  it("zählt Zins und Tilgung mit", () => {
    expect(freeCashFlow(firma(0, 10_000_000))).toBe(-50_000);
    expect(reach(firma(200_000, 10_000_000))).toBe(4);
    expect(reach(firma(200_000, 0))).toBe(Infinity);
  });

  it("nennt eine fast leere Kasse knapp, auch wenn die Firma verdient", () => {
    expect(kassenText(98_080, 785_000, 457_558)).toEqual({ text: "Puffer nur für 4 Tage Kosten", knapp: true });
    expect(kassenText(2_000_000, 785_000, 457_558).knapp).toBe(false);
  });
});

describe("Reichweite und Miete", () => {
  const reich = (garage: string[], haus?: Parameters<typeof spiel>[1]) => ({ ...spiel(garage, haus), reputation: 90, cash: 5_000_000 });
  const ids = (s: GameState, stadt: string) => alleWege(s, CITIES[stadt]!).filter((w) => w.mode === "jet");
  it("mit der Jet-Karte kommt man nicht über den Atlantik, der gemietete G700 fliegt nonstop", () => {
    const wege = ids(reich(["jetkarte"]), "newyork");
    expect(wege.find((w) => w.id === "jetkarte")!.locked).toMatch(/3\.700 km/);
    expect(wege.find((w) => w.id === JET_MIETE.id)).toMatchObject({ days: 0, locked: undefined });
    expect(wege.find((w) => w.id === JET_MIETE.id)!.cost).toBeGreaterThan(80_000);
  });
  it("der Challenger schafft New York ohne Halt, nach Tokio muss er tanken und kostet mehr Tage", () => {
    const s = reich(["jet"]);
    expect(ids(s, "newyork").find((w) => w.id === "jet")).toMatchObject({ days: 1 });
    expect(ids(s, "tokio").find((w) => w.id === "jet")).toMatchObject({ days: 2 });
    expect(ids(reich(["g700"]), "tokio").map((w) => w.id)).toEqual(["g700"]);
  });
  it("gemietet wird nur auf Wunsch, und der Wunsch gilt dann wirklich", () => {
    const s = reich(["m4"]);
    const ort = CITIES.bruessel ?? CITIES.frankfurt!;
    const heli = alleWege(s, ort).find((w) => w.id === "helicharter");
    expect(heli?.locked).toBeUndefined();
    expect(anreise(s, ort, "event|e1").id).not.toBe("helicharter");
    const mit = applyAction(s, { type: "route", move: "womit", id: "event|e1", weg: "helicharter" }).state;
    expect(anreise(mit, ort, "event|e1").id).toBe("helicharter");
    expect(anreise(mit, ort, "event|e2").id).not.toBe("helicharter");
  });
  it("der gemietete G700 sieht aus wie der eigene", () => {
    expect(etappen("jet", { name: "Tokio" }, JET_MIETE.id, true, 9_000)[0]!.bild).toBe(WELT["g700-abheben"]);
  });
});

it("flying costs what it really costs, hin und zurück ab Köln", () => {
  const nach = (id: string, km: number) => streckenKosten(vehicleOf(id)!.trip, km);
  expect([nach("heli", 190), nach("jet", 190), nach("g700", 190)]).toEqual([3150, 7500, 10000]);
  // Eigene Maschinen fliegen billiger als gemietete, sonst lohnt der Kauf nicht.
  for (const km of [190, 450, 1200]) {
    expect(nach("g700", km)).toBeLessThan(streckenKosten(JET_MIETE.trip, km) * 0.6);
    expect(nach("heli", km)).toBeLessThan(streckenKosten(HELI.charter, km) * 0.6);
  }
});

it("asks before it flies expensively: with little money the default way is not the jet", () => {
  const mit = (cash: number) => anreise({ ...newGame(5), garage: ["jet"], reputation: 90, cash }, CITIES.madrid!).mode;
  expect(mit(200_000)).not.toBe("jet");
  expect(mit(20_000_000)).toBe("jet");
});
