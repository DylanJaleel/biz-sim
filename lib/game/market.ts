import { GRUND, NEUE_FIRMEN } from "./boerse-firmen";
import type { AssetId, MarketState, Regime } from "./types";

// Eine kleine, ausgedachte Börse: vier Anlagen mit unterschiedlichem Risiko.
// Alle hängen am selben Marktklima, das auch Startup-Runden beeinflusst.
// Dazu 25 ausgedachte börsennotierte Firmen und deine eigenen Börsengänge, an denen du größere Pakete
// aufbauen kannst (strategische Beteiligungen, siehe stakes.ts).

export interface AssetDef {
  id: AssetId;
  name: string;
  kind: string;
  /** Yearly payout as share of value (interest, coupon, dividend). */
  yield: number;
  /** Paid every n months. */
  payEvery: number;
  beta: number;
  drift: number;
  vol: number;
  note: string;
}

export const ASSETS: AssetDef[] = [
  { id: "tagesgeld", name: "Tagesgeld", kind: "Konto", yield: 0.02, payEvery: 1, beta: 0, drift: 0, vol: 0, note: "Kein Risiko, wenig Ertrag. Jederzeit verfügbar." },
  { id: "anleihen", name: "Anleihen-Fonds", kind: "Anleihen", yield: 0.035, payEvery: 1, beta: 0.15, drift: 0, vol: 0.006, note: "Feste Zinsen, kleine Schwankungen. Leidet, wenn Zinsen steigen." },
  { id: "dividenden", name: "Dividenden-Aktien", kind: "Aktienfonds", yield: 0.032, payEvery: 3, beta: 0.85, drift: 0.001, vol: 0.015, note: "Etablierte Firmen, die Gewinne ausschütten. Dividende jedes Quartal." },
  { id: "tech", name: "Tech-Index", kind: "Aktienfonds", yield: 0, payEvery: 0, beta: 1.5, drift: 0.001, vol: 0.03, note: "Hohe Chancen, starke Ausschläge, keine Ausschüttung." },
];

/** A listed company: prices move with the market climate plus their own noise. */
export interface ListedDef {
  id: string;
  name: string;
  sector: string;
  /** Number of shares outstanding. */
  shares: number;
  /** Share price at the start of a game. */
  price0: number;
  /** Dividend yield per year, paid once after the annual general meeting. */
  yield: number;
  beta: number;
  drift: number;
  vol: number;
  /** Calendar month (0 = January) of the annual general meeting. */
  hvMonth: number;
  ceo: string;
  note: string;
  /** Usual price to earnings, profit per euro of revenue, revenue growth a year at the start. */
  kgv: number;
  marge: number;
  wachstum: number;
  produkt: string;
  /** Your own listing: value per euro of revenue at the issue price, and the company it came from. */
  kuv?: number;
  startupId?: string;
}

const ERSTE: Omit<ListedDef, "kgv" | "marge" | "wachstum" | "produkt">[] = [
  { id: "alpenblick", name: "Alpenblick Hotels AG", sector: "Hotels & Freizeit", shares: 6_000_000, price0: 30, yield: 0.025, beta: 1.1, drift: 0, vol: 0.035, hvMonth: 5, ceo: "Veronika Haller", note: "Zwölf Berghotels, Familie als Ankeraktionär mit 20 %. Klein und eng gehandelt." },
  { id: "weserstahl", name: "Weserstahl AG", sector: "Stahl & Werkstoffe", shares: 14_000_000, price0: 30, yield: 0.035, beta: 1.3, drift: -0.0005, vol: 0.045, hvMonth: 4, ceo: "Dr. Holger Brandt", note: "Zyklisch, hohe Dividende in guten Jahren. Der Umbau zu grünem Stahl kostet viel Geld." },
  { id: "brenner", name: "Brenner Maschinenbau AG", sector: "Maschinenbau", shares: 10_000_000, price0: 65, yield: 0.028, beta: 1.1, drift: 0.0005, vol: 0.03, hvMonth: 5, ceo: "Sabine Krüger", note: "Weltmarktführer für Verpackungsmaschinen, Streubesitz fast 90 %. Ein klassisches Ziel für aktive Investoren." },
  { id: "datavia", name: "Datavia Software SE", sector: "Software", shares: 12_000_000, price0: 75, yield: 0.008, beta: 1.5, drift: 0.001, vol: 0.045, hvMonth: 6, ceo: "Tobias Wendt", note: "Software für Mittelständler, wächst zweistellig. Der Gründer hält noch 12 %." },
  { id: "nordlicht", name: "Nordlicht Energie SE", sector: "Energie", shares: 40_000_000, price0: 30, yield: 0.045, beta: 0.5, drift: 0, vol: 0.018, hvMonth: 4, ceo: "Jens Petersen", note: "Netze und Windparks, verlässliche Dividende. Große Pakete bewegen den Kurs kaum." },
  { id: "kessler", name: "Kessler Pharma AG", sector: "Pharma", shares: 30_000_000, price0: 80, yield: 0.02, beta: 0.7, drift: 0.0005, vol: 0.028, hvMonth: 3, ceo: "Prof. Anna Kessler", note: "Generika und zwei neue Wirkstoffe in der Prüfung. Die Gründerfamilie hält 35 %." },
];

// Neue Firmen stehen hinten: So bleiben die Kurse der ersten sechs in alten Spielständen gleich.
export const LISTED: ListedDef[] = [...ERSTE, ...NEUE_FIRMEN].map((d) => ({ ...d, ...GRUND[d.id]! }));

/** Every listed company of this game: the fixed ones and your own listings. */
export function alleFirmen(market: MarketState): ListedDef[] {
  const da = market.weg?.length ? LISTED.filter((l) => !market.weg!.includes(l.id)) : LISTED;
  return market.eigene?.length ? [...da, ...market.eigene] : da;
}

export function listedOf(id: string, market: MarketState): ListedDef | undefined {
  return LISTED.find((l) => l.id === id) ?? market.eigene?.find((l) => l.id === id);
}

/** Level of the whole market: all fixed companies by value, 100 at the start. */
export function marktIndex(market: MarketState, prices: Record<string, number> | undefined = market.listed): number {
  let now = 0;
  let start = 0;
  for (const l of LISTED) {
    now += l.shares * (prices?.[l.id] ?? l.price0);
    start += l.shares * l.price0;
  }
  return (now / start) * 100;
}

/** Current share price of a listed company (older games start at the issue price). */
export function listedPrice(market: MarketState, id: string): number {
  return market.listed?.[id] ?? listedOf(id, market)?.price0 ?? 0;
}

/** Market value of all shares (market capitalisation). */
export function marketCap(market: MarketState, id: string): number {
  return (listedOf(id, market)?.shares ?? 0) * listedPrice(market, id);
}

/** Price history of a listed company from the market history; older months without a price use the issue price. */
export function listedHistory(market: MarketState, id: string): number[] {
  const p0 = listedOf(id, market)?.price0 ?? 0;
  return market.history.map((h) => h.listed?.[id] ?? p0);
}

/** Value of the listed shares an owner ("p" or a holding id) holds, minus the bank loans on them and on the whole depot. */
export function stakesValue(market: MarketState, owner: string): number {
  let sum = 0;
  for (const [id, st] of Object.entries(market.stakes ?? {})) {
    if (st.owner !== owner) continue;
    sum += st.shares * listedPrice(market, id) - (st.loan?.balance ?? 0);
  }
  return sum - (market.kredit?.[owner]?.balance ?? 0);
}

export function assetOf(id: AssetId): AssetDef {
  return ASSETS.find((a) => a.id === id)!;
}

const REGIME: Record<Regime, { drift: number; vol: number; sentiment: number; next: [Regime, number][] }> = {
  boom: { drift: 0.012, vol: 0.03, sentiment: 0.6, next: [["boom", 0.75], ["normal", 0.2], ["weak", 0.04], ["crash", 0.01]] },
  normal: { drift: 0.005, vol: 0.035, sentiment: 0.1, next: [["normal", 0.84], ["boom", 0.08], ["weak", 0.07], ["crash", 0.01]] },
  weak: { drift: -0.008, vol: 0.045, sentiment: -0.4, next: [["weak", 0.6], ["normal", 0.3], ["crash", 0.06], ["boom", 0.04]] },
  crash: { drift: -0.05, vol: 0.07, sentiment: -0.9, next: [["weak", 0.5], ["crash", 0.25], ["normal", 0.25]] },
};

export const REGIME_LABEL: Record<Regime, string> = { boom: "Aufschwung", normal: "Ruhiger Markt", weak: "Schwacher Markt", crash: "Crash" };

const HEADLINES: Record<Regime, string[]> = {
  boom: ["Börsen auf Rekordkurs, Investoren in Kauflaune", "Tech-Werte ziehen an, Fonds sammeln Milliarden ein", "Zinsen sinken: Wagniskapital wird wieder billiger"],
  normal: ["Märkte seitwärts, Anleger warten auf Zahlen", "Ruhiger Handel, Dividendenwerte gefragt", "Konjunktur stabil, Notenbank hält still"],
  weak: ["Zinsangst drückt die Kurse", "Investoren werden vorsichtig: Runden dauern länger", "Konjunktur kühlt ab, Tech-Werte unter Druck"],
  crash: ["Ausverkauf an den Börsen", "Panik am Markt: Tech-Index bricht ein", "Banken drehen den Geldhahn zu, Startups suchen Geld"],
};

/** Market mood from -1 (crash) to 1 (boom); rounds and fundraising follow it. */
export function sentimentOf(regime: Regime): number {
  return REGIME[regime].sentiment;
}

const ZERO: Record<AssetId, number> = { tagesgeld: 0, anleihen: 0, dividenden: 0, tech: 0 };

export function initialMarket(): MarketState {
  const prices = { tagesgeld: 1, anleihen: 100, dividenden: 100, tech: 100 };
  return { regime: "normal", headline: HEADLINES.normal[0]!, prices, holdings: { ...ZERO }, invested: { ...ZERO }, history: [{ month: 1, prices: { ...prices }, regime: "normal" }] };
}

function gauss(random: () => number): number {
  const u = Math.max(1e-9, random());
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * One month of market: new regime, new prices, payouts in euros. The listed
 * companies draw their own noise from `listedRandom`, so the funds and the
 * climate stay the same as without them.
 */
export function stepMarket(
  market: MarketState,
  month: number,
  random: () => number,
  listedRandom?: () => number,
  /** Extra monthly drift per listed company (e.g. after a strategy the board took on). */
  push: Record<string, number> = {},
  /** In der großen Krise steht die Stimmung fest. */
  fest: Regime | null = null,
): { market: MarketState; payout: number; lines: string[] } {
  const roll = random();
  let acc = 0;
  let regime: Regime = market.regime;
  for (const [r, p] of REGIME[market.regime].next) {
    acc += p;
    if (roll < acc) {
      regime = r;
      break;
    }
  }
  if (fest) regime = fest;
  const r = REGIME[regime];
  const marketReturn = r.drift + gauss(random) * r.vol;
  const prices = { ...market.prices };
  let payout = 0;
  const lines: string[] = [];
  for (const a of ASSETS) {
    const value = market.holdings[a.id] * market.prices[a.id];
    if (a.yield > 0 && a.payEvery > 0 && month % a.payEvery === 0 && value > 0) {
      const amount = (value * a.yield * a.payEvery) / 12;
      payout += amount;
      if (amount >= 1) lines.push(`${a.name}: ${Math.round(amount).toLocaleString("de-DE")} € ${a.id === "dividenden" ? "Dividende" : "Zinsen"}`);
    }
    if (a.vol === 0) continue;
    const change = a.drift + a.beta * marketReturn + gauss(random) * a.vol;
    prices[a.id] = Math.max(5, Math.round(market.prices[a.id] * (1 + change) * 100) / 100);
  }
  const options = HEADLINES[regime];
  const headline = options[Math.floor(random() * options.length) % options.length]!;
  let listed = market.listed;
  if (listedRandom) {
    listed = {};
    for (const l of alleFirmen(market)) {
      const change = l.drift + (push[l.id] ?? 0) + l.beta * marketReturn + gauss(listedRandom) * l.vol;
      listed[l.id] = Math.max(1, Math.round(listedPrice(market, l.id) * (1 + change) * 100) / 100);
    }
  }
  const next: MarketState = { ...market, regime, headline, prices, ...(listed ? { listed } : {}) };
  const depot = holdingsValue(next) + stakesValue(next, "p");
  const point = { month: month + 1, prices: { ...prices }, regime, ...(listed ? { listed: { ...listed } } : {}), ...(depot > 0 || market.history.some((h) => h.depot) ? { depot: Math.round(depot) } : {}) };
  const history = [...market.history, point].slice(-36);
  return { market: { ...next, history }, payout, lines };
}

export function holdingsValue(market: MarketState): number {
  return ASSETS.reduce((sum, a) => sum + market.holdings[a.id] * market.prices[a.id], 0);
}
