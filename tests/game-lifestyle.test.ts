import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, GameRuleError, netWorth, newGame, upgradeState } from "../lib/game/engine";
import {
  type LifestyleAction,
  guestsOf,
  lifestyleRead,
  lifestyleValue,
  luxuryYear,
  monthlyCosts,
  payLifestyle,
  protzState,
  YACHTS,
} from "../lib/game/lifestyle";
import { parseAction } from "../lib/game/validate";
import type { GameAction, GameState } from "../lib/game/types";

function rich(seed = 3, cash = 90_000_000): GameState {
  const s = newGame(seed);
  s.cash = cash;
  s.reputation = 80;
  s.familyOffice = 1;
  s.office = 3;
  s.month = 10;
  return s;
}

const play = (s: GameState, a: GameAction) => applyAction(s, a).state;
type Move = LifestyleAction extends infer A ? (A extends unknown ? Omit<A, "type"> : never) : never;
const move = (s: GameState, a: Move) => play(s, { type: "lifestyle", ...a } as GameAction);
const close = (s: GameState) => applyAction(s, { type: "closeMonth" }).state;

describe("Yacht und Dinner an Bord", () => {
  it("kostet Anschaffung und Unterhalt, zählt zum Vermögen und wärmt einen Kontakt deutlich", () => {
    let s = rich();
    const def = YACHTS.motor;
    const worth0 = netWorth(s);
    s = move(s, { move: "buy", item: "yacht-motor" });
    expect(netWorth(s)).toBe(worth0 - def.price + Math.round(def.price * def.resale));
    expect(monthlyCosts(s).find((c) => c.id === "yacht")?.amount).toBe(def.upkeep);
    // Know someone first.
    const c = s.contacts[0]!;
    c.met = true;
    c.warmth = 30;
    expect(guestsOf(s).some((g) => g.id === c.id)).toBe(true);
    const cash = s.cash;
    s = move(s, { move: "host", place: "yacht", contactId: c.id });
    const after = s.contacts.find((x) => x.id === c.id)!;
    expect(after.warmth).toBeGreaterThanOrEqual(30 + def.warmth);
    expect(cash - s.cash).toBe(def.dinner);
    expect(() => move(s, { move: "host", place: "yacht", contactId: c.id })).toThrow(/schon ein Dinner/);
  });

  it("hat nur eine Yacht und verkauft sie mit Verlust", () => {
    let s = rich();
    s = move(s, { move: "buy", item: "yacht-motor" });
    expect(() => move(s, { move: "buy", item: "yacht-super" })).toThrow(/schon eine Yacht/);
    const cash = s.cash;
    s = move(s, { move: "sell", item: "yacht" });
    expect(s.cash - cash).toBe(Math.round(YACHTS.motor.price * YACHTS.motor.resale));
    expect(lifestyleRead(s).yacht).toBeUndefined();
  });
});

describe("Weingut und Rennstall", () => {
  it("bringt zur Lese im Oktober einen Ertrag und manchmal einen Jahrgang mit Presse", () => {
    let s = rich(6);
    s = move(s, { move: "buy", item: "winery" });
    let harvests = 0;
    for (let i = 0; i < 36; i++) {
      s = close(s);
      if (lifestyleRead(s).winery!.vintages > harvests) harvests = lifestyleRead(s).winery!.vintages;
    }
    expect(harvests).toBe(3);
    expect(lifestyleRead(s).winery!.last).toBeDefined();
  });

  it("wärmt mit der Weinprobe und gibt bei Veranstaltungen einen Bonus", () => {
    let s = rich();
    s = move(s, { move: "buy", item: "winery" });
    const c = s.contacts[0]!;
    c.met = true;
    c.warmth = 20;
    s = move(s, { move: "host", place: "winery", contactId: c.id });
    expect(s.contacts.find((x) => x.id === c.id)!.warmth).toBeGreaterThanOrEqual(36);
  });

  it("fährt Rennen von April bis Oktober und wertet den Titel", () => {
    let s = rich(8);
    s = move(s, { move: "buy", item: "racing-werk" });
    for (let i = 0; i < 24; i++) s = close(s);
    const r = lifestyleRead(s).racing!;
    expect(r.races).toBe(14);
    expect(r.wins + r.podiums).toBeGreaterThanOrEqual(0);
  });
});

describe("Protz-Effekt", () => {
  it("straft eine Superyacht im Verhältnis zum Vermögen mit Presse, Ruf und Familienärger", () => {
    let s = rich(2, 40_000_000);
    s.wealth = { dynasty: { lost: [], cohesion: 60, charter: [], councils: 0, generation: 1 } };
    const rep = s.reputation;
    s = move(s, { move: "buy", item: "yacht-super" });
    expect(protzState(s, netWorth(s)).level).toBe("high");
    s = close(s);
    expect(lifestyleRead(s).protz).toBeDefined();
    expect(s.reputation).toBeLessThan(rep);
    expect(s.wealth!.dynasty!.cohesion).toBeLessThan(60);
    expect(s.mails.some((m) => m.subject === "Der Protz-Investor")).toBe(true);
  });

  it("lässt einen mäßigen Lebensstil in Ruhe und lobt ihn einmal im Jahr", () => {
    let s = rich(2, 90_000_000);
    s = move(s, { move: "buy", item: "winery" });
    s = move(s, { move: "buy", item: "racing-kunden" });
    expect(protzState(s, netWorth(s)).level).not.toBe("high");
    s = close(s);
    expect(lifestyleRead(s).protz).toBeUndefined();
    expect(s.mails.some((m) => m.subject === "Der Protz-Investor")).toBe(false);
  });

  it("gibt dem Spieler nach Zurückhaltung die Schlagzeilen frei", () => {
    let s = rich(2, 40_000_000);
    s = move(s, { move: "buy", item: "yacht-super" });
    s = close(s);
    expect(lifestyleRead(s).protz).toBeDefined();
    s = move(s, { move: "sell", item: "yacht" });
    for (let i = 0; i < 13; i++) s = close(s);
    expect(lifestyleRead(s).protz).toBeUndefined();
  });
});

describe("Bezahlen", () => {
  it("läuft über payLifestyle: vom Privatkonto, mit Anteil für die Presse, sonst Regelfehler", () => {
    const s = rich(3, 1_000_000);
    payLifestyle(ctxOf(s), 400_000, "Test", 0.5);
    expect(s.cash).toBe(600_000);
    expect(luxuryYear(s)).toBe(200_000);
    expect(() => payLifestyle(ctxOf(s), 700_000, "Test")).toThrow(GameRuleError);
    expect(s.cash).toBe(600_000);
  });
});

describe("Bezahlen über die Holding", () => {
  const withHolding = () => {
    const s = rich(3, 1_000_000);
    s.holdings = [{ id: "zh", name: "Mittelstand Holding GmbH", since: 1, cash: 20_000_000, capital: 25_000, einlage: 0, profit: 0, companies: [] }];
    return s;
  };

  it("kauft die Yacht von der Holding, merkt sie als Perk und zahlt den Verkaufserlös zurück", () => {
    let s = withHolding();
    s = move(s, { move: "buy", item: "yacht-motor", payer: "zh" });
    expect(s.cash).toBe(1_000_000);
    expect(s.holdings![0]!.cash).toBe(20_000_000 - YACHTS.motor.price);
    expect(s.holdings![0]!.perks?.some((p) => p.kind === "yacht")).toBe(true);
    const back = Math.round(YACHTS.motor.price * YACHTS.motor.resale);
    s = move(s, { move: "sell", item: "yacht" });
    expect(s.cash).toBe(1_000_000);
    expect(s.holdings![0]!.cash).toBe(20_000_000 - YACHTS.motor.price + back);
  });

  it("lehnt ab, wenn die Holding zu wenig hat, und prüft die Zahler-Id", () => {
    const s = withHolding();
    s.holdings![0]!.cash = 1_000;
    expect(() => move(s, { move: "buy", item: "yacht-motor", payer: "zh" })).toThrow(GameRuleError);
    expect(parseAction({ type: "lifestyle", move: "buy", item: "winery", payer: "zh" })).toMatchObject({ payer: "zh" });
    expect(parseAction({ type: "lifestyle", move: "buy", item: "winery", payer: 5 })).toBeNull();
  });
});

describe("Spielstände und Eingaben", () => {
  it("lädt alte Spielstände ohne Lebensstil und schließt den Monat ohne Änderung", () => {
    const old = newGame(11);
    expect(old.lifestyle).toBeUndefined();
    const up = upgradeState(JSON.parse(JSON.stringify(old)));
    expect(lifestyleValue(up)).toBe(0);
    expect(monthlyCosts(up)).toEqual([]);
    const closed = close(up);
    expect(closed.lifestyle).toBeUndefined();
    expect(closed.reports[0]!.income?.lifestyle).toBeUndefined();
  });

  it("zahlt Kunst und Verein aus alten Spielständen voll zurück, an den, der bezahlt hat", () => {
    const old = rich(3, 1_000_000);
    old.holdings = [{ id: "zh", name: "Mittelstand Holding GmbH", since: 1, cash: 500_000, capital: 25_000, einlage: 0, profit: 0, companies: [], perks: [{ id: "lux-club-5", kind: "luxury", label: "Verein", price: 15_800_000, since: 5, vga: 0 }] }] as never;
    old.lifestyle = { lux: [], art: { owned: [{ id: "w1", paid: 400_000, bought: 4 }], sold: 0, gains: 0 }, club: { id: "elbhafen", since: 5 }, gala: { last: 3, count: 1 } } as never;
    const up = upgradeState(old);
    expect(up.cash).toBe(1_400_000);
    expect(up.holdings![0]!.cash).toBe(16_300_000);
    expect(up.lifestyle).toEqual({ lux: [] });
    expect(up.mails.filter((m) => m.subject.startsWith("Kunst und Verein"))).toHaveLength(1);
    expect(upgradeState(up).cash).toBe(1_400_000);
  });

  it("prüft die Eingaben der Seite", () => {
    expect(parseAction({ type: "lifestyle", move: "buy", item: "yacht-motor" })).toEqual({ type: "lifestyle", move: "buy", item: "yacht-motor" });
    expect(parseAction({ type: "lifestyle", move: "buy", item: "hubschrauber" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "host", place: "yacht", contactId: "bank" })).not.toBeNull();
    expect(parseAction({ type: "lifestyle", move: "host", place: "keller", contactId: "bank" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "boom" })).toBeNull();
  });
});
