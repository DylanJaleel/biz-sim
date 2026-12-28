import { HAUS } from "@/lib/haus";
import { EXIT_MIN_VALUE, monthLabel } from "./config";
import { controlPct } from "./captable";
import { clubRead } from "./consortium";
import { annualEbitda } from "./ebitda";
import { monthsPlayed, yearOf } from "./league";
import { mnaRandom } from "./lbo";
import { PLATFORM_SALE, PLATFORM_SALE_DAYS } from "./mna-config";
import { between, eur, mio, pickOf, roundTo, type Ctx } from "./mna-core";
import { sentimentOf } from "./market";
import type { ExitOffer, GameState, ProcessKind, Startup } from "./types";
import { companyValue, saleValue } from "./venture";

// Große Deals: die Rangliste der Investoren (alles, was du selbst kaufst und
// verkaufst), Käufer mit einem Grund und einem Gedächtnis und das eigene
// Bieterverfahren für jede Firma.

// ---------------------------------------------------------------------------
// Rangliste der Investoren
// ---------------------------------------------------------------------------

export type DealKind = "kauf" | "zukauf" | "konsortium" | "beteiligung" | "verkauf";
export interface InvestorDeal {
  month: number;
  name: string;
  kind: DealKind;
  /** Enterprise value, euros. */
  volume: number;
}

export const DEAL_KIND: Record<DealKind, string> = { kauf: "Übernahme", zukauf: "Zukauf", konsortium: "Konsortium", beteiligung: "Beteiligung", verkauf: "Verkauf" };

/** Everything you bought or sold yourself, read from the companies: old saves have their history from the first day. */
export function investorDeals(state: GameState): InvestorDeal[] {
  const out: InvestorDeal[] = [];
  for (const s of state.startups) {
    if (s.corporate || s.status === "offered" || s.status === "declined") continue;
    // A merged company keeps its own entry: its price is not counted a second time in the larger one.
    if (s.lbo) out.push({ month: s.lbo.acquired, name: s.name, kind: "kauf", volume: s.lbo.entryEv - (s.fusionen ?? []).reduce((sum, f) => sum + f.ev, 0) });
    else if ((s.playerCost ?? 0) > 0) out.push({ month: s.joined, name: s.name, kind: "beteiligung", volume: s.playerCost! });
    for (const a of s.platform?.addons ?? []) out.push({ month: a.month, name: `${a.name} für ${s.name}`, kind: "zukauf", volume: a.ev });
    for (const t of s.teile ?? []) out.push({ month: t.month, name: s.name, kind: "verkauf", volume: t.erloes });
    for (const k of s.kaeufe ?? []) out.push({ month: k.month, name: `${k.name} für ${s.name}`, kind: "zukauf", volume: k.ev });
  }
  for (const d of clubRead(state).deals) {
    if (!d.since || !d.price) continue;
    // The lead gets the whole deal, a co-investor his share.
    const part = d.role === "lead" ? 1 : ((d.share ?? 0) + (d.fundShare ?? 0)) / 100;
    out.push({ month: d.since, name: d.name, kind: "konsortium", volume: d.price * part });
  }
  for (const e of state.exits) {
    if (e.status !== "accepted") continue;
    const s = state.startups.find((x) => x.id === e.startupId);
    out.push({ month: e.month, name: s?.name ?? "Verkauf", kind: "verkauf", volume: e.ev ?? e.price });
  }
  return out.filter((d) => d.volume > 0).sort((a, b) => b.month - a.month || b.volume - a.volume);
}

/** Volume in million euros a year. The ladder starts small, so there is always a next place. */
const HOUSES: { id: string; name: string; city: string; volume: number; count: number }[] = [
  { id: "nordwall", name: "Nordwall Equity Partners", city: "London", volume: 5200, count: 14 },
  { id: "castell", name: "Castell Kapital", city: "München", volume: 2900, count: 11 },
  { id: "hohenried", name: "Hohenried Beteiligungen", city: "Zürich", volume: 1600, count: 9 },
  { id: "alpenblick", name: "Alpenblick Private Equity", city: "München", volume: 900, count: 8 },
  { id: "brueckner", name: "Brückner Holding", city: "Stuttgart", volume: 520, count: 7 },
  { id: "hanse", name: "Hanse Capital Partners", city: "Hamburg", volume: 300, count: 6 },
  { id: "rheintal", name: "Rheintal Capital", city: "Köln", volume: 170, count: 6 },
  { id: "nordkap", name: "Nordkap Buyout Fonds", city: "Kiel", volume: 95, count: 5 },
  { id: "elbgrund", name: "Elbgrund Invest", city: "Dresden", volume: 48, count: 4 },
  { id: "isarkreis", name: "Isarkreis Beteiligungen", city: "Rosenheim", volume: 22, count: 3 },
  { id: "kontor", name: "Kontor Zwölf", city: "Bremen", volume: 8, count: 3 },
];

export interface InvestorRow {
  id: string;
  name: string;
  city: string;
  me: boolean;
  volume: number;
  count: number;
  rank: number;
}

export function investorTable(state: GameState, year: number): InvestorRow[] {
  const share = monthsPlayed(state.month, year) / 12;
  const mine = investorDeals(state).filter((d) => yearOf(d.month) === year);
  return [
    ...HOUSES.map((h) => {
      const r = mnaRandom(state, `investoren|${year}|${h.id}`);
      const grow = Math.pow(1.04, year - 1);
      return { id: h.id, name: h.name, city: h.city, me: false, volume: Math.round(h.volume * grow * between(r, 0.8, 1.25) * share * 10) / 10, count: Math.round(h.count * between(r, 0.8, 1.25) * share) };
    }),
    { id: "you", name: HAUS, city: "dein Büro", me: true, volume: Math.round(mine.reduce((a, d) => a + d.volume, 0) / 100_000) / 10, count: mine.length },
  ]
    .sort((a, b) => b.volume - a.volume || Number(b.me) - Number(a.me))
    .map((x, i) => ({ ...x, rank: i + 1 }));
}

/** Your place in a year, or null while you have not done a deal in it. */
export function investorRank(state: GameState, year: number): number | null {
  const me = investorTable(state, year).find((x) => x.me)!;
  return me.count > 0 ? me.rank : null;
}

/** What last year's place brings: chance a month that a house offers you a large company directly. */
export const RANK_BONUS = [
  { rank: 3, chance: 0.16 },
  { rank: 6, chance: 0.1 },
  { rank: 9, chance: 0.05 },
] as const;

export function directOfferChance(state: GameState): number {
  const place = investorRank(state, yearOf(state.month) - 1);
  return place === null ? 0 : (RANK_BONUS.find((b) => place <= b.rank)?.chance ?? 0);
}

/** January: last year's table is in the paper. */
export function investorMonth(ctx: Ctx): void {
  const { state } = ctx;
  if (monthsPlayed(state.month, yearOf(state.month)) !== 0) return;
  const year = yearOf(state.month) - 1;
  const place = investorRank(state, year);
  if (place === null) return;
  const table = investorTable(state, year);
  const me = table[place - 1]!;
  const above = table[place - 2];
  const chance = directOfferChance(state);
  ctx.mail({
    kind: "news",
    from: "Wirtschaftsblatt",
    subject: `Rangliste der Investoren, Jahr ${year}: Platz ${place}`,
    body: `Mit ${me.count} ${me.count === 1 ? "Deal" : "Deals"} und ${mio(me.volume * 1_000_000)} Volumen stehst du auf Platz ${place} von ${table.length}.${above ? ` Vor dir liegt ${above.name} mit ${mio(above.volume * 1_000_000)}.` : " Niemand hat mehr bewegt als du."}${chance > 0 ? " Ab diesem Platz rufen Verkäufer großer Firmen auch direkt bei dir an." : ""}`,
  });
}

// ---------------------------------------------------------------------------
// Käufer: warum sie kommen und ob sie schon einmal da waren
// ---------------------------------------------------------------------------

const pct = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Reasons that are true for this company today, the strongest first. */
export function buyerReasons(s: Startup): string[] {
  const m = s.metrics;
  const out: string[] = [];
  if (m.growth >= 0.02) out.push(`Ihr wachst ${pct(m.growth)} im Monat. So schnell bauen wir das selbst nicht auf.`);
  const margin = annualEbitda(m) / Math.max(1, m.revenue * 12);
  if (margin >= 0.12) out.push(`Von jedem Euro Umsatz bleiben euch ${Math.round(margin * 100)} Cent. Das schaffen in der Branche wenige.`);
  if (m.axes.product >= 60) out.push("Euer Produkt ist besser als unseres. Kaufen ist billiger als aufholen.");
  if (m.axes.management >= 60) out.push("Euer Führungsteam funktioniert. Genau das fehlt uns in diesem Geschäft.");
  if (m.topCustomer >= 0.3) out.push(`Mit ${s.names.customer} habt ihr einen Kunden, an den wir seit Jahren nicht herankommen.`);
  if ((s.platform?.addons.length ?? 0) > 0) out.push(`Die Gruppe hat schon ${s.platform!.addons.length} Zukäufe verdaut. Den Aufwand müssten wir selbst treiben.`);
  if (m.topCustomer < 0.15) out.push("Kein Kunde ist so groß, dass sein Weggang wehtut. Dafür zahlen wir gern etwas mehr.");
  out.push(`Wir haben in ${s.names.city} noch keinen Standort, und ihr sitzt schon dort.`);
  out.push(`${s.names.competitor} macht uns Druck. Mit euch wären wir wieder vorn.`);
  return out;
}

/** The buyer of an earlier offer that you turned down 6 to 24 months ago. */
export function formerBuyer(state: GameState, s: Startup): ExitOffer | undefined {
  return state.exits.findLast((e) => e.startupId === s.id && !e.ipo && (e.status === "rejected" || e.status === "withdrawn") && state.month - e.month >= 6 && state.month - e.month <= 24);
}

/** Gives an offer its story; a returning buyer has to beat the price from back then. */
export function withReason(state: GameState, s: Startup, offer: ExitOffer): ExitOffer {
  const r = mnaRandom(state, `kaufgrund|${s.id}|${state.month}`);
  const old = formerBuyer(state, s);
  if (old && r() < 0.5) {
    const price = roundTo(Math.max(offer.price, old.price * between(r, 1.03, 1.15)), 10_000);
    // Only a company that is still worth the higher price brings the buyer back.
    if (price <= saleValue(s) * 1.35) {
      return {
        ...offer,
        buyer: old.buyer,
        price,
        reason: `Im ${monthLabel(old.month)} kam es bei ${mio(old.price)} nicht zum Verkauf. Wir haben euch weiter beobachtet und legen noch einmal ${mio(price - old.price)} drauf.`,
      };
    }
  }
  return { ...offer, reason: pickOf(r, buyerReasons(s).slice(0, 3)) };
}

// ---------------------------------------------------------------------------
// Eigenes Bieterverfahren für jede Firma
// ---------------------------------------------------------------------------

const FUNDS = ["Alpenblick Private Equity", "Hanse Capital Partners", "Nordkap Buyout Fonds", "Rheintal Capital", "Castell Kapital", "Hohenried Beteiligungen"];
const CREDIT = { boom: 1.05, normal: 1, weak: 0.92, crash: 0.8 } as const;
export const SALE_TRUST = 55;

export function saleFee(s: Startup): number {
  return roundTo(Math.min(400_000, Math.max(15_000, saleValue(s) * 0.004)), 1000);
}

/** Why you cannot put this company up for sale now, or null. */
export function saleBlocker(state: GameState, s: Startup): string | null {
  if (s.status !== "active" || s.corporate) return "Diese Firma kannst du nicht verkaufen.";
  if (s.platform && s.lbo) return "Eine Gruppe verkaufst du auf ihrer eigenen Seite.";
  if (s.verkauf) return "Der Verkauf läuft schon.";
  if (s.notiert) return "Die Firma ist an der Börse. Deine Aktien verkaufst du dort in Teilen.";
  if (s.gang) return "Die Firma bereitet gerade den Börsengang vor.";
  if (state.exits.some((e) => e.startupId === s.id && (e.status === "open" || e.status === "negotiating"))) return "Es liegt schon ein Kaufangebot vor.";
  if (s.flags.includes("round_open") || s.venture?.prep) return "Erst die Finanzierungsrunde abschließen, dann verkaufen.";
  if (state.month - s.joined < 6) return "Käufer wollen mindestens sechs Monate unter deiner Beteiligung sehen.";
  if (saleValue(s) < EXIT_MIN_VALUE) return `Berater nehmen den Auftrag ab ${mio(EXIT_MIN_VALUE)} Firmenwert an.`;
  if (controlPct(s) <= 50 && s.metrics.trust < SALE_TRUST) return `Ohne Mehrheit muss die Gründung mitziehen: Vertrauen ${Math.round(s.metrics.trust)} von nötigen ${SALE_TRUST}.`;
  return null;
}

export function playSale(ctx: Ctx, s: Startup, move: "start" | "stop", process: ProcessKind = "auction", buyers: "strategic" | "financial" = "strategic"): void {
  const { state } = ctx;
  if (move === "stop") {
    if (!s.verkauf) ctx.fail("Es läuft kein Verkauf.");
    ctx.replace({ ...s, verkauf: undefined, metrics: { ...s.metrics, trust: Math.max(0, s.metrics.trust - 3) } });
    return;
  }
  const why = saleBlocker(state, s);
  if (why) ctx.fail(why);
  const fee = saleFee(s);
  if (state.cash < fee) ctx.fail(`Die Verkaufsberater kosten ${eur(fee)}.`);
  ctx.spend("platform", `Verkaufsprozess ${s.name}`, PLATFORM_SALE_DAYS[process]);
  state.cash -= fee;
  // Word gets around: people wonder who will own them next year.
  const m = s.metrics;
  ctx.replace({
    ...s,
    verkauf: { process, buyers, started: state.month, due: state.month + PLATFORM_SALE[process].months - 1 },
    metrics: { ...m, morale: Math.max(0, m.morale - 3) },
  });
  ctx.lesson("bieterverfahren");
}

/** Bids arrive: every bidder with a price and a reason, the best one goes to the shareholders. */
export function saleMonth(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const s of state.startups.filter((x) => x.verkauf)) {
    const sale = s.verkauf!;
    if (s.status !== "active") {
      ctx.replace({ ...s, verkauf: undefined });
      continue;
    }
    if (sale.due >= state.month) continue;
    const r = mnaRandom(state, `verkauf|${s.id}|${sale.started}`);
    const mood = sentimentOf(state.market.regime);
    const value = saleValue(s);
    const n = sale.process === "exclusive" ? 1 : 2 + Number(s.metrics.growth >= 0.02) + Number(mood > 0);
    const names = sale.buyers === "strategic" ? [gross(s.names.acquirer), s.names.competitor, `${s.names.city}er Industrieholding`, "Brückner Holding"] : [...FUNDS].sort((a, b) => mnaRandom(state, `${s.id}|${a}`)() - mnaRandom(state, `${s.id}|${b}`)());
    const reasons = buyerReasons(s);
    const spread = 0.4 + Math.min(0.05, Math.max(0, s.metrics.growth)) * 5;
    const factor = sale.buyers === "strategic" ? 1.04 : CREDIT[state.market.regime];
    const bids = [...new Set(names)]
      .slice(0, n)
      .map((name, i) => ({ name, price: roundTo(value * (0.82 + r() * spread + mood * 0.1) * factor, 10_000), reason: reasons[i % reasons.length]! }))
      .sort((a, b) => b.price - a.price);
    const best = bids[0]!;
    const offer: ExitOffer = { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: best.name, price: best.price, status: "open", reason: best.reason, ...(bids.length > 1 ? { bids } : {}) };
    state.exits.push(offer);
    ctx.replace({ ...s, verkauf: undefined });
    notes.push(`${s.name}: ${bids.length === 1 ? "Ein Angebot liegt" : `${bids.length} Gebote liegen`} vor, das beste über ${mio(best.price)}.`);
    ctx.mail({
      kind: "exit",
      from: "Dein Verkaufsberater",
      subject: `${s.name}: ${bids.length === 1 ? "Angebot" : `${bids.length} Gebote`}, bestes ${mio(best.price)}`,
      body: `${bids.map((b) => `${b.name}: ${mio(b.price)}. „${b.reason}“`).join(" ")} Heute ist die Firma etwa ${mio(companyValue(s))} wert. Die Gesellschafterversammlung entscheidet bis Monatsende.`,
      startupId: s.id,
      exitId: offer.id,
    });
  }
}
