import { estateCity, estateOf, estateRead, extendedCut, GRADE_LABEL, hatHotel, newLease, ownerCash, payFor } from "./estate";
import { reiseHin } from "./fahrt";
import { AUSBAU, DIREKTION, FAELLE, HOTEL_ORTE, MANGEL, NAMEN, SERVICE, type AusbauId, type FallDef, type FallLage, type Gast, type HotelOrt, type Name, type OrtImHaus, type Service, type Wirkung } from "./hotel-texte";
import { mnaRandom } from "./lbo";
import { MARKE, markenSkandal } from "./marke";
import { eur, roundTo, type Ctx } from "./mna-core";
import { bekannter } from "./ruhm";
import type { GameState, Regime } from "./types";
import type { Property } from "./wealth-types";

// Hotels selbst führen: Statt der festen Pacht bekommst du, was das Haus wirklich verdient. Der Betrieb hängt an der
// Immobilie (Property.betrieb). Kredit, Steuer, Holding und Verkauf laufen weiter über estate.ts.

export const HOTEL = {
  /** Umsatz im Verhältnis zur Pacht: Ein Pächter gibt etwa 28 % davon weiter. */
  pachtAnteil: 0.28,
  /** Zu jedem Euro Zimmer kommen Frühstück, Bar und Parken. */
  extras: 1.35,
  fix: 0.387,
  /** Kosten, die mit jedem belegten Zimmer entstehen. */
  variabel: 0.24,
  hoch: 1.05,
  ruhig: 0.92,
  voll: 0.97,
  zugleich: 10,
  preise: [-20, -10, 0, 10, 20, 30, 40],
  uebergang: 0.35,
  fall: { chance: 0.34, pause: 2, frist: 1 },
  mangel: [9, 17] as [number, number],
  mangelRuf: -9,
  gehtAb: 22,
  gruppeAb: 3,
  gruppeMonate: 12,
  verlauf: 24,
  tage: { uebernehmen: 2, besuch: 1, ausbau: 1, verpachten: 1 },
} as const;
/** So stark reagieren Gäste auf den Preis: Wer selbst zahlt, vergleicht. In leeren Monaten vergleichen alle mehr. */
const REAKTION: Record<Gast, { hoch: number; ruhig: number }> = { geschaeft: { hoch: 0.6, ruhig: 0.62 }, urlaub: { hoch: 1, ruhig: 1.32 }, messe: { hoch: 0.45, ruhig: 0.8 } };
const KLIMA: Record<Regime, number> = { boom: 1.05, normal: 1, weak: 0.9, crash: 0.74 };

export interface HotelMonat {
  month: number;
  belegt: number;
  preis: number;
  umsatz: number;
  ergebnis: number;
}
export interface Betrieb {
  seit: number;
  /** Frisch eröffnet: Es dauert, bis man das Haus kennt. */
  neu?: true;
  zimmer: number;
  preis: { hoch: number; ruhig: number };
  service: Service;
  name: Name;
  nameSeit?: number;
  direktion?: { id: string; treue: number; seit: number };
  kandidaten: string[];
  ruf: number;
  ausbau: { id: AusbauId; fertig: number }[];
  mangel?: { id: string; seit: number; gefunden?: true };
  naechsterMangel: number;
  gesucht?: number;
  besucht?: number;
  fall?: { id: string; bis: number };
  letzter: number;
  war: string[];
  spaeter: { month: number; text: string; w: Wirkung }[];
  nachfrage: { plus: number; bis: number; grund: string }[];
  /** Einmaliges aus Entscheidungen, geht mit dem nächsten Monatsergebnis durch die Kasse. */
  einmal: number;
  /** Ergebnis im Verhältnis zu dem eines ordentlich geführten Hauses, geglättet. Davon hängt der Wert ab. */
  guete: number;
  verlauf: HotelMonat[];
  log: { month: number; text: string; gut: boolean }[];
}
export type HotelAction =
  | { type: "hotel"; move: "uebernehmen"; id: string; direktion: string }
  | { type: "hotel"; move: "fuehren"; id: string; hoch: number; ruhig: number; service: Service }
  | { type: "hotel"; move: "direktion"; id: string; direktion: string }
  | { type: "hotel"; move: "name"; id: string; name: Name }
  | { type: "hotel"; move: "ausbau"; id: string; ausbau: AusbauId }
  | { type: "hotel"; move: "suchen"; id: string; wo: OrtImHaus }
  | { type: "hotel"; move: "beheben"; id: string }
  | { type: "hotel"; move: "besuchen"; id: string }
  | { type: "hotel"; move: "fall"; id: string; wahl: 0 | 1 | 2 }
  | { type: "hotel"; move: "verpachten"; id: string };

type Hotel = Property & { betrieb: Betrieb };
const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const direktionOf = (id: string) => DIREKTION.find((d) => d.id === id)!;
export const mangelOf = (id: string) => MANGEL.find((m) => m.id === id)!;
export const fallOf = (id: string) => FAELLE.find((f) => f.id === id)!;
export const hotelOrt = (city: string): HotelOrt => HOTEL_ORTE[city] ?? HOTEL_ORTE.hamburg!;
export const gefuehrt = (state: GameState): Hotel[] => estateRead(state).owned.filter((p): p is Hotel => hatHotel(p));
const imJahr = (month: number) => (((month - 1) % 12) + 12) % 12;

/** Nachfrage im Monat gegen den Jahresschnitt. */
export function saison(ort: HotelOrt, month: number): number {
  return (ort.saison[imJahr(month)]! * 12) / ort.saison.reduce((a, b) => a + b, 0);
}
export const phase = (s: number): "hoch" | "ruhig" | "mittel" => (s >= HOTEL.hoch ? "hoch" : s < HOTEL.ruhig ? "ruhig" : "mittel");

/** Normaler Umsatz im Monat: hängt an der Pacht, die das Haus wert wäre. */
export const normUmsatz = (p: Pick<Property, "rent">): number => p.rent / 12 / HOTEL.pachtAnteil;
/** Übliches Ergebnis eines ordentlich geführten Hauses im Jahr, vor Instandhaltung und Kredit. */
export const normErgebnis = (p: Pick<Property, "rent">): number => normUmsatz(p) * 12 * (1 - HOTEL.fix - 0.013 - HOTEL.variabel);

/** So viele Zimmer hat das Haus. Bei gekauften Häusern steht nur die Zahl der Mieter dabei, also aus Pacht und Preis der Stadt. */
export function zimmerZahl(p: Property): number {
  if (p.gebaut) return p.units;
  const o = hotelOrt(p.city);
  return Math.max(24, Math.round((normUmsatz(p) * 12) / (365 * o.auslastung * o.zimmer * (0.8 + p.condition * 0.06) * HOTEL.extras)));
}

// ---------------------------------------------------------------------------
// Rechnen
// ---------------------------------------------------------------------------

/** Was am Haus gebaut und schon offen ist. */
const offen = (b: Betrieb, month: number) => b.ausbau.filter((a) => a.fertig <= month).map((a) => AUSBAU[a.id]);
const teil = (d: (typeof AUSBAU)[AusbauId], ruf: number) => (d.abRuf && ruf < d.abRuf ? 0.5 : 1);

export interface Lauf {
  belegt: number;
  preis: number;
  umsatz: number;
  kosten: number;
  gebuehr: number;
  ergebnis: number;
}
/** Ein Monat im Hotel. Dieselbe Rechnung zeigt die Vorschau und bucht das Ergebnis. */
export function monatsLauf(state: GameState, p: Hotel, month: number, opts: { ruf?: number; ruhe?: boolean } = {}): Lauf {
  const b = p.betrieb;
  const o = hotelOrt(p.city);
  const norm = normUmsatz(p);
  const ruf = opts.ruf ?? b.ruf;
  const s = saison(o, month);
  const f = phase(s);
  const auf = f === "hoch" ? b.preis.hoch / 100 : f === "ruhig" ? b.preis.ruhig / 100 : 0;
  const name = NAMEN[b.name];
  const bau = offen(b, month);
  const klima = opts.ruhe ? 1 : KLIMA[state.market.regime] * (p.shock && p.shock.until >= month ? 0.88 : 1);
  const anlauf = opts.ruhe ? 1 : Math.min(1, b.neu ? 0.6 + (month - b.seit) * 0.045 : 0.86 + (month - b.seit) * 0.035);
  const mehr = bau.reduce((n, d) => n + teil(d, ruf) * ((Object.keys(o.gaeste) as Gast[]).reduce((k, g) => k + (d.nachfrage?.[g] ?? 0) * o.gaeste[g], 0) + (f === "ruhig" ? (d.ruhig ?? 0) : 0)), 0);
  const marke = b.name === "eigen" ? (state.marke?.kraft ?? 0) * 0.0013 : 0;
  const zeit = opts.ruhe ? 0 : b.nachfrage.filter((n) => n.bis >= month).reduce((n, x) => n + x.plus / 100, 0);
  const zufall = opts.ruhe ? 1 : 1 + (mnaRandom({ ...state, month } as GameState, `gaeste|${p.id}|${month}`)() - 0.5) * 0.07;
  const reaktion = (Object.keys(o.gaeste) as Gast[]).reduce((n, g) => n + o.gaeste[g] * REAKTION[g][f === "hoch" ? "hoch" : "ruhig"], 0);
  const wunsch = o.auslastung * s * klima * anlauf * Math.pow(1 + auf, -reaktion) * (1 + (ruf - 78) * 0.007) * (1 + name.nachfrage * (f === "ruhig" ? 1.5 : 0.75)) * (1 + marke) * (1 + mehr) * (1 + zeit) * zufall;
  const belegt = klemm(wunsch, 0.04, HOTEL.voll);
  const zimmer = b.zimmer * (1 + bau.reduce((n, d) => n + (d.zimmer ?? 0), 0));
  const adr0 = (norm * 12) / (b.zimmer * 365 * o.auslastung * HOTEL.extras);
  const preis = adr0 * (1 + auf) * (1 + name.preis) * (1 + bau.reduce((n, d) => n + (d.preis ?? 0) * teil(d, ruf), 0));
  const zimmerUmsatz = belegt * zimmer * (365 / 12) * preis;
  const extras = belegt * zimmer * (365 / 12) * adr0 * (HOTEL.extras - 1);
  const zusatz = bau.reduce((n, d) => n + (d.umsatz ?? 0) * norm * teil(d, ruf) * (0.7 + 0.3 * klima), 0);
  const zusatzKosten = bau.reduce((n, d) => n + (d.umsatz ?? 0) * norm * (1 - (d.marge ?? 0)), 0);
  const umsatz = zimmerUmsatz + extras + zusatz;
  const chef = b.direktion ? direktionOf(b.direktion.id) : { kosten: 0.015, gehalt: 0.01 };
  const gebuehr = (zimmerUmsatz + extras) * name.gebuehr;
  const kosten = norm * (HOTEL.fix + SERVICE[b.service].kosten + chef.kosten + chef.gehalt) + (norm * HOTEL.variabel * belegt * zimmer) / (o.auslastung * b.zimmer) + zusatzKosten + gebuehr;
  return { belegt, preis: Math.round(preis), umsatz: Math.round(umsatz), kosten: Math.round(kosten), gebuehr: Math.round(gebuehr), ergebnis: Math.round(umsatz - kosten) };
}

/** Wohin sich die Bewertung bewegt, und warum. */
export function rufTeile(p: Hotel, month: number): { label: string; wert: number }[] {
  const b = p.betrieb;
  const chef = b.direktion ? direktionOf(b.direktion.id) : null;
  const auf = (b.preis.hoch * 1.3 + b.preis.ruhig * 0.7) / 100;
  const teuer = auf > 0 ? -auf * (b.service === "erstklassig" ? 4 : b.service === "gut" ? 9 : 14) : auf * 14;
  return [
    { label: "Zustand des Hauses", wert: 54 + p.condition * 4.6 },
    { label: `Service: ${SERVICE[b.service].name.toLowerCase()}`, wert: SERVICE[b.service].ruf },
    { label: chef ? chef.name : "Keine Direktion", wert: chef ? chef.ruf : -6 },
    { label: auf > 0 ? "Höhere Preise, höhere Erwartungen" : "Billige Preise ziehen andere Gäste an", wert: Math.round(teuer * 10) / 10 },
    { label: "Was du ausgebaut hast", wert: offen(b, month).reduce((n, d) => n + (d.ruf ?? 0), 0) },
    { label: "Etwas stimmt im Haus nicht", wert: b.mangel ? HOTEL.mangelRuf : 0 },
    { label: "Umbau: Lärm und Staub", wert: b.ausbau.some((a) => a.fertig > month) || (p.renovating ?? 0) >= month ? -4 : 0 },
  ].filter((t) => Math.abs(t.wert) >= 0.5);
}
export const rufZiel = (p: Hotel, month: number): number => klemm(rufTeile(p, month).reduce((n, t) => n + t.wert, 0), 30, 98);

/** Ein ganzes Jahr nach heutigem Stand, ohne Zufall und Klima. */
export function jahresLauf(state: GameState, p: Hotel, ruf = rufZiel(p, state.month)): { ergebnis: number; umsatz: number; belegt: number; preis: number } {
  const l = Array.from({ length: 12 }, (_, i) => monatsLauf(state, p, state.month + i, { ruf, ruhe: true }));
  const naechte = l.reduce((n, x) => n + x.belegt, 0);
  return { ergebnis: l.reduce((n, x) => n + x.ergebnis, 0), umsatz: l.reduce((n, x) => n + x.umsatz, 0), belegt: naechte / 12, preis: Math.round(l.reduce((n, x) => n + x.preis * x.belegt, 0) / naechte) };
}

/** Selbst gebaut und gerade eröffnet: Der Pächter ist noch nicht eingezogen. */
export const frisch = (p: Property, month: number): boolean => p.gebaut !== undefined && month - p.bought <= 2;
/** Der Pächter geht nicht umsonst: Er verliert die Jahre, die noch im Vertrag stehen. */
export function abloese(p: Property, month: number): number {
  if (!p.lease || p.betrieb || frisch(p, month)) return 0;
  const jahre = Math.max(0, (p.lease.until - month + 1) / 12);
  return roundTo(p.rent * p.lease.share * Math.min(1.1, 0.15 + jahre * 0.08) * (p.lease.grade === "C" ? 0.45 : p.lease.grade === "B" ? 0.8 : 1), 1000);
}
export const uebergang = (p: Property): number => roundTo(normUmsatz(p) * HOTEL.uebergang, 1000);
export const ausbauKosten = (state: GameState, p: Property, id: AusbauId): number => roundTo(p.price * (p.rent / p.rent0) * AUSBAU[id].kosten, 10_000);

export function nameSperre(state: GameState, p: Hotel, name: Name): string | null {
  const d = NAMEN[name];
  if (name === "eigen" && !state.marke) return "Du hast noch keine Marke. Gründe sie unter „Deine Marke“.";
  if (d.zustand && p.condition < d.zustand) return d.zustand === 5 ? "Verlangt ein Haus wie neu. Erst sanieren." : "Verlangt einen besseren Zustand. Erst sanieren.";
  if (d.ruf && p.betrieb.ruf < d.ruf) return `Verlangt eine Bewertung ab ${note(d.ruf)}. Du stehst bei ${note(p.betrieb.ruf)}.`;
  if (d.service && p.betrieb.service !== d.service) return `Verlangt den Service „${SERVICE[d.service].name}“.`;
  return null;
}
/** Aus einem laufenden Vertrag kaufst du dich mit einer Jahresgebühr frei. */
export function nameAusstieg(p: Hotel, month: number): number {
  const d = NAMEN[p.betrieb.name];
  if (!d.jahre || p.betrieb.nameSeit === undefined || month - p.betrieb.nameSeit >= d.jahre * 12) return 0;
  return roundTo(normUmsatz(p) * 12 * d.gebuehr, 1000);
}
export const note = (ruf: number): string => (ruf / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Gehört der Betrieb deiner eigenen Gruppe? Ist sie verkauft, ist sie ein Pächter wie jeder andere. */
export const inGruppe = (state: GameState, p: Property): boolean => p.gruppe !== undefined && state.startups.some((s) => s.id === p.gruppe && s.status === "active");

export function uebernahmeSperre(state: GameState, p: Property): string | null {
  if (gefuehrt(state).length >= HOTEL.zugleich) return `Mehr als ${HOTEL.zugleich} Häuser führst du nicht einzeln. Leg sie in eine Hotelgruppe.`;
  if ((p.renovating ?? 0) >= state.month) return "Hier wird gerade umgebaut.";
  if (inGruppe(state, p)) return "Das Haus gehört zu deiner Hotelgruppe.";
  return null;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

const schreibe = (state: GameState, p: Hotel, text: string, gut = true) => {
  p.betrieb.log = [{ month: state.month, text, gut }, ...p.betrieb.log].slice(0, 20);
};

function zahle(ctx: Ctx, p: Property, betrag: number, wofuer: string): void {
  const da = ownerCash(ctx.state, p);
  if (da < betrag) ctx.fail(`${wofuer} kostet ${eur(betrag)}, auf dem Konto des Eigentümers sind ${eur(Math.max(0, da))}.`);
  payFor(ctx.state, p, betrag);
}

/** Drei Leute, die gerade frei sind. */
export function bewerber(state: GameState, id: string): string[] {
  const belegt = new Set(gefuehrt(state).flatMap((p) => (p.betrieb.direktion ? [p.betrieb.direktion.id] : [])));
  const frei = DIREKTION.filter((d) => !belegt.has(d.id));
  const r = mnaRandom(state, `direktion|${id}|${Math.floor(state.month / 3)}`);
  return frei.map((d) => ({ d, k: r() })).sort((a, b) => a.k - b.k).slice(0, 3).map((x) => x.d.id);
}

function wirke(ctx: Ctx, p: Hotel, w: Wirkung, grund: string): void {
  const b = p.betrieb;
  if (w.geld) b.einmal += Math.round(normUmsatz(p) * w.geld);
  if (w.ruf) b.ruf = klemm(b.ruf + w.ruf, 20, 99);
  if (w.nachfrage) b.nachfrage.push({ plus: w.nachfrage[0], bis: ctx.state.month + w.nachfrage[1] - 1, grund });
  if (w.treue && b.direktion) b.direktion.treue = klemm(b.direktion.treue + w.treue, 0, 100);
  if (w.bekannt) bekannter(ctx, w.bekannt, `${p.name} im Gespräch`);
  if (w.skandal && b.name === "eigen") markenSkandal(ctx, `Ärger im ${p.name}`, w.skandal);
}

export function entscheide(ctx: Ctx, p: Hotel, wahl: number, selbst: boolean): void {
  const { state } = ctx;
  const b = p.betrieb;
  const d = fallOf(b.fall!.id);
  const w = d.wahl[wahl]!;
  wirke(ctx, p, w.w, d.titel);
  if (w.spaeter) {
    const ruhe = b.direktion ? direktionOf(b.direktion.id).ruhe : 0;
    const gut = mnaRandom(state, `hotelfall|${p.id}|${d.id}|${state.month}`)() < Math.min(0.96, w.spaeter.chance + ruhe * 0.6);
    const x = gut ? w.spaeter.gut : w.spaeter.schlecht;
    b.spaeter.push({ month: state.month + w.spaeter.nach, text: x.text, w: x.w });
  }
  schreibe(state, p, `${d.titel}. ${selbst ? `Du: ${w.label}.` : `Du hast dich nicht gemeldet, die Direktion entscheidet: ${w.label}.`} ${w.sagt}`, selbst);
  delete b.fall;
  b.letzter = state.month;
}

/** Ein leeres Betriebsbuch für ein Haus, das du ab jetzt selbst führst. */
export function starteBetrieb(state: GameState, p: Property, direktion: string, neu: boolean): Hotel {
  const r = mnaRandom(state, `hotelstart|${p.id}`);
  delete p.lease;
  delete p.letting;
  delete p.gruppe;
  p.anchorShare = 0;
  p.betrieb = {
    seit: state.month,
    ...(neu ? { neu: true as const } : {}),
    zimmer: zimmerZahl(p),
    preis: { hoch: 0, ruhig: 0 },
    service: "gut",
    name: "ohne",
    direktion: { id: direktion, treue: 62, seit: state.month },
    kandidaten: [],
    ruf: Math.round(52 + p.condition * 4.6),
    ausbau: [],
    naechsterMangel: state.month + (neu ? 12 : 1 + Math.floor(r() * 4)),
    letzter: state.month,
    war: [],
    spaeter: [],
    nachfrage: [],
    einmal: 0,
    guete: 0.85,
    verlauf: [],
    log: [],
  };
  return p as Hotel;
}

export function playHotel(ctx: Ctx, a: HotelAction): void {
  const { state } = ctx;
  const p = estateOf(state).owned.find((x) => x.id === a.id);
  if (!p || p.kind !== "hotel") return ctx.fail("Dieses Hotel gehört dir nicht.");
  if (a.move === "uebernehmen") {
    if (hatHotel(p)) return ctx.fail("Dieses Haus führst du schon selbst.");
    const why = uebernahmeSperre(state, p);
    if (why) return ctx.fail(why);
    if (!bewerber(state, p.id).includes(a.direktion)) return ctx.fail("Diese Person ist nicht mehr frei.");
    const preis = abloese(p, state.month) + uebergang(p);
    const alt = p.lease?.tenant;
    ctx.spend("estate", `Übernahme ${p.name}`, HOTEL.tage.uebernehmen);
    zahle(ctx, p, preis, "Die Übernahme");
    p.invested += preis;
    const gekuerzt = p.owner !== undefined && extendedCut(state, p.owner);
    const neu = frisch(p, state.month);
    const h = starteBetrieb(state, p, a.direktion, neu);
    schreibe(state, h, `${neu ? "Die Türen gehen auf." : alt ? `${alt} ist raus, das Team bleibt.` : "Das Haus stand leer."} ${direktionOf(a.direktion).name} fängt an.`);
    ctx.lesson("hotelbetrieb");
    if (gekuerzt) ctx.lesson("hotelsteuer");
    return;
  }
  if (!hatHotel(p)) return ctx.fail("Dieses Haus ist verpachtet.");
  const b = p.betrieb;
  switch (a.move) {
    case "fuehren": {
      if (!(HOTEL.preise as readonly number[]).includes(a.hoch) || !(HOTEL.preise as readonly number[]).includes(a.ruhig)) return ctx.fail("Diesen Preis gibt es nicht.");
      const verlangt = NAMEN[b.name].service;
      if (verlangt && a.service !== verlangt) return ctx.fail(`${NAMEN[b.name].name} verlangt den Service „${SERVICE[verlangt].name}“.`);
      if (a.service !== b.service) schreibe(state, p, `Service jetzt: ${SERVICE[a.service].name}.`);
      b.preis = { hoch: a.hoch, ruhig: a.ruhig };
      b.service = a.service;
      return;
    }
    case "direktion": {
      if (b.direktion) return ctx.fail("Die Stelle ist besetzt.");
      if (!b.kandidaten.includes(a.direktion) || gefuehrt(state).some((x) => x.betrieb.direktion?.id === a.direktion)) return ctx.fail("Diese Person ist nicht mehr frei.");
      b.direktion = { id: a.direktion, treue: 62, seit: state.month };
      b.kandidaten = [];
      schreibe(state, p, `${direktionOf(a.direktion).name} übernimmt die Direktion.`);
      return;
    }
    case "name": {
      if (a.name === b.name) return ctx.fail("Der Name hängt schon dort.");
      const why = nameSperre(state, p, a.name);
      if (why) return ctx.fail(why);
      const preis = nameAusstieg(p, state.month) + (a.name === "eigen" ? MARKE.schild : 0);
      if (preis > 0) zahle(ctx, p, preis, "Der Wechsel");
      b.name = a.name;
      b.nameSeit = state.month;
      if (a.name !== "ohne") schreibe(state, p, `Über der Tür steht jetzt ${a.name === "eigen" ? state.marke!.name : NAMEN[a.name].name}.`);
      else schreibe(state, p, "Das Haus trägt wieder nur seinen eigenen Namen.");
      ctx.lesson("hotelmarke");
      return;
    }
    case "ausbau": {
      if (b.ausbau.some((x) => x.id === a.ausbau)) return ctx.fail("Das gibt es in diesem Haus schon.");
      if (b.ausbau.some((x) => x.fertig > state.month)) return ctx.fail("Hier wird schon gebaut. Eins nach dem anderen, sonst schläft niemand mehr.");
      const preis = ausbauKosten(state, p, a.ausbau);
      ctx.spend("estate", `${AUSBAU[a.ausbau].name}, ${p.name}`, HOTEL.tage.ausbau);
      zahle(ctx, p, preis, AUSBAU[a.ausbau].name);
      p.invested += preis;
      if (p.basis !== undefined) p.basis += preis;
      else p.costs += preis;
      b.ausbau.push({ id: a.ausbau, fertig: state.month + AUSBAU[a.ausbau].monate });
      schreibe(state, p, `${AUSBAU[a.ausbau].name}: Die Arbeiten beginnen, fertig in ${AUSBAU[a.ausbau].monate} Monaten.`);
      return;
    }
    case "suchen": {
      if (b.gesucht === state.month) return ctx.fail("Diesen Monat wurde schon gesucht.");
      if (b.mangel?.gefunden) return ctx.fail("Ihr habt es schon gefunden.");
      b.gesucht = state.month;
      if (b.mangel && mangelOf(b.mangel.id).wo === a.wo) {
        b.mangel.gefunden = true;
        schreibe(state, p, `Gefunden: ${mangelOf(b.mangel.id).titel}. ${mangelOf(b.mangel.id).text}`, false);
      } else schreibe(state, p, `Gesucht und nichts gefunden: ${{ zimmer: "In den Zimmern", empfang: "Am Empfang", kueche: "In der Küche", technik: "Im Keller" }[a.wo]} ist alles in Ordnung.`);
      return;
    }
    case "beheben": {
      if (!b.mangel?.gefunden) return ctx.fail("Ihr wisst noch nicht, woran es liegt.");
      const m = mangelOf(b.mangel.id);
      zahle(ctx, p, mangelKosten(p), "Die Reparatur");
      behoben(state, p);
      schreibe(state, p, `${m.titel}: erledigt. Die Gäste merken es zuerst.`);
      return;
    }
    case "besuchen": {
      if (b.besucht !== undefined && state.month - b.besucht < 3) return ctx.fail("Du warst gerade erst dort. In einem Vierteljahr siehst du wieder mehr.");
      const ort = estateCity(p.city).name;
      reiseHin(ctx, `hotel|${p.id}|${state.month}`, ort, `Besuch ${p.name}`, "estate", HOTEL.tage.besuch, 99);
      ctx.spend("estate", `Besuch ${p.name}`, HOTEL.tage.besuch);
      warDa(state, p);
      return;
    }
    case "fall":
      if (!b.fall) return ctx.fail("Hier wartet gerade nichts auf dich.");
      entscheide(ctx, p, a.wahl, true);
      return;
    case "verpachten": {
      const preis = nameAusstieg(p, state.month);
      ctx.spend("estate", `Verpachtung ${p.name}`, HOTEL.tage.verpachten);
      if (preis > 0) zahle(ctx, p, preis, "Der Ausstieg aus dem Markenvertrag");
      // Wer ein gut laufendes Haus übergibt, bekommt mehr Pacht.
      const f = klemm(0.55 + b.guete * 0.45, 0.8, 1.2);
      p.rent = Math.round(p.rent * f);
      p.anchorShare = 0.92;
      p.lease = newLease(mnaRandom(state, `verpachten|${p.id}`), "hotel", state.month, 0.92, [15, 20], b.guete >= 1, 2);
      delete (p as Property).betrieb;
      ctx.mail({ kind: "system", from: "Makler", subject: `${p.name} ist verpachtet`, body: `${p.lease.tenant} (Bonität ${GRADE_LABEL[p.lease.grade]}) übernimmt Haus und Team und zahlt ${eur(p.rent * 0.92)} Pacht im Jahr${f > 1.02 ? ", mehr als zuvor, weil das Haus gut läuft" : f < 0.98 ? ", weniger als zuvor, weil das Haus schlecht lief" : ""}. Die ersten zwei Monate sind pachtfrei.` });
      return;
    }
  }
}

export const mangelKosten = (p: Hotel): number => (p.betrieb.mangel ? roundTo(normUmsatz(p) * mangelOf(p.betrieb.mangel.id).kosten, 1000) : 0);
function behoben(state: GameState, p: Hotel): void {
  const b = p.betrieb;
  delete b.mangel;
  const r = mnaRandom(state, `naechstermangel|${p.id}|${state.month}`);
  b.naechsterMangel = state.month + HOTEL.mangel[0] + Math.floor(r() * (HOTEL.mangel[1] - HOTEL.mangel[0]));
  b.ruf = Math.min(99, b.ruf + 3);
}

/** Eine Nacht im eigenen Haus: Du siehst, was dir niemand sagt. */
export function warDa(state: GameState, p: Hotel): void {
  const b = p.betrieb;
  b.besucht = state.month;
  b.ruf = Math.min(99, b.ruf + 1.5);
  if (b.direktion) b.direktion.treue = Math.min(100, b.direktion.treue + 6);
  if (b.mangel && !b.mangel.gefunden) {
    b.mangel.gefunden = true;
    const m = mangelOf(b.mangel.id);
    schreibe(state, p, `Deine Nacht im Haus. ${m.titel}: ${m.text}`, false);
  } else schreibe(state, p, `Deine Nacht im Haus. Um sieben sitzt du beim Frühstück, und niemand hat es vorher gewusst. ${b.mangel ? `Das mit „${mangelOf(b.mangel.id).titel}“ merkst du selbst.` : b.ruf >= 82 ? "Es stimmt alles, bis zum Löffel." : "Ordentlich. Mehr noch nicht."}`);
}

// ---------------------------------------------------------------------------
// Monat
// ---------------------------------------------------------------------------

/** Ergebnis dieses Monats für estate.ts: ersetzt die Pacht. */
export function hotelErtrag(state: GameState, p: Hotel, month: number): number {
  const b = p.betrieb;
  const l = monatsLauf(state, p, month);
  const ergebnis = l.ergebnis + b.einmal;
  b.einmal = 0;
  b.verlauf = [...b.verlauf, { month, belegt: Math.round(l.belegt * 1000) / 1000, preis: l.preis, umsatz: l.umsatz, ergebnis }].slice(-HOTEL.verlauf);
  // Ein Käufer rechnet mit dem laufenden Jahr, nicht mit einem Monat: gegen die Saison gerechnet und geglättet.
  const jahr = jahresLauf(state, p, b.ruf).ergebnis / Math.max(1, normErgebnis(p));
  b.guete = Math.round((b.guete * 0.88 + klemm(jahr, 0, 2) * 0.12) * 1000) / 1000;
  p.occupancy = l.belegt;
  return ergebnis;
}

export function fallLage(state: GameState, p: Hotel): FallLage {
  const b = p.betrieb;
  const o = hotelOrt(p.city);
  return { saison: saison(o, state.month + 1), gaeste: o.gaeste, ruf: b.ruf, zustand: p.condition, service: b.service, name: b.name, ausbau: b.ausbau.filter((x) => x.fertig <= state.month).map((x) => x.id), treue: b.direktion?.treue ?? 0, flaute: state.market.regime === "weak" || state.market.regime === "crash", alter: state.month - b.seit };
}
function ziehe(state: GameState, p: Hotel, andere: string[]): FallDef | undefined {
  const x = fallLage(state, p);
  const passt = FAELLE.filter((f) => !p.betrieb.war.includes(f.id) && !andere.includes(f.id) && (!f.wenn || f.wenn(x)));
  // Was genau zu diesem Haus passt, kommt eher als das Allgemeine.
  const topf = passt.flatMap((f) => (f.wenn ? [f, f] : [f]));
  return topf[Math.floor(mnaRandom(state, `hotelfall-zieh|${p.id}|${state.month}`)() * topf.length)];
}

export function hotelMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const alle = gefuehrt(state);
  if (alle.length === 0) return;
  let wartet = alle.filter((p) => p.betrieb.fall).length;
  const juengst = alle.flatMap((p) => p.betrieb.war.slice(-2));
  for (const p of alle) {
    const b = p.betrieb;
    const r = mnaRandom(state, `hotelmonat|${p.id}|${state.month}`);
    if (b.fall && b.fall.bis < state.month) {
      const chef = b.direktion ? direktionOf(b.direktion.id) : undefined;
      const wert = (w: Wirkung) => (w.geld ?? 0) * (chef && chef.kosten < 0 ? 60 : 15) + (w.ruf ?? 0) * (chef && chef.kosten < 0 ? 0.6 : 1);
      const d = fallOf(b.fall.id);
      entscheide(ctx, p, d.wahl.reduce((n, w, i) => (wert(w.w) > wert(d.wahl[n]!.w) ? i : n), 0), false);
      wartet -= 1;
    }
    for (const s of b.spaeter.filter((x) => x.month <= state.month)) {
      wirke(ctx, p, s.w, "Folge einer früheren Entscheidung");
      const gut = (s.w.ruf ?? 0) + (s.w.geld ?? 0) * 30 + (s.w.nachfrage?.[0] ?? 0) >= 0;
      schreibe(state, p, s.text, gut);
      notes.push(`${p.name}: ${s.text}`);
    }
    b.spaeter = b.spaeter.filter((x) => x.month > state.month);
    b.nachfrage = b.nachfrage.filter((x) => x.bis > state.month);
    for (const a of b.ausbau.filter((x) => x.fertig === state.month + 1)) {
      schreibe(state, p, `${AUSBAU[a.id].name}: eröffnet.`);
      ctx.mail({ kind: "system", from: `Direktion ${p.name}`, subject: `${p.name}: ${AUSBAU[a.id].name} ist offen`, body: `Die ersten Gäste waren schon drin. ${AUSBAU[a.id].text}`, action: "hotel" });
      if (a.id === "pool" || a.id === "bar") bekannter(ctx, 0.6, `${AUSBAU[a.id].name} im ${p.name}`);
    }
    b.ruf = Math.round((b.ruf + (rufZiel(p, state.month) - b.ruf) * 0.1) * 100) / 100;
    if (!b.mangel && state.month >= b.naechsterMangel) {
      const wahl = MANGEL.filter((m) => p.condition < 5 || m.wo !== "technik");
      b.mangel = { id: wahl[Math.floor(r() * wahl.length)]!.id, seit: state.month };
    }
    const d = NAMEN[b.name];
    if (d.ruf && b.ruf < d.ruf - 7) {
      ctx.mail({ kind: "system", from: d.name, subject: `${p.name}: Wir nehmen unseren Namen ab`, body: `Die Bewertung steht bei ${note(b.ruf)}, vereinbart waren mindestens ${note(d.ruf)}. Unser Schild ist am Monatsende weg, und mit ihm der höhere Zimmerpreis.`, action: "hotel" });
      b.name = "ohne";
      schreibe(state, p, `${d.name} hat den Vertrag beendet.`, false);
    }
    if (b.direktion) {
      b.direktion.treue = klemm(b.direktion.treue - 0.5 + (b.guete > 1.05 ? 0.3 : 0), 0, 100);
      if (b.direktion.treue < HOTEL.gehtAb && r() < 0.22) {
        const weg = direktionOf(b.direktion.id).name;
        delete b.direktion;
        b.kandidaten = bewerber(state, p.id);
        schreibe(state, p, `${weg} hat gekündigt. Die Stellvertretung hält den Laden zusammen.`, false);
        ctx.mail({ kind: "system", from: weg, subject: `${p.name}: Meine Kündigung`, body: `Ich höre zum Monatsende auf. Es war zuletzt viel, und ich hatte nicht den Eindruck, dass es jemand sieht. Drei Leute haben sich schon gemeldet. Bis du entscheidest, kostet jeder Monat Geld und Gäste.`, action: "hotel" });
      }
    }
    if (!b.direktion && b.kandidaten.length === 0) b.kandidaten = bewerber(state, p.id);
    if (!b.fall && wartet < 2 && state.month - b.letzter >= HOTEL.fall.pause && r() < HOTEL.fall.chance / Math.sqrt(alle.length)) {
      let f = ziehe(state, p, juengst);
      if (!f) {
        b.war = b.war.slice(-6);
        f = ziehe(state, p, juengst);
      }
      if (f) {
        b.fall = { id: f.id, bis: state.month + 1 + HOTEL.fall.frist };
        b.war.push(f.id);
        juengst.push(f.id);
        wartet += 1;
        ctx.mail({ kind: "system", from: b.direktion ? direktionOf(b.direktion.id).name : `Stellvertretung ${p.name}`, subject: `${p.name}: ${f.titel}`, body: `${f.text} ${f.grund} Sag mir, wie wir es machen. Höre ich nichts, entscheide ich.`, action: "hotel" });
      }
    }
  }
}

export const hotelAufgaben = (state: GameState): number => gefuehrt(state).filter((p) => p.betrieb.fall || p.betrieb.mangel?.gefunden || !p.betrieb.direktion).length;
