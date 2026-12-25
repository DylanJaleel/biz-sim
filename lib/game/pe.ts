import { hoechstpreis } from "./angebot";
import { wertJeAktie } from "./boerse";
import { controlPct } from "./captable";
import { annualEbitda, valueEbitda } from "./ebitda";
import { saleBlocker, playSale } from "./grossdeals";
import { annuityOf, bankRate, solveEbitda, syncDebt, targetDeal } from "./lbo";
import { LISTED, listedOf, listedPrice, marketCap } from "./market";
import { BANK_MAX_LEVERAGE, BANK_YEARS } from "./mna-config";
import { mnaRandom } from "./lbo";
import { between, eur, mio, roundTo, type Ctx } from "./mna-core";
import { GESTRICHEN, HAEUSER, PARTNER_FRAGEN, PE_FIRMEN, SPARTEN, TRENNUNG, type HausDef, type PeWahl, type PeWirkung } from "./pe-texte";
import { bekannter } from "./ruhm";
import { bezahleFrueh, kasseVon, zahleAus } from "./scout";
import { ankerVon, stakePct } from "./stakes";
import { holdingOf, holdingsOf, settleDividend } from "./tax";
import { verkaufeTeil } from "./teilverkauf";
import { applyDelta } from "./sim";
import type { Finding, GameState, Metrics, Startup } from "./types";
import { companyValue } from "./venture";

// Private Equity: elf Fonds kaufen Firmen, behalten sie ein paar Jahre und müssen dann verkaufen, oft an
// dich. Du kaufst mit ihnen zusammen, nimmst ganze Aktiengesellschaften von der Börse, löst Sparten aus
// Konzernen und verkaufst einem Fonds ein Stück deiner Firma. Wer Miteigentümer ist, redet mit.

export const PE = {
  ab: 15_000_000,
  /** So viele Firmen der Fonds liegen höchstens gleichzeitig bei dir auf dem Tisch. */
  tisch: 2,
  /** Höchstens das Doppelte deines Vermögens: mehr traut dir kein Fonds zu. */
  hebel: 2,
  frist: 2,
  firmen: 3,
  mit: { ab: 15_000_000, pct: [25, 40] as const },
  mehrheit: 51,
  minderheit: { ab: 30_000_000, pct: 30, reich: 40_000_000, abstand: [11, 18] as [number, number] },
  partner: { fragen: [11, 16] as [number, number], jahre: 5 },
  sparte: { ab: 50_000_000, abstand: [9, 14] as [number, number], rabatt: 0.8, dienste: 0.018, schritte: [2, 3, 3] },
  boerse: { allein: 50, mit: 10, partner: 49, aufschlag: [0.25, 0.4, 0.6] as const, pause: 12, tage: 3 },
  offen: 3,
} as const;

export interface PeFirma {
  id: string;
  name: string;
  sector: string;
  ev: number;
  /** Wachstum im Jahr. */
  wachstum: number;
  gekauft: number;
  /** Ab diesem Monat muss der Fonds verkaufen. */
  muss: number;
  /** Liegt gerade als Angebot bei dir (Kennung der Firma im Spiel). */
  deal?: string;
  /** Nach einem abgelehnten Angebot eine Weile nicht wieder. */
  pause?: number;
  /** Gehörte früher dir. */
  ehemals?: boolean;
}
export interface PeHaus {
  id: string;
  nah: number;
  firmen: PeFirma[];
}
export interface PePartner {
  firma: string;
  haus: string;
  seit: number;
  bis: number;
  naechste: number;
  war: string[];
}
export type PeFrage = { id: string; bis: number; firma: string } & (
  | { art: "minderheit"; haus: string; pct: number; wert: number; mehr?: boolean }
  | { art: "partner"; haus: string; frage: string }
  | { art: "ausstieg"; haus: string }
  | { art: "trennung"; schritt: number }
);
export interface PeState {
  haeuser: PeHaus[];
  partner: PePartner[];
  fragen: PeFrage[];
  /** Gekaufte Sparten, die noch am Konzern hängen. */
  sparten: { firma: string; sparte: string; schritt: number; naechste: number }[];
  warSparten: string[];
  naechsteSparte: number;
  naechsteMinderheit: number;
  /** Ein laufendes Angebot an alle Aktionäre, um eine Firma von der Börse zu nehmen. */
  boerse?: { listedId: string; von: string; haus?: string; plan: BoersenPlan; bis: number };
  boersePause?: Record<string, number>;
  log: { month: number; text: string }[];
  n: number;
}
export type PeAction =
  | { type: "pe"; move: "anfragen"; haus: string; firma: string }
  | { type: "pe"; move: "treffen"; haus: string }
  | { type: "pe"; move: "gestrichen"; firma: string }
  | { type: "pe"; move: "mit"; firma: string; haus: string | null; pct?: number }
  | { type: "pe"; move: "antwort"; frage: string; wahl: 0 | 1 | 2 }
  | { type: "pe"; move: "boerse"; listedId: string; haus?: string; aufschlag: 0 | 1 | 2 };

export const hausDef = (id: string): HausDef => HAEUSER.find((h) => h.id === id) ?? HAEUSER[0]!;
const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const pick = <T,>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length) % l.length]!;
const spanne = (r: () => number, [a, b]: readonly [number, number]) => a + Math.floor(r() * (b - a + 1));
export const holderId = (haus: string) => `pe-${haus}`;
const hausVonHolder = (id: string) => (id.startsWith("pe-") ? id.slice(3) : null);
export const peHolder = (s: Pick<Startup, "capTable">) => s.capTable.find((h) => hausVonHolder(h.id) !== null && h.pct > 0);
const eigner = (state: GameState, s: Startup) => holdingOf(state, s.id)?.id ?? "p";
const eignerName = (state: GameState, von: string) => holdingsOf(state).find((h) => h.id === von)?.name ?? "deinem Privatkonto";
const firmaVon = (state: GameState, id: string) => state.startups.find((s) => s.id === id && s.status === "active");

function neueFirma(r: () => number, h: HausDef, month: number, taken: Set<string>, id: string, alt = false): PeFirma {
  let sector = pick(r, Object.keys(PE_FIRMEN));
  let frei = PE_FIRMEN[sector]!.filter((n) => !taken.has(n));
  for (let i = 0; i < 12 && frei.length === 0; i++) {
    sector = pick(r, Object.keys(PE_FIRMEN));
    frei = PE_FIRMEN[sector]!.filter((n) => !taken.has(n));
  }
  const name = frei.length > 0 ? pick(r, frei) : `${pick(r, PE_FIRMEN[sector]!)} Süd`;
  taken.add(name);
  const haelt = spanne(r, [h.haelt[0] * 12, h.haelt[1] * 12]);
  // Zu Beginn sind die Fonds mitten im Geschäft: Manche Firma muss bald weg, manche ist ganz frisch.
  const schon = alt ? Math.floor(r() * (haelt - 4)) : 0;
  return { id, name, sector, ev: roundTo(between(r, h.groesse[0], h.groesse[1]) * 1e6, 100_000), wachstum: Math.round((0.03 + r() * 0.11) * 1000) / 1000, gekauft: month - schon, muss: month - schon + haelt };
}

export function peRead(state: GameState): PeState {
  if (state.pe) return state.pe;
  const r = mnaRandom(state, "pe-start");
  const taken = new Set(state.startups.map((s) => s.name));
  let n = 0;
  return {
    haeuser: HAEUSER.map((h) => ({ id: h.id, nah: 0, firmen: Array.from({ length: PE.firmen }, () => neueFirma(r, h, state.month, taken, `pf${++n}`, true)) })),
    partner: [],
    fragen: [],
    sparten: [],
    warSparten: [],
    naechsteSparte: state.month + 2 + Math.floor(r() * 5),
    naechsteMinderheit: state.month + 3 + Math.floor(r() * 8),
    log: [],
    n,
  };
}
const kopie = (state: GameState): PeState => (state.pe = structuredClone(peRead(state)));
const nahe = (z: PeState, haus: string, d: number) => {
  const h = z.haeuser.find((x) => x.id === haus);
  if (h) h.nah = klemm(h.nah + d, -50, 50);
};
const melde = (state: GameState, z: PeState, text: string) => void (z.log = [{ month: state.month, text }, ...z.log].slice(0, 12));
const aufTisch = (state: GameState) => state.startups.filter((s) => s.status === "offered" && s.offer?.source === "fonds").length;

// ---------------------------------------------------------------------------
// Firmen der Fonds und Sparten der Konzerne kommen als normale Übernahme auf den Tisch
// ---------------------------------------------------------------------------

/** Was der Fonds aufruft, verglichen mit dem fairen Wert: Zeitdruck macht billiger, Vertrauen auch. */
export function preisFaktor(state: GameState, f: Pick<PeFirma, "muss">, nah: number): number {
  const druck = klemm((state.month - f.muss + 6) / 12, 0, 1);
  return klemm(1.14 - druck * 0.2 - nah * 0.0014, 0.86, 1.22);
}

/** Es verkauft ein Eigentümer, kein Inhaber: Die Leitung ist angestellt. */
function mitPreis(s: Startup, ev: number): void {
  s.board = s.board.map((b) => (b.seat === "ceo" ? { ...b, title: "Geschäftsführung" } : b));
  const o = s.offer!;
  const f = ev / o.ev!;
  s.offer = { ...o, ev, multiple: Math.round(o.multiple! * f * 10) / 10, ticket: roundTo((ev * o.stake) / 100, 1000) };
}

function gestrichenes(r: () => number, m: Metrics): Finding {
  const anteil = 0.03 + r() * 0.04;
  // Der Preis folgt dem Gewinn: Fehlt Umsatz, fehlt die ganze Rohmarge darauf.
  const vomGewinn = (anteil * m.grossMargin * m.revenue * 12) / Math.max(1, annualEbitda(m));
  return { kind: "market", module: "commercial", title: "An der falschen Stelle gespart", text: `${pick(r, GESTRICHEN)}. Das kostet etwa ${Math.round(anteil * 100)} % vom Umsatz.`, priceCut: Math.round(klemm(vomGewinn, 0.04, 0.3) * 1000) / 1000, revenuePct: -anteil };
}

function bringe(ctx: Ctx, z: PeState, haus: PeHaus, f: PeFirma, selbst: boolean): Startup {
  const { state } = ctx;
  const h = hausDef(haus.id);
  const r = mnaRandom(state, `pe-deal|${f.id}|${state.month}`);
  const jahre = Math.max(1, Math.round((state.month - f.gekauft) / 12));
  const s = targetDeal(ctx, r, { ev: f.ev, source: "fonds", name: f.name, sector: f.sector, from: h.kopf, allein: true });
  mitPreis(s, roundTo(f.ev * preisFaktor(state, f, haus.nah), 10_000));
  s.offer!.expires = state.month + PE.frist;
  s.offer!.haus = h.id;
  delete s.offer!.rush;
  s.findings = (s.findings ?? []).filter((x) => x.kind !== "fraud" && x.kind !== "market");
  if (r() < h.haerte) s.findings.push(gestrichenes(r, s.metrics));
  const post = state.mails.findLast((m) => m.startupId === s.id);
  if (post) {
    post.from = `${h.kopf}, ${h.name}`;
    post.subject = `${s.name}: ${selbst ? "Ihre Anfrage" : "Wir verkaufen"}`;
    post.body = `${selbst ? "Ja, wir reden." : state.month >= f.muss ? "Unser Fonds läuft aus, und diese Firma muss noch in diesem Jahr einen neuen Eigentümer haben." : "Wir trennen uns bald von dieser Firma und fragen Sie, bevor wir andere fragen."} ${s.name} gehört uns seit ${jahre === 1 ? "einem Jahr" : `${jahre} Jahren`}: ${mio(annualEbitda(s.metrics))} EBITDA im Jahr. Wir stellen uns ${mio(s.offer!.ev!)} vor, ohne Kasse und Schulden. Zeit haben Sie bis Ende übernächsten Monats.`;
  }
  f.deal = s.id;
  ctx.lesson("secondary_buyout");
  return s;
}

function bringeSparte(ctx: Ctx, z: PeState): void {
  const { state } = ctx;
  const r = mnaRandom(state, `sparte|${state.month}`);
  const worth = ctx.worth();
  const frei = SPARTEN.filter((x) => !z.warSparten.includes(x.id) && !(state.market.weg ?? []).includes(x.konzern));
  z.naechsteSparte = state.month + spanne(r, PE.sparte.abstand);
  if (frei.length === 0) {
    z.warSparten = [];
    return;
  }
  const def = pick(r, frei);
  const konzern = listedOf(def.konzern, state.market)!;
  // Bezahlbar muss sie sein: mit Bank, Verkäufer und einem Fonds als Partner.
  const ev = roundTo(klemm(Math.min(worth * between(r, 0.12, 0.4), hoechstpreis(state)), 20e6, marketCap(state.market, konzern.id) * 0.4), 100_000);
  z.warSparten.push(def.id);
  const s = targetDeal(ctx, r, { ev, source: "sparte", name: def.name, sector: def.sector, from: konzern.name, allein: true });
  mitPreis(s, roundTo(ev * PE.sparte.rabatt * between(r, 0.96, 1.05), 10_000));
  s.offer!.expires = state.month + PE.frist;
  s.offer!.sparte = def.id;
  delete s.offer!.rush;
  s.findings = (s.findings ?? []).filter((x) => x.kind !== "fraud");
  const post = state.mails.findLast((m) => m.startupId === s.id);
  if (post) {
    post.from = `${konzern.name}, Vorstand`;
    post.subject = `${konzern.name} trennt sich von ${def.name}`;
    post.body = `${def.warum} Deshalb verkaufen wir ${def.name}: ${mio(annualEbitda(s.metrics))} EBITDA im Jahr, Preisvorstellung ${mio(s.offer!.ev!)}. Das ist rund ein Fünftel unter dem, was eine eigenständige Firma kosten würde. Der Grund: Computer, Name und Verwaltung kommen bisher von uns. In den acht Monaten nach dem Kauf müssen Sie alle drei selbst regeln.`;
  }
  melde(state, z, `${konzern.name} will ${def.name} verkaufen.`);
}

// ---------------------------------------------------------------------------
// Wirkung einer Antwort
// ---------------------------------------------------------------------------

/** Warum eine Antwort gerade nicht geht, oder null. */
export function wahlSperre(s: Startup, w: PeWirkung): string | null {
  const kosten = (w.kosten ?? 0) * s.metrics.revenue * 12;
  if (kosten > Math.max(0, s.metrics.cash)) return `Die Kasse der Firma reicht nicht: Es fehlen ${eur(kosten - Math.max(0, s.metrics.cash))}.`;
  return null;
}

function wirke(ctx: Ctx, s: Startup, w: PeWirkung): Startup {
  const { state } = ctx;
  const m = s.metrics;
  let next = applyDelta(s, {
    cash: -(w.kosten ?? 0) * m.revenue * 12,
    opex: (w.fix ?? 0) * m.revenue,
    revenuePct: w.umsatz ?? 0,
    morale: w.morale ?? 0,
    trust: w.trust ?? 0,
    axes: { ...(w.management ? { management: w.management } : {}), ...(w.product ? { product: w.product } : {}) },
  });
  if (next.lbo && w.umsatz) next = { ...next, lbo: { ...next.lbo, refRevenue: (next.lbo.refRevenue ?? m.revenue) * (1 + w.umsatz) } };
  if (w.ausschuettung) {
    const topf = Math.round(Math.max(0, next.metrics.cash) * w.ausschuettung);
    next = { ...next, metrics: { ...next.metrics, cash: next.metrics.cash - topf } };
    ctx.replace(next);
    state.cash += settleDividend(state, next, Math.round((topf * next.stake) / 100));
    return next;
  }
  ctx.replace(next);
  return next;
}

/** Eine Wirkung in Worten, damit niemand raten muss. */
export function wirkungText(s: Startup, w: PeWirkung): string[] {
  const rev = s.metrics.revenue;
  const vz = (n: number) => (n > 0 ? "+" : "−") + eur(Math.abs(n));
  const out: string[] = [];
  if (w.kosten) out.push(`Einmalig ${eur(w.kosten * rev * 12)} aus der Firmenkasse`);
  if (w.fix) out.push(`Gewinn ${vz(-roundTo(w.fix * rev, 100))} im Monat`);
  if (w.umsatz) out.push(`Umsatz ${vz(roundTo(w.umsatz * rev, 100))} im Monat`);
  if (w.ausschuettung) out.push(`Du bekommst ${eur((Math.max(0, s.metrics.cash) * w.ausschuettung * s.stake) / 100)} vor Steuern`);
  const worte: [number | undefined, string][] = [
    [w.morale, "Stimmung"],
    [w.trust, "Vertrauen"],
    [w.management, "Führung"],
    [w.product, "Produkt"],
  ];
  const teile = worte.filter(([n]) => n).map(([n, t]) => `${t} ${n! > 0 ? "+" : "−"}${Math.abs(n!)}`);
  if (teile.length) out.push(teile.join(", "));
  return out;
}

// ---------------------------------------------------------------------------
// Eine Aktiengesellschaft von der Börse nehmen
// ---------------------------------------------------------------------------

export interface BoersenPlan {
  /** Preis der ganzen Firma zum gebotenen Kurs. */
  gesamt: number;
  /** Was die übrigen Aktionäre bekommen, samt Ablösung deines Kredits auf die Aktien. */
  rest: number;
  kredit: number;
  partner: number;
  partnerPct: number;
  eigen: number;
  /** Dein Anteil danach. */
  anteil: number;
  chance: number;
  gruende: string[];
}

export function boersenPlan(state: GameState, listedId: string, haus: string | undefined, aufschlag: 0 | 1 | 2): BoersenPlan {
  const m = state.market;
  const d = listedOf(listedId, m)!;
  const st = m.stakes?.[listedId];
  const pct = stakePct(st, d);
  const plus = PE.boerse.aufschlag[aufschlag];
  const gesamt = roundTo(marketCap(m, listedId) * (1 + plus), 100_000);
  const rest = roundTo((gesamt * (100 - pct)) / 100 + (st?.loan?.balance ?? 0), 10_000);
  const kredit = roundTo(Math.min(BANK_MAX_LEVERAGE * solveEbitda(marketCap(m, listedId)), rest * 0.5), 10_000);
  const kapital = gesamt - kredit;
  const partner = haus ? roundTo(Math.min((kapital * PE.boerse.partner) / 100, rest - kredit), 10_000) : 0;
  const eigen = Math.max(0, rest - kredit - partner);
  const partnerPct = Math.round((partner / kapital) * 1000) / 10;
  const anker = ankerVon(m, listedId);
  const gruende: string[] = [`${Math.round(plus * 100)} % über dem Kurs`];
  let chance = [0.42, 0.66, 0.84][aufschlag]! + pct * 0.004;
  if (pct >= 30) gruende.push(`Du hast schon ${Math.round(pct)} %`);
  if (anker) {
    // Ohne einen Mehrheitsaktionär geht fast nichts: Er verkauft nur, wenn es richtig weh tut.
    chance -= (anker.pct >= 50 ? 0.36 : 0.13) - (aufschlag === 2 ? 0.1 : 0);
    gruende.push(`${anker.name} hält ${Math.round(anker.pct)} % und verkauft ungern`);
  }
  if (m.regime === "boom") {
    chance -= 0.08;
    gruende.push("Im Boom hoffen alle auf mehr");
  }
  if (m.regime === "crash" || m.regime === "weak") {
    chance += 0.06;
    gruende.push("Viele wollen gerade lieber Geld");
  }
  return { gesamt, rest, kredit, partner, partnerPct, eigen, anteil: Math.round((100 - partnerPct) * 10) / 10, chance: klemm(Math.round(chance * 100) / 100, 0.1, 0.95), gruende };
}

/** Warum das Angebot gerade nicht geht, oder null. */
export function boersenSperre(state: GameState, listedId: string, haus?: string): string | null {
  const m = state.market;
  const z = peRead(state);
  const d = LISTED.find((x) => x.id === listedId);
  if (!d || (m.weg ?? []).includes(listedId)) return "Diese Firma ist nicht an der Börse.";
  if (z.boerse) return "Es läuft schon ein Angebot.";
  if (m.tender?.listedId === listedId || m.gebot?.listedId === listedId) return "Für diese Firma läuft gerade ein anderes Übernahmeangebot.";
  const pause = z.boersePause?.[listedId];
  if (pause && pause > state.month) return "Nach einem gescheiterten Angebot musst du ein Jahr warten.";
  const pct = stakePct(m.stakes?.[listedId], d);
  if (pct < PE.boerse.mit) return `Dir gehören ${pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %. Mit einem Fonds geht es ab ${PE.boerse.mit} %.`;
  if (!haus && pct < PE.boerse.allein) return `Allein geht es ab ${PE.boerse.allein} %. Mit einem Fonds reichen ${PE.boerse.mit} %.`;
  if (haus && (z.haeuser.find((h) => h.id === haus)?.nah ?? 0) <= -20) return `${hausDef(haus).name} macht mit dir gerade keine Geschäfte.`;
  return null;
}

/** Diese Fonds sind groß genug, um bei einer Firma dieser Größe mitzugehen. */
export const partnerFuer = (state: GameState, ev: number): HausDef[] =>
  [...HAEUSER].sort((a, b) => abstand(a, ev) - abstand(b, ev)).filter((h) => (peRead(state).haeuser.find((x) => x.id === h.id)?.nah ?? 0) > -20).slice(0, 3);
const abstand = (h: HausDef, ev: number) => Math.abs(Math.log((h.groesse[0] + h.groesse[1]) / 2 / (ev / 1e6)));

function nimmVonBoerse(ctx: Ctx, z: PeState, notes: string[]): void {
  const { state } = ctx;
  const b = z.boerse!;
  z.boerse = undefined;
  const m = state.market;
  const d = listedOf(b.listedId, m)!;
  const p = b.plan;
  const r = mnaRandom(state, `boerse-weg|${b.listedId}|${b.bis}`);
  const st = m.stakes?.[b.listedId];
  if (!st || r() >= p.chance) {
    zahleAus(state, b.von, p.eigen);
    z.boersePause = { ...(z.boersePause ?? {}), [b.listedId]: state.month + PE.boerse.pause };
    notes.push(`${d.name}: Zu wenige Aktionäre haben verkauft. Dein Geld ist zurück.`);
    ctx.mail({ kind: "news", from: "Deine Bank", subject: `${d.name} bleibt an der Börse`, body: `Zu wenige Aktionäre haben dein Angebot angenommen. Deine ${mio(p.eigen)} sind wieder auf dem Konto, deine Aktien hast du noch. In einem Jahr kannst du es erneut versuchen.`, action: "pe" });
    return;
  }
  const cap = Math.max(marketCap(m, b.listedId), wertJeAktie(m, d) * d.shares);
  const s0 = targetDeal(ctx, r, { ev: roundTo(cap, 100_000), source: "fonds", name: d.name, sector: SEKTOR[d.sector] ?? "Bau und Handwerk", allein: true });
  state.mails = state.mails.filter((x) => x.startupId !== s0.id);
  const { offer: _weg, ...s } = { ...s0, sector: d.sector, tagline: `${d.name}, bis eben an der Börse`, findings: [] as Finding[] };
  void _weg;
  const kosten = Math.round(st.cost + p.eigen);
  const ebitda = annualEbitda(s.metrics);
  const months = BANK_YEARS * 12;
  const rate = bankRate(p.kredit / Math.max(1, ebitda), m.regime);
  const next = syncDebt({
    ...s,
    status: "active",
    joined: state.month,
    stake: p.anteil,
    capTable: b.haus ? [{ id: holderId(b.haus), name: hausDef(b.haus).name, kind: "investor", pct: p.partnerPct }] : [],
    playerCost: kosten,
    // Keine Quartalsberichte, keine Hauptversammlung, keine Börsengebühren mehr.
    metrics: { ...s.metrics, debt: 0, opex: s.metrics.opex - s.metrics.revenue * 0.008 },
    lbo: {
      acquired: state.month,
      entryEv: p.gesamt,
      entryEbitda: ebitda,
      equity: kosten,
      bank: p.kredit,
      rate,
      payment: annuityOf(p.kredit, rate, months),
      vendors: [],
      earnouts: [],
      breach: 0,
      status: "ok",
      handover: [],
      refRevenue: s.metrics.revenue,
      margin: Math.max(0.03, ebitda / Math.max(1, s.metrics.revenue * 12)),
      grossMargin: s.metrics.grossMargin,
      model: 2,
    },
    history: [{ month: state.month, revenue: s.metrics.revenue, cash: s.metrics.cash, valuation: 0, stake: p.anteil }],
  } as Startup);
  next.history[0]!.valuation = companyValue(next);
  ctx.replace(next);
  const h = holdingsOf(state).find((x) => x.id === b.von);
  if (h && !holdingOf(state, next.id)) h.companies.push(next.id);
  delete m.stakes![b.listedId];
  if (m.hv) delete m.hv[b.listedId];
  if (m.thesen) m.thesen = m.thesen.filter((t) => t.listedId !== b.listedId || t.urteil);
  if (m.watch) m.watch = m.watch.filter((x) => x !== b.listedId);
  m.weg = [...(m.weg ?? []), b.listedId];
  ctx.majority(next, 0);
  ctx.reputation(3);
  bekannter(ctx, 5, `${d.name} von der Börse genommen`);
  ctx.lesson("take_private");
  if (b.haus) nahe(z, b.haus, 8);
  melde(state, z, `Du nimmst ${d.name} von der Börse${b.haus ? `, zusammen mit ${hausDef(b.haus).name}` : ""}.`);
  notes.push(`${d.name} gehört jetzt dir${b.haus ? ` und ${hausDef(b.haus).name}` : ""} und ist nicht mehr an der Börse.`);
  ctx.mail({ kind: "deal", from: "Deine Bank", subject: `${d.name} ist nicht mehr an der Börse`, body: `Die Aktionäre haben verkauft. Du hältst ${p.anteil.toLocaleString("de-DE")} %${b.haus ? `, ${hausDef(b.haus).name} die übrigen ${p.partnerPct.toLocaleString("de-DE")} %` : ""}. Die Firma trägt ${mio(p.kredit)} Kredit und steht ab jetzt in deinem Portfolio. Niemand fragt mehr jedes Quartal nach Zahlen, also kannst du umbauen und sie später wieder an die Börse bringen.`, startupId: next.id });
}

/** Branchen der Börse auf die Branchen der Übernahmen. */
const SEKTOR: Record<string, string> = {
  "Hotels & Freizeit": "Tourismus", "Stahl & Werkstoffe": "Bau und Handwerk", Maschinenbau: "Bau und Handwerk", Software: "Software für Firmen", Energie: "Energie", Pharma: "Gesundheit",
  Bau: "Bau und Handwerk", Halbleiter: "Software für Firmen", Bank: "Finanzen", Versicherung: "Finanzen", Handel: "Lebensmittel", Mobilität: "Mobilität", "Solar & Speicher": "Energie",
  Autozulieferer: "Mobilität", Gesundheit: "Gesundheit", Biotechnologie: "Gesundheit", Logistik: "Logistik", Luftfahrt: "Mobilität", Chemie: "Energie", Immobilien: "Bau und Handwerk",
  Telekommunikation: "Software für Firmen", Lebensmittel: "Lebensmittel", "Mode & Luxus": "Lebensmittel", "Medien & Spiele": "Software für Firmen", "IT-Sicherheit": "Software für Firmen",
};

/** Geld, das gerade bei der Bank für ein Angebot liegt, zählt weiter zu deinem Vermögen. */
export const peWert = (state: GameState): number => state.pe?.boerse?.plan.eigen ?? 0;

// ---------------------------------------------------------------------------
// Deine Züge
// ---------------------------------------------------------------------------

/** Warum du diese Firma eines Fonds gerade nicht anfragen kannst, oder null. */
export function anfrageSperre(state: GameState, haus: PeHaus, f: PeFirma, worth: number): string | null {
  if (f.deal) return "Liegt schon bei dir auf dem Tisch.";
  if (haus.nah <= -30) return `${hausDef(haus.id).kopf} spricht gerade nicht mit dir.`;
  if (f.pause && f.pause > state.month) return "Du hast erst vor Kurzem abgelehnt.";
  if (state.month < f.muss - 18) return `Der Fonds verkauft frühestens in ${f.muss - 18 - state.month} Monaten.`;
  if (f.ev > worth * PE.hebel) return `Zu groß für dich: Ab ${mio(f.ev / PE.hebel)} Vermögen nimmt der Fonds dich ernst.`;
  if (aufTisch(state) >= PE.tisch) return "Zwei Firmen von Fonds liegen schon bei dir. Entscheide zuerst dort.";
  return null;
}

/** Warum ein Fonds bei diesem Kauf nicht mitgeht, oder null. */
export function mitSperre(s: Startup): string | null {
  if (s.status !== "offered" || !s.offer?.ev) return "Diese Firma steht nicht mehr zum Verkauf.";
  if (s.offer.ev < PE.mit.ab) return `Fonds gehen erst ab ${mio(PE.mit.ab)} mit.`;
  if (s.offer.searchId) return "Hier hat deine Suchende schon einen Anteil sicher.";
  return null;
}
/** Diese Anteile kann ein Fonds nehmen, ohne dass du die Mehrheit verlierst. */
export const mitAnteile = (s: Startup): number[] => {
  const voll = s.offer!.stake + (peHolder(s)?.pct ?? 0);
  return PE.mit.pct.filter((p) => voll - p >= PE.mehrheit);
};

export function playPe(ctx: Ctx, a: PeAction): void {
  const { state } = ctx;
  const worth = ctx.worth();
  const z = kopie(state);
  if (a.move === "anfragen") {
    const h = z.haeuser.find((x) => x.id === a.haus);
    const f = h?.firmen.find((x) => x.id === a.firma);
    if (!h || !f) return ctx.fail("Diese Firma gehört dem Fonds nicht mehr.");
    const why = anfrageSperre(state, h, f, worth);
    if (why) return ctx.fail(why);
    ctx.spend("pe", `Gespräch mit ${hausDef(h.id).kopf}`, 1);
    bringe(ctx, z, h, f, true);
    return;
  }
  if (a.move === "treffen") {
    const h = z.haeuser.find((x) => x.id === a.haus);
    if (!h) return ctx.fail("Diesen Fonds gibt es nicht.");
    if (h.nah >= 50) return ctx.fail("Ihr versteht euch schon bestens.");
    ctx.spend("pe", `Essen mit ${hausDef(h.id).kopf}`, 1);
    nahe(z, h.id, 9);
    return;
  }
  if (a.move === "gestrichen") {
    const s = state.startups.find((x) => x.id === a.firma && x.status === "offered" && x.offer?.haus);
    if (!s) return ctx.fail("Diese Firma steht nicht mehr zum Verkauf.");
    if (s.offer!.gefragt) return ctx.fail("Das hast du schon gefragt.");
    ctx.spend("pe", `Was wurde bei ${s.name} gestrichen?`, 1);
    ctx.replace({ ...s, offer: { ...s.offer!, gefragt: true }, findings: (s.findings ?? []).map((f) => (f.kind === "market" ? { ...f, found: true } : f)) });
    return;
  }
  if (a.move === "mit") {
    const s = state.startups.find((x) => x.id === a.firma);
    const why = s ? mitSperre(s) : "Diese Firma steht nicht mehr zum Verkauf.";
    if (!s || why) return ctx.fail(why!);
    const alt = peHolder(s);
    const voll = s.offer!.stake + (alt?.pct ?? 0);
    const rest = s.capTable.filter((h) => h !== alt);
    if (a.haus === null) {
      ctx.replace({ ...s, stake: voll, capTable: rest, offer: { ...s.offer!, stake: voll, ticket: roundTo((s.offer!.ev! * voll) / 100, 1000) } });
      return;
    }
    const pct = a.pct ?? PE.mit.pct[0];
    if (!mitAnteile(s).includes(pct)) return ctx.fail("Damit hättest du keine Mehrheit mehr.");
    if (s.offer!.haus === a.haus) return ctx.fail("Der Verkäufer kann nicht zugleich Käufer sein.");
    if (!partnerFuer(state, s.offer!.ev!).some((h) => h.id === a.haus)) return ctx.fail("Dieser Fonds geht hier nicht mit.");
    const stake = voll - pct;
    ctx.replace({ ...s, stake, capTable: [...rest, { id: holderId(a.haus), name: hausDef(a.haus).name, kind: "investor", pct }], offer: { ...s.offer!, stake, ticket: roundTo((s.offer!.ev! * stake) / 100, 1000) } });
    return;
  }
  if (a.move === "boerse") {
    const why = boersenSperre(state, a.listedId, a.haus);
    if (why) return ctx.fail(why);
    if (a.haus && !partnerFuer(state, marketCap(state.market, a.listedId)).some((h) => h.id === a.haus)) return ctx.fail("Dieser Fonds geht hier nicht mit.");
    const plan = boersenPlan(state, a.listedId, a.haus, a.aufschlag);
    const von = state.market.stakes![a.listedId]!.owner;
    if (kasseVon(state, von) < plan.eigen || bezahleFrueh(state, von, plan.eigen) === null) return ctx.fail(`Auf ${eignerName(state, von)} fehlen ${eur(plan.eigen - Math.max(0, kasseVon(state, von)))}.`);
    ctx.spend("pe", `Angebot an alle Aktionäre von ${listedOf(a.listedId, state.market)!.name}`, PE.boerse.tage);
    z.boerse = { listedId: a.listedId, von, ...(a.haus ? { haus: a.haus } : {}), plan, bis: state.month + 1 };
    return;
  }
  antworte(ctx, z, a.frage, a.wahl);
}

function antworte(ctx: Ctx, z: PeState, id: string, wahl: 0 | 1 | 2): void {
  const { state } = ctx;
  const f = z.fragen.find((x) => x.id === id);
  const s = f && firmaVon(state, f.firma);
  if (!f || !s) return ctx.fail("Diese Frage ist nicht mehr offen.");
  const weg = () => void (z.fragen = z.fragen.filter((x) => x !== f));
  if (f.art === "trennung" || f.art === "partner") {
    const def = f.art === "trennung" ? TRENNUNG[f.schritt]! : PARTNER_FRAGEN.find((x) => x.id === f.frage)!;
    const w = def.wahl[wahl];
    const why = wahlSperre(s, w.wirkung);
    if (why) return ctx.fail(why);
    wirke(ctx, s, w.wirkung);
    if (f.art === "partner") nahe(z, f.haus, w.wirkung.nah ?? 0);
    melde(state, z, `${s.name}: ${def.titel}. Du: ${w.label}.`);
    weg();
    return;
  }
  const h = hausDef(f.haus);
  if (f.art === "minderheit") {
    if (wahl === 2) {
      nahe(z, f.haus, -2);
      melde(state, z, `${h.name} wollte bei ${s.name} einsteigen. Du hast abgelehnt.`);
      weg();
      return;
    }
    if (wahl === 1) {
      if (f.mehr) return ctx.fail("Mehr zahlt der Fonds nicht.");
      const nah = z.haeuser.find((x) => x.id === f.haus)?.nah ?? 0;
      if (mnaRandom(state, `mehr|${f.id}`)() < mehrChance(nah)) {
        f.mehr = true;
        f.wert = roundTo(f.wert * 1.12, 100_000);
      } else {
        nahe(z, f.haus, -4);
        melde(state, z, `${h.name} zieht sein Angebot für ${s.name} zurück.`);
        weg();
      }
      return;
    }
    const why = minderheitSperre(state, s, f.pct);
    if (why) return ctx.fail(why);
    const next = verkaufeTeil(ctx, s, f.pct / s.stake, f.wert, h.name);
    ctx.replace({
      ...next,
      capTable: next.capTable.map((x) => (x.name === h.name ? { ...x, id: holderId(f.haus) } : x)),
      metrics: { ...next.metrics, axes: { ...next.metrics.axes, management: Math.min(100, next.metrics.axes.management + 6) } },
    });
    nahe(z, f.haus, 8);
    neuerPartner(state, z, s.id, f.haus);
    ctx.lesson("minderheitsfonds");
    melde(state, z, `${h.name} kauft ${f.pct} % von ${s.name}.`);
    weg();
    return;
  }
  const partner = peHolder(s);
  if (!partner) return weg();
  if (wahl === 0) {
    const preis = roundTo((companyValue(s) * partner.pct) / 100, 1000);
    const von = eigner(state, s);
    if (bezahleFrueh(state, von, preis) === null) return ctx.fail(`Auf ${eignerName(state, von)} fehlen ${eur(preis - Math.max(0, kasseVon(state, von)))}.`);
    ctx.replace({ ...s, stake: s.stake + partner.pct, playerCost: (s.playerCost ?? 0) + preis, capTable: s.capTable.filter((x) => x !== partner) });
    nahe(z, f.haus, 10);
    z.partner = z.partner.filter((p) => p.firma !== s.id);
    melde(state, z, `Du kaufst ${h.name} seinen Anteil an ${s.name} für ${mio(preis)} ab.`);
    weg();
    return;
  }
  if (wahl === 1) {
    const why = saleBlocker(state, s);
    if (why) return ctx.fail(why);
    playSale(ctx, s, "start", "auction", "financial");
    nahe(z, f.haus, 6);
    const p = z.partner.find((x) => x.firma === s.id);
    if (p) p.bis = state.month + 14;
    melde(state, z, `Du und ${h.name} sucht einen Käufer für ${s.name}.`);
    weg();
    return;
  }
  uebergabe(state, z, s, f.haus);
  ctx.replace(tausche(s, z, f.haus));
  weg();
}

/** Der Anteil wandert zu einem anderen Fonds: neuer Name am Tisch, neue fünf Jahre. */
function tausche(s: Startup, z: PeState, haus: string): Startup {
  const p = z.partner.find((x) => x.firma === s.id);
  const neu = p?.haus && p.haus !== haus ? p.haus : haus;
  return { ...s, capTable: s.capTable.map((x) => (x.id === holderId(haus) ? { ...x, id: holderId(neu), name: hausDef(neu).name } : x)) };
}
function uebergabe(state: GameState, z: PeState, s: Startup, haus: string): void {
  const r = mnaRandom(state, `uebergabe|${s.id}|${state.month}`);
  const neu = pick(r, [...HAEUSER].filter((h) => h.id !== haus).sort((a, b) => abstand(a, companyValue(s)) - abstand(b, companyValue(s))).slice(0, 3));
  z.partner = z.partner.filter((p) => p.firma !== s.id);
  neuerPartner(state, z, s.id, neu.id);
  nahe(z, haus, -4);
  melde(state, z, `${hausDef(haus).name} verkauft seinen Anteil an ${s.name} an ${neu.name}.`);
}
function neuerPartner(state: GameState, z: PeState, firma: string, haus: string): void {
  if (z.partner.some((p) => p.firma === firma)) return;
  const r = mnaRandom(state, `partner|${firma}|${state.month}`);
  z.partner.push({ firma, haus, seit: state.month, bis: state.month + PE.partner.jahre * 12, naechste: state.month + 5 + Math.floor(r() * 5), war: [] });
}
export const mehrChance = (nah: number): number => klemm(Math.round((0.45 + nah * 0.008) * 100) / 100, 0.1, 0.85);

function minderheitSperre(state: GameState, s: Startup, pct: number): string | null {
  if (s.stake - pct < 40) return "Danach hättest du zu wenig in der Hand.";
  if (s.notiert || s.gang || s.verkauf || peHolder(s) || s.corporate) return "Bei dieser Firma läuft gerade etwas anderes.";
  if (state.rounds.some((r) => r.startupId === s.id && r.status === "open") || state.exits.some((e) => e.startupId === s.id && (e.status === "open" || e.status === "negotiating"))) return "Erst das offene Angebot entscheiden.";
  return null;
}

// ---------------------------------------------------------------------------
// Der Monat
// ---------------------------------------------------------------------------

export function peMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const worth = ctx.worth();
  if (!state.pe && worth < PE.ab) return;
  const z = kopie(state);
  const r = mnaRandom(state, `pe|${state.month}`);
  if (z.boerse && state.month >= z.boerse.bis) nimmVonBoerse(ctx, z, notes);
  ablauf(ctx, z, notes);
  verkaufteFirmen(state, z);
  firmenDerFonds(ctx, z, r, worth, notes);
  partnerMonat(ctx, z, r, notes);
  spartenMonat(ctx, z, notes);
  if (worth >= PE.sparte.ab && state.month >= z.naechsteSparte) bringeSparte(ctx, z);
  if (state.month >= z.naechsteMinderheit) minderheitMonat(ctx, z, r, worth, notes);
}

function stelle(ctx: Ctx, z: PeState, f: DistributiveOmit<PeFrage, "id" | "bis">, von: string, subject: string, body: string): void {
  const { state } = ctx;
  z.fragen.push({ ...f, id: `pe${++z.n}`, bis: state.month + PE.frist } as PeFrage);
  ctx.mail({ kind: "deal", from: von, subject, body, action: "pe" });
}
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** Fragen ohne Antwort: Es passiert, was ohne dich passiert. */
function ablauf(ctx: Ctx, z: PeState, notes: string[]): void {
  const { state } = ctx;
  for (const f of [...z.fragen]) {
    const s = firmaVon(state, f.firma);
    if (s && f.bis >= state.month) continue;
    z.fragen = z.fragen.filter((x) => x !== f);
    if (!s) continue;
    if (f.art === "trennung" || f.art === "partner") {
      const def = f.art === "trennung" ? TRENNUNG[f.schritt]! : PARTNER_FRAGEN.find((x) => x.id === f.frage)!;
      const ohne: PeWahl = def.wahl.find((w, i) => i > 0 && wahlSperre(s, w.wirkung) === null && !w.wirkung.ausschuettung) ?? def.wahl[2];
      wirke(ctx, s, wahlSperre(s, ohne.wirkung) ? { ...ohne.wirkung, kosten: 0 } : ohne.wirkung);
      if (f.art === "partner") nahe(z, f.haus, -6);
      notes.push(`${s.name}: Du hast nicht geantwortet, also hat die Leitung entschieden: ${ohne.label}.`);
    } else if (f.art === "ausstieg") {
      uebergabe(state, z, s, f.haus);
      const neu = tausche(s, z, f.haus);
      ctx.replace(neu);
      notes.push(`${s.name}: ${hausDef(f.haus).name} hat seinen Anteil an ${peHolder(neu)!.name} verkauft.`);
    } else nahe(z, f.haus, -3);
  }
}

/** Was du an einen Fonds verkauft hast, steht ab jetzt in dessen Büchern und kommt eines Tages wieder. */
function verkaufteFirmen(state: GameState, z: PeState): void {
  for (const e of state.exits) {
    if (e.status !== "accepted" || e.ipo || e.month < state.month - 2) continue;
    const h = HAEUSER.find((x) => x.name === e.buyer);
    const haus = h && z.haeuser.find((x) => x.id === h.id);
    const s = state.startups.find((x) => x.id === e.startupId);
    const key = `ex-${e.startupId}`;
    if (!h || !haus || !s || haus.firmen.some((f) => f.id === key)) continue;
    haus.firmen.push({ id: key, name: s.name, sector: s.sector, ev: roundTo(e.ev ?? e.price, 100_000), wachstum: 0.07, gekauft: e.month, muss: e.month + h.haelt[0] * 12, ehemals: true });
    haus.nah = Math.min(50, haus.nah + 8);
    melde(state, z, `${h.name} führt jetzt ${s.name}, früher deine Firma.`);
  }
}

function firmenDerFonds(ctx: Ctx, z: PeState, r: () => number, worth: number, notes: string[]): void {
  const { state } = ctx;
  const taken = new Set([...state.startups.map((s) => s.name), ...z.haeuser.flatMap((h) => h.firmen.map((f) => f.name))]);
  let angerufen = false;
  for (const h of z.haeuser) {
    const def = hausDef(h.id);
    for (const f of [...h.firmen]) {
      f.ev = Math.round(f.ev * (1 + f.wachstum / 12));
      if (f.deal) {
        const s = state.startups.find((x) => x.id === f.deal);
        if (s?.status === "active") {
          h.firmen = h.firmen.filter((x) => x !== f);
          nahe(z, h.id, 10);
          melde(state, z, `Du kaufst ${s.name} von ${def.name}.`);
        } else if (s?.status !== "offered") {
          f.deal = undefined;
          f.pause = state.month + 6;
          nahe(z, h.id, -2);
        }
        continue;
      }
      if (state.month < f.muss) {
        // Kurz vor dem Ende seines Fonds ruft der Verkäufer von selbst an, höchstens einer im Monat.
        if (!angerufen && state.month >= f.muss - 4 && r() < 0.16 && anfrageSperre(state, h, f, worth) === null && f.ev >= worth * 0.02) {
          bringe(ctx, z, h, f, false);
          angerufen = true;
        }
        continue;
      }
      if (r() >= 0.22) continue;
      // Verkauft an jemand anderen: einen größeren Fonds, einen Konzern oder die Börse.
      h.firmen = h.firmen.filter((x) => x !== f);
      const groesser = HAEUSER.find((x) => x.id !== h.id && f.ev >= x.groesse[0] * 1e6 && f.ev <= x.groesse[1] * 1e6);
      const ziel = groesser && z.haeuser.find((x) => x.id === groesser.id)!;
      if (ziel && ziel.firmen.length < PE.firmen + 1 && r() < 0.6) {
        ziel.firmen.push({ id: f.id, name: f.name, sector: f.sector, ev: f.ev, wachstum: Math.round((0.03 + r() * 0.1) * 1000) / 1000, gekauft: state.month, muss: state.month + spanne(r, [groesser.haelt[0] * 12, groesser.haelt[1] * 12]), ...(f.ehemals ? { ehemals: true } : {}) });
        melde(state, z, `${groesser.name} kauft ${f.name} von ${def.name} für ${mio(f.ev)}.`);
      } else melde(state, z, `${def.name} verkauft ${f.name} für ${mio(f.ev)} ${f.ev > 250e6 && r() < 0.5 ? "über die Börse" : "an einen Konzern"}.`);
      if (f.ehemals) notes.push(`${f.name}, früher deine Firma, hat für ${mio(f.ev)} den Besitzer gewechselt.`);
    }
    while (h.firmen.length < PE.firmen) {
      const f = neueFirma(r, def, state.month, taken, `pf${++z.n}`);
      h.firmen.push(f);
      melde(state, z, `${def.name} kauft ${f.name} für ${mio(f.ev)}.`);
    }
  }
}

function partnerMonat(ctx: Ctx, z: PeState, r: () => number, notes: string[]): void {
  const { state } = ctx;
  // Wer beim Kauf dabei war, wird jetzt zum Miteigentümer; wer draußen ist, fällt weg.
  for (const s of state.startups) {
    const h = s.status === "active" ? peHolder(s) : undefined;
    if (h) neuerPartner(state, z, s.id, hausVonHolder(h.id)!);
  }
  z.partner = z.partner.filter((p) => {
    const s = firmaVon(state, p.firma);
    return s && !s.notiert && peHolder(s);
  });
  for (const p of z.partner) {
    if (z.fragen.length >= PE.offen || z.fragen.some((f) => f.firma === p.firma)) continue;
    const s = firmaVon(state, p.firma)!;
    if (s.verkauf || s.gang) continue;
    const h = hausDef(p.haus);
    if (state.month >= p.bis) {
      const pct = peHolder(s)!.pct;
      p.bis = state.month + 24;
      stelle(ctx, z, { art: "ausstieg", haus: p.haus, firma: s.id }, `${h.kopf}, ${h.name}`, `${s.name}: Wir wollen aussteigen`, `Wir sind lange genug dabei, und unsere Anleger wollen ihr Geld. Unsere ${pct.toLocaleString("de-DE")} % an ${s.name} sind heute ${mio((companyValue(s) * pct) / 100)} wert. Kauf uns den Anteil ab, verkauf die Firma mit uns, oder wir geben ihn an einen anderen Fonds.`);
      notes.push(`${h.name} will bei ${s.name} aussteigen.`);
      continue;
    }
    if (state.month < p.naechste) continue;
    const frei = PARTNER_FRAGEN.filter((x) => !p.war.includes(x.id) && (x.id !== "dividende" || s.metrics.cash > s.metrics.opex * 5));
    p.naechste = state.month + spanne(r, PE.partner.fragen);
    if (frei.length === 0) {
      p.war = [];
      continue;
    }
    const q = pick(r, frei);
    p.war.push(q.id);
    stelle(ctx, z, { art: "partner", haus: p.haus, firma: s.id, frage: q.id }, `${h.kopf}, ${h.name}`, `${s.name}: ${q.titel}`, `${q.text} Dir gehören ${Math.round(s.stake)} %, also entscheidest du. Wir merken uns, wie.`);
  }
}

function spartenMonat(ctx: Ctx, z: PeState, notes: string[]): void {
  const { state } = ctx;
  for (const s of state.startups) {
    if (s.status !== "active" || !s.offer?.sparte || z.sparten.some((x) => x.firma === s.id) || s.flags.includes("abgetrennt")) continue;
    z.sparten.push({ firma: s.id, sparte: s.offer.sparte, schritt: 0, naechste: state.month + PE.sparte.schritte[0] - 1 });
    // Bis zur Trennung stellt der Konzern seine Leistungen in Rechnung.
    ctx.replace({ ...s, flags: [...s.flags, "abgetrennt"], metrics: { ...s.metrics, opex: s.metrics.opex + s.metrics.revenue * PE.sparte.dienste } });
  }
  for (const p of [...z.sparten]) {
    const s = firmaVon(state, p.firma);
    if (!s) {
      z.sparten = z.sparten.filter((x) => x !== p);
      continue;
    }
    if (state.month < p.naechste || z.fragen.some((f) => f.firma === p.firma)) continue;
    const konzern = listedOf(SPARTEN.find((x) => x.id === p.sparte)!.konzern, state.market)!.name;
    if (p.schritt >= TRENNUNG.length) {
      z.sparten = z.sparten.filter((x) => x !== p);
      const frei = { ...s, metrics: { ...s.metrics, opex: Math.max(0, s.metrics.opex - s.metrics.revenue * PE.sparte.dienste), morale: Math.min(100, s.metrics.morale + 8) } };
      ctx.replace(frei);
      ctx.lesson("carve_out");
      melde(state, z, `${s.name} steht auf eigenen Beinen.`);
      notes.push(`${s.name} braucht ${konzern} nicht mehr. Die Rechnungen des Konzerns fallen weg, das sind ${eur(s.metrics.revenue * PE.sparte.dienste)} im Monat.`);
      continue;
    }
    const q = TRENNUNG[p.schritt]!;
    stelle(ctx, z, { art: "trennung", firma: s.id, schritt: p.schritt }, `${s.name}, Geschäftsführung`, `${s.name}: ${q.titel}`, `${q.text} Schritt ${p.schritt + 1} von ${TRENNUNG.length} auf dem Weg weg von ${konzern}.`);
    p.schritt += 1;
    p.naechste = state.month + (PE.sparte.schritte[p.schritt] ?? 3);
  }
}

function minderheitMonat(ctx: Ctx, z: PeState, r: () => number, worth: number, notes: string[]): void {
  const { state } = ctx;
  z.naechsteMinderheit = state.month + spanne(r, PE.minderheit.abstand);
  if (worth < PE.minderheit.reich || z.fragen.length >= PE.offen) return;
  const ziele = state.startups.filter((s) => s.status === "active" && state.month - s.joined >= 9 && companyValue(s) >= PE.minderheit.ab && controlPct(s) >= 61 && s.stake >= 61 && minderheitSperre(state, s, PE.minderheit.pct) === null && valueEbitda(s.metrics) > 0);
  if (ziele.length === 0) return;
  const s = pick(r, ziele);
  const h = pick(r, partnerFuer(state, companyValue(s)));
  if (!h) return;
  const wert = roundTo(companyValue(s) * between(r, 0.98, 1.16), 100_000);
  stelle(ctx, z, { art: "minderheit", haus: h.id, firma: s.id, pct: PE.minderheit.pct, wert }, `${h.kopf}, ${h.name}`, `${s.name}: Wir würden gern einsteigen`, `Wir beobachten ${s.name} schon länger. Für ${PE.minderheit.pct} % zahlen wir ${mio((wert * PE.minderheit.pct) / 100)}. Du behältst die Mehrheit und bekommst zwei unserer besten Leute dazu. In fünf Jahren wollen wir wieder aussteigen.`);
  notes.push(`${h.name} will ${PE.minderheit.pct} % von ${s.name} kaufen.`);
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export const peAufgaben = (state: GameState): number => state.pe?.fragen.filter((f) => firmaVon(state, f.firma)).length ?? 0;

const naehe = (n: number) => (n >= 30 ? "vertraut dir" : n >= 10 ? "mag dich" : n > -10 ? "neutral" : n > -30 ? "ist kühl" : "meidet dich");

export interface PeWahlView {
  label: string;
  text: string;
  folgen: string[];
  sperre: string | null;
}
export interface PeFrageView {
  id: string;
  bis: number;
  firma: { id: string; name: string };
  figur?: HausDef["figur"];
  von: string;
  titel: string;
  text: string;
  wahl: PeWahlView[];
}

function frageView(state: GameState, f: PeFrage): PeFrageView | null {
  const s = firmaVon(state, f.firma);
  if (!s) return null;
  const kopf = { id: f.id, bis: f.bis, firma: { id: s.id, name: s.name } };
  if (f.art === "trennung" || f.art === "partner") {
    const def = f.art === "trennung" ? TRENNUNG[f.schritt]! : PARTNER_FRAGEN.find((x) => x.id === f.frage)!;
    const h = f.art === "partner" ? hausDef(f.haus) : null;
    return {
      ...kopf,
      ...(h ? { figur: h.figur } : {}),
      von: h ? `${h.kopf}, ${h.name}` : `Trennung vom Konzern, Schritt ${(f as { schritt: number }).schritt + 1} von ${TRENNUNG.length}`,
      titel: def.titel,
      text: def.text,
      wahl: def.wahl.map((w) => ({ label: w.label, text: w.text, folgen: [...wirkungText(s, w.wirkung), ...(h && w.wirkung.nah ? [`${h.vorname} ${w.wirkung.nah > 0 ? "freut sich" : "ist verärgert"}`] : [])], sperre: wahlSperre(s, w.wirkung) })),
    };
  }
  const h = hausDef(f.haus);
  const nah = peRead(state).haeuser.find((x) => x.id === f.haus)?.nah ?? 0;
  if (f.art === "minderheit") {
    const erloes = (f.wert * f.pct) / 100;
    return {
      ...kopf,
      figur: h.figur,
      von: `${h.kopf}, ${h.name}`,
      titel: `${h.name} will ${f.pct} % von ${s.name}`,
      text: `Geboten sind ${mio(erloes)}. Das bewertet die ganze Firma mit ${mio(f.wert)}, heute steht sie mit ${mio(companyValue(s))} in deinen Büchern.`,
      wahl: [
        { label: "Verkaufen", text: `Du behältst ${Math.round(s.stake - f.pct)} % und entscheidest weiter allein. Der Fonds redet mit und will in fünf Jahren wieder raus.`, folgen: [`${mio(erloes)} vor Steuern auf ${eignerName(state, eigner(state, s))}`, "Führung +6"], sperre: minderheitSperre(state, s, f.pct) },
        { label: "Mehr verlangen", text: f.mehr ? "Der Fonds hat schon erhöht." : "12 % mehr. Geht es schief, ist das Angebot weg.", folgen: f.mehr ? [] : [`Klappt zu ${Math.round(mehrChance(nah) * 100)} %`], sperre: f.mehr ? "Mehr zahlt der Fonds nicht." : null },
        { label: "Ablehnen", text: "Alles bleibt bei dir.", folgen: [], sperre: null },
      ],
    };
  }
  const p = peHolder(s);
  if (!p) return null;
  const preis = roundTo((companyValue(s) * p.pct) / 100, 1000);
  const von = eigner(state, s);
  const da = Math.max(0, kasseVon(state, von));
  return {
    ...kopf,
    figur: h.figur,
    von: `${h.kopf}, ${h.name}`,
    titel: `${h.name} will bei ${s.name} aussteigen`,
    text: `Der Fonds hält ${p.pct.toLocaleString("de-DE")} %, heute ${mio(preis)} wert. Seine Zeit ist um.`,
    wahl: [
      { label: "Anteil abkaufen", text: "Danach gehört dir mehr von der Firma, und niemand redet mehr mit.", folgen: [`${mio(preis)} von ${eignerName(state, von)}`], sperre: da < preis ? `Dort fehlen ${mio(preis - da)}.` : null },
      { label: "Zusammen verkaufen", text: "Ihr sucht gemeinsam einen Käufer für die ganze Firma. In ein paar Monaten liegen Gebote vor.", folgen: [], sperre: saleBlocker(state, s) },
      { label: "Weiterreichen lassen", text: "Ein anderer Fonds übernimmt den Anteil und bringt eigene Vorstellungen mit.", folgen: [`${h.vorname} ist verärgert`], sperre: null },
    ],
  };
}

export interface PeView {
  sperre: string | null;
  fragen: PeFrageView[];
  haeuser: {
    id: string;
    name: string;
    stadt: string;
    kopf: string;
    vorname: string;
    figur: HausDef["figur"];
    art: string;
    nah: number;
    naehe: string;
    volumen: number;
    dabei: { id: string; name: string; pct: number; bis: number }[];
    firmen: { id: string; name: string; sector: string; ev: number; wachstum: number; seit: number; muss: number; druck: boolean; ehemals: boolean; deal?: string; preis: number; sperre: string | null }[];
  }[];
  sparten: { firma: string; name: string; konzern: string; schritt: number; von: number; tisch: boolean; preis?: number; bis?: number }[];
  boerse: {
    laeuft?: { name: string; eigen: number; chance: number };
    ab: number;
    firmen: { id: string; name: string; sector: string; pct: number; wert: number; konto: string; da: number; allein: boolean; sperre: string | null; partner: { id: string; name: string; art: string }[]; plaene: Record<string, BoersenPlan[]> }[];
    kleinste: { id: string; name: string; zehn: number }[];
  };
  log: PeState["log"];
}

export function peView(state: GameState, worth: number): PeView {
  const z = peRead(state);
  const m = state.market;
  const eigene = LISTED.filter((d) => (m.stakes?.[d.id]?.shares ?? 0) > 0 && !(m.weg ?? []).includes(d.id));
  return {
    sperre: worth < PE.ab && !state.pe ? `Ab ${mio(PE.ab)} Vermögen nehmen dich die Fonds ernst. Dir fehlen noch ${mio(PE.ab - worth)}.` : null,
    fragen: z.fragen.map((f) => frageView(state, f)).filter((x): x is PeFrageView => x !== null),
    haeuser: z.haeuser.map((h) => {
      const d = hausDef(h.id);
      return {
        id: h.id, name: d.name, stadt: d.stadt, kopf: d.kopf, vorname: d.vorname, figur: d.figur, art: d.art, nah: h.nah, naehe: naehe(h.nah),
        volumen: h.firmen.reduce((n, f) => n + f.ev, 0),
        dabei: z.partner.filter((p) => p.haus === h.id && firmaVon(state, p.firma)).map((p) => ({ id: p.firma, name: firmaVon(state, p.firma)!.name, pct: peHolder(firmaVon(state, p.firma)!)?.pct ?? 0, bis: p.bis })),
        firmen: [...h.firmen].sort((a, b) => a.muss - b.muss).map((f) => ({
          id: f.id, name: f.name, sector: f.sector, ev: f.ev, wachstum: f.wachstum, seit: f.gekauft, muss: f.muss, druck: state.month >= f.muss - 6, ehemals: Boolean(f.ehemals), ...(f.deal ? { deal: f.deal } : {}),
          preis: roundTo(f.ev * preisFaktor(state, f, h.nah), 100_000), sperre: anfrageSperre(state, h, f, worth),
        })),
      };
    }),
    sparten: [
      ...state.startups.filter((s) => s.status === "offered" && s.offer?.sparte).map((s) => ({ firma: s.id, name: s.name, konzern: konzernVon(state, s.offer!.sparte!), schritt: 0, von: TRENNUNG.length, tisch: true, preis: s.offer!.ev!, bis: s.offer!.expires })),
      ...z.sparten.filter((x) => firmaVon(state, x.firma)).map((x) => ({ firma: x.firma, name: firmaVon(state, x.firma)!.name, konzern: konzernVon(state, x.sparte), schritt: Math.max(0, x.schritt - (z.fragen.some((f) => f.firma === x.firma && f.art === "trennung") ? 1 : 0)), von: TRENNUNG.length, tisch: false })),
    ],
    boerse: {
      ...(z.boerse ? { laeuft: { name: listedOf(z.boerse.listedId, m)!.name, eigen: z.boerse.plan.eigen, chance: z.boerse.plan.chance } } : {}),
      ab: PE.boerse.mit,
      firmen: eigene
        .map((d) => {
          const st = m.stakes![d.id]!;
          const pct = stakePct(st, d);
          const partner = partnerFuer(state, marketCap(m, d.id));
          const allein = pct >= PE.boerse.allein;
          const wer = [...(allein ? [""] : []), ...partner.map((p) => p.id)];
          return {
            id: d.id, name: d.name, sector: d.sector, pct, wert: marketCap(m, d.id), konto: eignerName(state, st.owner), da: Math.max(0, kasseVon(state, st.owner)), allein,
            sperre: boersenSperre(state, d.id, partner[0]?.id), partner: partner.map((p) => ({ id: p.id, name: p.name, art: p.art })),
            plaene: Object.fromEntries(wer.map((w) => [w || "allein", ([0, 1, 2] as const).map((i) => boersenPlan(state, d.id, w || undefined, i))])),
          };
        })
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 4),
      kleinste: LISTED.filter((d) => !(m.weg ?? []).includes(d.id))
        .map((d) => ({ id: d.id, name: d.name, zehn: (listedPrice(m, d.id) * d.shares) / 10 }))
        .sort((a, b) => a.zehn - b.zehn)
        .slice(0, 3),
    },
    log: z.log.slice(0, 7),
  };
}
const konzernVon = (state: GameState, id: string) => listedOf(SPARTEN.find((x) => x.id === id)!.konzern, state.market)!.name;

/** Für die Übernahmeseite: wer verkauft, was gefragt werden kann und wer mitgeht. */
export function peKauf(state: GameState, s: Startup) {
  const o = s.offer;
  if (s.status !== "offered" || !o?.ev) return null;
  const verkaeufer = o.haus ? hausDef(o.haus) : null;
  const sperre = mitSperre(s);
  const alt = peHolder(s);
  if (!verkaeufer && !o.sparte && sperre) return null;
  return {
    verkaeufer: verkaeufer && { kopf: verkaeufer.kopf, vorname: verkaeufer.vorname, name: verkaeufer.name, figur: verkaeufer.figur, haerte: verkaeufer.haerte, gefragt: Boolean(o.gefragt), befund: o.gefragt ? (s.findings ?? []).find((f) => f.kind === "market" && f.found)?.text ?? null : null },
    konzern: o.sparte ? konzernVon(state, o.sparte) : null,
    dienste: o.sparte ? roundTo(s.metrics.revenue * PE.sparte.dienste, 1000) : 0,
    schritte: o.sparte ? TRENNUNG.map((t) => t.titel) : [],
    sperre,
    voll: o.stake + (alt?.pct ?? 0),
    dabei: alt ? { haus: hausVonHolder(alt.id)!, name: alt.name, pct: alt.pct } : null,
    anteile: sperre ? [] : mitAnteile(s),
    partner: sperre ? [] : partnerFuer(state, o.ev).filter((h) => h.id !== o.haus).map((h) => ({ id: h.id, name: h.name, kopf: h.kopf, art: h.art, figur: h.figur })),
    ev: o.ev,
  };
}
