import { gespuer, setzeThese, urteile, wirkeAufBuch, type ThesenArt } from "./boerse";
import { PLAENE } from "./boerse-firmen";
import { TRADE_FEE } from "./config";
import { ausgleich } from "./depotbank";
import { tradeInHolding } from "./holdco";
import { alleFirmen, ASSETS, listedHistory, listedOf, listedPrice, type ListedDef } from "./market";
import { eur, mio, type Ctx } from "./mna-core";
import { book, calIndex, holdingsOf, TAX, withhold } from "./tax";
import type { AssetId, GameState, IncomeLines, MarketState } from "./types";
import { gegengebot, paketPreis, verloren, type Gegenbieter } from "./uebernahme";

// Strategische Beteiligungen an börsennotierten Firmen: Pakete aufbauen, über
// Meldeschwellen (WpHG) in die Zeitung kommen, ab 10 % mit dem Vorstand reden,
// ab 15 % einen Sitz im Aufsichtsrat verlangen, auf der Hauptversammlung
// abstimmen. Wer 30 % überschreitet, muss allen Aktionären ein Angebot machen
// (Pflichtangebot nach WpÜG). Kurse und Handel kommen aus market.ts.

/** Reporting thresholds of § 33 WpHG (share of voting rights in percent). */
export const THRESHOLDS = [3, 5, 10, 15, 20, 25, 30, 50] as const;

export const STAKE = {
  /** Most of a company's shares you can buy or sell in one month (trading volume). */
  volume: 0.03,
  /** Price impact: buying 1 % of the company moves the price by this many percent. */
  impact: 1.5,
  /** Talk to the management board from this stake (percent). */
  talkPct: 10,
  /** Ask for a supervisory board seat from this stake; at `seatNow` the board co-opts you at once. */
  seatPct: 15,
  seatNow: 25,
  /** Blocking minority at the general meeting (Sperrminorität). */
  blockPct: 25,
  /** Control threshold of the WpÜG: crossing it requires an offer to all shareholders. */
  controlPct: 30,
  /** You may announce a voluntary takeover offer from this stake. */
  tenderPct: 20,
  /** Months between two talks with the board. */
  talkEvery: 3,
  /** Supervisory board fee per month (personal income). */
  seatFee: 7_500,
  /** Takeover offer: the bank lends up to this share of the purchase price against the shares. */
  bankShare: 0.5,
  bankRate: 0.055,
  maxPremium: 0.4,
  /** Price reaction when a threshold is crossed upwards (downwards: half of it, negative). */
  reaction: { 3: 0.01, 5: 0.015, 10: 0.03, 15: 0.02, 20: 0.02, 25: 0.03, 30: 0.05, 50: 0.02 } as Record<(typeof THRESHOLDS)[number], number>,
  days: { talk: 1, seat: 1, tender: 2 },
} as const;

/** Anchor shareholders (founding families) who only sell into a generous offer. */
export const ANCHORS: Record<string, { name: string; pct: number }> = {
  alpenblick: { name: "Familie Haller", pct: 20 },
  datavia: { name: "Gründer Tobias Wendt", pct: 12 },
  kessler: { name: "Familie Kessler", pct: 35 },
};

/** The large shareholder of a company: the founding family or whoever took it over. */
export function ankerVon(market: MarketState, id: string): { name: string; pct: number } | undefined {
  return market.anker?.[id] ?? ANCHORS[id];
}

export type TalkTopic = "dividende" | "strategie" | "kosten";
export type HvVote = "yes" | "no";
export type HvItemKind = "dividende" | "strategie" | "entlastung" | "wahl";

export interface ListedStake {
  shares: number;
  /** What the shares cost (purchase price and offer price). */
  cost: number;
  /** Who holds them: "p" (you) or the id of a holding. */
  owner: string;
  since: number;
  /** Highest threshold reported so far (0 = below 3 %). */
  reported: number;
  /** Shares traded in the current month (volume limit). */
  volume?: { month: number; shares: number };
  /** Prices you paid, for the minimum price of an offer (last six months count). */
  paid?: { month: number; price: number }[];
  seat?: boolean;
  /** Your candidate stands at the next general meeting. */
  seatAsk?: boolean;
  talked?: number;
  /** What the board promised in the last talk, until this month. */
  push?: { topic: TalkTopic; until: number };
  /** Bank loan from a takeover offer. */
  loan?: { balance: number; rate: number };
  /** Shares from your own IPO: not for sale before this month. */
  lock?: number;
}

export interface HvItem {
  id: string;
  kind: HvItemKind;
  title: string;
  text: string;
  /** What the board proposes (dividend: up, hold or down). */
  proposal?: "up" | "hold" | "down";
  /** Hidden: whether the strategy is a good one. */
  good?: boolean;
  /** Share of the other shareholders present who vote yes, and how many of them come. */
  othersYes: number;
  presence: number;
  /** What you know beyond the agenda (from a talk or the board seat). */
  hint?: string;
}

export interface HvMeeting {
  listedId: string;
  month: number;
  items: HvItem[];
  votes: Partial<Record<string, HvVote>>;
}

export interface TenderOffer {
  listedId: string;
  /** Month the acceptance period ends (at month end). */
  month: number;
  price: number;
  minPrice: number;
  premium: number;
  owner: string;
  /** Somebody bids against you (uebernahme.ts). */
  gegen?: Gegenbieter;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pctText = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const price2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

function rand(seed: number, purpose: string): () => number {
  let h = 2166136261;
  const text = `${seed}|${purpose}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Reine Regeln (für Engine, Seite und Tests)
// ---------------------------------------------------------------------------

export function stakePct(st: Pick<ListedStake, "shares"> | undefined, def: ListedDef): number {
  return st ? (st.shares / def.shares) * 100 : 0;
}

/** Highest reporting threshold at or below a stake (0 below 3 %). */
export function thresholdOf(pct: number): number {
  let t = 0;
  for (const x of THRESHOLDS) if (pct + 1e-9 >= x) t = x;
  return t;
}

/** Thresholds crossed between two stakes, in the order they are crossed, with the direction. */
export function crossings(before: number, after: number): { t: (typeof THRESHOLDS)[number]; up: boolean }[] {
  if (after > before) return THRESHOLDS.filter((t) => before + 1e-9 < t && after + 1e-9 >= t).map((t) => ({ t, up: true }));
  return THRESHOLDS.filter((t) => after + 1e-9 < t && before + 1e-9 >= t)
    .reverse()
    .map((t) => ({ t, up: false }));
}

/**
 * How many shares a sum buys when every share bought lifts the price: the
 * price rises linearly by `impact` per share of the company, the average
 * price lies in the middle.
 */
export function sharesFor(amount: number, price: number, total: number, impact = STAKE.impact): number {
  if (amount <= 0 || price <= 0) return 0;
  const a = (impact * price) / (2 * total);
  return (-price + Math.sqrt(price * price + 4 * a * amount)) / (2 * a);
}

/** Average and final price when buying (`n` > 0) or selling (`n` < 0) n shares. */
export function impactPrices(n: number, price: number, total: number, impact = STAKE.impact): { avg: number; after: number } {
  const f = n / total;
  return { avg: price * (1 + (impact * f) / 2), after: price * (1 + impact * f) };
}

/** Minimum price of an offer (§ 31 WpÜG with WpÜG-AngebotsV): the higher of the three-month average and the most you paid in the last six months. */
export function minOfferPrice(market: MarketState, id: string, month: number): number {
  const hist = listedHistory(market, id).slice(-3);
  const avg = hist.length ? hist.reduce((a, b) => a + b, 0) / hist.length : listedPrice(market, id);
  const paid = (market.stakes?.[id]?.paid ?? []).filter((p) => p.month > month - 6).reduce((m, p) => Math.max(m, p.price), 0);
  return Math.round(Math.max(avg, paid) * 100) / 100;
}

/** Share of the free float that sells into an offer: more with a higher premium, less in a boom (holders hope for more). */
export function acceptance(premium: number, regime: MarketState["regime"]): number {
  const mood = regime === "boom" ? -0.06 : regime === "crash" ? 0.08 : regime === "weak" ? 0.04 : 0;
  return clamp(0.08 + 1.8 * premium + mood, 0.02, 0.95);
}

/**
 * The vote at the general meeting: your shares count in full when you vote,
 * of the others only those present. Returns the yes share of the votes cast.
 */
export function hvTally(stakePct: number, vote: HvVote | null | undefined, presence: number, othersYes: number): { yes: number; passed: boolean; yours: number } {
  const others = Math.max(0, 100 - stakePct) * presence;
  const mine = vote ? stakePct : 0;
  const total = mine + others;
  const yes = (vote === "yes" ? stakePct : 0) + others * othersYes;
  const share = total > 0 ? yes / total : 0;
  return { yes: share, passed: share > 0.5, yours: total > 0 ? mine / total : 0 };
}

/** Chance the board follows your wish in a talk. */
export function talkChance(pct: number, reputation: number, seat: boolean, ruf = 0): number {
  if (pct >= 50) return 1;
  return clamp(0.15 + pct / 50 + reputation / 400 + (seat ? 0.15 : 0) + ruf * 0.15, 0.1, 0.9);
}

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export function stakesRead(market: MarketState): Record<string, ListedStake> {
  return market.stakes ?? {};
}

function ownerName(state: GameState, owner: string): string {
  return owner === "p" ? "Du als Privatinvestor" : `Deine ${holdingsOf(state).find((h) => h.id === owner)?.name ?? "Holding"}`;
}

function ownerCash(state: GameState, owner: string): number {
  return owner === "p" ? state.cash : (holdingsOf(state).find((h) => h.id === owner)?.cash ?? 0);
}

function addCash(state: GameState, owner: string, amount: number): void {
  if (owner === "p") {
    state.cash += amount;
    return;
  }
  const h = holdingsOf(state).find((x) => x.id === owner);
  if (h) h.cash += amount;
  else state.cash += amount;
}

function def(ctx: Ctx, id: string): ListedDef {
  const d = listedOf(id, ctx.state.market);
  if (!d) ctx.fail("Diese Aktie gibt es nicht.");
  return d!;
}

export function setPrice(market: MarketState, id: string, price: number): void {
  market.listed = { ...(market.listed ?? {}), [id]: Math.max(1, Math.round(price * 100) / 100) };
}

/** Reports thresholds crossed: news, a price reaction and, at the important ones, a letter. */
function report(ctx: Ctx, d: ListedDef, st: ListedStake, before: number, after: number): void {
  const state = ctx.state;
  const m = state.market;
  for (const c of crossings(before, after)) {
    // Others follow an investor whose theses were right.
    const r = STAKE.reaction[c.t] * (1 + 0.5 * Math.max(0, gespuer(m)));
    setPrice(m, d.id, listedPrice(m, d.id) * (1 + (c.up ? r : -r / 2)));
    const who = ownerName(state, st.owner);
    const title = c.up ? `Stimmrechtsmitteilung: ${d.name}, über ${c.t} %` : `Stimmrechtsmitteilung: ${d.name}, unter ${c.t} %`;
    const text = c.up
      ? `${who} meldet ${c.t} % der Stimmrechte an ${d.name}.${c.t >= 10 ? " Händler spekulieren über eine Übernahme, die Aktie zieht an." : " Die Aktie reagiert freundlich."}`
      : `${who} hält jetzt weniger als ${c.t} % an ${d.name}. Die Aktie gibt leicht nach.`;
    state.news.unshift({ month: state.month, title, text, startupIds: [] });
    if (state.news.length > 24) state.news.length = 24;
    ctx.lesson("meldeschwellen");
    if (c.up && c.t === 10)
      ctx.mail({
        kind: "news",
        from: `${d.ceo}, ${d.name}`,
        subject: `${d.name}: Gesprächsangebot des Vorstands`,
        body: `Wir haben Ihre Meldung gelesen. Mit 10 % sind Sie einer unserer größten Aktionäre; wir würden Sie gern kennenlernen. Auf der Seite unserer Aktie finden Sie den Weg zu einem Gespräch.`,
        listedId: d.id,
      });
    if (c.up && c.t === 25)
      ctx.mail({
        kind: "news",
        from: "Assistenz",
        subject: `${d.name}: Sperrminorität`,
        body: `Mit mehr als 25 % kannst du auf der Hauptversammlung Beschlüsse blockieren, die eine Dreiviertelmehrheit brauchen (Satzungsänderungen, Kapitalerhöhungen). Der Aufsichtsrat nimmt dich jetzt ohne Wahl auf, wenn du einen Sitz verlangst.`,
      });
  }
  st.reported = thresholdOf(after);
}

function volumeLeft(d: ListedDef, st: ListedStake | undefined, month: number): number {
  const used = st?.volume?.month === month ? st.volume.shares : 0;
  return Math.max(0, Math.floor(d.shares * STAKE.volume - used));
}

/** What still keeps a purchase from going through (for the page); null when it can go. */
export function buyBlocker(state: GameState, id: string, amount: number, owner: string): string | null {
  const d = listedOf(id, state.market);
  if (!d) return "Diese Aktie gibt es nicht.";
  const st = state.market.stakes?.[id];
  if (st && st.owner !== owner) return `Diese Aktien hält schon ${st.owner === "p" ? "dein Privatdepot" : "eine deiner Holdings"}. Ein Paket hat einen Eigentümer.`;
  if (state.market.tender?.listedId === id) return "Dein Übernahmeangebot läuft noch.";
  if (volumeLeft(d, st, state.month) <= 0) return `Das Handelsvolumen dieses Monats ist ausgeschöpft: höchstens ${pctText(STAKE.volume * 100)} der Aktien im Monat.`;
  if (amount * (1 + TRADE_FEE) > ownerCash(state, owner)) return owner === "p" ? "Dafür reicht dein Privatkapital nicht." : "So viel Geld hat die Holding nicht.";
  return null;
}

/** Most you can buy this month before crossing 30 % (in euros at today's prices, with impact). */
export function maxBelowControl(state: GameState, id: string): number {
  const d = listedOf(id, state.market);
  if (!d) return 0;
  const st = state.market.stakes?.[id];
  const have = st?.shares ?? 0;
  if ((have / d.shares) * 100 >= STAKE.controlPct) return Infinity;
  const room = Math.min(volumeLeft(d, st, state.month), Math.floor(d.shares * 0.2999) - have);
  if (room <= 0) return 0;
  const p = listedPrice(state.market, id);
  return Math.floor(room * impactPrices(room, p, d.shares).avg);
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

export type StakeAction =
  | { type: "stake"; move: "buy"; listedId: string; amount: number; payer?: string; these?: ThesenArt }
  | { type: "stake"; move: "sell"; listedId: string; amount: number }
  | { type: "stake"; move: "watch"; listedId: string }
  | { type: "stake"; move: "talk"; listedId: string; topic: TalkTopic }
  | { type: "stake"; move: "seat"; listedId: string }
  | { type: "stake"; move: "vote"; listedId: string; itemId: string; vote: HvVote }
  | { type: "stake"; move: "block"; listedId: string }
  | { type: "stake"; move: "these"; listedId: string; these: ThesenArt }
  | { type: "stake"; move: "tender"; listedId: string; premium: number }
  | { type: "stake"; move: "erhoehen"; listedId: string; preis: number }
  | { type: "stake"; move: "andienen" | "aussteigen"; listedId: string };

export function playStake(ctx: Ctx, a: StakeAction): void {
  const state = ctx.state;
  const m = state.market;
  const d = def(ctx, a.listedId);
  const stakes = (m.stakes ??= {});
  const st = stakes[d.id];
  switch (a.move) {
    case "watch": {
      const w = new Set(m.watch ?? []);
      if (w.has(d.id)) w.delete(d.id);
      else w.add(d.id);
      m.watch = [...w];
      return;
    }
    case "buy":
      buy(ctx, d, a.amount, a.payer ?? st?.owner ?? "p");
      if (a.these) setzeThese(ctx, d, a.these);
      return;
    case "these":
      return setzeThese(ctx, d, a.these);
    case "block":
      return block(ctx, d);
    case "erhoehen":
      return erhoehen(ctx, d, a.preis);
    case "andienen":
    case "aussteigen": {
      const o = m.tender;
      if (!o?.gegen || o.listedId !== d.id) return ctx.fail("Hier läuft kein Bietergefecht.");
      const g = o.gegen;
      verloren(ctx, d, g, state.month);
      if (a.move === "andienen") verkaufAn(ctx, d, st!, st!.shares, g.preis);
      return;
    }
    case "sell":
      return sell(ctx, d, a.amount);
    case "talk": {
      if (!st || stakePct(st, d) < STAKE.talkPct) ctx.fail(`Ein Gespräch mit dem Vorstand bekommst du ab ${STAKE.talkPct} %.`);
      if (st!.talked !== undefined && state.month - st!.talked < STAKE.talkEvery) ctx.fail(`Der Vorstand hat dich vor kurzem empfangen. Das nächste Gespräch frühestens in ${STAKE.talkEvery - (state.month - st!.talked)} Monaten.`);
      ctx.spend("stake", `Gespräch mit dem Vorstand von ${d.name}`, STAKE.days.talk);
      st!.talked = state.month;
      ctx.lesson("hauptversammlung");
      const chance = talkChance(stakePct(st!, d), state.reputation, Boolean(st!.seat), gespuer(m));
      const ok = rand(state.seed, `talk|${d.id}|${state.month}`)() < chance;
      const wish: Record<TalkTopic, string> = {
        dividende: "eine höhere Dividende",
        strategie: "eine klarere Strategie mit weniger teuren Experimenten",
        kosten: "ein Sparprogramm in der Verwaltung",
      };
      if (ok) st!.push = { topic: a.topic, until: state.month + 12 };
      ctx.mail({
        kind: "news",
        from: `${d.ceo}, ${d.name}`,
        subject: `${d.name}: Ihr Gespräch mit dem Vorstand`,
        body: ok
          ? `Danke für das offene Gespräch. Ihren Wunsch nach ${wish[a.topic]} nehmen wir auf. ${a.topic === "dividende" ? "Der nächsten Hauptversammlung schlagen wir eine höhere Dividende vor." : "Sie werden die Wirkung in den nächsten Quartalen sehen."}`
          : `Danke für das Gespräch. Ihren Wunsch nach ${wish[a.topic]} haben wir gehört, der Vorstand bleibt aber bei seinem Plan. Mit einem größeren Paket oder einem Sitz im Aufsichtsrat hätte Ihre Stimme mehr Gewicht.`,
      });
      return;
    }
    case "seat": {
      const pct = stakePct(st, d);
      if (!st || pct < STAKE.seatPct) ctx.fail(`Einen Sitz im Aufsichtsrat kannst du ab ${STAKE.seatPct} % verlangen.`);
      if (st!.seat) ctx.fail("Du sitzt schon im Aufsichtsrat.");
      if (st!.seatAsk) ctx.fail("Dein Kandidat steht schon auf der Tagesordnung der nächsten Hauptversammlung.");
      ctx.spend("stake", `Aufsichtsratssitz bei ${d.name}`, STAKE.days.seat);
      ctx.lesson("hauptversammlung");
      if (pct >= STAKE.seatNow) {
        st!.seat = true;
        ctx.reputation(1);
        ctx.mail({ kind: "news", from: `Aufsichtsrat ${d.name}`, subject: `${d.name}: Willkommen im Aufsichtsrat`, body: `Mit Ihrem Paket von ${pctText(pct)} sind Sie im Aufsichtsrat willkommen. Wir bestellen Sie bis zur nächsten Hauptversammlung, die Sie dann bestätigt. Vergütung: ${eur(STAKE.seatFee)} im Monat.` });
        return;
      }
      st!.seatAsk = true;
      ctx.mail({ kind: "news", from: `Aufsichtsrat ${d.name}`, subject: `${d.name}: Ihr Kandidat steht zur Wahl`, body: `Den Aufsichtsrat wählt die Hauptversammlung. Ihr Wahlvorschlag kommt auf die Tagesordnung der nächsten Versammlung. Mit ${pctText(pct)} brauchen Sie Stimmen anderer Aktionäre.` });
      return;
    }
    case "vote": {
      const hv = m.hv?.[d.id];
      if (!hv || hv.month !== state.month) ctx.fail("Diese Hauptversammlung findet nicht in diesem Monat statt.");
      if (!hv!.items.some((i) => i.id === a.itemId)) ctx.fail("Diesen Tagesordnungspunkt gibt es nicht.");
      hv!.votes[a.itemId] = a.vote;
      ctx.lesson("hauptversammlung");
      return;
    }
    case "tender":
      return tender(ctx, d, a.premium);
  }
}

function buy(ctx: Ctx, d: ListedDef, amount: number, owner: string): void {
  const state = ctx.state;
  const m = state.market;
  if (!Number.isFinite(amount) || amount < 1000) ctx.fail("Bitte mindestens 1.000 € angeben.");
  if (owner !== "p" && !holdingsOf(state).some((h) => h.id === owner)) ctx.fail("Diese Holding gibt es nicht.");
  const blocker = buyBlocker(state, d.id, amount, owner);
  if (blocker) ctx.fail(blocker);
  const stakes = (m.stakes ??= {});
  const st = stakes[d.id];
  const price = listedPrice(m, d.id);
  const have = st?.shares ?? 0;
  const left = volumeLeft(d, st, state.month);
  let n = Math.floor(sharesFor(amount, price, d.shares));
  if (n < 1) ctx.fail("Dafür bekommst du keine ganze Aktie.");
  if (n > left) ctx.fail(`So viel gibt der Markt in diesem Monat nicht her: höchstens noch ${left.toLocaleString("de-DE")} Aktien (${pctText(STAKE.volume * 100)} der Firma im Monat). Ein Paket aufzubauen braucht Zeit.`);
  const before = (have / d.shares) * 100;
  const after = ((have + n) / d.shares) * 100;
  if (before < STAKE.controlPct && after >= STAKE.controlPct)
    ctx.fail(
      `Mit diesem Kauf hieltest du ${pctText(after)}. Wer 30 % überschreitet, muss allen Aktionären ein Pflichtangebot machen (WpÜG). Kaufe höchstens bis knapp unter 30 % oder kündige ein Übernahmeangebot an.`,
    );
  n = Math.max(1, n);
  const { avg, after: next } = impactPrices(n, price, d.shares);
  const cost = Math.round(n * avg);
  const fee = Math.max(1, Math.round(cost * TRADE_FEE));
  if (ownerCash(state, owner) < cost + fee) ctx.fail(owner === "p" ? "Dafür reicht dein Privatkapital nicht." : "So viel Geld hat die Holding nicht.");
  addCash(state, owner, -(cost + fee));
  const s: ListedStake = st ?? { shares: 0, cost: 0, owner, since: state.month, reported: 0 };
  s.shares = have + n;
  s.cost += cost + fee;
  s.volume = { month: state.month, shares: (s.volume?.month === state.month ? s.volume.shares : 0) + n };
  s.paid = [...(s.paid ?? []).filter((p) => p.month > state.month - 6), { month: state.month, price: Math.round(next * 100) / 100 }];
  stakes[d.id] = s;
  setPrice(m, d.id, next);
  report(ctx, d, s, before, after);
  if (after >= 1) ctx.lesson("meldeschwellen");
}

function sell(ctx: Ctx, d: ListedDef, amount: number): void {
  const state = ctx.state;
  const m = state.market;
  const st = m.stakes?.[d.id];
  if (!st || st.shares <= 0) ctx.fail("Davon hältst du nichts.");
  if (gesperrt(st!, state.month)) ctx.fail(sperrText(st!, state.month));
  if (m.tender?.listedId === d.id) ctx.fail("Während dein Übernahmeangebot läuft, verkaufst du nicht.");
  const price = listedPrice(m, d.id);
  const left = volumeLeft(d, st, state.month);
  let n = Math.min(st!.shares, Math.ceil(Math.max(0, amount) / price));
  if (n > left) n = left;
  if (n < 1) ctx.fail(left <= 0 ? "Das Handelsvolumen dieses Monats ist ausgeschöpft." : "Bitte einen Betrag angeben.");
  const { avg, after: next } = impactPrices(-n, price, d.shares);
  abrechnen(ctx, d, st!, n, avg, next);
}

const gesperrt = (st: ListedStake, month: number) => st.lock !== undefined && st.lock > month;
const sperrText = (st: ListedStake, month: number) => `Nach dem Börsengang sind deine Aktien noch ${st.lock! - month} Monat${st.lock! - month === 1 ? "" : "e"} gesperrt (Lock-up).`;

/** The whole package to one large investor: at once, below the market price. */
function block(ctx: Ctx, d: ListedDef): void {
  const state = ctx.state;
  const st = state.market.stakes?.[d.id];
  if (!st || st.shares <= 0) return ctx.fail("Davon hältst du nichts.");
  if (gesperrt(st, state.month)) ctx.fail(sperrText(st, state.month));
  if (state.market.tender?.listedId === d.id) ctx.fail("Während dein Übernahmeangebot läuft, verkaufst du nicht.");
  const price = listedPrice(state.market, d.id);
  abrechnen(ctx, d, st, st.shares, paketPreis(price), price * 0.98);
}

/** Sells shares to a bidder at a fixed price. */
export function verkaufAn(ctx: Ctx, d: ListedDef, st: ListedStake, n: number, preis: number): void {
  if (gesperrt(st, ctx.state.month)) ctx.fail(sperrText(st, ctx.state.month));
  abrechnen(ctx, d, st, n, preis, listedPrice(ctx.state.market, d.id));
}

/** Money, taxes, loans and notices of a sale of n shares at `avg`. */
function abrechnen(ctx: Ctx, d: ListedDef, st: ListedStake, n: number, avg: number, next: number): void {
  const state = ctx.state;
  const m = state.market;
  const before = stakePct(st, d);
  const gross = Math.round(n * avg);
  const fee = Math.max(1, Math.round(gross * TRADE_FEE));
  const share = n / st.shares;
  const basis = st.cost * share;
  const gain = gross - fee - basis;
  let proceeds = gross - fee;
  // A bank loan on the shares is paid back first.
  if (st.loan && st.loan.balance > 0) {
    const repay = Math.min(st.loan.balance * (st.shares - n <= 0 ? 1 : share), proceeds);
    st.loan.balance -= repay;
    proceeds -= repay;
    if (st.loan.balance < 1) delete st.loan;
  }
  if (st.owner === "p") {
    // From 1 % a private sale counts as § 17 EStG (60 % taxable with the assessment), below that Abgeltungsteuer.
    if (before >= 1) book(state, "p", "stake", gain, TAX.partial);
    else state.cash -= withhold(state, "depot", gain);
  } else {
    const h = holdingsOf(state).find((x) => x.id === st.owner);
    if (h) {
      const tax = book(state, h.id, "h8b", gain, gain > 0 ? TAX.taxable8b : 0);
      h.profit = Math.round(h.profit + gain - tax);
    }
  }
  addCash(state, st.owner, proceeds);
  st.shares -= n;
  st.cost -= basis;
  st.volume = { month: state.month, shares: (st.volume?.month === state.month ? st.volume.shares : 0) + n };
  setPrice(m, d.id, next);
  report(ctx, d, st, before, stakePct(st, d));
  if (st.shares <= 0) {
    delete m.stakes![d.id];
    if (m.hv?.[d.id]) delete m.hv[d.id];
    // Sold out: the thesis gets its verdict now.
    for (const t of m.thesen ?? []) if (t.listedId === d.id && !t.urteil) urteile(ctx, t);
  }
  ausgleich(state, st.owner);
}

/** The depot bank sells for you: funds first, then shares below the price. False when nothing is left. */
export function notverkauf(ctx: Ctx, owner: string, betrag: number): boolean {
  const state = ctx.state;
  const m = state.market;
  const h = holdingsOf(state).find((x) => x.id === owner);
  const units = (id: AssetId) => (owner === "p" ? m.holdings[id] : (h?.depot?.units[id] ?? 0));
  const fund = ASSETS.map((a) => ({ id: a.id, v: units(a.id) * m.prices[a.id] })).sort((p, q) => q.v - p.v)[0]!;
  if (fund.v >= 100) {
    const sell = Math.min(fund.v, betrag);
    if (h) tradeInHolding(state, h, fund.id, -sell, ctx.fail);
    else {
      const share = sell / fund.v;
      const basis = m.invested[fund.id] * share;
      state.cash += sell - withhold(state, "depot", sell - basis);
      m.holdings[fund.id] *= 1 - share;
      m.invested[fund.id] -= basis;
      if (share >= 1) m.holdings[fund.id] = m.invested[fund.id] = 0;
    }
    return true;
  }
  const paket = Object.entries(m.stakes ?? {})
    .filter(([id, st]) => st.owner === owner && !gesperrt(st, state.month) && m.tender?.listedId !== id)
    .sort((p, q) => q[1].shares * listedPrice(m, q[0]) - p[1].shares * listedPrice(m, p[0]))[0];
  const d = paket && listedOf(paket[0], m);
  if (!paket || !d) return false;
  const preis = paketPreis(listedPrice(m, d.id));
  abrechnen(ctx, d, paket[1], Math.min(paket[1].shares, Math.ceil(betrag / preis)), preis, listedPrice(m, d.id) * 0.98);
  return true;
}

function tender(ctx: Ctx, d: ListedDef, premiumIn: number): void {
  const state = ctx.state;
  const m = state.market;
  const st = m.stakes?.[d.id];
  const pct = stakePct(st, d);
  if (!st || pct < STAKE.tenderPct) ctx.fail(`Ein Übernahmeangebot kündigst du ab ${STAKE.tenderPct} % an; darunter baust du erst ein Paket auf.`);
  if (m.tender) ctx.fail("Es läuft schon ein Übernahmeangebot.");
  if (pct >= 95) ctx.fail("Dir gehört die Firma schon fast ganz.");
  const premium = clamp(Number(premiumIn) || 0, 0, STAKE.maxPremium);
  const minPrice = minOfferPrice(m, d.id, state.month);
  const price = Math.round(minPrice * (1 + premium) * 100) / 100;
  const rest = d.shares - st!.shares;
  const maxCost = rest * price;
  const own = maxCost * (1 - STAKE.bankShare);
  if (ownerCash(state, st!.owner) < own)
    ctx.fail(
      `Die Bank bestätigt die Finanzierung nur, wenn du die Hälfte selbst hast: ${mio(own)} für den Fall, dass alle Aktionäre annehmen. ${st!.owner === "p" ? "Auf deinem Konto" : "Bei der Holding"} liegen ${mio(ownerCash(state, st!.owner))}.`,
    );
  ctx.spend("stake", `Übernahmeangebot für ${d.name}`, STAKE.days.tender);
  m.tender = { listedId: d.id, month: state.month, price, minPrice, premium, owner: st!.owner };
  ctx.lesson("pflichtangebot");
  state.news.unshift({
    month: state.month,
    title: `Übernahmeangebot für ${d.name}`,
    text: `${ownerName(state, st!.owner)} bietet allen Aktionären ${price2(price)} je Aktie, ${pctText(premium * 100)} über dem gesetzlichen Mindestpreis. Die Annahmefrist läuft bis Monatsende.`,
    startupIds: [],
  });
}

/** In a bidding war you go above the other side; the bank checks the money again. */
function erhoehen(ctx: Ctx, d: ListedDef, preisIn: number): void {
  const state = ctx.state;
  const m = state.market;
  const o = m.tender;
  if (!o?.gegen || o.listedId !== d.id) return ctx.fail("Hier läuft kein Bietergefecht.");
  const preis = Math.round(preisIn * 100) / 100;
  if (o.price > o.gegen.preis) ctx.fail("Du liegst schon vorn. Jetzt ist die Gegenseite dran.");
  if (!(preis >= o.gegen.preis * 1.01)) ctx.fail(`Du musst mindestens ${price2(o.gegen.preis * 1.01)} bieten.`);
  if (preis > o.gegen.preis * 1.4) ctx.fail("So viel mehr zu bieten, hält auch deine Bank für ein Versehen.");
  const st = m.stakes![d.id]!;
  const own = (d.shares - st.shares) * preis * (1 - STAKE.bankShare);
  if (ownerCash(state, o.owner) < own) ctx.fail(`Die Bank will die Hälfte von dir sehen: ${mio(own)}. Es liegen ${mio(ownerCash(state, o.owner))} bereit.`);
  ctx.spend("stake", `Angebot für ${d.name} erhöhen`, 1);
  m.tender = { ...o, price: preis, premium: preis / o.minPrice - 1 };
}

// ---------------------------------------------------------------------------
// Der Monat: Hauptversammlungen, Angebote, Vergütung, Zinsen
// ---------------------------------------------------------------------------

/** Extra monthly price drift from what the boards promised (for stepMarket). */
export function stakePush(state: GameState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, st] of Object.entries(state.market.stakes ?? {})) {
    if (!st.push || st.push.until < state.month) continue;
    out[id] = st.push.topic === "kosten" ? 0.003 : st.push.topic === "strategie" ? 0.002 : 0;
  }
  return out;
}

const STRATEGIES: Record<string, string[]> = {
  alpenblick: ["Kauf einer Hotelkette in Südtirol für 60 Mio. €", "Umbau von vier Häusern zu Wellness-Resorts"],
  weserstahl: ["Grüner Stahl: Direktreduktionsanlage für 900 Mio. €", "Verkauf der Röhrensparte"],
  brenner: ["Werk in Mexiko für den amerikanischen Markt", "Zukauf eines Robotik-Startups"],
  datavia: ["Umstieg aller Kunden auf Abonnements", "Expansion nach Frankreich und Spanien"],
  nordlicht: ["Offshore-Windpark in der Nordsee", "Verkauf der Gasnetze"],
  kessler: ["Eigener Vertrieb in den USA", "Zukauf eines Biotech-Labors"],
};

function planHv(ctx: Ctx, d: ListedDef, st: ListedStake, month: number): void {
  const state = ctx.state;
  const r = rand(state.seed, `hv|${d.id}|${month}`);
  const hist = listedHistory(state.market, d.id).slice(-12);
  const change = hist.length > 1 ? hist[hist.length - 1]! / hist[0]! - 1 : 0;
  const proposal: HvItem["proposal"] = st.push?.topic === "dividende" && st.push.until >= state.month ? "up" : r() < 0.5 ? "hold" : r() < 0.5 ? "up" : "down";
  const yieldNow = d.yield + (state.market.yieldAdj?.[d.id] ?? 0);
  const plan = (STRATEGIES[d.id] ?? PLAENE[d.id] ?? ["Zukauf eines kleineren Wettbewerbers", "Start in zwei Nachbarländern"])[Math.floor(r() * 2) % 2]!;
  const good = r() < 0.55;
  const informed = st.seat || (st.talked !== undefined && state.month - st.talked <= 6);
  const items: HvItem[] = [
    {
      id: "dividende",
      kind: "dividende",
      title: "Verwendung des Bilanzgewinns",
      text:
        proposal === "up"
          ? `Der Vorstand schlägt eine höhere Dividende vor: ${pctText((yieldNow + 0.01) * 100)} statt ${pctText(yieldNow * 100)} Rendite.`
          : proposal === "down"
            ? `Der Vorstand will die Dividende auf ${pctText(Math.max(0, yieldNow - 0.01) * 100)} kürzen und das Geld investieren.`
            : `Die Dividende bleibt bei ${pctText(yieldNow * 100)} Rendite.`,
      proposal,
      othersYes: proposal === "down" ? 0.62 + r() * 0.15 : 0.85 + r() * 0.1,
      presence: 0.55 + r() * 0.15,
    },
    {
      id: "strategie",
      kind: "strategie",
      title: "Strategie des Vorstands",
      text: `Zustimmung zum Plan: ${plan}.`,
      good,
      othersYes: 0.52 + r() * 0.22,
      presence: 0.55 + r() * 0.15,
      ...(informed ? { hint: good ? "Aus dem Aufsichtsrat und deinen Gesprächen weißt du: Die Zahlen hinter dem Plan sind solide." : "Aus dem Aufsichtsrat und deinen Gesprächen weißt du: Der Plan ist teuer und schlecht gerechnet." } : {}),
    },
    {
      id: "entlastung",
      kind: "entlastung",
      title: "Entlastung des Vorstands",
      text: `Der Kurs hat sich in zwölf Monaten um ${pctText(change * 100)} ${change >= 0 ? "verbessert" : "verschlechtert"}. Wer die Entlastung verweigert, zeigt dem Vorstand die gelbe Karte.`,
      othersYes: change < -0.15 ? 0.55 + r() * 0.1 : 0.85 + r() * 0.1,
      presence: 0.55 + r() * 0.15,
    },
  ];
  if (st.seatAsk)
    items.push({ id: "wahl", kind: "wahl", title: "Wahl zum Aufsichtsrat", text: "Dein Kandidat (du selbst) gegen den Vorschlag der Verwaltung.", othersYes: 0.28 + r() * 0.12, presence: 0.55 + r() * 0.15 });
  (state.market.hv ??= {})[d.id] = { listedId: d.id, month: month + 1, items, votes: {} };
  ctx.lesson("hauptversammlung");
  ctx.mail({
    kind: "news",
    from: `${d.name}, Investor Relations`,
    subject: `Einladung zur Hauptversammlung der ${d.name}`,
    body: `Die ordentliche Hauptversammlung findet im nächsten Monat statt. Tagesordnung: ${items.map((i) => i.title).join(", ")}. Abstimmen kannst du per Briefwahl auf der Seite der Aktie.`,
    listedId: d.id,
  });
}

function payDividend(ctx: Ctx, d: ListedDef, st: ListedStake, notes: string[], income: IncomeLines): void {
  const state = ctx.state;
  const y = Math.max(0, d.yield + (state.market.yieldAdj?.[d.id] ?? 0));
  const gross = Math.round(st.shares * listedPrice(state.market, d.id) * y);
  if (gross <= 0) return;
  if (st.owner === "p") {
    const tax = withhold(state, "dividend", gross);
    state.cash += gross - tax;
    income.dividends = (income.dividends ?? 0) + gross - tax;
    notes.push(`${d.name}: Dividende ${eur(gross)}, nach Abgeltungsteuer ${eur(gross - tax)}.`);
    return;
  }
  const h = holdingsOf(state).find((x) => x.id === st.owner);
  if (!h) return;
  // § 8b Abs. 4 KStG: dividends from stakes below 10 % are fully taxable in a corporation.
  const small = stakePct(st, d) < 10;
  const tax = book(state, h.id, "hdiv", gross, small ? 1 : TAX.taxable8b);
  h.cash += gross;
  h.profit = Math.round(h.profit + gross - tax);
  notes.push(`${d.name}: Dividende ${eur(gross)} an die ${h.name}${small ? " (unter 10 %: voll steuerpflichtig)" : " (zu 95 % steuerfrei)"}.`);
}

function settleHv(ctx: Ctx, d: ListedDef, hv: HvMeeting, notes: string[], income: IncomeLines): void {
  const state = ctx.state;
  const m = state.market;
  const st = m.stakes?.[d.id];
  const pct = stakePct(st, d);
  const results: string[] = [];
  for (const item of hv.items) {
    const t = hvTally(pct, hv.votes[item.id], item.presence, item.othersYes);
    const text = `${item.title}: ${t.passed ? "angenommen" : "abgelehnt"} mit ${pctText(Math.round(t.yes * 1000) / 10)} Ja`;
    results.push(text);
    const price = listedPrice(m, d.id);
    if (item.kind === "dividende" && t.passed && item.proposal !== "hold") {
      m.yieldAdj = { ...(m.yieldAdj ?? {}), [d.id]: Math.round(((m.yieldAdj?.[d.id] ?? 0) + (item.proposal === "up" ? 0.01 : -0.01)) * 1000) / 1000 };
    }
    if (item.kind === "strategie") {
      const move = t.passed ? (item.good ? 0.06 : -0.06) : item.good ? -0.03 : 0.03;
      setPrice(m, d.id, price * (1 + move));
      if (t.passed) wirkeAufBuch(m, d, { trend: item.good ? 0.012 : -0.014 });
    }
    if (item.kind === "entlastung" && !t.passed) {
      const hist = listedHistory(m, d.id).slice(-12);
      const fell = hist.length > 1 && hist[hist.length - 1]! < hist[0]!;
      setPrice(m, d.id, price * (fell ? 1.04 : 0.96));
      results.push(fell ? "Der Vorstand tritt zurück; die Börse begrüßt den Neuanfang" : "Der Vorstand tritt zurück; die Börse ist verunsichert");
    }
    if (item.kind === "wahl" && st) {
      st.seatAsk = false;
      if (t.passed) {
        st.seat = true;
        ctx.reputation(1);
      }
    }
  }
  if (st) payDividend(ctx, d, st, notes, income);
  delete m.hv![d.id];
  state.news.unshift({ month: state.month, title: `Hauptversammlung der ${d.name}`, text: `${results.join(". ")}.`, startupIds: [] });
  if (state.news.length > 24) state.news.length = 24;
  ctx.mail({ kind: "news", from: `${d.name}, Investor Relations`, subject: `Ergebnisse der Hauptversammlung ${d.name}`, body: `${results.join(". ")}.${pct > 0 ? ` Deine ${pctText(pct)} ${Object.keys(hv.votes).length > 0 ? "haben mitgestimmt" : "waren nicht vertreten"}.` : ""}` });
}

function settleTender(ctx: Ctx, notes: string[]): void {
  const state = ctx.state;
  const m = state.market;
  const o = m.tender!;
  const d = listedOf(o.listedId, m);
  const st = m.stakes?.[o.listedId];
  delete m.tender;
  if (!d || !st) return;
  const before = stakePct(st, d);
  if (before >= 95) return;
  const price = listedPrice(m, d.id);
  // After a bidding war the price already sits at the offer: what counts is the premium on the price before.
  const premium = o.price / Math.max(0.01, o.gegen ? o.minPrice : price) - 1;
  const anchor = ankerVon(m, d.id);
  const anchorShares = anchor ? Math.round((d.shares * anchor.pct) / 100) : 0;
  const free = Math.max(0, d.shares - st.shares - anchorShares);
  const tendered = Math.floor(free * acceptance(Math.max(0, premium), m.regime)) + (anchor && premium >= 0.25 ? Math.floor(anchorShares * 0.8) : 0);
  const cost = Math.round(tendered * o.price);
  const own = Math.min(Math.round(cost * (1 - STAKE.bankShare)), Math.max(0, ownerCash(state, st.owner)));
  const loan = cost - own;
  addCash(state, st.owner, -own);
  st.shares += tendered;
  st.cost += cost;
  if (loan > 0) st.loan = { balance: (st.loan?.balance ?? 0) + loan, rate: STAKE.bankRate };
  st.paid = [...(st.paid ?? []), { month: state.month, price: o.price }];
  if (tendered > 0) setPrice(m, d.id, Math.max(price, o.price * 0.98));
  const after = stakePct(st, d);
  report(ctx, d, st, before, after);
  const line = `${d.name}: Dein Angebot zu ${price2(o.price)} haben Aktionäre mit ${tendered.toLocaleString("de-DE")} Aktien angenommen (${mio(cost)}, davon Bank ${mio(loan)}). Du hältst jetzt ${pctText(after)}.`;
  notes.push(line);
  ctx.mail({
    kind: "news",
    from: "Assistenz",
    subject: `${d.name}: Ergebnis des Übernahmeangebots`,
    body: `${line}${anchor && premium < 0.25 ? ` ${anchor.name} hat nicht verkauft: Für weniger als 25 % Aufschlag gibt die Familie nichts her.` : ""}${after >= 50 ? " Mit der Mehrheit bestimmst du den Aufsichtsrat und damit den Vorstand." : " Für die Mehrheit fehlt noch etwas; weitere Käufe über die Börse sind jetzt ohne neues Pflichtangebot möglich."}`,
  });
  if (after >= 50) {
    st.seat = true;
    ctx.reputation(2);
  }
}

/** Month end, before the prices move: meetings, offers, fees, interest; afterwards the next invitations. */
export function stakesMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const state = ctx.state;
  const m = state.market;
  if (!m.stakes && !m.hv && !m.tender) return;
  if (m.tender && m.tender.month <= month && !gegengebot(ctx, month, notes)) settleTender(ctx, notes);
  for (const hv of Object.values(m.hv ?? {})) {
    const d = listedOf(hv.listedId, m);
    if (d && hv.month <= month) settleHv(ctx, d, hv, notes, income);
  }
  for (const [id, st] of Object.entries(m.stakes ?? {})) {
    const d = listedOf(id, state.market);
    if (!d) continue;
    if (st.seat) {
      state.cash += STAKE.seatFee;
      income.boardFees += STAKE.seatFee;
    }
    if (st.loan && st.loan.balance > 0) {
      const interest = Math.round((st.loan.balance * st.loan.rate) / 12);
      addCash(state, st.owner, -interest);
      if (st.owner === "p") income.loans = (income.loans ?? 0) - interest;
    }
    // What the board promised you shows in the business, quarter by quarter.
    if (st.push && st.push.until >= month && month % 3 === 0) wirkeAufBuch(m, d, st.push.topic === "kosten" ? { marge: 1.015 } : st.push.topic === "strategie" ? { trend: 0.005 } : {});
    if (calIndex(month + 1) === d.hvMonth && stakePct(st, d) >= 1 && !m.hv?.[id]) planHv(ctx, d, st, month);
  }
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface StakeCard {
  /** Months until shares from your IPO may be sold. */
  gesperrt: number;
  /** You brought this company to the exchange. */
  eigen: boolean;
  id: string;
  name: string;
  sector: string;
  note: string;
  price: number;
  history: number[];
  cap: number;
  yield: number;
  shares: number;
  pct: number;
  value: number;
  cost: number;
  owner: string;
  ownerName: string;
  watched: boolean;
  reported: number;
  seat: boolean;
  seatAsk: boolean;
  loan: number;
  volumeLeft: number;
  maxBelow: number;
  canTalk: string | null;
  canSeat: string | null;
  canTender: string | null;
  minOffer: number;
  hv?: HvMeeting & { tally: Record<string, { yes: number; passed: boolean }> };
  push?: ListedStake["push"];
  anchor?: { name: string; pct: number };
  hvMonth: number;
}

export function stakeCards(state: GameState): StakeCard[] {
  const m = state.market;
  const holdings = holdingsOf(state);
  return alleFirmen(m).map((d) => {
    const st = m.stakes?.[d.id];
    const pct = stakePct(st, d);
    const price = listedPrice(m, d.id);
    const hv = m.hv?.[d.id];
    const talkWait = st?.talked !== undefined ? STAKE.talkEvery - (state.month - st.talked) : 0;
    return {
      id: d.id,
      name: d.name,
      sector: d.sector,
      note: d.note,
      price,
      history: listedHistory(m, d.id),
      cap: d.shares * price,
      yield: d.yield + (m.yieldAdj?.[d.id] ?? 0),
      shares: st?.shares ?? 0,
      pct,
      value: (st?.shares ?? 0) * price,
      cost: st?.cost ?? 0,
      owner: st?.owner ?? "p",
      ownerName: !st || st.owner === "p" ? "Privatdepot" : (holdings.find((h) => h.id === st.owner)?.name ?? "Holding"),
      watched: (m.watch ?? []).includes(d.id),
      reported: st?.reported ?? 0,
      seat: Boolean(st?.seat),
      seatAsk: Boolean(st?.seatAsk),
      loan: st?.loan?.balance ?? 0,
      volumeLeft: volumeLeft(d, st, state.month),
      maxBelow: maxBelowControl(state, d.id),
      canTalk: pct < STAKE.talkPct ? `ab ${STAKE.talkPct} %` : talkWait > 0 ? `wieder in ${talkWait} Monat${talkWait > 1 ? "en" : ""}` : null,
      canSeat: pct < STAKE.seatPct ? `ab ${STAKE.seatPct} %` : st?.seat ? "du sitzt im Aufsichtsrat" : st?.seatAsk ? "steht zur Wahl" : null,
      canTender: m.tender ? (m.tender.listedId === d.id ? "Angebot läuft" : "ein anderes Angebot läuft") : pct < STAKE.tenderPct ? `ab ${STAKE.tenderPct} %` : pct >= 95 ? "gehört dir" : null,
      minOffer: minOfferPrice(m, d.id, state.month),
      ...(hv && hv.month === state.month ? { hv: { ...hv, tally: Object.fromEntries(hv.items.map((i) => [i.id, hvTally(pct, hv.votes[i.id], i.presence, i.othersYes)])) } } : {}),
      ...(st?.push && st.push.until >= state.month ? { push: st.push } : {}),
      ...(ankerVon(m, d.id) ? { anchor: ankerVon(m, d.id)! } : {}),
      gesperrt: st && gesperrt(st, state.month) ? st.lock! - state.month : 0,
      eigen: Boolean(d.startupId),
      hvMonth: d.hvMonth,
    };
  });
}
