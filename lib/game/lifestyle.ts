import { monthName } from "./config";
import { addBal, CONTACTS, contactDef, contactOf, isContact, netRandom, personOf, ringOpen } from "./network";
import { eur, mio, pickOf, roundTo, type Ctx } from "./mna-core";
import { payConsumption, payerCash, sellConsumption, type Payer } from "./consumption";
import type { ConsumptionKind } from "./tax-types";
import { calIndex } from "./tax";
import { garageUpkeep } from "./travel";
import { hatMoebel, hausErloes, hausOf, istFest, LEER, moebelOf, umzugTage, wohnRead, wohnWert, type HausId, type WohnState } from "./wohnen";
import type { GameState, IncomeLines } from "./types";
import { rang } from "./ruf";

// Lebensstil: Geld ausgeben mit Wirkung. Yacht (Dinner an Bord), Kunstsammlung mit
// Marktindex und Live-Auktion, Fußballclub mit Saison, Weingut, Rennstall und
// Charity-Gala. Wer im Verhältnis zum Vermögen zu viel zeigt, bekommt Presse
// und Ärger in der Familie; Maß zahlt sich aus. Alles Bezahlen läuft über
// payLifestyle (Käufe) und billLifestyle (laufende Kosten): eine Stelle, an der
// später auch die Holding als Zahler angeschlossen werden kann.

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export type YachtId = "motor" | "super";
export type ClubBudget = "sparsam" | "normal" | "offensiv";
export type RacingTier = "kunden" | "werk";
export type GalaTier = "abend" | "gala" | "maezen";
export type Vintage = "top" | "gut" | "mittel" | "schwach";
export type League = 1 | 2 | 3;
export type HostPlace = "yacht" | "winery";
export type BuyItem = "yacht-motor" | "yacht-super" | "winery" | "racing-kunden" | "racing-werk" | `club-${string}`;
export type SellItem = "yacht" | "winery" | "racing" | "club";

export interface OwnedWork {
  id: string;
  paid: number;
  bought: number;
}

export interface Rival {
  name: string;
  /** Hidden: the most this collector pays at the hammer. */
  max: number;
}

export interface Auction {
  month: number;
  workId: string;
  start: number;
  step: number;
  bid: number;
  /** "Saal", "you" or the name of a rival. */
  top: string;
  round: number;
  rivals: Rival[];
  status: "open" | "won" | "lost" | "left";
  paid?: number;
  log: string[];
}

export interface ArtState {
  owned: OwnedWork[];
  auction?: Auction;
  sold: number;
  /** Sum of sale proceeds minus price paid. */
  gains: number;
}

export interface ClubState {
  id: string;
  since: number;
  league: League;
  /** 0..100 against the average of the own league (50). */
  strength: number;
  /** 0..100: mood of the supporters. */
  fans: number;
  budget: ClubBudget;
  points: number;
  played: number;
  wins: number;
  draws: number;
  seasons: number;
  titles: number;
  promotions: number;
  relegations: number;
  history: { season: number; league: League; rank: number; note: string }[];
  /** Month the fans' protest was last reported. */
  protest?: number;
}

export interface YachtState {
  id: YachtId;
  bought: number;
  dinner?: number;
}

export interface WineryState {
  bought: number;
  /** Value of the estate: moves with the vintages. */
  value: number;
  tasting?: number;
  vintages: number;
  tops: number;
  last?: { month: number; quality: Vintage; revenue: number };
}

export interface RacingState {
  tier: RacingTier;
  bought: number;
  races: number;
  wins: number;
  podiums: number;
  seasonWins: number;
  titles: number;
}

export interface LifestyleState {
  /** Visible luxury spending per month (already weighted), last twelve months. */
  lux: { m: number; a: number }[];
  yacht?: YachtState;
  art?: ArtState;
  club?: ClubState;
  winery?: WineryState;
  racing?: RacingState;
  gala?: { last: number; count: number; patron?: number };
  /** Häuser, Wohnsitz und Möbel (wohnen.ts). */
  wohnen?: WohnState;
  /** Month the press called the player a show-off; cleared when spending calms down. */
  protz?: number;
  /** Month of the last praise for a measured lifestyle. */
  praise?: number;
}

export type LifestyleAction =
  | { type: "lifestyle"; move: "buy"; item: BuyItem; payer?: string }
  | { type: "lifestyle"; move: "sell"; item: SellItem }
  | { type: "lifestyle"; move: "art"; workId: string; payer?: string }
  | { type: "lifestyle"; move: "artSell"; workId: string }
  | { type: "lifestyle"; move: "bid"; payer?: string }
  | { type: "lifestyle"; move: "leave" }
  | { type: "lifestyle"; move: "host"; place: HostPlace; contactId: string }
  | { type: "lifestyle"; move: "budget"; level: ClubBudget }
  | { type: "lifestyle"; move: "gala"; tier: GalaTier; payer?: string }
  | { type: "lifestyle"; move: "haus"; id: HausId; payer?: string }
  | { type: "lifestyle"; move: "hausWeg"; id: HausId }
  | { type: "lifestyle"; move: "umzug"; id: HausId | "penthouse" }
  | { type: "lifestyle"; move: "moebel"; id: string };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (state: GameState, purpose: string) => netRandom(state.seed, `lifestyle|${purpose}`);

export function lifestyleOf(state: GameState): LifestyleState {
  if (!state.lifestyle) state.lifestyle = { lux: [] };
  return state.lifestyle;
}

/** Read-only view for pages and tests: never writes into the state. */
export function lifestyleRead(state: GameState): LifestyleState {
  return state.lifestyle ?? { lux: [] };
}

// ---------------------------------------------------------------------------
// Bezahlen: die eine Stelle für alles Geld dieser Seite
// ---------------------------------------------------------------------------

/** Remembers how much of this month's spending is visible luxury (`show` = its share, 0..1). */
function noteLuxury(state: GameState, amount: number, month = state.month): void {
  if (amount <= 0) return;
  const ls = lifestyleOf(state);
  const entry = ls.lux.find((l) => l.m === month);
  if (entry) entry.a += amount;
  else ls.lux.push({ m: month, a: amount });
  ls.lux = ls.lux.filter((l) => l.m > month - 12);
}

/** True when the payer ("p" or a holding id) cannot cover the amount. A null payer skips the check (the UI offers the choice). */
const short = (state: GameState, payer: Payer | null, amount: number) => payer !== null && payerCash(state, payer) < amount;

/**
 * Pays a purchase of the Lebensstil page: privately ("p") or through a holding (see consumption.ts).
 * `show` is the share that counts as visible luxury for the press (default all of it).
 * `ref` ties the purchase to the item so a later sale pays the proceeds back to the same payer.
 * Throws a rule error when the payer's money is too little.
 */
export function payLifestyle(ctx: Ctx, amount: number, label: string, show = 1, kind: ConsumptionKind = "luxury", payer: Payer = "p", ref = `lux-${kind}-${ctx.state.month}`): void {
  const sum = Math.round(amount);
  if (sum <= 0) return;
  payConsumption(ctx, payer, sum, kind, label, ref);
  noteLuxury(ctx.state, sum * show);
}

/** Books a running cost at the month close (not blocked by an empty account: the overdraft rules apply). */
export function billLifestyle(state: GameState, amount: number, show: number, month: number): void {
  const sum = Math.round(amount);
  if (sum <= 0) return;
  state.cash -= sum;
  noteLuxury(state, sum * show, month);
}

// ---------------------------------------------------------------------------
// Yacht
// ---------------------------------------------------------------------------

export interface YachtDef {
  id: YachtId;
  name: string;
  text: string;
  price: number;
  upkeep: number;
  resale: number;
  reputation: number;
  /** Warmth a dinner on board adds. */
  warmth: number;
  dinner: number;
}

export const YACHTS: Record<YachtId, YachtDef> = {
  motor: {
    id: "motor",
    name: "Motoryacht „Seeschwalbe“",
    text: "18 Meter, Liegeplatz an der Côte d’Azur, Platz für acht Gäste. Ein Abend an Bord öffnet Türen, die im Büro zubleiben.",
    price: 2_800_000,
    upkeep: 14_000,
    resale: 0.65,
    reputation: 50,
    warmth: 22,
    dinner: 6_000,
  },
  super: {
    id: "super",
    name: "Superyacht „Meridian“",
    text: "62 Meter, eigene Crew, Hubschrauberlandeplatz. Wer hier einlädt, wird nicht vergessen. Und beim Thema Protz sicher erwähnt.",
    price: 26_000_000,
    upkeep: 130_000,
    resale: 0.55,
    reputation: 70,
    warmth: 38,
    dinner: 35_000,
  },
};

/** Contacts the player can host: known people from the open rings. */
export function guestsOf(state: GameState): { id: string; name: string; role: string; warmth: number }[] {
  return state.contacts
    .filter((c) => c.met && isContact(c.id) && ringOpen(state, contactDef(c.id).ring))
    .map((c) => {
      const p = personOf(state, c);
      return { id: c.id, name: p.name, role: `${p.role}, ${p.org}`, warmth: c.warmth };
    })
    .sort((a, b) => a.warmth - b.warmth);
}

function host(ctx: Ctx, place: HostPlace, contactId: string): void {
  const state = ctx.state;
  const ls = lifestyleOf(state);
  const yacht = ls.yacht;
  const winery = ls.winery;
  if (place === "yacht" ? !yacht : !winery) ctx.fail(place === "yacht" ? "Dafür brauchst du eine Yacht." : "Dafür brauchst du ein Weingut.");
  if ((place === "yacht" ? yacht!.dinner : winery!.tasting) === state.month) ctx.fail(place === "yacht" ? "Dieses Monat gab es schon ein Dinner an Bord." : "Dieses Monat gab es schon eine Weinprobe.");
  const guest = guestsOf(state).find((g) => g.id === contactId);
  if (!guest) ctx.fail("Diese Person kennst du noch nicht gut genug für eine Einladung.");
  const c = contactOf(state, contactId)!;
  const def = place === "yacht" ? YACHTS[yacht!.id] : null;
  const cost = def ? def.dinner : 3_500;
  ctx.spend("lifestyle", place === "yacht" ? "Dinner an Bord" : "Weinprobe auf dem Gut", 1);
  payLifestyle(ctx, cost, place === "yacht" ? "Dinner an Bord" : "Weinprobe");
  const trait = personOf(state, c).trait;
  const likes = trait === "gesellig" || trait === "kultur";
  const gain = (def ? def.warmth : 16) + (likes ? 5 : 0);
  c.warmth = clamp(Math.round(c.warmth + gain), 0, 100);
  addBal(c, 1);
  if (place === "yacht") yacht!.dinner = state.month;
  else winery!.tasting = state.month;
  ctx.lesson("netzwerk_events");
}

/** Extra warmth at network events for a host with his own wine. */
export function eventWarmthBonus(state: GameState): number {
  return state.lifestyle?.winery ? 3 : 0;
}

// ---------------------------------------------------------------------------
// Kunst
// ---------------------------------------------------------------------------

export interface WorkDef {
  id: string;
  title: string;
  artist: string;
  year: number;
  /** Value at an index of 100. */
  base: number;
  /** How strongly the work follows the art market (young art swings more). */
  beta: number;
}

export const WORKS: WorkDef[] = [
  { id: "hafenlicht", title: "Hafenlicht II", artist: "Mara Venn", year: 2019, base: 200_000, beta: 1.9 },
  { id: "quitten", title: "Stillleben mit Quitten", artist: "Jo Anselm Brandt", year: 2016, base: 350_000, beta: 1.7 },
  { id: "betonwald", title: "Betonwald (Triptychon)", artist: "Ilka Dreher", year: 2014, base: 600_000, beta: 1.6 },
  { id: "nachtzug", title: "Nachtzug nach Osten", artist: "Tomasz Weyrauch", year: 2008, base: 900_000, beta: 1.4 },
  { id: "rheinterrasse", title: "Rheinterrasse im Regen", artist: "Clemens Aurich", year: 1998, base: 1_400_000, beta: 1.3 },
  { id: "komposition", title: "Komposition in Rot und Grau", artist: "Edda Mohr-Lindqvist", year: 1987, base: 2_200_000, beta: 1.2 },
  { id: "saengerin", title: "Bildnis einer Sängerin", artist: "Valentin Rosendahl", year: 1971, base: 3_500_000, beta: 1.15 },
  { id: "segelschiffe", title: "Segelschiffe vor Helgen", artist: "Anton Kessler", year: 1902, base: 5_000_000, beta: 1 },
  { id: "sommertag", title: "Sommertag am Teich", artist: "Luise Warnke", year: 1894, base: 7_500_000, beta: 1 },
  { id: "brandau", title: "Ansicht von Alt-Brandau", artist: "Hieronymus Stahl", year: 1763, base: 11_000_000, beta: 0.9 },
  { id: "mondnacht", title: "Mondnacht über dem Moor", artist: "Ferdinand Eschenbach", year: 1858, base: 15_000_000, beta: 0.9 },
  { id: "perlenkette", title: "Bildnis mit Perlenkette", artist: "Meister von Sankt Aldrich", year: 1521, base: 20_000_000, beta: 0.8 },
];

/** Reputation the art world wants to see before it talks to you. */
export const ART_REPUTATION = 40;
/** Buyer's premium on top of the hammer price, seller's commission of the auction house. */
export const ART_PREMIUM = 0.1;
export const ART_COMMISSION = 0.12;
/** Insurance and storage per month, as share of the value. */
export const ART_UPKEEP = 0.0003;
export const AUCTION_RAISES = 6;
const AUCTION_HOUSE = "Kessler & Brandt";

export function workOf(id: string): WorkDef | undefined {
  return WORKS.find((w) => w.id === id);
}

const indexSeries = new Map<number, number[]>();

/** The art market index (100 at the start): a slow rise with swings and the odd correction; the same in every game with this seed. */
export function artIndex(seed: number, month: number): number {
  let series = indexSeries.get(seed);
  if (!series) {
    series = [100];
    indexSeries.set(seed, series);
  }
  while (series.length < month) {
    const m = series.length;
    const r = netRandom(seed, `artindex|${m}`);
    const z = (r() + r() + r() - 1.5) * 2;
    const s = r();
    const shock = s < 0.03 ? -0.12 : s > 0.97 ? 0.08 : 0;
    series.push(clamp(series[m - 1]! * (1 + 0.004 + 0.032 * z + shock), 45, 400));
  }
  return series[Math.max(0, month - 1)]!;
}

export function workValue(seed: number, month: number, w: WorkDef): number {
  const factor = Math.max(0.15, 1 + w.beta * (artIndex(seed, month) / 100 - 1));
  return Math.round((w.base * factor) / 1000) * 1000;
}

/** What a collector gets at the auction house today, after the commission. */
export function artProceeds(value: number): number {
  return Math.round(value * (1 - ART_COMMISSION));
}

export function artCollection(state: GameState): { work: WorkDef; owned: OwnedWork; value: number }[] {
  return (state.lifestyle?.art?.owned ?? []).map((o) => ({ work: workOf(o.id)!, owned: o, value: workValue(state.seed, state.month, workOf(o.id)!) }));
}

/** Price of a work at the gallery today: market value plus the buyer's premium. */
export function artPrice(state: GameState, w: WorkDef): number {
  return Math.round(workValue(state.seed, state.month, w) * (1 + ART_PREMIUM));
}

export function artBlocker(state: GameState, workId: string, payer: Payer | null = "p"): string | null {
  const w = workOf(workId);
  if (!w) return "Dieses Werk gibt es nicht.";
  if (state.lifestyle?.art?.owned.some((o) => o.id === workId)) return "Das Werk hängt schon bei dir.";
  if (rang(state) < ART_REPUTATION) return `Galerien nehmen dich ab ${ART_REPUTATION} Ruf ernst.`;
  if (short(state, payer, artPrice(state, w))) return "Dafür reicht das Konto nicht.";
  return null;
}

const artRef = (workId: string, bought: number) => `lux-art-${workId}-${bought}`;

function buyArt(ctx: Ctx, workId: string, payer: Payer): void {
  const state = ctx.state;
  const why = artBlocker(state, workId, payer);
  if (why) ctx.fail(why);
  const art = (lifestyleOf(state).art ??= { owned: [], sold: 0, gains: 0 });
  const price = artPrice(state, workOf(workId)!);
  payLifestyle(ctx, price, "Kunstkauf", 0.1, "luxury", payer, artRef(workId, state.month));
  art.owned.push({ id: workId, paid: price, bought: state.month });
  ctx.lesson("kunst_anlage");
}

function sellArt(ctx: Ctx, workId: string): void {
  const art = ctx.state.lifestyle?.art;
  const own = art?.owned.find((o) => o.id === workId);
  if (!art || !own) ctx.fail("Dieses Werk hast du nicht.");
  const proceeds = artProceeds(workValue(ctx.state.seed, ctx.state.month, workOf(workId)!));
  sellConsumption(ctx.state, artRef(workId, own!.bought), proceeds);
  art.gains += proceeds - own!.paid;
  art.sold += 1;
  art.owned = art.owned.filter((o) => o.id !== workId);
}

function planAuction(state: GameState, month: number): void {
  if (rang(state) < ART_REPUTATION) return;
  const art = state.lifestyle?.art;
  const r = rand(state, `auction|${month}`);
  if (r() > ((art?.owned.length ?? 0) > 0 ? 0.35 : 0.15)) return;
  const free = WORKS.filter((w) => !art?.owned.some((o) => o.id === w.id));
  if (free.length === 0) return;
  const work = pickOf(r, free);
  const value = workValue(state.seed, month, work);
  const start = roundTo(value * 0.6, 5_000);
  const names = ["Sammlerin Dr. Imke Ravenhorst", "Kunstfonds Meridian Arts", "Sammler Adrian Kessel-Ohm"];
  const count = r() < 0.5 ? 1 : 2;
  const rivals = names.slice(0, count).map((name) => ({ name, max: roundTo(value * (0.8 + r() * 0.5), 5_000) }));
  const auction: Auction = {
    month,
    workId: work.id,
    start,
    step: Math.max(5_000, roundTo(start * 0.05, 5_000)),
    bid: start,
    top: "Saal",
    round: 0,
    rivals,
    status: "open",
    log: [`Aufruf bei ${eur(start)}.`],
  };
  lifestyleOf(state).art = { ...(art ?? { owned: [], sold: 0, gains: 0 }), auction };
}

export function openAuction(state: GameState): Auction | undefined {
  const a = state.lifestyle?.art?.auction;
  return a && a.status === "open" && a.month === state.month ? a : undefined;
}

function bid(ctx: Ctx, payer: Payer): void {
  const state = ctx.state;
  const a = openAuction(state);
  if (!a) ctx.fail("Im Moment läuft keine Auktion für dich.");
  const auction = a!;
  if (auction.top === "you") ctx.fail("Du hältst bereits das höchste Gebot. Warte, ob jemand überbietet.");
  const next = auction.bid + auction.step;
  if (short(state, payer, Math.round(next * (1 + ART_PREMIUM)))) ctx.fail(`Für ${eur(next)} plus Aufgeld reicht dein Konto nicht.`);
  if (auction.round === 0) ctx.spend("lifestyle", "Kunstauktion", 1);
  auction.bid = next;
  auction.top = "you";
  auction.round += 1;
  auction.log.push(`Du bietest ${eur(next)}.`);
  for (const rival of auction.rivals) {
    if (rival.max >= auction.bid + auction.step) {
      auction.bid += auction.step;
      auction.top = rival.name;
      auction.log.push(`${rival.name} geht auf ${eur(auction.bid)}.`);
    }
  }
  if (auction.top === "you") {
    const price = Math.round(auction.bid * (1 + ART_PREMIUM));
    payLifestyle(ctx, price, "Kunstkauf", 0.1, "luxury", payer, artRef(auction.workId, state.month));
    const art = state.lifestyle!.art!;
    art.owned.push({ id: auction.workId, paid: price, bought: state.month });
    auction.status = "won";
    auction.paid = price;
    auction.log.push(`Zuschlag bei ${eur(auction.bid)}. Mit Aufgeld ${eur(price)}.`);
    ctx.lesson("kunst_anlage");
  } else if (auction.round >= AUCTION_RAISES) {
    auction.status = "lost";
    auction.log.push(`Zuschlag an ${auction.top} bei ${eur(auction.bid)}. Du bist ausgestiegen.`);
  }
}

function leaveAuction(ctx: Ctx): void {
  const a = openAuction(ctx.state);
  if (!a) ctx.fail("Im Moment läuft keine Auktion für dich.");
  a!.status = "left";
  a!.log.push(a!.top === "Saal" ? "Du lässt das Los ziehen." : `Zuschlag an ${a!.top} bei ${eur(a!.bid)}.`);
}

// ---------------------------------------------------------------------------
// Fußballclub
// ---------------------------------------------------------------------------

export interface ClubDef {
  id: string;
  name: string;
  city: string;
  league: League;
  strength: number;
  text: string;
}

export const CLUBS: ClubDef[] = [
  { id: "elbhafen", name: "FC Elbhafen 03", city: "Elbhafen", league: 2, strength: 44, text: "Traditionsclub am Fluss, enges Stadion, treue Fans und ein Kader, der gerade so oben mitspielt." },
  { id: "lindenau", name: "SC Lindenau 1902", city: "Lindenau", league: 2, strength: 56, text: "Solide geführt, junge Mannschaft, im Aufstiegsrennen der letzten Jahre dabei." },
  { id: "rothenstein", name: "VfL Rothenstein", city: "Rothenstein", league: 1, strength: 36, text: "Erstligist im Dauerabstiegskampf. Billig zu haben, aber die Fans erwarten Wunder." },
  { id: "kaiserbach", name: "SV Kaiserbach 1899", city: "Kaiserbach", league: 1, strength: 58, text: "Gutes Mittelfeld der Bundesliga, volles Stadion, Europa in Reichweite." },
];

export interface LeagueDef {
  name: string;
  /** Value of the whole club at average strength and mood. */
  value: number;
  /** Monthly result for the owner by transfer budget (negative: he pays). */
  net: Record<ClubBudget, number>;
  reputation: number;
}

export const LEAGUES: Record<League, LeagueDef> = {
  1: { name: "Bundesliga", value: 120_000_000, net: { sparsam: -200_000, normal: -700_000, offensiv: -1_600_000 }, reputation: 60 },
  2: { name: "2. Liga", value: 30_000_000, net: { sparsam: -100_000, normal: -300_000, offensiv: -750_000 }, reputation: 50 },
  3: { name: "3. Liga", value: 10_000_000, net: { sparsam: -50_000, normal: -150_000, offensiv: -400_000 }, reputation: 0 },
};

export const BUDGETS: Record<ClubBudget, { label: string; text: string; drift: number }> = {
  sparsam: { label: "Sparsam", text: "Die besten Spieler gehen, junge kommen. Billig, aber die Stärke sinkt.", drift: -0.8 },
  normal: { label: "Ausgewogen", text: "Der Kader bleibt, wie er ist. Die Stärke hält sich.", drift: 0 },
  offensiv: { label: "Offensiv", text: "Neue Stars, hohe Gehälter. Teuer, aber die Stärke steigt.", drift: 1.2 },
};

export const CLUB_STAKE = 0.51;
/** What a stake is counted at: a majority block is not sold at the screen price. */
export const CLUB_HAIRCUT = 0.9;
export const CLUB_PREMIUM = 0.05;
/** Matches per season month, August to May: 34 in all. */
const MATCHES = [3, 4, 3, 4, 3, 4, 3, 4, 3, 3];

export function clubOf(id: string): ClubDef | undefined {
  return CLUBS.find((c) => c.id === id);
}

/** Value of the whole club. */
export function clubValue(c: Pick<ClubState, "league" | "strength" | "fans">): number {
  return Math.round((LEAGUES[c.league].value * (0.75 + (0.5 * c.strength) / 100) * (0.9 + (0.2 * c.fans) / 100)) / 100_000) * 100_000;
}

export function clubStake(c: ClubState): number {
  return Math.round(clubValue(c) * CLUB_STAKE * CLUB_HAIRCUT);
}

export function clubPrice(def: ClubDef): number {
  return Math.round((clubValue({ league: def.league, strength: def.strength, fans: 55 }) * CLUB_STAKE * (1 + CLUB_PREMIUM)) / 10_000) * 10_000;
}

/** Month of the season, August = 0 .. July = 11. */
export function seasonMonth(month: number): number {
  return (calIndex(month) - 7 + 12) % 12;
}

/** Expected points per match for a strength. */
export function ppg(strength: number): number {
  return clamp(0.55 + (1.6 * strength) / 100, 0.5, 2.2);
}

function buyClub(ctx: Ctx, id: string, payer: Payer): void {
  const state = ctx.state;
  const def = clubOf(id);
  if (!def) ctx.fail("Diesen Verein gibt es nicht.");
  const why = buyBlocker(state, `club-${id}`, payer);
  if (why) ctx.fail(why);
  const ls = lifestyleOf(state);
  payLifestyle(ctx, clubPrice(def!), `Mehrheit an ${def!.name}`, 0.1, "luxury", payer, `lux-club-${state.month}`);
  const k = seasonMonth(state.month);
  const done = MATCHES.slice(0, Math.min(k, 10)).reduce((a, b) => a + b, 0);
  const played = k >= 10 ? 0 : done;
  ls.club = {
    id,
    since: state.month,
    league: def!.league,
    strength: def!.strength,
    fans: 55,
    budget: "normal",
    points: Math.round(played * ppg(def!.strength)),
    played,
    wins: 0,
    draws: 0,
    seasons: 0,
    titles: 0,
    promotions: 0,
    relegations: 0,
    history: [],
  };
  ctx.reputation(def!.league === 1 ? 3 : 1);
  ctx.lesson("vereinsfinanzen");
}

function sellClub(ctx: Ctx): void {
  const ls = lifestyleOf(ctx.state);
  const club = ls.club;
  if (!club) ctx.fail("Du besitzt keinen Verein.");
  sellConsumption(ctx.state, `lux-club-${club!.since}`, clubStake(club!));
  if (club!.fans >= 70) ctx.reputation(-1);
  delete ls.club;
}

/** One month of matches; at the end of May the season is decided. Returns the owner's cash from prizes. */
function clubMonth(ctx: Ctx, club: ClubState, month: number, notes: string[]): number {
  const state = ctx.state;
  const def = clubOf(club.id)!;
  // The squad follows the transfer budget and drifts back towards the average.
  club.strength = clamp(club.strength + BUDGETS[club.budget].drift + (50 - club.strength) * 0.06, 5, 98);
  const k = seasonMonth(month);
  if (k >= 10) return 0;
  const r = rand(state, `club|${month}`);
  const p = ppg(club.strength);
  const pw = (p - 0.25) / 3;
  let w = 0;
  let d = 0;
  let l = 0;
  for (let i = 0; i < MATCHES[k]!; i++) {
    const x = r();
    if (x < pw) w += 1;
    else if (x < pw + 0.25) d += 1;
    else l += 1;
  }
  club.points += 3 * w + d;
  club.played += w + d + l;
  club.wins += w;
  club.draws += d;
  notes.push(`${def.name}: ${w} Siege, ${d} Remis, ${l} Niederlagen im ${monthName(month)} (${club.points} Punkte nach ${club.played} Spielen).`);
  return k === 9 ? finishSeason(ctx, club, def, month, notes) : 0;
}

function finishSeason(ctx: Ctx, club: ClubState, def: ClubDef, month: number, notes: string[]): number {
  const state = ctx.state;
  const r = rand(state, `season|${month}`);
  // 17 others: their points follow the same scale, spread around the league average.
  let ahead = 0;
  for (let i = 0; i < 17; i++) if (Math.round(34 * (1.35 + (r() - 0.5) * 1.3)) > club.points) ahead += 1;
  const rank = ahead + 1;
  const from = club.league;
  let prize = 0;
  let note = "";
  let rep = 0;
  if (from === 1) {
    if (rank === 1) {
      club.titles += 1;
      prize = 3_000_000;
      rep = 4;
      note = "Deutscher Meister";
    } else if (rank <= 4) {
      prize = 1_500_000;
      rep = 2;
      note = "Europapokal erreicht";
    } else if (rank >= 16) {
      club.league = 2;
      club.relegations += 1;
      club.strength = clamp(club.strength + 8, 5, 98);
      rep = -3;
      note = "Abstieg in die 2. Liga";
    } else note = "Klassenerhalt";
  } else if (rank <= 2) {
    club.league = (from - 1) as League;
    club.promotions += 1;
    club.strength = clamp(club.strength - 8, 5, 98);
    rep = from === 2 ? 3 : 2;
    note = `Aufstieg in die ${LEAGUES[club.league].name}`;
  } else if (rank >= 16 && from === 2) {
    club.league = 3;
    club.relegations += 1;
    club.strength = clamp(club.strength + 8, 5, 98);
    rep = -3;
    note = "Abstieg in die 3. Liga";
  } else note = rank <= 6 ? "Oben dabei, knapp am Aufstieg vorbei" : "Mittelfeld";
  club.fans = clamp(club.fans + (9.5 - rank) * 1.6 + (club.league < from ? 8 : club.league > from ? -8 : 0), 0, 100);
  club.history = [{ season: club.seasons + 1, league: from, rank, note }, ...club.history].slice(0, 8);
  club.seasons += 1;
  club.points = 0;
  club.played = 0;
  club.wins = 0;
  club.draws = 0;
  if (rep !== 0) ctx.reputation(rep);
  if (prize > 0) notes.push(`${def.name}: Prämien ${eur(prize)}.`);
  notes.push(`${def.name} wird Saison ${club.seasons} ${rank}. der ${LEAGUES[from].name}: ${note}.`);
  ctx.mail({
    kind: "news",
    from: "Sportblatt",
    subject: `${def.name}: ${note}`,
    body: `${def.name} beendet die Saison auf Platz ${rank} der ${LEAGUES[from].name}. ${rep > 0 ? "Dein Name steht als Vereinsboss in jedem Bericht." : rep < 0 ? "Die Fans fordern Konsequenzen vom Eigentümer." : "Es bleibt ruhig am Stadion."} Die Stimmung der Fans liegt bei ${Math.round(club.fans)} von 100.`,
  });
  return prize;
}

// ---------------------------------------------------------------------------
// Rennstall
// ---------------------------------------------------------------------------

export interface RacingDef {
  tier: RacingTier;
  name: string;
  text: string;
  price: number;
  upkeep: number;
  resale: number;
  reputation: number;
  win: number;
  podium: number;
  crash: number;
  damage: number;
  winPay: number;
  podiumPay: number;
  /** Wins in a season for the title. */
  title: number;
}

export const RACING: Record<RacingTier, RacingDef> = {
  kunden: {
    tier: "kunden",
    name: "Kundensport-Team (GT-Klasse)",
    text: "Zwei Wagen, ein Truck, Fahrer auf Zeit. Man fährt mit, siegt selten und lernt, wie teuer Reifen sein können.",
    price: 4_500_000,
    upkeep: 90_000,
    resale: 0.45,
    reputation: 60,
    win: 0.07,
    podium: 0.24,
    crash: 0.05,
    damage: 300_000,
    winPay: 250_000,
    podiumPay: 80_000,
    title: 2,
  },
  werk: {
    tier: "werk",
    name: "Werksteam (Prototypen-Klasse)",
    text: "Eigene Ingenieure, eigener Windkanal. Die Konkurrenz kennt deinen Namen, und die Rechnungen kennen ihn auch.",
    price: 15_000_000,
    upkeep: 330_000,
    resale: 0.45,
    reputation: 70,
    win: 0.17,
    podium: 0.43,
    crash: 0.05,
    damage: 800_000,
    winPay: 900_000,
    podiumPay: 300_000,
    title: 3,
  },
};

function racingMonth(ctx: Ctx, rs: RacingState, month: number, notes: string[]): number {
  const idx = calIndex(month);
  if (idx < 3 || idx > 9) return 0;
  const def = RACING[rs.tier];
  const r = rand(ctx.state, `race|${month}`);
  let cash = 0;
  rs.races += 1;
  const n = idx - 2;
  if (r() < def.crash) {
    cash -= def.damage;
    notes.push(`Rennstall, Lauf ${n} von 7: Ausfall nach Unfall. Reparatur ${eur(def.damage)}.`);
  } else {
    const x = r();
    if (x < def.win) {
      rs.wins += 1;
      rs.seasonWins += 1;
      cash += def.winPay;
      ctx.reputation(1);
      notes.push(`Rennstall, Lauf ${n} von 7: Sieg! Preisgeld und Sponsoren ${eur(def.winPay)}.`);
    } else if (x < def.podium) {
      rs.podiums += 1;
      cash += def.podiumPay;
      notes.push(`Rennstall, Lauf ${n} von 7: Podium. Preisgeld ${eur(def.podiumPay)}.`);
    } else notes.push(`Rennstall, Lauf ${n} von 7: Mittelfeld, keine Punkte von Bedeutung.`);
  }
  if (idx === 9) {
    if (rs.seasonWins >= def.title) {
      rs.titles += 1;
      ctx.reputation(3);
      notes.push(`Rennstall: Meistertitel mit ${rs.seasonWins} Siegen. Die Fachpresse feiert dein Team.`);
    } else notes.push(`Rennstall: Saison beendet mit ${rs.seasonWins} Siegen. Für den Titel waren ${def.title} nötig.`);
    rs.seasonWins = 0;
  }
  return cash;
}

// ---------------------------------------------------------------------------
// Weingut
// ---------------------------------------------------------------------------

export const WINERY = {
  name: "Weingut Falkenhöhe",
  text: "Zwölf Hektar Steillage an der Mosel, ein Keller aus dem 18. Jahrhundert. Wirft wenig ab, aber zur Weinprobe kommt jeder gern.",
  price: 2_400_000,
  upkeep: 9_000,
  reputation: 45,
  /** Revenue in a normal year. */
  harvest: 190_000,
  /** Share of the purchase price the estate is counted at. */
  hold: 0.85,
};

export const VINTAGES: Record<Vintage, { label: string; chance: number; revenue: number; value: number }> = {
  top: { label: "Jahrhundertjahrgang", chance: 0.12, revenue: 2.2, value: 0.04 },
  gut: { label: "guter Jahrgang", chance: 0.48, revenue: 1, value: 0.01 },
  mittel: { label: "mittlerer Jahrgang", chance: 0.28, revenue: 0.6, value: 0 },
  schwach: { label: "schwacher Jahrgang (Frost und Hagel)", chance: 0.12, revenue: 0.2, value: -0.03 },
};

function wineryMonth(ctx: Ctx, w: WineryState, month: number, notes: string[]): number {
  if (calIndex(month) !== 9) return 0;
  const r = rand(ctx.state, `vintage|${month}`);
  let x = r();
  let quality: Vintage = "schwach";
  for (const q of ["top", "gut", "mittel"] as const) {
    if (x < VINTAGES[q].chance) {
      quality = q;
      break;
    }
    x -= VINTAGES[q].chance;
  }
  const v = VINTAGES[quality];
  const revenue = Math.round((WINERY.harvest * v.revenue) / 1000) * 1000;
  w.vintages += 1;
  w.value = Math.round(w.value * (1 + v.value));
  w.last = { month, quality, revenue };
  notes.push(`${WINERY.name}: ${v.label}. Der Verkauf der Lese bringt ${eur(revenue)}.`);
  if (quality === "top") {
    w.tops += 1;
    ctx.reputation(1);
    ctx.mail({ kind: "news", from: "Weinjournal", subject: "Jahrhundertjahrgang auf der Falkenhöhe", body: `Die Kritiker sind begeistert: Der neue Jahrgang vom ${WINERY.name} gehört zu den besten der Region. Dein Name steht plötzlich in der Weinwelt.` });
  }
  return revenue;
}

// ---------------------------------------------------------------------------
// Charity-Gala und Mäzenatentum
// ---------------------------------------------------------------------------

export interface GalaDef {
  tier: GalaTier;
  name: string;
  text: string;
  cost: number;
  days: number;
  reputation: number;
  /** New people met, warmth for the known ones. */
  meet: number;
  warmth: number;
  reputationNeeded: number;
  /** Months until the next one of this kind. */
  cooldown: number;
}

export const GALAS: Record<GalaTier, GalaDef> = {
  abend: {
    tier: "abend",
    name: "Benefizabend",
    text: "Ein Abend im Hotel für das Kinderhospiz der Stadt. Kleiner Kreis, guter Zweck.",
    cost: 120_000,
    days: 1,
    reputation: 1,
    meet: 2,
    warmth: 0,
    reputationNeeded: 30,
    cooldown: 3,
  },
  gala: {
    tier: "gala",
    name: "Charity-Gala",
    text: "Dreihundert Gäste, eine Versteigerung und ein Scheck für die Stiftung Kinderlachen. Man sieht und wird gesehen.",
    cost: 600_000,
    days: 1,
    reputation: 2,
    meet: 3,
    warmth: 6,
    reputationNeeded: 45,
    cooldown: 4,
  },
  maezen: {
    tier: "maezen",
    name: "Mäzen: Stifterflügel am Museum",
    text: "Dein Name über dem Eingang des neuen Flügels. Die Stadt dankt, die Kulturszene lädt dich ein.",
    cost: 4_000_000,
    days: 2,
    reputation: 4,
    meet: 4,
    warmth: 10,
    reputationNeeded: 60,
    cooldown: 12,
  },
};

/** Months until this kind of event may be held again (0 = now). */
export function galaWait(state: GameState, tier: GalaTier): number {
  const g = state.lifestyle?.gala;
  const last = tier === "maezen" ? (g?.patron ?? -99) : (g?.last ?? -99);
  return Math.max(0, GALAS[tier].cooldown - (state.month - last));
}

export function galaBlocker(state: GameState, tier: GalaTier, payer: Payer | null = "p"): string | null {
  const def = GALAS[tier];
  if (rang(state) < def.reputationNeeded) return `Dafür kennt dich die Stadt noch nicht gut genug (ab ${def.reputationNeeded} Ruf).`;
  const wait = galaWait(state, tier);
  if (wait > 0) return `Frühestens in ${wait} ${wait === 1 ? "Monat" : "Monaten"} wieder, sonst wirkt es bestellt.`;
  if (short(state, payer, def.cost)) return "Dafür reicht das Konto nicht.";
  return null;
}

function gala(ctx: Ctx, tier: GalaTier, payer: Payer): void {
  const state = ctx.state;
  const def = GALAS[tier];
  const why = galaBlocker(state, tier, payer);
  if (why) ctx.fail(`${def.name}: ${why}`);
  const g = (lifestyleOf(state).gala ??= { last: -99, count: 0 });
  ctx.spend("lifestyle", def.name, def.days);
  // Charity is not counted as show-off spending.
  payLifestyle(ctx, def.cost, def.name, 0, "event", payer, `lux-gala-${state.month}-${tier}`);
  if (tier === "maezen") g.patron = state.month;
  else g.last = state.month;
  g.count += 1;
  const foundation = state.wealth?.foundation !== undefined;
  ctx.reputation(def.reputation + (foundation ? 1 : 0));
  const r = rand(state, `gala|${state.month}|${tier}`);
  const strangers = CONTACTS.filter((d) => ringOpen(state, d.ring) && !contactOf(state, d.id)!.met);
  const met: string[] = [];
  while (met.length < def.meet && strangers.length > 0) {
    const d = strangers.splice(Math.floor(r() * strangers.length), 1)[0]!;
    const c = contactOf(state, d.id)!;
    c.met = true;
    c.warmth = Math.max(c.warmth, 20);
    met.push(personOf(state, c).name);
  }
  if (def.warmth > 0) {
    for (const d of CONTACTS) {
      const c = contactOf(state, d.id)!;
      if (c.met && !met.includes(personOf(state, c).name)) c.warmth = clamp(c.warmth + def.warmth, 0, 100);
    }
  }
  ctx.mail({
    kind: "network",
    from: def.name,
    subject: `${def.name}: ${eur(def.cost)} für den guten Zweck`,
    body: `${def.text} ${met.length > 0 ? `Neu kennengelernt: ${met.join(", ")}.` : "Du hast vor allem alte Bekannte getroffen."}${foundation ? " Deine Stiftung stand als Partner auf der Einladung." : ""}`,
  });
}

// ---------------------------------------------------------------------------
// Kaufen und Verkaufen
// ---------------------------------------------------------------------------

/** Why something cannot be bought right now, or null. */
export function buyBlocker(state: GameState, item: BuyItem, payer: Payer | null = "p"): string | null {
  const ls = state.lifestyle;
  const need = (reputation: number, who: string) => (rang(state) < reputation ? `${who} nimmt dich ab ${reputation} Ruf.` : null);
  if (item.startsWith("club-")) {
    const def = clubOf(item.slice(5));
    if (!def) return "Diesen Verein gibt es nicht.";
    if (ls?.club) return "Du hast schon einen Verein.";
    return need(LEAGUES[def.league].reputation, "Der Verein") ?? (short(state, payer, clubPrice(def)) ? "Dafür reicht das Konto nicht." : null);
  }
  if (item === "yacht-motor" || item === "yacht-super") {
    const def = YACHTS[item === "yacht-motor" ? "motor" : "super"];
    if (ls?.yacht) return "Du hast schon eine Yacht. Verkaufe sie, bevor du tauschst.";
    return need(def.reputation, "Die Marina") ?? (short(state, payer, def.price) ? "Dafür reicht das Konto nicht." : null);
  }
  if (item === "winery") {
    if (ls?.winery) return "Du hast schon ein Weingut.";
    return need(WINERY.reputation, "Der Winzerverband") ?? (short(state, payer, WINERY.price) ? "Dafür reicht das Konto nicht." : null);
  }
  const def = RACING[item === "racing-kunden" ? "kunden" : "werk"];
  if (ls?.racing) return "Du hast schon einen Rennstall.";
  return need(def.reputation, "Das Fahrerlager") ?? (short(state, payer, def.price) ? "Dafür reicht das Konto nicht." : null);
}

function buy(ctx: Ctx, item: BuyItem, payer: Payer): void {
  const state = ctx.state;
  if (item.startsWith("club-")) return buyClub(ctx, item.slice(5), payer);
  const why = buyBlocker(state, item, payer);
  if (why) ctx.fail(why);
  const ls = lifestyleOf(state);
  if (item === "yacht-motor" || item === "yacht-super") {
    const def = YACHTS[item === "yacht-motor" ? "motor" : "super"];
    payLifestyle(ctx, def.price, def.name, 1 - def.resale, "yacht", payer, `lux-yacht-${state.month}`);
    ls.yacht = { id: def.id, bought: state.month };
    if (def.id === "super") ctx.reputation(2);
    return;
  }
  if (item === "winery") {
    payLifestyle(ctx, WINERY.price, WINERY.name, 0.15, "luxury", payer, `lux-winery-${state.month}`);
    ls.winery = { bought: state.month, value: Math.round(WINERY.price * WINERY.hold), vintages: 0, tops: 0 };
    return;
  }
  const tier = item === "racing-kunden" ? "kunden" : "werk";
  const def = RACING[tier];
  payLifestyle(ctx, def.price, def.name, 1 - def.resale, "luxury", payer, `lux-racing-${state.month}`);
  ls.racing = { tier, bought: state.month, races: 0, wins: 0, podiums: 0, seasonWins: 0, titles: 0 };
  ctx.reputation(1);
}

function sell(ctx: Ctx, item: SellItem): void {
  const state = ctx.state;
  const ls = lifestyleOf(state);
  if (item === "club") return sellClub(ctx);
  if (item === "yacht") {
    if (!ls.yacht) ctx.fail("Du besitzt keine Yacht.");
    sellConsumption(state, `lux-yacht-${ls.yacht!.bought}`, Math.round(YACHTS[ls.yacht!.id].price * YACHTS[ls.yacht!.id].resale));
    delete ls.yacht;
  } else if (item === "winery") {
    if (!ls.winery) ctx.fail("Du besitzt kein Weingut.");
    sellConsumption(state, `lux-winery-${ls.winery!.bought}`, ls.winery!.value);
    delete ls.winery;
  } else {
    if (!ls.racing) ctx.fail("Du besitzt keinen Rennstall.");
    sellConsumption(state, `lux-racing-${ls.racing!.bought}`, Math.round(RACING[ls.racing!.tier].price * RACING[ls.racing!.tier].resale));
    delete ls.racing;
  }
}

// ---------------------------------------------------------------------------
// Häuser und Möbel (Daten in wohnen.ts)
// ---------------------------------------------------------------------------

function wohnOf(state: GameState): WohnState {
  const ls = lifestyleOf(state);
  ls.wohnen ??= structuredClone(LEER);
  return ls.wohnen;
}

export function hausBlocker(state: GameState, id: HausId, payer: Payer | null = "p"): string | null {
  const def = hausOf(id);
  if (!def) return "Dieses Haus gibt es nicht.";
  if (wohnRead(state).owned.some((h) => h.id === id)) return "Das Haus gehört dir schon.";
  if (rang(state) < def.ruf) return `Der Makler zeigt es ab ${def.ruf} Ruf.`;
  return short(state, payer, def.preis) ? "Dafür reicht das Konto nicht." : null;
}

function kaufeHaus(ctx: Ctx, id: HausId, payer: Payer): void {
  const why = hausBlocker(ctx.state, id, payer);
  if (why) ctx.fail(why);
  const def = hausOf(id)!;
  payLifestyle(ctx, def.preis, def.name, 0.05, "villa", payer, `villa-${id}`);
  const w = wohnOf(ctx.state);
  w.owned.push({ id, bought: ctx.state.month, paid: def.preis });
  w.lives = id;
}

function verkaufeHaus(ctx: Ctx, id: HausId): void {
  const w = wohnOf(ctx.state);
  const h = w.owned.find((x) => x.id === id);
  if (!h) return ctx.fail("Dieses Haus gehört dir nicht.");
  sellConsumption(ctx.state, `villa-${id}`, hausErloes(h, ctx.state.month));
  w.owned = w.owned.filter((x) => x !== h);
  if (w.lives === id) delete w.lives;
}

function zieheUm(ctx: Ctx, id: HausId | "penthouse"): void {
  const w = wohnOf(ctx.state);
  if ((w.lives ?? "penthouse") === id) return;
  const tage = umzugTage(w.lives, id);
  if (tage > 0 && (id === "penthouse" || w.owned.some((h) => h.id === id))) ctx.spend("estate", id === "penthouse" ? "Zurück ins Penthouse" : `Reise nach ${hausOf(id)!.name}`, tage);
  if (id === "penthouse") {
    delete w.lives;
    return;
  }
  if (!w.owned.some((h) => h.id === id)) ctx.fail("Dieses Haus gehört dir nicht.");
  w.lives = id;
}

/** Kauft ein Stück, wenn es noch fehlt, und stellt es hin. */
function stelleHin(ctx: Ctx, id: string): void {
  const m = moebelOf(id);
  if (!m) return ctx.fail("Dieses Stück gibt es nicht.");
  const w = wohnOf(ctx.state);
  if (!hatMoebel(w, m)) {
    payLifestyle(ctx, m.preis, m.name);
    w.moebel.push(id);
  }
  w.steht[m.platz] = id;
}

/** Was der Wohnsitz im Lauf des Jahres bewirkt. */
function wohnMonat(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const def = wohnRead(state).lives && hausOf(wohnRead(state).lives!);
  if (!def) return;
  if (def.id === "land" && state.wealth?.dynasty && month % 3 === 0) {
    cohesion(state, 1);
    notes.push(`Familienwochenende auf ${def.name}: Der Zusammenhalt wächst.`);
  }
  if (!istFest(month)) return;
  const gaeste = guestsOf(state)
    .filter((g) => g.warmth < 95)
    .reverse()
    .slice(0, def.fest.gaeste);
  for (const g of gaeste) contactOf(state, g.id)!.warmth = clamp(g.warmth + def.fest.waerme, 0, 100);
  if (def.fest.ruf > 0) ctx.reputation(def.fest.ruf);
  notes.push(`Sommerfest in ${def.name}: ${gaeste.length > 0 ? `${gaeste.map((g) => g.name).join(", ")} feiern mit.` : "Nachbarn und Freunde kommen."}${def.fest.ruf > 0 ? ` Ruf +${def.fest.ruf}.` : ""}`);
}

export function playLifestyle(ctx: Ctx, action: LifestyleAction): void {
  switch (action.move) {
    case "buy":
      return buy(ctx, action.item, action.payer ?? "p");
    case "sell":
      return sell(ctx, action.item);
    case "art":
      return buyArt(ctx, action.workId, action.payer ?? "p");
    case "artSell":
      return sellArt(ctx, action.workId);
    case "bid":
      return bid(ctx, action.payer ?? "p");
    case "leave":
      return leaveAuction(ctx);
    case "host":
      return host(ctx, action.place, action.contactId);
    case "budget": {
      const club = ctx.state.lifestyle?.club;
      if (!club) ctx.fail("Du besitzt keinen Verein.");
      club!.budget = action.level;
      return;
    }
    case "gala":
      return gala(ctx, action.tier, action.payer ?? "p");
    case "haus":
      return kaufeHaus(ctx, action.id, action.payer ?? "p");
    case "hausWeg":
      return verkaufeHaus(ctx, action.id);
    case "umzug":
      return zieheUm(ctx, action.id);
    case "moebel":
      return stelleHin(ctx, action.id);
  }
}

// ---------------------------------------------------------------------------
// Wert und laufende Kosten
// ---------------------------------------------------------------------------

/** What the Lebensstil assets count for in net worth: art after commission, club stake at a block discount, boat and team at resale. */
export function lifestyleValue(state: GameState): number {
  const ls = state.lifestyle;
  if (!ls) return 0;
  let sum = wohnWert(state);
  for (const o of ls.art?.owned ?? []) sum += artProceeds(workValue(state.seed, state.month, workOf(o.id)!));
  if (ls.club) sum += clubStake(ls.club);
  if (ls.yacht) sum += Math.round(YACHTS[ls.yacht.id].price * YACHTS[ls.yacht.id].resale);
  if (ls.winery) sum += ls.winery.value;
  if (ls.racing) sum += Math.round(RACING[ls.racing.tier].price * RACING[ls.racing.tier].resale);
  return sum;
}

export interface CostLine {
  id: string;
  label: string;
  /** Money out per month (club: the owner's deficit). */
  amount: number;
  /** Share that counts as visible luxury. */
  show: number;
}

/** The fixed monthly costs of everything owned; prizes and the harvest come on top at the close. */
export function monthlyCosts(state: GameState): CostLine[] {
  const ls = state.lifestyle;
  if (!ls) return [];
  const out: CostLine[] = [];
  if (ls.yacht) out.push({ id: "yacht", label: "Yacht: Crew, Liegeplatz, Wartung", amount: YACHTS[ls.yacht.id].upkeep, show: 1 });
  const art = (ls.art?.owned ?? []).reduce((sum, o) => sum + workValue(state.seed, state.month, workOf(o.id)!), 0);
  if (art > 0) out.push({ id: "art", label: "Kunst: Versicherung und Lager", amount: Math.round(art * ART_UPKEEP), show: 0.2 });
  if (ls.club) out.push({ id: "club", label: `${clubOf(ls.club.id)?.name ?? "Verein"}: Zuschuss`, amount: -LEAGUES[ls.club.league].net[ls.club.budget], show: 0.5 });
  if (ls.winery) out.push({ id: "winery", label: "Weingut: Kellerei und Lohn", amount: WINERY.upkeep, show: 0.5 });
  for (const h of ls.wohnen?.owned ?? []) {
    const def = hausOf(h.id)!;
    out.push({ id: `haus-${h.id}`, label: `${def.name}: Personal, Garten, Heizung`, amount: def.unterhalt, show: 0.3 });
  }
  if (ls.racing) out.push({ id: "racing", label: "Rennstall: Team und Transport", amount: RACING[ls.racing.tier].upkeep, show: 1 });
  return out;
}

// ---------------------------------------------------------------------------
// Protz-Effekt
// ---------------------------------------------------------------------------

/** Share of net worth shown in luxury over the last twelve months above which the press takes notice. */
export const PROTZ_SHARE = 0.06;
/** Between these shares the lifestyle counts as measured. */
export const MEASURED_FROM = 0.008;
export const MEASURED_TO = 0.04;
const PROTZ_MIN = 400_000;
const PRAISE_MIN = 150_000;

export function luxuryYear(state: GameState, month = state.month): number {
  return (state.lifestyle?.lux ?? []).filter((l) => l.m > month - 12 && l.m <= month).reduce((sum, l) => sum + l.a, 0);
}

export type Protz = "none" | "measured" | "high" | "flagged";

/** Where the player stands with the press, for the page. */
export function protzState(state: GameState, worth: number): { level: Protz; share: number; amount: number } {
  const amount = luxuryYear(state);
  const share = worth > 0 ? amount / worth : amount > 0 ? 1 : 0;
  const flagged = state.lifestyle?.protz !== undefined;
  const level: Protz = flagged ? "flagged" : share >= PROTZ_SHARE && amount >= PROTZ_MIN ? "high" : share >= MEASURED_FROM && share <= MEASURED_TO && amount >= PRAISE_MIN ? "measured" : "none";
  return { level, share, amount };
}

function cohesion(state: GameState, delta: number): void {
  const d = state.wealth?.dynasty;
  if (d) d.cohesion = clamp(d.cohesion + delta, 0, 100);
}

function protzCheck(ctx: Ctx, month: number, notes: string[]): void {
  const ls = ctx.state.lifestyle!;
  const worth = ctx.worth();
  const { share, amount } = protzState(ctx.state, worth);
  const high = share >= PROTZ_SHARE && amount >= PROTZ_MIN;
  const family = ctx.state.wealth?.dynasty !== undefined;
  if (high) {
    if (ls.protz === undefined) {
      ls.protz = month;
      ctx.reputation(-3);
      cohesion(ctx.state, -4);
      notes.push(`Presse: „Protz-Investor“. Du hast in zwölf Monaten ${eur(amount)} sichtbar ausgegeben (${Math.round(share * 100)} % deines Vermögens). Ruf −3.`);
      ctx.mail({
        kind: "news",
        from: "Wirtschaftsblatt",
        subject: "Der Protz-Investor",
        body: `Yachten, Rennwagen, Vereinsboss: ${eur(amount)} in einem Jahr für sichtbaren Luxus, das sind ${Math.round(share * 100)} % des Vermögens. ${family ? "In der Familie wird der Ton schärfer: Der Zusammenhalt leidet. " : ""}Wer Maß hält, wird weiter ernst genommen. Mehr als etwa ${Math.round(PROTZ_SHARE * 100)} % im Jahr wirkt schnell wie Angeberei.`,
      });
    } else if ((month - ls.protz) % 3 === 0) {
      ctx.reputation(-1);
      cohesion(ctx.state, -2);
      notes.push("Presse: Die Debatte um deinen Lebensstil reißt nicht ab. Ruf −1.");
    }
  } else if (ls.protz !== undefined && share < MEASURED_TO) {
    delete ls.protz;
    notes.push("Presse: Über deinen Lebensstil schreibt niemand mehr. Die Aufregung hat sich gelegt.");
  } else if (ls.protz === undefined && share >= MEASURED_FROM && share <= MEASURED_TO && amount >= PRAISE_MIN && (ls.praise === undefined || month - ls.praise >= 12)) {
    ls.praise = month;
    ctx.reputation(1);
    cohesion(ctx.state, 2);
    notes.push("Presse: Ein Porträt lobt dich als Genussmenschen mit Maß. Ruf +1.");
  }
}

// ---------------------------------------------------------------------------
// Monatsabschluss
// ---------------------------------------------------------------------------

/** Costs, prizes, seasons and the press: once per month close, after the account has moved. */
export function lifestyleMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const state = ctx.state;
  const ls = state.lifestyle;
  if (ls) {
    let net = 0;
    for (const c of monthlyCosts(state)) {
      billLifestyle(state, c.amount, c.show, month);
      net -= c.amount;
    }
    // The cars and the jet are part of what people see.
    noteLuxury(state, garageUpkeep(state), month);
    let prizes = 0;
    if (ls.club) prizes += clubMonth(ctx, ls.club, month, notes);
    if (ls.racing) prizes += racingMonth(ctx, ls.racing, month, notes);
    if (ls.winery) prizes += wineryMonth(ctx, ls.winery, month, notes);
    state.cash += prizes;
    net += prizes;
    if (net !== 0) income.lifestyle = Math.round(net);
    // Fans: a low mood costs reputation now and then.
    if (ls.club && ls.club.fans < 25 && (ls.club.protest === undefined || month - ls.club.protest >= 3)) {
      ls.club.protest = month;
      ctx.reputation(-1);
      notes.push(`Fans von ${clubOf(ls.club.id)?.name} protestieren vor der Geschäftsstelle. Ruf −1.`);
    }
    wohnMonat(ctx, month, notes);
    protzCheck(ctx, month, notes);
  }
  // A lot that nobody took up goes to the next buyer; a new one may come for next month.
  const art = state.lifestyle?.art;
  if (art?.auction && art.auction.status === "open" && art.auction.month <= month) {
    art.auction.status = "left";
    notes.push("Die Kunstauktion ist ohne dein Gebot gelaufen.");
  }
  planAuction(state, month + 1);
  const next = state.lifestyle?.art?.auction;
  if (next && next.month === month + 1 && next.status === "open") {
    const w = workOf(next.workId)!;
    notes.push(`Kunstauktion bei ${AUCTION_HOUSE} im nächsten Monat: „${w.title}“ von ${w.artist}, Aufruf bei ${mio(next.start)}. Mehr unter Lebensstil.`);
  }
}
