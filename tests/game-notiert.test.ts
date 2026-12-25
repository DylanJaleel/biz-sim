import { describe, expect, it } from "vitest";
import { teilWege } from "../lib/game/boersengang";
import { applyAction, ctxOf, netWorth } from "../lib/game/engine";
import { AUSBLICK, NOTIERT, notiertMonat, notiertView, sollUmsatz } from "../lib/game/notiert";
import { teilView } from "../lib/game/teilverkauf";
import type { GameAction, GameState, Startup } from "../lib/game/types";
import { companyValue, creditedValue, ventureEligible } from "../lib/game/venture";
import { VORSTAND, vorstandMonat, vorstandSperre } from "../lib/game/vorstand";
import { company, ownedGame } from "./helpers/owned";

const act = (s: GameState, a: GameAction): GameState => applyAction({ ...s, daysUsed: 0 }, a).state;
const mit = (s: GameState, id: string, f: (x: Startup) => Startup): GameState => ({ ...s, startups: s.startups.map((x) => (x.id === id ? f(x) : x)) });
const summe = (s: Startup) => s.stake + s.capTable.reduce((n, h) => n + h.pct, 0);

function mitAngebot(seed = 4) {
  const g = ownedGame(6, seed, 9_000_000);
  let s = mit({ ...g.state, reputation: 90 }, g.id, (x) => ({
    ...x,
    lbo: undefined,
    stake: 80,
    capTable: [{ id: "ceo", name: "Gründung", kind: "founder" as const, pct: 20 }],
    metrics: { ...x.metrics, revenue: 12_000_000, grossMargin: 0.4, opex: 3_000_000, cash: 20_000_000, debt: 0, topCustomer: 0.08, growth: 0.006 },
  }));
  s = { ...s, exits: [...s.exits, { id: "bank", startupId: g.id, month: s.month, buyer: "Börsengang in Frankfurt", price: 160_000_000, status: "open", ipo: true }] };
  return { s, id: g.id };
}

describe("Teil-Börsengang", () => {
  it("nur neue Aktien: Das Geld liegt in der Firma, du behältst sie und verkaufst nichts", () => {
    const { s, id } = mitAngebot();
    const vorher = company(s, id);
    const weg = teilWege(vorher, 160_000_000)[0]!;
    const next = act(s, { type: "boersengang", startupId: id, move: "teil", wahl: "anker" });
    const x = company(next, id);
    expect(x.status).toBe("active");
    expect(x.stake).toBeCloseTo(vorher.stake * 0.75, 6);
    expect(x.stake).toBeCloseTo(weg.bleibt, 6);
    expect(x.metrics.cash - vorher.metrics.cash).toBeCloseTo(weg.firma, -5);
    expect(next.cash).toBe(s.cash);
    expect(summe(x)).toBeCloseTo(summe(vorher), 5);
    expect(companyValue(x)).toBe(x.notiert!.kurs);
    expect(creditedValue(x)).toBeCloseTo((x.stake / 100) * x.notiert!.kurs, 0);
    expect(next.exits.find((e) => e.id === "bank")!.status).toBe("withdrawn");
    expect(ventureEligible(x)).toBe(false);
  });

  it("halb neu, halb alt: Geld für beide Seiten, die Anteile gehen auf", () => {
    const { s, id } = mitAngebot();
    const vorher = company(s, id);
    const weg = teilWege(vorher, 160_000_000)[1]!;
    const next = act(s, { type: "boersengang", startupId: id, move: "teil", wahl: "geteilt" });
    const x = company(next, id);
    expect(x.stake).toBeCloseTo(weg.bleibt, 4);
    expect(x.teile![0]!.erloes).toBeCloseTo(weg.dir, -5);
    expect(next.cash - s.cash).toBeCloseTo(weg.dir, -5);
    expect(summe(x)).toBeCloseTo(100, 4);
    expect(x.capTable.find((h) => h.id === "boerse")!.pct).toBeGreaterThan(30);
  });

  it("die Banken können auch die ganze Firma nehmen, dann ist sie weg wie bisher", () => {
    const { s, id } = mitAngebot();
    expect(() => act({ ...s, exits: [] }, { type: "boersengang", startupId: id, move: "teil", wahl: "anker" })).toThrow(/kein Angebot/);
  });
});

describe("Leben an der Börse", () => {
  const notiert = (seed = 4) => {
    const { s, id } = mitAngebot(seed);
    return { s: act(s, { type: "boersengang", startupId: id, move: "teil", wahl: "anker" }), id };
  };
  const zahlentag = (s: GameState, id: string, umsatz: (soll: number) => number) => {
    const n = company(s, id).notiert!;
    const next = mit({ ...s, month: n.zahlen }, id, (x) => ({ ...x, metrics: { ...x.metrics, revenue: umsatz(sollUmsatz(n)) } }));
    const notes: string[] = [];
    notiertMonat(ctxOf(next), notes);
    return { next, notes };
  };

  it("gute Zahlen heben den Kurs, schlechte senken ihn, ein ehrgeiziger Ausblick verstärkt beides", () => {
    const { s, id } = notiert();
    const wirkung = (ausblick: "vorsichtig" | "ehrgeizig", f: number) => {
      const start = act(s, { type: "notiert", startupId: id, move: "ausblick", wahl: ausblick });
      return company(zahlentag(start, id, (soll) => soll * f).next, id).notiert!.letzte!;
    };
    expect(wirkung("ehrgeizig", 1.01).gut).toBe(true);
    expect(wirkung("ehrgeizig", 1.01).effekt).toBeGreaterThan(wirkung("vorsichtig", 1.01).effekt);
    expect(wirkung("ehrgeizig", 0.9).effekt).toBeLessThan(wirkung("vorsichtig", 0.9).effekt);
    expect(AUSBLICK.ehrgeizig.sofort).toBeGreaterThan(0);
  });

  it("den Ausblick legst du einmal im Quartal fest", () => {
    const { s, id } = notiert();
    const fest = act(s, { type: "notiert", startupId: id, move: "ausblick", wahl: "vorsichtig" });
    expect(() => act(fest, { type: "notiert", startupId: id, move: "ausblick", wahl: "ehrgeizig" })).toThrow(/steht der Ausblick/);
  });

  it("nach zwei verfehlten Quartalen kommt ein Fonds, und jede Antwort wirkt anders", () => {
    const { s, id } = notiert();
    const eins = zahlentag(s, id, (soll) => soll * 0.9).next;
    expect(company(eins, id).notiert!.aktivist).toBeUndefined();
    const zwei = zahlentag(eins, id, (soll) => soll * 0.9).next;
    expect(company(zwei, id).notiert!.aktivist).toBeDefined();
    const vorher = company(zwei, id);
    const sitz = company(act(zwei, { type: "notiert", startupId: id, move: "aktivist", wahl: "sitz" }), id);
    expect(sitz.metrics.opex).toBeLessThan(vorher.metrics.opex);
    const kauf = company(act(zwei, { type: "notiert", startupId: id, move: "aktivist", wahl: "rueckkauf" }), id);
    expect(kauf.stake).toBeGreaterThan(vorher.stake);
    expect(kauf.metrics.cash).toBeLessThan(vorher.metrics.cash);
    expect(summe(kauf)).toBeCloseTo(summe(vorher), 5);
    const nein = company(act(zwei, { type: "notiert", startupId: id, move: "aktivist", wahl: "abwehren" }), id);
    expect(nein.notiert!.kurs).toBeLessThan(vorher.notiert!.kurs);
    for (const x of [sitz, kauf, nein]) expect(x.notiert!.aktivist).toBeUndefined();
  });

  it("neue Aktien erst nach der Sperrfrist und einmal im Jahr, das Geld geht in die Firma", () => {
    const { s, id } = notiert();
    expect(() => act(s, { type: "notiert", startupId: id, move: "kapital" })).toThrow(/frühestens/);
    const spaeter = { ...s, month: s.month + NOTIERT.sperre };
    const next = act(spaeter, { type: "notiert", startupId: id, move: "kapital" });
    expect(company(next, id).metrics.cash - company(s, id).metrics.cash).toBe(notiertView(spaeter, company(s, id))!.kapital.geld);
    expect(company(next, id).stake).toBeCloseTo(company(s, id).stake * 0.9, 6);
    // Eine Kapitalerhöhung verschenkt nichts: Dein Vermögen ändert sich kaum.
    expect(Math.abs(netWorth(next) / netWorth(spaeter) - 1)).toBeLessThan(0.02);
    expect(() => act(next, { type: "notiert", startupId: id, move: "kapital" })).toThrow(/im Jahr/);
  });

  it("eigene Aktien verkaufst du nach der Sperrfrist in Teilen", () => {
    const { s, id } = notiert();
    expect(teilView(s, company(s, id))!.sperre).toMatch(/Sperrfrist/);
    const spaeter = { ...s, month: s.month + NOTIERT.sperre };
    const next = act(spaeter, { type: "teilverkauf", startupId: id, teil: 25 });
    expect(company(next, id).stake).toBeCloseTo(company(s, id).stake * 0.75, 6);
    expect(company(next, id).capTable.filter((h) => h.id === "boerse")).toHaveLength(1);
  });
});

describe("Vorstand", () => {
  it("lohnt sich erst ab der Größe und arbeitet dann in seine Richtung", () => {
    const { s, id } = mitAngebot();
    expect(vorstandSperre(company(mit(s, id, (x) => ({ ...x, metrics: { ...x.metrics, revenue: 300_000, opex: 90_000 } })), id))).toMatch(/lohnt sich ab/);
    expect(companyValue(company(s, id))).toBeGreaterThan(VORSTAND.ab);
    const lauf = (art: "ertrag" | "zukauf") => {
      const next = act(s, { type: "vorstand", startupId: id, art });
      for (let i = 0; i < 12; i++) {
        next.month += 1;
        vorstandMonat(ctxOf(next), []);
      }
      return { x: company(next, id), mails: next.mails };
    };
    const ertrag = lauf("ertrag");
    expect(ertrag.x.metrics.opex).toBeLessThan(company(s, id).metrics.opex);
    const zukauf = lauf("zukauf");
    expect(zukauf.x.kaeufe!.length).toBe(1);
    expect(zukauf.x.metrics.revenue).toBeGreaterThan(company(s, id).metrics.revenue);
    expect(zukauf.x.metrics.cash).toBeLessThan(company(s, id).metrics.cash);
    expect(zukauf.mails.some((m) => m.subject.includes("Mein Jahr"))).toBe(true);
  });
});
