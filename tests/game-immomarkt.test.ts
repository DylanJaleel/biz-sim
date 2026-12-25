import { describe, expect, it } from "vitest";
import { ctxOf, netWorth, upgradeState } from "@/lib/game/engine";
import { bestandNachrechnen, buyProperty, drawOffers, drawPremiumOffers, ESTATE_KINDS, estateMonth, estateOf, financing, KINDS, marketRate, propertyValue, reletProperty, saleOf } from "@/lib/game/estate";
import type { GameState, Regime } from "@/lib/game/types";
import type { EstateKind, EstateOffer, Property } from "@/lib/game/wealth-types";
import { ownedGame } from "./helpers/owned";

function reich(month: number, seed: number): GameState {
  const { state } = ownedGame(month, seed);
  state.cash = 2_000_000_000;
  state.reputation = 80;
  return state;
}
const angebot = (s: GameState, kind: EstateKind): EstateOffer | undefined => [0, 3, 6, 9].flatMap((d) => [...drawOffers(s, s.month + d), ...drawPremiumOffers(s, s.month + d)]).find((o) => o.kind === kind);

/** Zehn Jahre halten, leere Flächen neu vermieten, dann verkaufen: Rendite im Jahr auf das eigene Geld. */
function zehnJahre(month: number, seed: number, kind: EstateKind, ltv: number): number | null {
  const s = reich(month, seed);
  const o = angebot(s, kind);
  if (!o) return null;
  const e = estateOf(s);
  e.offers = [{ ...o, expires: month + 1 }];
  const f = financing(s, o, ltv, 10);
  if (f.icr !== null && f.icr < 1.3) return null;
  const zahlungen = [s.cash];
  buyProperty(ctxOf(s), o.id, Math.min(ltv, KINDS[kind].maxLtv), 10);
  zahlungen[0] = s.cash - zahlungen[0]!;
  const p = e.owned[0]!;
  const lagen: Regime[] = ["normal", "boom", "normal", "weak", "normal", "normal", "crash", "normal", "boom", "normal"];
  for (let i = 0; i < 120; i++) {
    s.month = month + i;
    s.daysUsed = 0;
    s.market.regime = lagen[Math.floor(i / 12)]!;
    const vorher = s.cash;
    if (p.anchorShare && !p.lease && p.letting === undefined && p.renovating === undefined) reletProperty(ctxOf(s), p.id);
    estateMonth(ctxOf(s), s.month, {} as never, []);
    zahlungen.push(s.cash - vorher);
  }
  s.month = month + 120;
  zahlungen[120]! += saleOf(p, s.month).proceeds;
  let a = -0.05;
  let b = 0.05;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (zahlungen.reduce((n, x, t) => n + x / Math.pow(1 + m, t), 0) > 0) a = m;
    else b = m;
  }
  return Math.pow(1 + a, 12) - 1;
}

describe("Immobilienmarkt", () => {
  it("bringt jeder Objektart über zehn Jahre eine vernünftige Rendite, mit und ohne Kredit", { timeout: 60_000 }, () => {
    for (const kind of ESTATE_KINDS.filter((k) => k !== "penthouse"))
      for (const ltv of [0, 0.5]) {
        const werte = [20, 76].flatMap((m) => [1, 2, 3, 4, 5, 6].map((seed) => zehnJahre(m, seed, kind, ltv))).filter((x) => x !== null);
        const schnitt = werte.reduce((n, x) => n + x, 0) / werte.length;
        expect(schnitt, `${kind} ${ltv}`).toBeGreaterThan(0.042);
        expect(schnitt, `${kind} ${ltv}`).toBeLessThan(0.11);
      }
  });

  it("bewertet ein neues Angebot und dasselbe Haus im Bestand gleich, egal wann der Zins sich dreht", () => {
    expect(marketRate(80)).toBeGreaterThan(marketRate(40));
    const rendite = (m: number) => {
      const l = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => drawOffers(reich(m, seed), m).filter((o) => o.kind === "mfh"));
      return l.reduce((n, o) => n + o.rent / o.price, 0) / l.length;
    };
    const markt = rendite(40) / rendite(80);
    const p = { kind: "mfh", price: 2_000_000, rent: 100_000, rent0: 100_000, condition: 3, condition0: 3, rate0: marketRate(40), bought: 40 } as Property;
    // Fällt der Wert des Hauses um x %, werden neue Häuser im gleichen Maß günstiger je Euro Miete.
    expect(propertyValue(p, 80) / 2_000_000).toBeCloseTo(0.9, 2);
    expect(markt).toBeGreaterThan(0.8);
    expect(markt).toBeLessThan(1);
  });

  it("rechnet den alten Bestand privat und in der Holding genau einmal nach", () => {
    const s = reich(100, 3);
    const e = estateOf(s);
    delete e.markt;
    const haus = (id: string, kind: EstateKind, owner?: string): Property => ({ id, kind, name: id, city: "berlin", district: "Mitte", price: 2_000_000, costs: 180_000, bought: 40, rent: 93_000 * Math.pow(1.018, 5), rent0: 93_000, condition: 2, condition0: 3, units: 8, area: 700, rate0: marketRate(40), worn: 88, occupancy: 0.95, invested: 900_000, loan: { balance: 1_100_000, rate: 0.036, payment: 5_000, binding: 10, until: 160 }, ...(owner ? { owner } : {}) }) as Property;
    e.owned = [haus("a", "mfh"), haus("b", "mfh", "h1")];
    const alt = netWorth(s);
    const neu = upgradeState(s);
    const [a, b] = neu.wealth!.estate!.owned;
    expect(a!.rent).toBeGreaterThan(e.owned[0]!.rent * 1.1);
    expect(a!.rent).toBeCloseTo(b!.rent, 5);
    expect(a!.condition).toBe(3);
    expect(a!.loan).toEqual(e.owned[0]!.loan);
    expect(netWorth(neu)).toBeGreaterThan(alt);
    expect(neu.mails.some((m) => m.subject.includes("Immobilienbestand"))).toBe(true);
    const nochmal = upgradeState(neu);
    expect(nochmal.wealth!.estate!.owned[0]!.rent).toBe(a!.rent);
    expect(bestandNachrechnen(nochmal)).toBeNull();
  });

  it("gibt keinen Kredit, den die Miete nicht trägt, und nennt die Grenze", () => {
    const s = reich(80, 2);
    const e = estateOf(s);
    const o = { ...angebot(s, "quartier")!, rent: 0 };
    o.rent = Math.round(o.price * 0.04);
    o.expires = 90;
    e.offers = [o];
    expect(() => buyProperty(ctxOf(s), o.id, 0.6, 10)).toThrow(/höchstens/);
    expect(() => buyProperty(ctxOf(s), o.id, 0.2, 10)).not.toThrow();
  });
});
