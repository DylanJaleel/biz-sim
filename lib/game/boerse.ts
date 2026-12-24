import { alleFirmen, listedHistory, listedOf, listedPrice, marktIndex, type ListedDef } from "./market";
import type { Ctx } from "./mna-core";
import type { GameState, MarketState, Regime } from "./types";

// Was hinter den Kursen steckt: Jede Firma hat Umsatz, Marge und einen Trend,
// den niemand direkt sieht. Einmal im Quartal legt sie Zahlen vor. Liegen sie
// über den Schätzungen, springt der Kurs, und oft folgt die nächste gute
// Überraschung. Dazwischen passieren Dinge, auf die der Markt gern zu stark
// reagiert. Mit der Zeit nähert sich der Kurs dem, was die Firma verdient.

export const BOERSE = {
  /** Share of the gap between price and worth that closes each month. */
  zug: 0.032,
  /** Price jump per point of growth above or below the estimates, and its limit. */
  sprung: 3,
  sprungMax: 0.16,
  /** How much of a trend carries over into the next quarter. */
  traegheit: 0.65,
  /** Share of the trend the analysts already expect. */
  erwartet: 0.4,
  quartale: 8,
  /** Messages kept per company, for the dots on its chart. */
  meldungen: 8,
  /** Chance per company and month that something happens. */
  ereignis: 0.14,
  /** Months until a thesis is judged. */
  thesenMonate: 12,
  /** Listed companies above this issue value stay visible on the exchange. */
  eigeneAb: 20_000_000,
  eigeneAktien: 10_000_000,
  /** Discount when a whole package goes to a large investor at once. */
  paketAbschlag: 0.06,
} as const;

export interface Quartal {
  month: number;
  /** Growth of revenue in the quarter and what the analysts had expected. */
  ist: number;
  erwartet: number;
  marge: number;
  sprung: number;
}

export interface Buch {
  /** Revenue a year. */
  umsatz: number;
  marge: number;
  /** Revenue growth a year the company is known for; fast ones slow down. */
  wachstum: number;
  /** Value per euro of revenue in a normal market at the usual margin. */
  mult: number;
  margeBasis: number;
  /** Hidden: how much better or worse than usual the business runs (per quarter). */
  trend: number;
  q: Quartal[];
  /** Month of the last bid by a stranger. */
  gebot?: number;
}

export interface Meldung {
  month: number;
  id: string;
  art: "zahlen" | "ereignis" | "gebot";
  titel: string;
  text: string;
  sprung: number;
}

export type ThesenArt = "wachstum" | "bewertung" | "dividende" | "wende" | "uebernahme";

export interface These {
  id: string;
  listedId: string;
  art: ThesenArt;
  month: number;
  preis: number;
  index: number;
  yield: number;
  faellig: number;
  urteil?: { month: number; richtig: boolean; rendite: number; text: string };
}

export const THESEN: Record<ThesenArt, { name: string; frage: string }> = {
  wachstum: { name: "Wächst stärker als erwartet", frage: "Schlagen die nächsten Quartale im Schnitt die Schätzungen?" },
  bewertung: { name: "Ist zu billig", frage: "Läuft der Kurs in zwölf Monaten mindestens 5 Punkte besser als der Markt?" },
  dividende: { name: "Zahlt verlässlich", frage: "Bleibt die Dividende, und fällt der Kurs höchstens um 10 %?" },
  wende: { name: "Dreht nach oben", frage: "Liegen die letzten beiden Quartale über den Schätzungen?" },
  uebernahme: { name: "Wird übernommen", frage: "Kommt in zwölf Monaten ein Kaufangebot?" },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pct = (v: number, sign = false) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1, ...(sign ? { signDisplay: "exceptZero" as const } : {}) })} %`;

export function zufall(seed: number, zweck: string): () => number {
  let h = 2166136261;
  const text = `${seed}|${zweck}`;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number): number {
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
}

const LAGE: Record<Regime, { wert: number; umsatz: number }> = {
  boom: { wert: 1.12, umsatz: 0.008 },
  normal: { wert: 1, umsatz: 0 },
  weak: { wert: 0.92, umsatz: -0.008 },
  crash: { wert: 0.8, umsatz: -0.02 },
};

/** The books of a company; older games start with books that fit today's price. */
export function buchVon(market: MarketState, d: ListedDef): Buch {
  const da = market.buecher?.[d.id];
  if (da) return da;
  const mult = d.kuv ?? d.kgv * d.marge;
  return { umsatz: (listedPrice(market, d.id) * d.shares) / mult, marge: d.marge, wachstum: d.wachstum, mult, margeBasis: d.marge, trend: 0, q: [] };
}

/** What a share would cost if the market priced the business as usual. */
export function wertJeAktie(market: MarketState, d: ListedDef): number {
  const b = buchVon(market, d);
  const marge = b.margeBasis > 0.01 ? clamp(b.marge / b.margeBasis, 0.4, 2) : 1;
  return (b.umsatz * b.mult * marge * LAGE[market.regime].wert) / d.shares;
}

/** Price to earnings today; null while the company earns next to nothing. */
export function kgvVon(market: MarketState, d: ListedDef): number | null {
  const b = buchVon(market, d);
  const gewinn = b.umsatz * b.marge;
  const kgv = b.marge >= 0.015 ? (listedPrice(market, d.id) * d.shares) / gewinn : Infinity;
  return kgv <= 90 ? kgv : null;
}

const versatz = (id: string) => [...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 3;
export const zahlenMonat = (id: string, month: number) => month % 3 === versatz(id);
export function naechsteZahlen(id: string, month: number): number {
  let n = 0;
  while (!zahlenMonat(id, month + n)) n += 1;
  return n;
}

interface Ereignis {
  titel: (d: ListedDef) => string;
  text: (d: ListedDef, x: string) => string;
  /** Price reaction and what it really changes in the business (growth per quarter). */
  kurs: [number, number];
  trend: number;
  marge?: number;
}

// Im Text steht, was die Sache wirklich kostet oder bringt. Wer das mit dem
// Kurssprung vergleicht, sieht, ob der Markt übertreibt.
const EREIGNISSE: Ereignis[] = [
  { titel: (d) => `${d.name} gewinnt Großauftrag`, text: (d, x) => `${d.produkt} für einen neuen Kunden, ${x} des Jahresumsatzes, verteilt auf drei Jahre.`, kurs: [0.03, 0.08], trend: 0.014 },
  { titel: (d) => `${d.name}: Großkunde springt ab`, text: (d, x) => `Der Kunde stand für ${x} des Umsatzes. ${d.ceo} spricht von einem Einzelfall.`, kurs: [-0.1, -0.05], trend: -0.018 },
  { titel: (d) => `Rückruf bei ${d.name}`, text: (d, x) => `Ein Fehler im Bereich ${d.produkt}. Die Kosten schätzt die Firma auf einmalig ${x} des Jahresumsatzes.`, kurs: [-0.14, -0.08], trend: -0.003 },
  { titel: (d) => `${d.name} verliert vor Gericht`, text: (d, x) => `Die Strafe beträgt einmalig ${x} des Jahresumsatzes. Am laufenden Geschäft ändert sich nichts.`, kurs: [-0.12, -0.06], trend: 0 },
  { titel: (d) => `Führungswechsel bei ${d.name}`, text: (d) => `Der Finanzvorstand geht überraschend, Gründe nennt niemand. ${d.ceo} übernimmt vorerst mit.`, kurs: [-0.08, -0.03], trend: -0.012 },
  { titel: (d) => `${d.name} streicht Kosten`, text: (d, x) => `${d.ceo} will ${x} der Verwaltungskosten sparen. Die Gewerkschaft protestiert, die Marge steigt.`, kurs: [0.01, 0.05], trend: -0.002, marge: 1.05 },
  { titel: (d) => `${d.name}: Rohstoffe werden teurer`, text: (d) => `Die Firma kann höhere Preise für ${d.produkt} nur zum Teil weitergeben.`, kurs: [-0.06, -0.02], trend: 0, marge: 0.94 },
  { titel: (d) => `Analysten jubeln über ${d.name}`, text: (d) => `Drei Häuser heben ihr Kursziel an. Neue Zahlen gibt es nicht, nur neue Fantasie rund um ${d.produkt}.`, kurs: [0.06, 0.11], trend: 0.001 },
  { titel: (d) => `Leerverkäufer greift ${d.name} an`, text: (d) => `Ein Hedgefonds nennt die Bilanz „kreativ“. Belege liefert er kaum, ${d.ceo} weist alles zurück.`, kurs: [-0.15, -0.08], trend: -0.002 },
  { titel: (d) => `${d.name} startet neues Produkt`, text: (d, x) => `Die ersten Bestellungen erreichen ${x} des Jahresumsatzes. Der Markt nimmt kaum Notiz.`, kurs: [0, 0.02], trend: 0.016 },
  { titel: (d) => `${d.name}: Streik beendet`, text: (d) => `Zwei Wochen stand der Betrieb still. Die Bücher für ${d.produkt} sind trotzdem voll.`, kurs: [-0.05, -0.01], trend: 0.004 },
  { titel: (d) => `Konkurrent setzt ${d.name} unter Druck`, text: (d) => `Ein Anbieter aus Asien verkauft ${d.produkt} ein Fünftel billiger. Der Kurs reagiert kaum.`, kurs: [-0.02, 0], trend: -0.017 },
];

function melde(market: MarketState, m: Meldung): void {
  let n = 0;
  market.meldungen = [m, ...(market.meldungen ?? [])].filter((x) => x.id !== m.id || (n += 1) <= BOERSE.meldungen);
}
export { melde as meldeKurs };

/** Changes the business behind a share (general meeting, board promises). */
export function wirkeAufBuch(market: MarketState, d: ListedDef, x: { trend?: number; marge?: number }): void {
  const b = buchVon(market, d);
  market.buecher = { ...(market.buecher ?? {}), [d.id]: { ...b, trend: clamp(b.trend + (x.trend ?? 0), -0.08, 0.08), marge: b.marge * (x.marge ?? 1) } };
}

/**
 * One month behind the prices: figures, events, and the pull towards what the
 * business is worth. Returns the extra price move per company for stepMarket.
 */
export function boerseMonat(ctx: Ctx, month: number): Record<string, number> {
  const { state } = ctx;
  const m = state.market;
  const push: Record<string, number> = {};
  const wichtig: Meldung[] = [];
  for (const d of alleFirmen(m)) {
    const r = zufall(state.seed, `buch|${d.id}|${month}`);
    const alt = buchVon(m, d);
    let b: Buch = { ...alt };
    let sprung = 0;
    if (zahlenMonat(d.id, month)) {
      const lage = LAGE[m.regime].umsatz;
      const basis = b.wachstum / 4 + lage;
      const ist = basis + b.trend + gauss(r) * 0.01;
      const erwartet = basis + b.trend * BOERSE.erwartet;
      const satz = clamp((ist - erwartet) * BOERSE.sprung, -BOERSE.sprungMax, BOERSE.sprungMax);
      const marge = b.marge * (1 + clamp(b.trend * 0.6 + gauss(r) * 0.02, -0.08, 0.08));
      sprung += satz;
      b = {
        ...b,
        umsatz: b.umsatz * (1 + ist),
        marge,
        trend: clamp(b.trend * BOERSE.traegheit + gauss(r) * 0.012, -0.08, 0.08),
        // High growth fades, and most of it was in the price from the start.
        wachstum: b.wachstum + (0.05 - b.wachstum) * 0.05,
        mult: b.mult * (1 - Math.max(0, (b.wachstum - 0.05) / 4) * 0.7),
        q: [...b.q, { month, ist, erwartet, marge, sprung: satz }].slice(-BOERSE.quartale),
      };
      const text = `Umsatz ${pct(ist, true)} im Quartal, erwartet waren ${pct(erwartet, true)}. Die Marge liegt bei ${pct(marge)}.`;
      const eintrag: Meldung = { month, id: d.id, art: "zahlen", titel: `${d.name} ${Math.abs(satz) < 0.012 ? "trifft die Schätzungen" : satz > 0 ? "übertrifft die Schätzungen" : "enttäuscht"}`, text, sprung: satz };
      melde(m, eintrag);
      if (Math.abs(satz) >= 0.05) wichtig.push(eintrag);
    } else if (r() < BOERSE.ereignis) {
      const e = EREIGNISSE[Math.floor(r() * EREIGNISSE.length) % EREIGNISSE.length]!;
      const kurs = e.kurs[0] + r() * (e.kurs[1] - e.kurs[0]);
      const eintrag: Meldung = { month, id: d.id, art: "ereignis", titel: e.titel(d), text: e.text(d, pct(0.02 + Math.round(r() * 6) / 100)), sprung: kurs };
      sprung += kurs;
      b = { ...b, trend: clamp(b.trend + e.trend, -0.08, 0.08), marge: b.marge * (e.marge ?? 1) };
      melde(m, eintrag);
      wichtig.push(eintrag);
    }
    m.buecher = { ...(m.buecher ?? {}), [d.id]: b };
    const luecke = Math.log(wertJeAktie(m, d) / Math.max(0.01, listedPrice(m, d.id)));
    push[d.id] = sprung + clamp(luecke, -1, 1) * BOERSE.zug;
  }
  // The paper prints what concerns you; the rest stands on the exchange page.
  const meins = wichtig.filter((x) => (m.stakes?.[x.id]?.shares ?? 0) > 0 || (m.watch ?? []).includes(x.id)).sort((p, q) => Math.abs(q.sprung) - Math.abs(p.sprung));
  for (const x of meins.slice(0, 2)) state.news.unshift({ month, title: x.titel, text: `${x.text} Die Aktie ${x.sprung >= 0 ? "steigt" : "fällt"} um ${pct(Math.abs(x.sprung))}.`, startupIds: [] });
  if (state.news.length > 24) state.news.length = 24;
  return push;
}

// ---------------------------------------------------------------------------
// Thesen
// ---------------------------------------------------------------------------

export function setzeThese(ctx: Ctx, d: ListedDef, art: ThesenArt): void {
  const { state } = ctx;
  const m = state.market;
  if (!THESEN[art]) ctx.fail("Diese These gibt es nicht.");
  if ((m.thesen ?? []).some((t) => t.listedId === d.id && !t.urteil)) ctx.fail(`Zu ${d.name} läuft schon eine These.`);
  if (!(m.stakes?.[d.id]?.shares ?? 0)) ctx.fail("Eine These zählt nur mit eigenem Geld: Kauf zuerst Aktien.");
  const these: These = {
    id: ctx.id("th"),
    listedId: d.id,
    art,
    month: state.month,
    preis: listedPrice(m, d.id),
    index: marktIndex(m),
    yield: d.yield + (m.yieldAdj?.[d.id] ?? 0),
    faellig: state.month + BOERSE.thesenMonate,
  };
  m.thesen = [these, ...(m.thesen ?? [])].slice(0, 20);
}

/** Judges a thesis by the facts since the purchase, apart from whether you made money. */
export function beurteile(state: GameState, t: These): { richtig: boolean; rendite: number; text: string } {
  const m = state.market;
  const d = listedOf(t.listedId, m)!;
  const rendite = listedPrice(m, d.id) / t.preis - 1;
  const markt = marktIndex(m) / t.index - 1;
  const q = buchVon(m, d).q.filter((x) => x.month >= t.month);
  const ueber = q.filter((x) => x.ist > x.erwartet).length;
  let richtig: boolean;
  let warum: string;
  switch (t.art) {
    case "wachstum":
      richtig = q.length > 0 && q.reduce((n, x) => n + x.ist - x.erwartet, 0) > 0;
      warum = `${ueber} von ${q.length} Quartalen lagen über den Schätzungen.`;
      break;
    case "bewertung":
      richtig = rendite - markt >= 0.05;
      warum = `Kurs ${pct(rendite, true)}, der Markt ${pct(markt, true)}.`;
      break;
    case "dividende": {
      const jetzt = d.yield + (m.yieldAdj?.[d.id] ?? 0);
      richtig = jetzt >= t.yield - 1e-9 && rendite >= -0.1;
      warum = `Dividende ${jetzt >= t.yield - 1e-9 ? "gehalten" : "gekürzt"}, Kurs ${pct(rendite, true)}.`;
      break;
    }
    case "wende":
      richtig = q.length >= 2 && q.slice(-2).every((x) => x.ist > x.erwartet);
      warum = q.length >= 2 ? `Die letzten beiden Quartale: ${q.slice(-2).map((x) => pct(x.ist - x.erwartet, true)).join(" und ")} gegen die Schätzung.` : "Es lagen noch keine zwei Quartale vor.";
      break;
    case "uebernahme":
      richtig = (buchVon(m, d).gebot ?? -1) >= t.month;
      warum = richtig ? "Ein Kaufangebot kam." : "Niemand hat geboten.";
      break;
  }
  const fazit = richtig
    ? rendite >= 0
      ? "Richtig gedacht und verdient."
      : "Richtig gedacht, der Kurs sieht es noch nicht."
    : rendite > 0.03
      ? "Verdient, aber aus einem anderen Grund. Das war Glück."
      : "Die These hat nicht getragen.";
  return { richtig, rendite, text: `${warum} ${fazit}` };
}

export function urteile(ctx: Ctx, t: These): void {
  const { state } = ctx;
  const m = state.market;
  const u = beurteile(state, t);
  t.urteil = { month: state.month, ...u };
  const b = m.bilanz ?? { richtig: 0, falsch: 0 };
  m.bilanz = { richtig: b.richtig + (u.richtig ? 1 : 0), falsch: b.falsch + (u.richtig ? 0 : 1) };
  if (u.richtig) ctx.reputation(1);
  const d = listedOf(t.listedId, m)!;
  ctx.mail({
    kind: "news",
    from: "Assistenz",
    subject: `Deine These zu ${d.name}: ${u.richtig ? "richtig" : "falsch"}`,
    body: `„${THESEN[t.art].name}“, gekauft zu ${t.preis.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €. ${u.text} Deine Bilanz: ${m.bilanz.richtig} richtig, ${m.bilanz.falsch} falsch.${u.richtig ? " Vorstände hören dir jetzt eher zu." : ""}`,
    listedId: d.id,
  });
}

export function thesenMonat(ctx: Ctx): void {
  const m = ctx.state.market;
  for (const t of m.thesen ?? []) {
    if (t.urteil) continue;
    if (!listedOf(t.listedId, m)) t.urteil = { month: ctx.state.month, richtig: false, rendite: 0, text: "Die Aktie gibt es nicht mehr." };
    else if (t.faellig <= ctx.state.month) urteile(ctx, t);
  }
}

/** Your record as an investor, -1 to 1; needs three judged theses to count. */
export function gespuer(market: MarketState): number {
  const b = market.bilanz;
  const n = (b?.richtig ?? 0) + (b?.falsch ?? 0);
  return n < 3 ? 0 : (b!.richtig - b!.falsch) / n;
}

// ---------------------------------------------------------------------------
// Dein eigener Börsengang
// ---------------------------------------------------------------------------

export function eigeneNotierung(
  market: MarketState,
  s: { id: string; name: string; sector: string; revenue: number; growth: number; ebitda: number; chef: string },
  price: number,
  month: number,
): ListedDef {
  const umsatz = Math.max(1, s.revenue);
  const marge = s.ebitda > 0 ? clamp((s.ebitda / umsatz) * 0.65, 0.02, 0.4) : 0;
  const d: ListedDef = {
    id: `eigen-${s.id}`,
    name: `${s.name} AG`,
    sector: s.sector,
    shares: BOERSE.eigeneAktien,
    price0: Math.round((price / BOERSE.eigeneAktien) * 100) / 100,
    yield: marge >= 0.06 ? 0.015 : 0,
    beta: 1.2,
    drift: 0,
    vol: 0.045,
    hvMonth: 5,
    ceo: s.chef,
    note: "Deine frühere Beteiligung, von dir an die Börse gebracht.",
    marge,
    kgv: marge > 0 ? clamp(price / (umsatz * marge), 5, 80) : 0,
    wachstum: clamp(s.growth * 12, 0, 0.45),
    produkt: s.sector,
    kuv: price / umsatz,
    startupId: s.id,
  };
  market.eigene = [...(market.eigene ?? []).filter((x) => x.id !== d.id), d];
  market.listed = { ...(market.listed ?? {}), [d.id]: d.price0 };
  market.buecher = { ...(market.buecher ?? {}), [d.id]: buchVon(market, d) };
  melde(market, { month, id: d.id, art: "ereignis", titel: `${d.name} ist an der Börse`, text: `Erster Kurs ${d.price0.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €.`, sprung: 0 });
  return d;
}

/** Price change over the last n months, from the stored history. */
export function kursVor(market: MarketState, id: string, n: number): number | null {
  const h = listedHistory(market, id);
  const alt = h[h.length - 1 - n];
  return alt ? listedPrice(market, id) / alt - 1 : null;
}
