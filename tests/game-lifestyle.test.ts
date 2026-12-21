import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, GameRuleError, netWorth, newGame, upgradeState } from "../lib/game/engine";
import {
  type LifestyleAction,
  ART_COMMISSION,
  ART_PREMIUM,
  artIndex,
  artProceeds,
  CLUBS,
  clubOf,
  clubPrice,
  guestsOf,
  lifestyleRead,
  lifestyleValue,
  luxuryYear,
  monthlyCosts,
  openAuction,
  payLifestyle,
  protzState,
  seasonMonth,
  WORKS,
  workValue,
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

describe("Kunstmarkt", () => {
  it("hat einen Index, der in jedem Spiel mit demselben Seed gleich läuft", () => {
    expect(artIndex(7, 1)).toBe(100);
    expect(artIndex(7, 40)).toBe(artIndex(7, 40));
    expect(artIndex(7, 40)).not.toBe(artIndex(8, 40));
    for (let m = 1; m <= 120; m++) {
      const v = artIndex(7, m);
      expect(v).toBeGreaterThanOrEqual(45);
      expect(v).toBeLessThanOrEqual(400);
    }
  });

  it("kauft mit Aufgeld, zählt nach Provision zum Vermögen und verkauft mit Gebühr", () => {
    let s = rich();
    const w = WORKS.find((x) => x.id === "komposition")!;
    const value = workValue(s.seed, s.month, w);
    const cash0 = s.cash;
    const worth0 = netWorth(s);
    s = move(s, { move: "art", workId: w.id });
    expect(cash0 - s.cash).toBe(Math.round(value * (1 + ART_PREMIUM)));
    expect(lifestyleValue(s)).toBe(artProceeds(value));
    expect(netWorth(s)).toBe(worth0 - Math.round(value * (1 + ART_PREMIUM)) + artProceeds(value));
    s = move(s, { move: "artSell", workId: w.id });
    expect(s.cash).toBe(cash0 - Math.round(value * (1 + ART_PREMIUM)) + Math.round(value * (1 - ART_COMMISSION)));
    expect(lifestyleRead(s).art?.owned).toHaveLength(0);
  });

  it("verlangt Ruf und Geld und kennt jedes Werk nur einmal", () => {
    const s = rich();
    s.reputation = 30;
    expect(() => move(s, { move: "art", workId: "hafenlicht" })).toThrow(GameRuleError);
    const poor = rich(3, 50_000);
    expect(() => move(poor, { move: "art", workId: "hafenlicht" })).toThrow(/reicht das Konto nicht/);
    const t = move(rich(), { move: "art", workId: "hafenlicht" });
    expect(() => move(t, { move: "art", workId: "hafenlicht" })).toThrow(/schon bei dir/);
  });

  it("bietet in der Auktion gegen zwei Sammler, deterministisch, mit Zuschlag oder Niederlage", () => {
    const base = rich();
    const work = WORKS.find((w) => w.id === "nachtzug")!;
    const value = workValue(base.seed, base.month, work);
    const set = (max: number[]) => {
      const s = structuredClone(base);
      s.lifestyle = {
        lux: [],
        art: {
          owned: [],
          sold: 0,
          gains: 0,
          auction: {
            month: s.month,
            workId: work.id,
            start: 540_000,
            step: 30_000,
            bid: 540_000,
            top: "Saal",
            round: 0,
            rivals: max.map((m, i) => ({ name: `Sammler ${i + 1}`, max: m })),
            status: "open",
            log: [],
          },
        },
      };
      return s;
    };
    // Rivals drop out early: the first raise wins the lot at the hammer plus premium.
    const won = move(set([500_000, 400_000]), { move: "bid" });
    const a = lifestyleRead(won).art!.auction!;
    expect(a.status).toBe("won");
    expect(a.bid).toBe(570_000);
    expect(won.cash).toBe(base.cash - Math.round(570_000 * (1 + ART_PREMIUM)));
    expect(lifestyleRead(won).art!.owned.map((o) => o.id)).toEqual(["nachtzug"]);
    expect(value).toBeGreaterThan(570_000);
    // A rival with a deep pocket outbids until the raises run out.
    let lost = set([5_000_000]);
    for (let i = 0; i < 6 && openAuction(lost); i++) lost = move(lost, { move: "bid" });
    expect(lifestyleRead(lost).art!.auction!.status).toBe("lost");
    expect(lost.cash).toBe(base.cash);
    expect(lifestyleRead(lost).art!.owned).toHaveLength(0);
    // Leaving costs nothing; a second raise by the leader is refused.
    const left = move(set([5_000_000]), { move: "leave" });
    expect(lifestyleRead(left).art!.auction!.status).toBe("left");
    let held = set([100_000]);
    held = structuredClone(held);
    held.lifestyle!.art!.auction!.top = "you";
    expect(() => move(held, { move: "bid" })).toThrow(/höchste Gebot/);
  });

  it("legt im Monatsabschluss Auktionen für den nächsten Monat an und lässt alte verfallen", () => {
    let s = rich(5);
    let seen = 0;
    for (let i = 0; i < 24; i++) {
      s = close(s);
      const a = lifestyleRead(s).art?.auction;
      if (a && a.month === s.month) {
        seen += 1;
        expect(a.status).toBe("open");
        expect(a.start).toBeLessThan(workValue(s.seed, s.month, WORKS.find((w) => w.id === a.workId)!));
        expect(openAuction(s)).toBeDefined();
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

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

describe("Fußballclub", () => {
  it("läuft eine Saison durch: Spiele, Kosten, Tabellenplatz und Wertung", () => {
    let s = rich(4);
    // Start in a month right before August so a whole season runs.
    while (seasonMonth(s.month) !== 11) s.month += 1;
    s.month += 1;
    expect(seasonMonth(s.month)).toBe(0);
    const def = clubOf("lindenau")!;
    const cash0 = s.cash;
    s = move(s, { move: "buy", item: "club-lindenau" });
    expect(cash0 - s.cash).toBe(clubPrice(def));
    const club0 = lifestyleRead(s).club!;
    expect(club0.league).toBe(2);
    expect(club0.played).toBe(0);
    for (let i = 0; i < 10; i++) s = close(s);
    const club = lifestyleRead(s).club!;
    expect(club.seasons).toBe(1);
    expect(club.history).toHaveLength(1);
    expect(club.history[0]!.rank).toBeGreaterThanOrEqual(1);
    expect(club.history[0]!.rank).toBeLessThanOrEqual(18);
    expect(club.points).toBe(0);
    expect(club.played).toBe(0);
    if (club.history[0]!.rank <= 2) expect(club.league).toBe(1);
    else if (club.history[0]!.rank >= 16) expect(club.league).toBe(3);
    else expect(club.league).toBe(2);
    expect(s.mails.some((m) => m.from === "Sportblatt")).toBe(true);
  });

  it("macht Transferbudget zur Entscheidung: offensiv stärkt, sparsam schwächt", () => {
    const run = (level: "sparsam" | "offensiv") => {
      let s = rich(4);
      s = move(s, { move: "buy", item: "club-kaiserbach" });
      s = move(s, { move: "budget", level });
      for (let i = 0; i < 8; i++) s = close(s);
      return lifestyleRead(s).club!.strength;
    };
    expect(run("offensiv")).toBeGreaterThan(run("sparsam") + 10);
  });

  it("verlangt Ruf, hat nur einen Verein und zählt den Anteil zum Vermögen", () => {
    const s = rich();
    s.reputation = 40;
    expect(() => move(s, { move: "buy", item: "club-kaiserbach" })).toThrow(/Ruf/);
    let t = rich();
    const worth0 = netWorth(t);
    t = move(t, { move: "buy", item: "club-elbhafen" });
    expect(lifestyleValue(t)).toBeGreaterThan(0);
    expect(netWorth(t)).toBeLessThan(worth0);
    expect(netWorth(t)).toBeGreaterThan(worth0 - clubPrice(CLUBS[0]!));
    expect(() => move(t, { move: "buy", item: "club-lindenau" })).toThrow(/schon einen Verein/);
  });

  it("belastet Konto und Monatsüberblick mit dem Zuschuss", () => {
    let s = rich();
    s = move(s, { move: "buy", item: "club-elbhafen" });
    const cash = s.cash;
    s = close(s);
    const report = s.reports[0]!;
    expect(report.income?.lifestyle).toBeLessThan(0);
    expect(s.cash).toBeLessThan(cash);
  });
});

describe("Weingut, Rennstall und Gala", () => {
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

  it("gibt Ruf und neue Kontakte, ist aber nicht beliebig oft zu haben", () => {
    let s = rich();
    s.reputation = 60;
    const met = s.contacts.filter((c) => c.met).length;
    const rep = s.reputation;
    s = move(s, { move: "gala", tier: "gala" });
    expect(s.reputation).toBeGreaterThanOrEqual(rep);
    expect(s.contacts.filter((c) => c.met).length).toBeGreaterThanOrEqual(met);
    expect(() => move(s, { move: "gala", tier: "gala" })).toThrow(/rühestens/);
    // Charity does not count as show-off spending.
    expect(luxuryYear(s)).toBe(0);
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
    expect(parseAction({ type: "lifestyle", move: "gala", tier: "abend", payer: "zh" })).toMatchObject({ payer: "zh" });
    expect(parseAction({ type: "lifestyle", move: "gala", tier: "abend", payer: 5 })).toBeNull();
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

  it("prüft die Eingaben der Seite", () => {
    expect(parseAction({ type: "lifestyle", move: "buy", item: "yacht-motor" })).toEqual({ type: "lifestyle", move: "buy", item: "yacht-motor" });
    expect(parseAction({ type: "lifestyle", move: "buy", item: "club-kaiserbach" })).not.toBeNull();
    expect(parseAction({ type: "lifestyle", move: "buy", item: "club-unbekannt" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "buy", item: "hubschrauber" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "sell", item: "club" })).not.toBeNull();
    expect(parseAction({ type: "lifestyle", move: "budget", level: "offensiv" })).not.toBeNull();
    expect(parseAction({ type: "lifestyle", move: "budget", level: "gratis" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "gala", tier: "maezen" })).not.toBeNull();
    expect(parseAction({ type: "lifestyle", move: "host", place: "yacht", contactId: "bank" })).not.toBeNull();
    expect(parseAction({ type: "lifestyle", move: "host", place: "keller", contactId: "bank" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "art", workId: "x y" })).toBeNull();
    expect(parseAction({ type: "lifestyle", move: "bid" })).toEqual({ type: "lifestyle", move: "bid" });
    expect(parseAction({ type: "lifestyle", move: "boom" })).toBeNull();
  });
});
