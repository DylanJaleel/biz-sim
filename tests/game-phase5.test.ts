import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FAMILY_OFFICE_REPUTATION, FAMILY_OFFICE_WORTH } from "../lib/game/config";
import { applyAction, closeMonth, netWorth, newGame, randomFor, upgradeState } from "../lib/game/engine";
import { drawFernGig } from "../lib/game/gigs";
import { emptyRecord } from "../lib/game/mna-core";
import { estateOf } from "../lib/game/estate";
import type { Property } from "../lib/game/wealth-types";
import { awardTrophies, nextGoals, TROPHIES } from "../lib/game/trophies";
import { klasseVon, WERT } from "../lib/game/wagen-regeln";
import { HELI_DA, boldChance, CITIES, cityOf, garageValue, gigStats, resolveTrip, rideOf, travelOptions, vehicleOf } from "../lib/game/travel";
import type { BoardItem, ExitOffer, GameAction, GameState, Gig, MeetingDecision } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const close = (state: GameState) => act(state, { type: "closeMonth" });

function gig(kind: string, extra: Partial<Gig> = {}): Gig {
  return { id: "g900", month: 1, kind, client: "Feinguss Weber", title: "Interim-CFO", text: "", days: 6, fee: 20_000, status: "offered", ...extra };
}

function withGig(state: GameState, g: Gig): GameState {
  return { ...state, gigs: [...state.gigs, g] };
}

const earnedIds = (state: GameState, worth = 0) => awardTrophies(structuredClone(state), worth);

describe("display cabinet", () => {
  it("awards a tombstone once and keeps it", () => {
    let state = act(newGame(3), { type: "invest", startupId: "pendelwerk" });
    expect(state.trophies.map((t) => t.id)).toContain("first-deal");
    expect(state.trophies.find((t) => t.id === "first-deal")!.seen).toBe(false);
    state = { ...state, cash: 1_200_000 };
    state = act(state, { type: "learn" });
    expect(state.trophies.map((t) => t.id)).toContain("worth-1m");
    // Money gone again: the piece stays on the shelf.
    state = act({ ...state, cash: 10_000 }, { type: "closeMonth" });
    expect(state.trophies.filter((t) => t.id === "worth-1m")).toHaveLength(1);
    state = act(state, { type: "seenTrophies" });
    expect(state.trophies.every((t) => t.seen)).toBe(true);
  });

  it("every trophy has a picture and a requirement", () => {
    const ids = new Set(TROPHIES.map((t) => t.id));
    expect(ids.size).toBe(TROPHIES.length);
    for (const t of TROPHIES) {
      expect(existsSync(`public/boardroom/tomb/${t.id}.webp`), t.id).toBe(true);
      expect(t.requirement.length).toBeGreaterThan(5);
    }
  });

  it("old saves get the cabinet without a flood of announcements", () => {
    const v5 = { ...act(newGame(2), { type: "invest", startupId: "pendelwerk" }), version: 5 } as unknown as Record<string, unknown>;
    delete v5.trophies;
    delete v5.garage;
    const up = upgradeState(v5 as unknown as GameState);
    expect(up.version).toBe(6);
    expect(up.garage).toEqual([]);
    expect(up.trophies.map((t) => t.id)).toContain("first-deal");
    expect(up.trophies.every((t) => t.seen)).toBe(true);
  });
});

describe("more tombstones", () => {
  const decided = (n: number, over: Partial<MeetingDecision>): BoardItem[] =>
    Array.from({ length: n }, (_, k) => ({
      id: `i${k}`,
      startupId: "pendelwerk",
      templateId: "t",
      month: 1,
      status: "decided" as const,
      asked: [],
      pretalks: [],
      cfo: false,
      decision: { argument: null, vote: "conditions", outcome: "conditions", judgment: "strong", month: 1, ...over } as MeetingDecision,
    }));
  const sold = (price: number, n = 1): ExitOffer[] =>
    Array.from({ length: n }, (_, k) => ({ id: `x${k}`, startupId: "pendelwerk", month: 1, buyer: "B", price, status: "accepted" as const }));

  it("fills six shelves, each piece with a story", () => {
    expect(TROPHIES.length).toBeGreaterThanOrEqual(33);
    expect(new Set(TROPHIES.map((t) => t.shelf))).toEqual(new Set(["worth", "estate", "deals", "career", "mna", "board"]));
    for (const t of TROPHIES) expect(t.story.length).toBeGreaterThan(20);
  });

  it("nothing new is earned by a fresh game", () => {
    expect(earnedIds(newGame(5))).toEqual([]);
  });

  it("big fortunes come late", () => {
    const state = newGame(5);
    expect(earnedIds(state, 99_000_000)).not.toContain("worth-100m");
    expect(earnedIds(state, 100_000_000)).toContain("worth-100m");
    expect(earnedIds(state, 250_000_000)).toContain("worth-250m");
    expect(earnedIds(state, 466_000_000)).not.toContain("worth-500m");
    expect(earnedIds(state, 10_000_000_000)).toContain("worth-10b");
  });

  it("shows the goals the player is closest to", () => {
    const state = newGame(5);
    const goals = nextGoals(state, 466_000_000);
    expect(goals[0]!.def.id).toBe("worth-500m");
    expect(goals[0]!.goal).toEqual({ now: 466_000_000, target: 500_000_000, unit: "eur" });
    expect(new Set(goals.map((g) => g.def.shelf)).size).toBe(goals.length);
    for (const g of goals) expect(g.goal.now).toBeLessThan(g.goal.target);
  });

  it("counts property without the penthouse", () => {
    const state = newGame(5);
    const house = (id: string, kind: string, city: string, value: number, loan = 0) =>
      ({ id, kind, city, name: id, district: "Mitte", price: value, costs: 0, bought: 1, rent: value * 0.05, rent0: value * 0.05, condition: 3, condition0: 3, units: 10, area: 100, rate0: 0.04, invested: value, occupancy: 1, ...(loan ? { loan: { balance: loan } } : {}) }) as unknown as Property;
    estateOf(state).owned = [house("a", "mfh", "berlin", 90_000_000), house("b", "penthouse", "berlin", 900_000_000)];
    const got = earnedIds(state);
    expect(got).toContain("estate-75m");
    expect(got).not.toContain("estate-250m");
    expect(got).toContain("estate-free-50m");
    estateOf(state).owned[0]!.loan = { balance: 1_000_000 } as never;
    expect(earnedIds(state)).not.toContain("estate-free-50m");
  });

  it("counts sales and big sales", () => {
    const state = newGame(5);
    expect(earnedIds({ ...state, exits: sold(12_000_000, 2) })).toContain("exit-10m");
    expect(earnedIds({ ...state, exits: sold(12_000_000, 2) })).not.toContain("exits-3");
    expect(earnedIds({ ...state, exits: sold(2_000_000, 3) })).toContain("exits-3");
    expect(earnedIds({ ...state, exits: sold(2_000_000, 3) })).not.toContain("exit-10m");
    const fresh = structuredClone({ ...state, exits: sold(12_500_000) });
    awardTrophies(fresh, 0);
    expect(fresh.trophies.find((t) => t.id === "exit-10m")?.detail).toBe("12,5 Mio €");
  });

  it("M&A tombstones follow the record and the companies", () => {
    const base = newGame(5);
    const withRecord = (r: Partial<ReturnType<typeof emptyRecord>>): GameState => ({
      ...base,
      mna: { mandates: [], searches: [], addons: [], record: { ...emptyRecord(), ...r } },
    });
    expect(earnedIds(withRecord({ mandatesDone: 1 }))).toContain("mna-first");
    expect(earnedIds(withRecord({ mandatesDone: 9 }))).not.toContain("mna-10");
    expect(earnedIds(withRecord({ mandatesDone: 10 }))).toContain("mna-10");
    expect(earnedIds(withRecord({ auctionWins: 1 }))).toContain("mna-auction");
    expect(earnedIds(withRecord({ successions: 1 }))).toContain("mna-handover");
    expect(earnedIds(withRecord({ addons: 4 }))).not.toContain("mna-addons-5");
    expect(earnedIds(withRecord({ addons: 5 }))).toContain("mna-addons-5");
    expect(earnedIds(withRecord({ covenantRecovered: 1 }))).toContain("mna-covenant");
    const exit = { name: "X", month: 5, ev: 1, ebitda: 1, multiple: 6, entryMultiple: 4, moic: 2.9, addons: 3 };
    expect(earnedIds(withRecord({ platformExits: [exit] }))).not.toContain("mna-moic-3");
    expect(earnedIds(withRecord({ platformExits: [{ ...exit, moic: 3.2 }] }))).toEqual(expect.arrayContaining(["mna-moic-3", "platform-investor"]));
    expect(earnedIds(withRecord({ platformExits: [{ ...exit, moic: 3.2, forced: true }] }))).not.toContain("mna-moic-3");
    const first = base.startups[0]!;
    const own = (extra: Partial<typeof first>): GameState => ({ ...base, startups: [{ ...first, ...extra }, ...base.startups.slice(1)] });
    expect(earnedIds(own({ platform: { since: 3, addons: [], integrations: [] } }))).toContain("mna-platform");
    const lbo = { acquired: 1, entryEv: 1, entryEbitda: 1, equity: 1, bank: 0, rate: 0.05, payment: 0, vendors: [], earnouts: [], breach: 0, status: "ok" as const, handover: [] };
    expect(earnedIds(own({ lbo }))).not.toContain("mna-search");
    expect(earnedIds(own({ lbo: { ...lbo, searchId: "s1" } }))).toContain("mna-search");
  });

  it("board tombstones count only fitting conditions and the player's own strong decisions", () => {
    const base = newGame(5);
    const fit = (n: number) => ({ ...base, items: decided(n, { applied: "pilot", fit: "pilot" }) });
    expect(earnedIds(fit(9))).not.toContain("board-conditions-10");
    expect(earnedIds(fit(10))).toContain("board-conditions-10");
    expect(earnedIds({ ...base, items: decided(12, { applied: "budget", fit: "pilot" }) })).not.toContain("board-conditions-10");
    expect(earnedIds({ ...base, items: decided(12, { applied: "standard", fit: "pilot" }) })).not.toContain("board-conditions-10");
    expect(earnedIds({ ...base, items: decided(24, { vote: "go", outcome: "go" }) })).not.toContain("board-strong-25");
    expect(earnedIds({ ...base, items: decided(25, { vote: "go", outcome: "go" }) })).toContain("board-strong-25");
    expect(earnedIds({ ...base, items: decided(25, { vote: "go", outcome: "go", delegated: true }) })).not.toContain("board-strong-25");
    expect(earnedIds({ ...base, items: decided(25, { vote: "go", outcome: "go", judgment: "fair" }) })).not.toContain("board-strong-25");
  });

  it("jobs and cities are counted for good, also after the job list is cleared", () => {
    let state: GameState = { ...newGame(7), cash: 5_000_000, reputation: 80 };
    const cities = ["koeln", "wuppertal", "hamburg", "berlin", "frankfurt", "muenchen", "luzern", "wien"];
    expect(earnedIds(state)).not.toContain("trips-10");
    for (let n = 0; n < 10; n++) {
      state = { ...state, gigs: [...state.gigs, gig("interim", { id: `t${n}`, month: state.month, city: cities[n % cities.length] })] };
      state = act(state, { type: "gig", gigId: `t${n}`, travel: "bahn2" });
      state = close({ ...state, daysUsed: 0 });
    }
    expect(state.gigLog?.done).toBe(10);
    expect(state.gigLog?.cities).toEqual(expect.arrayContaining(cities));
    expect(state.trophies.map((t) => t.id)).toEqual(expect.arrayContaining(["trips-10", "trips-all-cities"]));
    // The list forgets old jobs, the count does not.
    expect(gigStats({ ...state, gigs: [] }).done).toBe(10);
  });

  it("starts the job count of an old save from the jobs it still has", () => {
    const old: GameState = {
      ...newGame(7),
      month: 5,
      gigs: [gig("interim", { id: "a", month: 4, status: "booked", city: "wien" }), gig("interim", { id: "b", month: 2, status: "booked" })],
    };
    expect(old.gigLog).toBeUndefined();
    expect(gigStats(old)).toEqual({ done: 2, cities: ["wien", "hamburg"] });
  });

  it("an own jet, not the jet card", () => {
    const base = newGame(5);
    expect(earnedIds({ ...base, garage: ["jetkarte"] })).not.toContain("own-jet");
    expect(earnedIds({ ...base, garage: ["jet"] })).toContain("own-jet");
  });

  it("an old save that reaches many at once gets them all in one go (the popup shows one)", () => {
    const exit = { name: "X", month: 5, ev: 1, ebitda: 1, multiple: 6, entryMultiple: 4, moic: 3.2, addons: 3 };
    const state: GameState = {
      ...newGame(5),
      exits: sold(12_000_000, 3),
      garage: ["jet"],
      mna: { mandates: [], searches: [], addons: [], record: { ...emptyRecord(), mandatesDone: 10, successions: 1, addons: 5, platformExits: [exit] } },
    };
    const fresh = structuredClone(state);
    const ids = awardTrophies(fresh, 120_000_000);
    expect(ids.length).toBeGreaterThanOrEqual(9);
    expect(fresh.trophies.every((t) => !t.seen)).toBe(true);
    expect(awardTrophies(fresh, 120_000_000)).toEqual([]);
  });
});

describe("garage", () => {
  it("buys, pays upkeep, counts at resale value and sells", () => {
    let state: GameState = { ...newGame(4), cash: 200_000, reputation: 50 };
    expect(() => act(state, { type: "buyVehicle", vehicleId: "super" })).toThrow(/Ruf/);
    const before = netWorth(state);
    state = act(state, { type: "buyVehicle", vehicleId: "elektro" });
    const v = vehicleOf("elektro")!;
    expect(state.garage).toEqual(["elektro"]);
    expect(state.cash).toBe(200_000 - v.price);
    expect(garageValue(state)).toBe(Math.round(v.price * WERT[klasseVon(v)].neu));
    expect(netWorth(state)).toBeLessThan(before);
    expect(() => act(state, { type: "buyVehicle", vehicleId: "elektro" })).toThrow();
    const report = closeMonth(structuredClone(state));
    expect(report.income?.vehicles).toBe(-v.upkeep);
    state = act(state, { type: "sellVehicle", vehicleId: "elektro" });
    expect(state.garage).toEqual([]);
  });

  it("driver and jet need the next career steps", () => {
    const state: GameState = { ...newGame(4), cash: 9_000_000, reputation: 90 };
    expect(() => act(state, { type: "buyVehicle", vehicleId: "fahrer" })).toThrow(/Family Office/);
    expect(() => act(state, { type: "buyVehicle", vehicleId: "jet" })).toThrow(/Fonds/);
    expect(act(state, { type: "buyVehicle", vehicleId: "jetkarte" }).garage).toEqual(["jetkarte"]);
  });
});

describe("der gewählte Wagen", () => {
  const mit = (...garage: string[]): GameState => ({ ...newGame(4), cash: 9_000_000, reputation: 90, garage });
  const wahl = (s: GameState, vehicleId: string, driven: boolean) => act(s, { type: "chooseRide", vehicleId, driven });

  it("fahren lassen geht nur mit Fahrer und guter Rückbank", () => {
    expect(() => wahl(mit("maybach"), "maybach", true)).toThrow(/Fahrer/);
    expect(() => wahl(mit("super", "fahrer"), "super", true)).toThrow(/selbst/);
    expect(() => wahl(mit("fahrer"), "maybach", false)).toThrow(/nicht/);
    expect(rideOf(wahl(mit("maybach", "fahrer"), "maybach", true))).toMatchObject({ car: { id: "maybach" }, driven: true });
  });

  it("der Fahrer nimmt, was zum Termin passt, oder den gewählten Wagen", () => {
    const weg = (s: GameState) => travelOptions(s, s.gigs[0]!).find((o) => o.id === "fahrer")!;
    expect(weg(mit("fahrer")).name).toBe("Fahrer mit Limousine");
    const zu = (kind: string, s: GameState) => ({ ...s, gigs: [{ ...s.gigs[0]!, kind }] }) as GameState;
    expect(weg(zu("workshop", mit("fahrer", "suv", "ghost")))).toMatchObject({ name: "Fahrer im Range Rover", passt: 1 });
    expect(weg(zu("keynote", mit("fahrer", "suv", "ghost")))).toMatchObject({ name: "Fahrer im Rolls-Royce Ghost", impress: 3, passt: 1 });
    expect(weg(zu("workshop", wahl(mit("fahrer", "suv", "ghost"), "ghost", true)))).toMatchObject({ name: "Fahrer im Rolls-Royce Ghost", passt: -1 });
  });

  it("vergisst die Wahl, wenn der Wagen oder der Fahrer weg ist", () => {
    const s = wahl(mit("ghost", "fahrer"), "ghost", true);
    expect(rideOf(act(s, { type: "sellVehicle", vehicleId: "ghost" }))).toBeNull();
    expect(rideOf(act(s, { type: "sellVehicle", vehicleId: "fahrer" }))).toMatchObject({ driven: false });
    expect(parseAction({ type: "chooseRide", vehicleId: "ghost", driven: true })).toEqual({ type: "chooseRide", vehicleId: "ghost", driven: true });
    expect(parseAction({ type: "chooseRide", vehicleId: "ghost" })).toBeNull();
  });
});

describe("jobs on other continents", () => {
  const fern = (city: string) => ({ ...gig("dd"), city });

  it("only planes get there, and only the G700 costs no day", () => {
    const state = { ...newGame(5), garage: ["super", "fahrer", "jetkarte", "jet", "g700"] };
    const wege = travelOptions(state, fern("tokio"));
    expect(wege.map((o) => o.id)).toEqual(["eco", "business", "first", "g700", "jet"]);
    expect(wege.map((o) => o.days)).toEqual([2, 1, 1, 0, 2]);
    expect(travelOptions({ ...state, garage: [] }, fern("tokio")).find((o) => o.mode === "jet")!.locked).toBeTruthy();
    expect(travelOptions(state, gig("interim")).filter((o) => o.mode === "jet").map((o) => o.id)).toEqual(["g700", "jet"]);
  });

  it("invites come rarely, and only once the player is known", () => {
    let n = 0;
    const id = () => `f${n++}`;
    const viele = (month: number, ruf: number) => Array.from({ length: 200 }, (_, i) => drawFernGig(month, ruf, randomFor(9, `t${i}`), id)).flat();
    expect(viele(60, 79)).toHaveLength(0);
    expect(viele(12, 95)).toHaveLength(0);
    const da = viele(60, 90);
    expect(da.length).toBeGreaterThan(35);
    expect(da.length).toBeLessThan(85);
    expect(new Set(da.map((g) => g.city)).size).toBe(4);
    for (const g of da) expect(cityOf(g).fern).toBe(true);
  });

  it("the tombstone for the nearby cities does not need the far ones", () => {
    const nah = Object.values(CITIES).filter((c) => !c.fern && !c.eigen).map((c) => c.id);
    expect(earnedIds({ ...newGame(5), gigLog: { done: 9, cities: nah } })).not.toContain("world-4");
    expect(earnedIds({ ...newGame(5), gigLog: { done: 9, cities: ["dubai", "newyork", "tokio", "singapur"] } })).toContain("world-4");
  });
});

describe("trips to a job", () => {
  it("offers train always, flights only far away, own cars once bought", () => {
    const state = newGame(5);
    const near = travelOptions(state, gig("bank"));
    expect(cityOf(gig("bank")).distance).toBe("local");
    expect(near.map((o) => o.id)).toEqual(["bahn2", "bahn1"]);
    const far = travelOptions({ ...state, garage: ["kompakt"] }, gig("interim"));
    expect(far.map((o) => o.id)).toEqual(["bahn2", "bahn1", "kompakt", "eco", "business", "first", "jetkarte"]);
    expect(far.find((o) => o.id === "jetkarte")!.locked).toBeTruthy();
    expect(far.find((o) => o.id === "eco")!.days).toBe(0);
    expect(far.find((o) => o.id === "kompakt")!.days).toBe(1);
  });

  it.runIf(HELI_DA)("the helicopter covers 40 to 300 km, rented from 60 reputation, cheaper once it is yours", () => {
    const weg = (garage: string[], reputation: number, kind: string) => travelOptions({ ...newGame(5), garage, reputation }, gig(kind)).filter((o) => o.mode === "heli");
    expect(weg([], 90, "bank")).toEqual([]); // Köln
    expect(weg(["heli"], 90, "interim")).toEqual([]); // Hamburg
    expect(weg([], 59, "workshop")[0]!.locked).toMatch(/60 Ruf/); // Wuppertal
    const miete = weg([], 60, "talk")[0]!; // Frankfurt
    expect(miete).toMatchObject({ id: "helicharter", days: 0, impress: 3, locked: undefined });
    const eigen = weg(["heli"], 60, "talk")[0]!;
    expect(eigen.id).toBe("heli");
    expect(eigen.cost).toBeLessThan(miete.cost * 0.6);
  });

  it("the way you arrive changes the odds of the bold approach", () => {
    const train = travelOptions(newGame(5), gig("interim")).find((o) => o.id === "bahn1")!;
    const eco = travelOptions(newGame(5), gig("interim")).find((o) => o.id === "eco")!;
    expect(boldChance(train)).toBeGreaterThan(boldChance(eco));
    const g = gig("interim");
    expect(resolveTrip(g, train, "bold", 0).fee).toBeGreaterThan(g.fee);
    expect(resolveTrip(g, train, "bold", 0.99).reputation).toBe(-1);
    expect(resolveTrip(g, train, "safe", 0.5).days).toBe(g.days + train.days - 1);
    expect(resolveTrip(g, train, "thorough", 0.5).days).toBe(g.days + train.days + 1);
  });

  it("booking pays the trip, books the days and pays the outcome at month end", () => {
    let state = withGig(newGame(6), gig("interim", { month: 1 }));
    const cash = state.cash;
    state = act(state, { type: "gig", gigId: "g900", travel: "bahn1", approach: "thorough" });
    const g = state.gigs.find((x) => x.id === "g900")!;
    expect(g.status).toBe("booked");
    expect(g.trip?.travel).toBe("bahn1");
    expect(g.trip?.offeredFee).toBe(20_000);
    expect(g.fee).toBe(24_000);
    expect(state.cash).toBe(cash - g.trip!.travelCost);
    expect(state.daysUsed).toBe(g.days);
    const report = closeMonth(structuredClone(state));
    expect(report.income?.consulting).toBeGreaterThanOrEqual(24_000);
    expect(() => act(state, { type: "gig", gigId: "g900" })).toThrow();
    expect(() => act(withGig(newGame(6), gig("interim")), { type: "gig", gigId: "g900", travel: "jetkarte" })).toThrow(/Jet-Karte/);
  });

  it("validates the new actions", () => {
    expect(parseAction({ type: "gig", gigId: "g1", travel: "bahn1", approach: "bold" })).toEqual({ type: "gig", gigId: "g1", travel: "bahn1", approach: "bold" });
    expect(parseAction({ type: "gig", gigId: "g1", approach: "wild" })).toBeNull();
    expect(parseAction({ type: "buyVehicle", vehicleId: "coupe" })).toEqual({ type: "buyVehicle", vehicleId: "coupe" });
    expect(parseAction({ type: "seenTrophies" })).toEqual({ type: "seenTrophies" });
  });
});

describe("audit fixes", () => {
  it("the next step skips side goals and leads to the Family Office", async () => {
    const { nextStepView } = await import("../lib/game/views");
    const state: GameState = {
      ...act(newGame(3), { type: "invest", startupId: "pendelwerk" }),
      ledRounds: 1,
      reputation: FAMILY_OFFICE_REPUTATION,
      cash: FAMILY_OFFICE_WORTH + 100_000,
      office: 3,
    };
    const step = nextStepView(state)!;
    expect(step.title).toBe("Family Office");
    expect(step.action?.move).toEqual({ type: "foundFamilyOffice" });
    const low = nextStepView({ ...state, office: 1 })!;
    expect(low.action).toBeUndefined();
    expect(low.side?.move).toEqual({ type: "moveOffice", level: 3 });
  });

  it("loans count against net worth, locked shares for it", () => {
    const base = newGame(4);
    const withLoan: GameState = { ...base, loans: [{ id: "k1", startupId: "x", label: "Kredit", balance: 100_000, payment: 1_000, rate: 0.05 }] };
    expect(netWorth(withLoan)).toBe(netWorth(base) - 100_000);
    const withLock: GameState = { ...base, lockups: [{ id: "l1", name: "X", amount: 50_000, index: base.market.prices.tech, due: 9 }] };
    expect(netWorth(withLock)).toBeCloseTo(netWorth(base) + 50_000, 0);
  });

  it("writes once when the Family Office is within reach", () => {
    let state: GameState = {
      ...act(newGame(5), { type: "invest", startupId: "pendelwerk" }),
      reputation: FAMILY_OFFICE_REPUTATION + 3,
      cash: FAMILY_OFFICE_WORTH + 100_000,
      office: 3,
    };
    state = act(state, { type: "closeMonth" });
    state = act(state, { type: "closeMonth" });
    expect(state.mails.filter((m) => m.subject === "Du kannst jetzt ein Family Office gründen")).toHaveLength(1);
  });

  it("a declined supervisory seat comes back a year later", () => {
    let state: GameState = { ...newGame(6), corporateSeat: "declined", corporateDeclined: 1, reputation: 80, ledRounds: 1 };
    for (let m = 0; m < 12; m++) state = act(state, { type: "closeMonth" });
    expect(state.corporateSeat).toBe("offered");
  });
});
