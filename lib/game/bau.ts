import { ARCHITEKTEN, KLASSE, LAGE, MAENGEL, NACHBARN, NUTZUNG, ORTE, VORFAELLE, ZUSAGEN, type ArchitektId, type FolgeDef, type Klasse, type Lage, type MangelId, type Nutzung, type OrtDef, type OrtId, type Zusage } from "./bau-texte";
import { controlPct } from "./captable";
import { bankDiscount, COVENANT_ICR, estateOf, KINDS, marketRate, paymentOf, PREMIUM, rateFor, zinsNiveau } from "./estate";
import { mnaRandom } from "./lbo";
import { between, eur, roundTo, type Ctx } from "./mna-core";
import { bekannter } from "./ruhm";
import { zahleAus } from "./scout";
import { szeneKasse, szeneZahler } from "./szene";
import { book, bookEstateSale } from "./tax";
import type { GameState, Regime, Startup } from "./types";
import type { EstateKind, Property, TenantGrade } from "./wealth-types";

// Selbst bauen: Grundstück, Baurecht, Entwurf und Geld, Baustelle, Eröffnung. Ein fertiges Haus wird verkauft
// oder eine normale Immobilie mit Mietern, Kredit und Steuer (estate.ts).

export const BAU = {
  /** Ab diesem Vermögen gibt dir eine Bank einen Baukredit. */
  ab: 5_000_000,
  zugleich: 3,
  angebote: 4,
  /** Notar, Steuer und Makler auf das Grundstück. */
  erwerb: 0.09,
  /** Planung, Gutachten und Gebühren auf die reinen Baukosten. */
  neben: 0.15,
  pruefen: 0.006,
  mangelChance: 0.34,
  /** Jede Etage über der achten macht das Bauen teurer. */
  hoehe: 0.004,
  recht: { monate: 4, anhoerung: 7, nochmal: 6, mehr: 0.5 },
  tage: { kauf: 2, antrag: 1, anhoerung: 1, start: 2, verkauf: 1 },
  vorfall: { chance: 0.24, pause: 2, frist: 1 },
  ausbauAb: 0.7,
  /** Anteil, den du ohne, mit einem Drittel und mit zwei Dritteln Vorverkauf selbst einbringst. */
  eigen: { 0: 0.35, 30: 0.27, 60: 0.2 } as Record<Vorverkauf, number>,
  aufschlag: { 0: 0.024, 30: 0.017, 60: 0.012 } as Record<Vorverkauf, number>,
  vorabRabatt: 0.05,
  eigeneFirma: 0.04,
  einzeln: 6,
  amStueck: 0.93,
  verkaufskosten: 0.025,
  bestandskredit: 0.6,
  regime: { boom: 1.05, normal: 1, weak: 0.95, crash: 0.87 } as Record<Regime, number>,
} as const;

export type Vorverkauf = 0 | 30 | 60;
export type Ausbau = "sparen" | "plan" | "mehr";
export const AUSBAU: Record<Ausbau, { name: string; text: string; geld: number; guete: number; wert: number }> = {
  sparen: { name: "Sparen", text: "Günstigere Böden, Bäder und Leitungen. Man sieht es erst später.", geld: -0.045, guete: -20, wert: -0.01 },
  plan: { name: "Wie geplant", text: "Genau das, was im Prospekt steht.", geld: 0, guete: 0, wert: 0 },
  mehr: { name: "Nachlegen", text: "Bessere Küchen, leisere Türen, ein Garten im Hof.", geld: 0.04, guete: 14, wert: 0.045 },
};

export interface Grundstueck {
  id: string;
  ort: OrtId;
  platz: string;
  lage: Lage;
  hoehe: number;
  etage: number;
  preis: number;
  bis: number;
  /** Jemand anderes will es auch. */
  begehrt?: true;
  mangel?: MangelId;
  geprueft?: true;
}
export interface Vorfall {
  id: string;
  bis: number;
}
export interface Bauprojekt {
  id: string;
  name: string;
  ort: OrtId;
  platz: string;
  lage: Lage;
  hoehe: number;
  etage: number;
  payer: string;
  phase: "land" | "recht" | "anhoerung" | "entwurf" | "bau" | "fertig" | "verkauf";
  seit: number;
  /** Monat des Grundstückskaufs: gegen den Zins von damals wird der Wert gerechnet. */
  kauf?: number;
  land: number;
  mangel?: MangelId;
  geprueft?: true;
  /** Etagen, die du beantragt hast; nach der Genehmigung die, die du bauen darfst. */
  etagen: number;
  bescheid?: number;
  nachbarn?: string[];
  zusagen: Zusage[];
  abgelehnt?: true;
  nutzung?: Nutzung;
  klasse?: Klasse;
  architekt?: ArchitektId;
  vorverkauf?: Vorverkauf;
  /** Reine Baukosten samt Nebenkosten nach Plan. */
  plan?: number;
  verbaut?: number;
  /** 0 bis 1. */
  stand?: number;
  monate?: number;
  /** Aus deiner Tasche: Grundstück, Eigenanteil, Nachschüsse. */
  eigen: number;
  /** Eigenanteil, der noch nicht verbaut ist. */
  topf?: number;
  kredit?: number;
  zinsen?: number;
  rate?: number;
  guete: number;
  wert: number;
  vorfall?: Vorfall;
  letzter?: number;
  war: string[];
  ausbau?: Ausbau | "offen";
  ausbauBis?: number;
  eigeneFirma?: string;
  /** Verkauf der Wohnungen: was noch da ist und was schon hereinkam. */
  rest?: number;
  erloes?: number;
  preis?: number;
  log: { month: number; text: string; gut: boolean }[];
}
export interface BauFertig {
  id: string;
  name: string;
  ort: OrtId;
  month: number;
  etagen: number;
  nutzung: Nutzung;
  eigen: number;
  gewinn: number;
  wie: "einzeln" | "investor" | "behalten" | "rohbau";
}
export interface BauState {
  angebote: Grundstueck[];
  neu: number;
  projekte: Bauprojekt[];
  fertig: BauFertig[];
  /** Gewährleistung: Mängel, die sich nach dem Verkauf zeigen. */
  spaeter: { name: string; month: number; betrag: number; payer: string; text: string }[];
}
export type BauAction =
  | { type: "bau"; move: "pruefen"; id: string; payer: string }
  | { type: "bau"; move: "kaufen"; id: string; payer: string; mehr: boolean }
  | { type: "bau"; move: "antrag"; id: string; etagen: number }
  | { type: "bau"; move: "anhoerung"; id: string; zusagen: Zusage[] }
  | { type: "bau"; move: "erlaubt"; id: string }
  | { type: "bau"; move: "starten"; id: string; nutzung: Nutzung; klasse: Klasse; architekt: ArchitektId; vorverkauf: Vorverkauf; firma?: string }
  | { type: "bau"; move: "vorfall"; id: string; wahl: 0 | 1 | 2 }
  | { type: "bau"; move: "ausbau"; id: string; wahl: Ausbau }
  | { type: "bau"; move: "abschluss"; id: string; wie: "einzeln" | "investor" | "behalten"; name?: string }
  | { type: "bau"; move: "aufgeben"; id: string };

export const ortDef = (id: OrtId): OrtDef => ORTE.find((o) => o.id === id)!;
export const architekt = (id: ArchitektId) => ARCHITEKTEN.find((a) => a.id === id)!;
const vorfallDef = (id: string) => VORFAELLE.find((v) => v.id === id)!;
const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mioRund = (v: number) => roundTo(v, 10_000);
export const bauRead = (state: Pick<GameState, "bau">): BauState => state.bau ?? { angebote: [], neu: 0, projekte: [], fertig: [], spaeter: [] };
const kopie = (state: GameState): BauState => (state.bau = structuredClone(bauRead(state)));
const schreibe = (state: GameState, p: Bauprojekt, text: string, gut = true) => {
  p.log = [{ month: state.month, text, gut }, ...p.log].slice(0, 24);
};

// ---------------------------------------------------------------------------
// Rechnen
// ---------------------------------------------------------------------------

export interface Plan {
  etagen: number;
  nutzung: Nutzung;
  klasse: Klasse;
  architekt: ArchitektId;
  vorverkauf: Vorverkauf;
  firma?: boolean;
}
type Flaeche = Pick<Bauprojekt, "ort" | "lage" | "etage" | "hoehe" | "zusagen">;

/** Reine Baukosten samt Planung und Gebühren. */
export function baukosten(b: Flaeche, p: Plan): number {
  const o = ortDef(b.ort);
  const m2 = p.etagen * b.etage;
  const hoch = 1 + Math.max(0, p.etagen - 8) * BAU.hoehe;
  const extra = b.zusagen.reduce((n, z) => n + ZUSAGEN[z].kosten, 0);
  return mioRund(m2 * KLASSE[p.klasse].kosten * o.bau * NUTZUNG[p.nutzung].kosten * hoch * architekt(p.architekt).bau * (1 + BAU.neben) * (1 + extra) * (p.firma ? 1 - BAU.eigeneFirma : 1));
}

/** Miete oder Pacht im Jahr, wenn alles vermietet ist. */
export function jahresmiete(b: Flaeche, p: Pick<Plan, "etagen" | "nutzung" | "klasse">): number {
  const o = ortDef(b.ort);
  const m2 = p.etagen * b.etage;
  const w = LAGE[b.lage].wert[p.klasse];
  if (p.nutzung === "buero") return m2 * 0.85 * o.miete * w * 12 * 0.92;
  if (p.nutzung === "hotel") return (m2 / 58) * 365 * o.auslastung * o.zimmer * w * 1.35 * 0.28;
  return m2 * 0.78 * o.wohnen * w * 0.045;
}

/** Was das fertige Haus nach heutigen Preisen wert ist. */
export function fertigWert(b: Flaeche, p: Plan): number {
  const o = ortDef(b.ort);
  const kunst = p.architekt === "aumont" ? LAGE[b.lage].ikone : p.architekt === "kranz" ? 0.98 : 1;
  const zusagen = 1 + b.zusagen.reduce((n, z) => n + (z === "guenstig" && p.nutzung !== "wohnen" ? -0.02 : ZUSAGEN[z].wert), 0);
  const roh = p.nutzung === "wohnen" ? p.etagen * b.etage * 0.78 * o.wohnen * LAGE[b.lage].wert[p.klasse] : jahresmiete(b, p) / (p.nutzung === "buero" ? o.bueroRendite : o.hotelRendite);
  return mioRund(roh * kunst * zusagen);
}

export function bauMonate(b: Pick<Bauprojekt, "zusagen">, p: Pick<Plan, "etagen" | "architekt">): number {
  return Math.round(10 + p.etagen * 0.6) + architekt(p.architekt).monate + b.zusagen.reduce((n, z) => n + ZUSAGEN[z].monate, 0);
}

/** Zins für den Baukredit: über dem Markt, je weniger vorab verkauft ist, desto höher. */
export const bauzins = (state: GameState, v: Vorverkauf): number => marketRate(state.month) + BAU.aufschlag[v] - (bankDiscount(state).active ? 0.002 : 0);

export interface Rechnung {
  bau: number;
  land: number;
  zinsen: number;
  gesamt: number;
  wert: number;
  gewinn: number;
  monate: number;
  /** Was du jetzt noch selbst einbringst und was die Bank leiht. */
  eigen: number;
  kredit: number;
  zins: number;
  miete: number;
}
/** Die ganze Rechnung vor dem ersten Bagger. Der Kredit wird nach Baufortschritt ausgezahlt, im Schnitt also zur Hälfte. */
export function rechnung(state: GameState, b: Bauprojekt, p: Plan): Rechnung {
  const bau = baukosten(b, p);
  const monate = bauMonate(b, p);
  const zins = bauzins(state, p.vorverkauf);
  const eigen = Math.max(0, mioRund((bau + b.land) * BAU.eigen[p.vorverkauf] - b.land));
  const kredit = Math.max(0, bau - eigen);
  const zinsen = Math.round((kredit * 0.5 * zins * monate) / 12);
  const roh = fertigWert(b, p);
  const wert = Math.round(p.nutzung === "wohnen" ? roh * (1 - (p.vorverkauf / 100) * BAU.vorabRabatt) : roh);
  const gesamt = bau + b.land + zinsen + Math.round(wert * BAU.verkaufskosten);
  return { bau, land: b.land, zinsen, gesamt, wert, gewinn: wert - gesamt, monate, eigen, kredit, zins, miete: Math.round(mieteHeute(state, b, p)) };
}

/** Chance bei der Anhörung: Wie viel mehr du willst, und ob du auf die richtigen Sorgen antwortest. */
export function anhoerungChance(b: Pick<Bauprojekt, "etagen" | "hoehe" | "nachbarn">, zusagen: Zusage[], ruf: number): number {
  const mehr = b.etagen / b.hoehe - 1;
  const wuensche = (b.nachbarn ?? []).map((n) => NACHBARN.find((x) => x.id === n)!.will);
  const getroffen = wuensche.filter((w) => zusagen.includes(w)).length;
  const daneben = zusagen.filter((z) => !wuensche.includes(z)).length;
  return klemm(0.42 - mehr * 0.75 + getroffen * 0.2 + daneben * 0.03 + (ruf - 50) * 0.002, 0.05, 0.95);
}

export function bauSperre(state: GameState, worth: number): string | null {
  if (worth < BAU.ab) return `Einen Baukredit bekommst du ab ${eur(BAU.ab)} Vermögen.`;
  if (bauRead(state).projekte.length >= BAU.zugleich) return `Mehr als ${BAU.zugleich} Projekte gleichzeitig begleitet keine Bank.`;
  return null;
}

/** Deine Firmen aus dem Bau, die den Auftrag übernehmen können. */
export const eigeneBaufirmen = (state: GameState): Startup[] => state.startups.filter((s) => s.status === "active" && s.sector === "Bau und Handwerk" && s.metrics.valuedOn === "ebitda" && controlPct(s) > 50);

// ---------------------------------------------------------------------------
// Handeln
// ---------------------------------------------------------------------------

function finde(ctx: Ctx, z: BauState, id: string, phase: Bauprojekt["phase"][]): Bauprojekt {
  const p = z.projekte.find((x) => x.id === id);
  if (!p || !phase.includes(p.phase)) ctx.fail("Das geht bei diesem Projekt gerade nicht.");
  return p!;
}
function zahle(ctx: Ctx, payer: string, betrag: number, wofuer: string): void {
  const da = szeneKasse(ctx.state, payer);
  if (betrag > da) ctx.fail(`${wofuer} kostet ${eur(betrag)}, auf dem gewählten Konto liegen ${eur(da)}. Überweise das Geld oder zahl von einem anderen Konto.`);
  zahleAus(ctx.state, payer, -betrag);
}
const geldErlaubt = (state: GameState, payer: string) => szeneZahler(state).some((x) => x.id === payer && !x.id.startsWith("fonds"));

export function playBau(ctx: Ctx, a: BauAction): void {
  const { state } = ctx;
  const z = kopie(state);
  if (a.move === "pruefen") {
    const g = z.angebote.find((x) => x.id === a.id);
    if (!g || g.geprueft) return void ctx.fail("Dieses Grundstück ist nicht mehr zu prüfen.");
    if (!geldErlaubt(state, a.payer)) ctx.fail("Dieses Konto gibt es nicht.");
    zahle(ctx, a.payer, pruefKosten(g), "Die Bodenprüfung");
    g.geprueft = true;
    return;
  }
  if (a.move === "kaufen") return kaufe(ctx, z, a);
  if (a.move === "antrag") return beantrage(ctx, finde(ctx, z, a.id, ["land"]), a.etagen);
  if (a.move === "anhoerung") return hoereAn(ctx, finde(ctx, z, a.id, ["anhoerung"]), a.zusagen);
  if (a.move === "erlaubt") {
    const p = finde(ctx, z, a.id, ["anhoerung", "entwurf"]);
    if (p.phase === "entwurf" && !p.abgelehnt) ctx.fail("Du hast schon mehr Etagen genehmigt bekommen.");
    p.etagen = p.hoehe;
    p.phase = "entwurf";
    p.zusagen = [];
    schreibe(state, p, `Du bleibst bei den ${p.hoehe} erlaubten Etagen. Ohne Streit.`);
    return;
  }
  if (a.move === "starten") return starte(ctx, finde(ctx, z, a.id, ["entwurf"]), a);
  if (a.move === "vorfall") return entscheide(ctx, z, finde(ctx, z, a.id, ["bau"]), a.wahl);
  if (a.move === "ausbau") {
    const p = finde(ctx, z, a.id, ["bau"]);
    if (p.ausbau !== "offen") ctx.fail("Über den Ausbau ist schon entschieden.");
    const w = AUSBAU[a.wahl];
    const geld = mioRund(p.plan! * w.geld);
    if (geld > 0) {
      zahle(ctx, p.payer, geld, "Der bessere Ausbau");
      p.eigen += geld;
      p.plan! += geld;
      p.verbaut! += geld;
    }
    waehleAusbau(state, p, a.wahl);
    return;
  }
  if (a.move === "abschluss") return schliesseAb(ctx, z, finde(ctx, z, a.id, ["fertig"]), a.wie, a.name);
  // Aufgeben: Das Grundstück geht mit Abschlag an den Nächsten.
  const p = finde(ctx, z, a.id, ["land", "recht", "anhoerung", "entwurf"]);
  const erloes = mioRund(p.land * 0.88);
  verbuche(state, p, erloes, p.eigen);
  z.projekte = z.projekte.filter((x) => x !== p);
  ctx.mail({ kind: "system", from: "Notariat", subject: `${p.name}: Grundstück verkauft`, body: `${p.platz} in ${ortDef(p.ort).name} geht für ${eur(erloes)} an einen anderen Bauherrn. Eingesetzt hattest du ${eur(p.eigen)}.` });
}

export const pruefKosten = (g: Pick<Grundstueck, "preis">): number => Math.max(15_000, roundTo(g.preis * BAU.pruefen, 1000));
export const zuschlag = (state: GameState): number => klemm(0.4 + (state.reputation - 50) * 0.004, 0.3, 0.65);

function kaufe(ctx: Ctx, z: BauState, a: Extract<BauAction, { move: "kaufen" }>): void {
  const { state } = ctx;
  const g = z.angebote.find((x) => x.id === a.id);
  if (!g || g.bis < state.month) return void ctx.fail("Dieses Grundstück ist vergeben.");
  const sperre = bauSperre(state, ctx.worth());
  if (sperre) ctx.fail(sperre);
  if (!geldErlaubt(state, a.payer)) ctx.fail("Dieses Konto gibt es nicht.");
  const preis = Math.round(g.preis * (a.mehr ? 1.1 : 1));
  const land = mioRund(preis * (1 + BAU.erwerb));
  if (land > szeneKasse(state, a.payer)) zahle(ctx, a.payer, land, "Das Grundstück mit Notar und Steuer");
  ctx.spend("estate", `Grundstück ${g.platz}`, BAU.tage.kauf);
  z.angebote = z.angebote.filter((x) => x !== g);
  const ort = ortDef(g.ort);
  if (g.begehrt && !a.mehr && mnaRandom(state, `bauland|${g.id}`)() > zuschlag(state)) {
    ctx.mail({ kind: "system", from: "Makler", subject: `${g.platz}: Ein anderer war schneller`, body: `Das Grundstück in ${ort.name} geht an jemanden, der mehr geboten hat. Bezahlt hast du nichts.` });
    return;
  }
  zahleAus(state, a.payer, -land);
  const p: Bauprojekt = { ort: g.ort, platz: g.platz, lage: g.lage, hoehe: g.hoehe, etage: g.etage, ...(g.mangel ? { mangel: g.mangel } : {}), ...(g.geprueft ? { geprueft: true as const } : {}), id: ctx.id("bau"), name: `${g.platz}, ${ort.name}`, payer: a.payer, phase: "land", seit: state.month, kauf: state.month, land, etagen: g.hoehe, zusagen: [], eigen: land, guete: 60, wert: 0, war: [], log: [] };
  schreibe(state, p, `Grundstück gekauft für ${eur(preis)}, dazu ${eur(land - preis)} für Notar, Steuer und Makler.`);
  z.projekte.push(p);
  ctx.lesson("bauland");
}

/** Bis dahin darfst du höchstens beantragen. */
export const maxEtagen = (b: Pick<Bauprojekt, "hoehe">): number => Math.ceil(b.hoehe * (1 + BAU.recht.mehr));

function beantrage(ctx: Ctx, p: Bauprojekt, etagen: number): void {
  const { state } = ctx;
  if (!Number.isInteger(etagen) || etagen < 3 || etagen > maxEtagen(p)) ctx.fail(`Beantragen kannst du 3 bis ${maxEtagen(p)} Etagen.`);
  ctx.spend("estate", `Bauantrag ${p.platz}`, BAU.tage.antrag);
  const mehr = etagen > p.hoehe;
  p.etagen = etagen;
  p.phase = "recht";
  p.bescheid = state.month + (mehr ? BAU.recht.anhoerung - 3 : BAU.recht.monate);
  delete p.abgelehnt;
  if (mehr) {
    const r = mnaRandom(state, `nachbarn|${p.id}|${state.month}`);
    const liste = [...NACHBARN];
    p.nachbarn = [];
    while (p.nachbarn.length < 3) {
      const n = liste.splice(Math.floor(r() * liste.length), 1)[0]!;
      if (!p.nachbarn.some((x) => NACHBARN.find((y) => y.id === x)!.will === n.will)) p.nachbarn.push(n.id);
    }
  }
  schreibe(state, p, mehr ? `Antrag über ${etagen} Etagen gestellt. Erlaubt sind ${p.hoehe}, deshalb lädt die Stadt die Nachbarn ein.` : `Antrag über ${etagen} Etagen gestellt.`);
}

function hoereAn(ctx: Ctx, p: Bauprojekt, zusagen: Zusage[]): void {
  const { state } = ctx;
  const wahl = [...new Set(zusagen)];
  if (wahl.length > 2) ctx.fail("Mehr als zwei Zusagen trägt das Projekt nicht.");
  ctx.spend("estate", `Bürgeranhörung ${p.platz}`, BAU.tage.anhoerung);
  const chance = anhoerungChance(p, wahl, state.reputation);
  const ja = mnaRandom(state, `anhoerung|${p.id}|${state.month}`)() < chance;
  p.phase = "entwurf";
  if (ja) {
    p.zusagen = wahl;
    schreibe(state, p, `Die Anhörung ist gewonnen: ${p.etagen} statt ${p.hoehe} Etagen.${wahl.length > 0 ? ` Dafür versprochen: ${wahl.map((w) => ZUSAGEN[w].name).join(" und ")}.` : ""}`);
    ctx.lesson("baurecht");
    return;
  }
  const boese = p.nachbarn!.map((n) => NACHBARN.find((x) => x.id === n)!).find((n) => !wahl.includes(n.will));
  p.abgelehnt = true;
  p.etagen = p.hoehe;
  p.zusagen = [];
  if (boese) ctx.reputation(-1);
  schreibe(state, p, `Der Bauausschuss lehnt ab. ${boese ? `${boese.name}: ${boese.boese} ` : ""}Du darfst ${p.hoehe} Etagen bauen.`, false);
}

function starte(ctx: Ctx, p: Bauprojekt, a: Extract<BauAction, { move: "starten" }>): void {
  const { state } = ctx;
  const firma = a.firma ? eigeneBaufirmen(state).find((s) => s.id === a.firma) : undefined;
  if (a.firma && !firma) ctx.fail("Diese Firma kann den Auftrag nicht übernehmen.");
  const vorverkauf = a.nutzung === "wohnen" ? a.vorverkauf : 0;
  const plan: Plan = { etagen: p.etagen, nutzung: a.nutzung, klasse: a.klasse, architekt: a.architekt, vorverkauf, firma: Boolean(firma) };
  const r = rechnung(state, p, plan);
  if (r.eigen > szeneKasse(state, p.payer)) zahle(ctx, p.payer, r.eigen, "Dein Eigenanteil");
  ctx.spend("estate", `Baubeginn ${p.platz}`, BAU.tage.start);
  zahleAus(state, p.payer, -r.eigen);
  Object.assign(p, { nutzung: a.nutzung, klasse: a.klasse, architekt: a.architekt, vorverkauf, plan: r.bau, verbaut: 0, stand: 0, monate: r.monate, topf: r.eigen, kredit: 0, zinsen: 0, rate: r.zins, phase: "bau", seit: state.month, letzter: state.month } satisfies Partial<Bauprojekt>);
  p.eigen += r.eigen;
  p.guete = 60 + (a.klasse === "spitze" ? 6 : a.klasse === "solide" ? -4 : 0) + (firma ? 5 : 0);
  if (firma) p.eigeneFirma = firma.id;
  schreibe(state, p, `Baubeginn: ${p.etagen} Etagen, ${NUTZUNG[a.nutzung].name}, ${KLASSE[a.klasse].name}. ${eur(r.eigen)} von dir, bis zu ${eur(r.kredit)} von der Bank zu ${(r.zins * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.`);
  if (a.architekt === "aumont") bekannter(ctx, 1, "Ein Entwurf von Ines Aumont");
  ctx.lesson("baukredit");
}

/** So viele Monate später (oder früher) fertig: Der Rest der Arbeit streckt sich, das Gebaute bleibt. */
function verschiebe(p: Bauprojekt, monate: number): void {
  const rest = Math.max(0.05, 1 - p.stand!);
  p.monate = Math.max(1, rest * p.monate! + monate) / rest;
}

/** Wirkung einer Entscheidung auf der Baustelle; `wahl` −1: Niemand hat entschieden, es geht den billigsten Weg. */
function wirke(ctx: Ctx, p: Bauprojekt, f: FolgeDef, schief: boolean): void {
  const { state } = ctx;
  const mal = schief ? 2 : 1;
  const geld = mioRund(p.plan! * (f.geld ?? 0) * ((f.geld ?? 0) > 0 ? mal : schief ? -1 : 1));
  zahleAus(state, p.payer, -geld);
  p.eigen += geld;
  p.plan! += Math.max(0, geld);
  p.verbaut! += Math.max(0, geld);
  verschiebe(p, (f.monate ?? 0) * mal + (schief && !f.monate ? 1 : 0));
  p.guete = klemm(p.guete + (schief ? Math.min(0, f.guete ?? 0) : (f.guete ?? 0)), 10, 100);
  if (!schief || (f.wert ?? 0) < 0) p.wert += f.wert ?? 0;
}

export const vorfallGeld = (p: Pick<Bauprojekt, "plan">, f: FolgeDef): number => mioRund((p.plan ?? 0) * (f.geld ?? 0));

function entscheide(ctx: Ctx, z: BauState, p: Bauprojekt, wahl: 0 | 1 | 2): void {
  const { state } = ctx;
  if (!p.vorfall) return void ctx.fail("Auf dieser Baustelle ist gerade nichts zu entscheiden.");
  const d = vorfallDef(p.vorfall.id);
  const f = d.wahl[wahl];
  if (f.aussteigen) {
    const erloes = mioRund((p.eigen + p.kredit!) * f.aussteigen - p.kredit! - p.zinsen!);
    verbuche(state, p, erloes, p.eigen);
    z.projekte = z.projekte.filter((x) => x !== p);
    fertigMelden(state, z, p, erloes - p.eigen, "rohbau");
    ctx.mail({ kind: "system", from: "Notariat", subject: `${p.name}: Rohbau verkauft`, body: `${f.ergebnis} Nach Abzug des Kredits bekommst du ${eur(erloes)}, eingesetzt hattest du ${eur(p.eigen)}.` });
    return;
  }
  const geld = vorfallGeld(p, f);
  if (geld > szeneKasse(state, p.payer)) zahle(ctx, p.payer, geld, f.label);
  const schief = (f.risiko ?? 0) > 0 && mnaRandom(state, `vorfall|${p.id}|${d.id}`)() < f.risiko!;
  wirke(ctx, p, f, schief);
  delete p.vorfall;
  p.letzter = state.month;
  schreibe(state, p, `${d.titel}: ${schief ? f.schief : f.ergebnis}`, !schief);
}

function waehleAusbau(state: GameState, p: Bauprojekt, wahl: Ausbau): void {
  const w = AUSBAU[wahl];
  if (w.geld < 0) p.plan = Math.max(p.verbaut!, mioRund(p.plan! * (1 + w.geld)));
  p.guete = klemm(p.guete + w.guete, 10, 100);
  p.wert += w.wert;
  p.ausbau = wahl;
  schreibe(state, p, `Ausbau: ${w.name}. ${w.text}`, wahl !== "sparen");
}

/** Art der Immobilie für Zins und Miete. */
const zinsArt = (n: Nutzung): EstateKind => (n === "wohnen" ? "quartier" : n);

/** Hat sich der Zins seit dem Grundstückskauf gedreht, zahlen Käufer mehr oder weniger. */
export const zinsEffekt = (state: GameState, p: Pick<Bauprojekt, "nutzung" | "kauf" | "seit">): number =>
  p.nutzung ? zinsNiveau(zinsArt(p.nutzung), state.month) / zinsNiveau(zinsArt(p.nutzung), p.kauf ?? p.seit) : 1;

/** Miete nach Fertigstellung: Beim hohen Zins sind Mieten im Verhältnis zum Preis höher, genau wie am Markt. */
export const mieteHeute = (state: GameState, b: Flaeche, p: Pick<Plan, "etagen" | "nutzung" | "klasse">): number => jahresmiete(b, p) / zinsNiveau(zinsArt(p.nutzung), state.month);

/** Der Preis des fertigen Hauses heute: Rechnung, Entscheidungen auf der Baustelle, Qualität und Markt. */
export function heuteWert(state: GameState, p: Bauprojekt): number {
  const plan: Plan = { etagen: p.etagen, nutzung: p.nutzung!, klasse: p.klasse!, architekt: p.architekt!, vorverkauf: p.vorverkauf! };
  return mioRund(fertigWert(p, plan) * (1 + p.wert) * (1 + (p.guete - 60) * 0.001) * zinsEffekt(state, p) * BAU.regime[state.market.regime]);
}
export const schuld = (p: Pick<Bauprojekt, "kredit" | "zinsen">): number => (p.kredit ?? 0) + (p.zinsen ?? 0);

/** Geld zurück auf das Konto, das gebaut hat, und der Gewinn in die Steuer. */
function verbuche(state: GameState, p: Bauprojekt, erloes: number, einsatz: number): number {
  zahleAus(state, p.payer, erloes);
  const gewinn = erloes - einsatz;
  return p.payer === "p" ? bookEstateSale(state, gewinn, 0, false) : book(state, p.payer, "hestate", gewinn);
}

function fertigMelden(state: GameState, z: BauState, p: Bauprojekt, gewinn: number, wie: BauFertig["wie"]): void {
  z.fertig = [{ id: p.id, name: p.name, ort: p.ort, month: state.month, etagen: p.etagen, nutzung: p.nutzung!, eigen: p.eigen, gewinn: Math.round(gewinn), wie }, ...z.fertig].slice(0, 30);
}

/** Wer spart, bekommt es Jahre später zurück. */
function spaetererMangel(state: GameState, p: Bauprojekt, wert: number): { month: number; betrag: number; text: string } | null {
  const r = mnaRandom(state, `baumangel|${p.id}`);
  if (r() > klemm((70 - p.guete) / 60, 0, 0.85)) return null;
  const text = p.ausbau === "sparen" ? "Die billigen Leitungen lecken in drei Etagen." : "In den Decken zeigen sich Risse aus der Bauzeit.";
  return { month: state.month + 14 + Math.floor(r() * 28), betrag: roundTo(wert * between(r, 0.02, 0.05), 1000), text };
}

export interface Abschluss {
  wie: "einzeln" | "investor" | "behalten";
  /** Geld, das nach Abzug des Kredits auf dein Konto kommt (negativ: das legst du dazu). */
  geld: number;
  brutto: number;
  gewinn: number;
  /** Nur beim Behalten: Hypothek und was nach Kosten und Rate im Monat bleibt. */
  kredit?: number;
  monat?: number;
  sperre?: string;
}

/** So viel Kredit trägt das Haus: höchstens 60 % des Werts, und die Miete muss die Zinsen mit Abstand decken. */
function hypothek(state: GameState, p: Bauprojekt, wert: number): { kredit: number; rate: number; monat: number } {
  const kind = artVon(p, wert);
  const rate = rateFor(state, kind, BAU.bestandskredit, 10);
  const netto = mieteHeute(state, p, { etagen: p.etagen, nutzung: p.nutzung!, klasse: p.klasse! }) * (1 - KINDS[kind].vacancy.normal) - wert * KINDS[kind].upkeep;
  const kredit = Math.floor(Math.max(0, Math.min(schuld(p), wert * BAU.bestandskredit, netto / (rate * COVENANT_ICR * 1.08))));
  return { kredit, rate, monat: Math.round(netto / 12 - (kredit > 0 ? paymentOf(kredit, rate) : 0)) };
}

export function abschluesse(state: GameState, p: Bauprojekt): Abschluss[] {
  const wert = heuteWert(state, p);
  const offen = schuld(p);
  const vorab = p.nutzung === "wohnen" ? (p.vorverkauf ?? 0) / 100 : 0;
  const einzeln = Math.round(wert * vorab * (1 - BAU.vorabRabatt) + wert * (1 - vorab));
  const netto = (b: number) => Math.round(b * (1 - BAU.verkaufskosten)) - offen;
  const h = hypothek(state, p, wert);
  const dazu = offen - h.kredit;
  const da = szeneKasse(state, p.payer);
  return [
    ...(p.nutzung === "wohnen" ? [{ wie: "einzeln" as const, brutto: einzeln, geld: netto(einzeln), gewinn: netto(einzeln) - p.eigen }] : []),
    { wie: "investor", brutto: Math.round(wert * (p.nutzung === "wohnen" ? BAU.amStueck : 1)), geld: netto(wert * (p.nutzung === "wohnen" ? BAU.amStueck : 1)), gewinn: netto(wert * (p.nutzung === "wohnen" ? BAU.amStueck : 1)) - p.eigen },
    { wie: "behalten", brutto: wert, geld: -dazu, gewinn: wert - offen - p.eigen, kredit: h.kredit, monat: h.monat, ...(vorab > 0 ? { sperre: `${p.vorverkauf} % der Wohnungen sind schon verkauft.` } : dazu > da ? { sperre: `Die Bank lässt ${eur(h.kredit)} stehen, mehr trägt die Miete nicht. Auf dem Konto fehlen ${eur(dazu - da)}.` } : {}) },
  ];
}

function artVon(p: Bauprojekt, wert: number): EstateKind {
  if (p.nutzung === "hotel") return "hotel";
  if (p.nutzung === "buero") return wert >= 15_000_000 ? "buero" : "gewerbe";
  return wert >= 15_000_000 ? "quartier" : "mfh";
}

function schliesseAb(ctx: Ctx, z: BauState, p: Bauprojekt, wie: Abschluss["wie"], name?: string): void {
  const { state } = ctx;
  const a = abschluesse(state, p).find((x) => x.wie === wie);
  if (!a) return void ctx.fail("Einzeln verkaufen lassen sich nur Wohnungen.");
  if (a.sperre) ctx.fail(a.sperre);
  ctx.spend("estate", `Eröffnung ${p.platz}`, BAU.tage.verkauf);
  if (name) p.name = name;
  const mangel = spaetererMangel(state, p, a.brutto);
  const ort = ortDef(p.ort);
  bekannter(ctx, Math.min(4, 1 + a.brutto / 80_000_000), `${p.name} eröffnet`);
  state.news.unshift({ month: state.month, title: `${p.name}: Eröffnung in ${ort.name}`, text: `${p.etagen} Etagen, ${NUTZUNG[p.nutzung!].name}. ${p.architekt === "aumont" ? "Der Entwurf von Ines Aumont spaltet die Stadt." : "Die ersten Lichter sind an."}`, startupIds: [] });
  if (wie === "einzeln") {
    // Die vorab verkauften Wohnungen zahlen sofort, der Rest geht über Monate weg.
    const vorab = (p.vorverkauf ?? 0) / 100;
    p.phase = "verkauf";
    const heute = heuteWert(state, p);
    p.preis = Math.round(heute / BAU.regime[state.market.regime]);
    p.rest = 1 - vorab;
    p.erloes = Math.round(heute * vorab * (1 - BAU.vorabRabatt) * (1 - BAU.verkaufskosten));
    tilge(state, p, p.erloes);
    if (mangel) z.spaeter.push({ ...mangel, name: p.name, payer: p.payer });
    schreibe(state, p, `Eröffnung. ${vorab > 0 ? `${p.vorverkauf} % sind schon verkauft, der` : "Der"} Rest geht in den nächsten Monaten weg.`);
    return;
  }
  z.projekte = z.projekte.filter((x) => x !== p);
  if (wie === "investor") {
    const steuer = verbuche(state, p, a.geld, p.eigen);
    if (mangel) z.spaeter.push({ ...mangel, name: p.name, payer: p.payer });
    fertigMelden(state, z, p, a.gewinn, "investor");
    ctx.mail({ kind: "system", from: "Notariat", subject: `Verkauft: ${p.name}`, body: `Ein Investor zahlt ${eur(a.brutto)}. Nach Kredit und Kosten bleiben ${eur(a.geld)}, ${a.gewinn >= 0 ? `${eur(a.gewinn)} mehr` : `${eur(-a.gewinn)} weniger`} als eingesetzt.${steuer > 0 ? ` Darauf fallen rund ${eur(steuer)} Steuer an.` : ""}` });
    return;
  }
  const kind = artVon(p, a.brutto);
  const def = KINDS[kind];
  const kredit = schuld(p) + a.geld;
  if (a.geld < 0) zahleAus(state, p.payer, a.geld);
  const { rate } = hypothek(state, p, a.brutto);
  // Bei Immobilien steht die Miete immer je Jahr.
  const rent = Math.round(mieteHeute(state, p, { etagen: p.etagen, nutzung: p.nutzung!, klasse: p.klasse! }));
  const pr = kind === "buero" || kind === "hotel" || kind === "quartier" ? PREMIUM[kind] : null;
  const r = mnaRandom(state, `mieter|${p.id}`);
  const grade: TenantGrade = p.guete >= 72 ? "A" : p.guete >= 48 ? "B" : "C";
  const share = pr ? Math.round(between(r, ...pr.share) * 100) / 100 : 0;
  const lease = pr ? { tenant: pr.tenants[grade][Math.floor(r() * pr.tenants[grade].length)]!, grade, share, until: state.month + Math.round(between(r, ...pr.years)) * 12 } : undefined;
  const haus: Property = {
    id: ctx.id("im"),
    kind,
    name: p.name,
    city: p.ort,
    district: p.platz,
    price: a.brutto,
    costs: 0,
    basis: p.eigen - a.geld + kredit,
    gebaut: { etagen: p.etagen, architekt: architekt(p.architekt!).name },
    bought: state.month,
    rent,
    rent0: rent,
    condition: 5,
    condition0: 5,
    units: p.nutzung === "hotel" ? Math.round((p.etagen * p.etage) / 58) : Math.max(1, Math.round((p.etagen * p.etage * 0.78) / (p.nutzung === "wohnen" ? 82 : 400))),
    area: Math.round(p.etagen * p.etage * 0.8),
    rate0: marketRate(state.month),
    ...(kredit > 0 ? { loan: { balance: kredit, rate, payment: paymentOf(kredit, rate), binding: 10 as const, until: state.month + 119 } } : {}),
    worn: state.month,
    occupancy: lease ? share + (1 - share) * (1 - def.vacancy.normal) : 1 - def.vacancy.normal,
    invested: p.eigen - a.geld,
    ...(p.payer === "p" ? {} : { owner: p.payer }),
    ...(lease ? { lease, anchorShare: share } : {}),
    ...(mangel ? { mangel: { month: mangel.month, titel: "Mangel aus der Bauzeit", text: mangel.text, betrag: mangel.betrag } } : {}),
  };
  estateOf(state).owned.push(haus);
  fertigMelden(state, z, p, a.gewinn, "behalten");
  ctx.mail({ kind: "system", from: "Hausverwaltung", subject: `Eröffnet: ${p.name}`, body: `Das Haus gehört dir und ist ${eur(a.brutto)} wert. ${lease ? `Größter Mieter ist ${lease.tenant}. ` : ""}Es bringt rund ${eur(rent)} im Jahr${kredit > 0 ? `, aus dem Baukredit wird eine Hypothek über ${eur(kredit)}` : ""}. Du findest es ab jetzt im Bestand unter Immobilien.` });
}

/** Einnahmen gehen zuerst an die Bank, der Rest auf dein Konto. */
function tilge(state: GameState, p: Bauprojekt, geld: number): void {
  const anBank = Math.min(schuld(p), geld);
  const zins = Math.min(p.zinsen!, anBank);
  p.zinsen! -= zins;
  p.kredit! -= anBank - zins;
  if (geld > anBank) zahleAus(state, p.payer, geld - anBank);
  p.topf = (p.topf ?? 0) + geld - anBank;
}

// ---------------------------------------------------------------------------
// Monat
// ---------------------------------------------------------------------------

function neueAngebote(state: GameState, z: BauState, worth: number, naechste: (p: string) => string): void {
  const r = mnaRandom(state, `bauplaetze|${state.month}`);
  const kasse = Math.max(...szeneZahler(state).map((x) => x.cash), worth * 0.08);
  const orte = [...ORTE];
  while (z.angebote.length < BAU.angebote && orte.length > 0) {
    const o = orte.splice(Math.floor(r() * orte.length), 1)[0]!;
    const lage: Lage = r() < 0.3 ? "rand" : r() < 0.65 ? "gut" : "beste";
    // Die Größe richtet sich danach, was du stemmen kannst: Grundstück und Eigenanteil sind etwa die Hälfte der Kosten.
    const ziel = klemm(kasse / (o.land * LAGE[lage].land * 2.4), o.hoehe[0] * o.etage[0], o.hoehe[1] * o.etage[1]);
    const hoehe = Math.round(klemm(Math.sqrt(ziel / (o.etage[0] / o.hoehe[0])) * between(r, 0.8, 1.15), o.hoehe[0], o.hoehe[1]));
    const etage = roundTo(klemm((ziel / hoehe) * between(r, 0.75, 1.1), o.etage[0], o.etage[1]), 10);
    const mangel = r() < BAU.mangelChance ? (["altlast", "wasser", "mauer", "bombe"] as const)[Math.floor(r() * 4)] : undefined;
    const platz = o.plaetze[lage][Math.floor(r() * o.plaetze[lage].length)]!;
    if (z.projekte.some((p) => p.platz === platz)) continue;
    z.angebote.push({ id: naechste("bg"), ort: o.id, platz, lage, hoehe, etage, preis: roundTo(hoehe * etage * o.land * LAGE[lage].land * between(r, 0.88, 1.12), 50_000), bis: state.month + 3 + Math.floor(r() * 3), ...(r() < (lage === "beste" ? 0.6 : 0.25) ? { begehrt: true as const } : {}), ...(mangel ? { mangel } : {}) });
  }
}

function baue(ctx: Ctx, p: Bauprojekt, notes: string[]): void {
  const { state } = ctx;
  const r = mnaRandom(state, `baustelle|${p.id}|${state.month}`);
  const auto = (d: (typeof VORFAELLE)[number]) => d.wahl.reduce((b, f, i) => (!f.aussteigen && (f.geld ?? 0) < (d.wahl[b]!.geld ?? 0) ? i : b), d.wahl[0].aussteigen ? 2 : 0);
  if (p.vorfall && p.vorfall.bis < state.month) {
    const d = vorfallDef(p.vorfall.id);
    const f = d.wahl[auto(d)]!;
    wirke(ctx, p, f, false);
    schreibe(state, p, `${d.titel}: Du hast dich nicht gemeldet. Die Bauleitung wählt den billigsten Weg: ${f.label}.`, false);
    delete p.vorfall;
  }
  // Der Boden verrät sich, sobald gegraben wird.
  if (p.mangel && p.stand! < 0.12) {
    const m = MAENGEL[p.mangel];
    const mal = p.geprueft ? 0.5 : 1;
    const geld = mioRund(p.plan! * m.kosten * mal);
    p.plan! += geld;
    verschiebe(p, Math.round(m.monate * mal));
    schreibe(state, p, p.geprueft ? `${m.titel}: Du wusstest es vorher, die Firma ist vorbereitet. ${eur(geld)} mehr.` : `${m.bau} ${eur(geld)} mehr und ${m.monate} Monate später. Eine Bodenprüfung hätte es gezeigt.`, Boolean(p.geprueft));
    if (!p.geprueft) {
      notes.push(`${p.name}: ${m.titel}. Der Bau wird ${eur(geld)} teurer.`);
      ctx.mail({ kind: "system", from: "Bauleitung", subject: `${p.name}: ${m.titel}`, body: `${m.bau} Das kostet ${eur(geld)} und ${m.monate} Monate. Die Bank zahlt es erst einmal mit.`, action: "bau" });
    }
    delete p.mangel;
  }
  const alt = p.stand!;
  // Ein Vorfall, über den niemand entscheidet, bremst die Baustelle.
  const tempo = p.vorfall ? 0.4 : 1;
  p.stand = Math.min(1, alt + tempo / p.monate!);
  const soll = Math.round(p.plan! * p.stand);
  const kosten = Math.max(0, soll - p.verbaut!);
  p.verbaut! += kosten;
  const ausTopf = Math.min(p.topf!, kosten);
  p.topf! -= ausTopf;
  p.kredit! += kosten - ausTopf;
  p.zinsen! += Math.round((schuld(p) * p.rate!) / 12);
  const firma = p.eigeneFirma ? state.startups.find((s) => s.id === p.eigeneFirma && s.status === "active") : undefined;
  if (firma) ctx.replace({ ...firma, metrics: { ...firma.metrics, cash: firma.metrics.cash + Math.round(kosten * 0.35 * 0.09) } });
  if (p.ausbau === undefined && p.stand >= BAU.ausbauAb) {
    p.ausbau = "offen";
    p.ausbauBis = state.month + 1;
    ctx.mail({ kind: "system", from: "Bauleitung", subject: `${p.name}: Der Rohbau steht`, body: "Jetzt kommen Böden, Bäder und Küchen. Sag uns, ob wir sparen, beim Plan bleiben oder nachlegen sollen. Was wir hier sparen, merkt man oft erst Jahre später.", action: "bau" });
  } else if (p.ausbau === "offen" && p.ausbauBis! < state.month) waehleAusbau(state, p, "plan");
  if (p.stand >= 1) {
    if (p.ausbau === "offen") waehleAusbau(state, p, "plan");
    if (p.vorfall) delete p.vorfall;
    p.phase = "fertig";
    if (p.topf! > 0) {
      zahleAus(state, p.payer, p.topf!);
      p.eigen -= p.topf!;
      p.topf = 0;
    }
    schreibe(state, p, `Fertig nach ${state.month - p.seit} Monaten. Verbaut sind ${eur(p.verbaut!)}.`);
    notes.push(`${p.name} ist fertig.`);
    ctx.mail({ kind: "system", from: "Bauleitung", subject: `${p.name} ist fertig`, body: `Die Gerüste sind weg. ${p.etagen} Etagen, ${eur(p.verbaut!)} verbaut, der Kredit steht bei ${eur(schuld(p))}. Entscheide, ob du verkaufst oder behältst. Bis dahin laufen die Zinsen weiter.`, action: "bau" });
    return;
  }
  if (!p.vorfall && p.ausbau !== "offen" && state.month - p.letzter! >= BAU.vorfall.pause && r() < BAU.vorfall.chance) {
    const winter = [12, 1, 2].includes(((state.month - 1) % 12) + 1);
    const pool = VORFAELLE.filter((v) => !p.war.includes(v.id) && p.stand! >= v.von && p.stand! <= v.bis && (!v.nur || v.nur === p.nutzung) && (v.id !== "winter" || winter) && (v.id !== "vorkaeufer" || p.vorverkauf! > 0));
    const d = pool[Math.floor(r() * pool.length)];
    if (d) {
      p.vorfall = { id: d.id, bis: state.month + BAU.vorfall.frist };
      p.war.push(d.id);
      ctx.mail({ kind: "system", from: "Bauleitung", subject: `${p.name}: ${d.titel}`, body: `${d.text} ${d.grund} Bis du entscheidest, geht es nur langsam weiter.`, action: "bau" });
    }
  }
}

export function bauMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if (!state.bau && ctx.worth() < BAU.ab) return;
  const z = kopie(state);
  z.angebote = z.angebote.filter((g) => g.bis >= state.month);
  if (state.month >= z.neu || z.angebote.length < 2) {
    neueAngebote(state, z, ctx.worth(), (p) => ctx.id(p));
    z.neu = state.month + 3;
  }
  for (const p of [...z.projekte]) {
    if (p.phase === "recht" && state.month >= p.bescheid!) {
      if (p.etagen > p.hoehe) {
        p.phase = "anhoerung";
        ctx.mail({ kind: "system", from: "Bauamt", subject: `${p.name}: Einladung zur Bürgeranhörung`, body: `Sie wollen ${p.etagen} statt ${p.hoehe} Etagen bauen. Die Nachbarn möchten vorher mit Ihnen reden. Der Gemeindesaal ist gebucht.`, action: "bau" });
      } else {
        p.phase = "entwurf";
        schreibe(state, p, `Genehmigt: ${p.etagen} Etagen.`);
        ctx.mail({ kind: "system", from: "Bauamt", subject: `${p.name}: Genehmigt`, body: `Sie dürfen ${p.etagen} Etagen bauen. Jetzt fehlen Entwurf und Geld.`, action: "bau" });
      }
    } else if (p.phase === "bau") baue(ctx, p, notes);
    else if (p.phase === "fertig") p.zinsen! += Math.round((schuld(p) * p.rate!) / 12);
    else if (p.phase === "verkauf") {
      const teil = Math.min(p.rest!, (1 - p.vorverkauf! / 100) / BAU.einzeln);
      const geld = Math.round(p.preis! * teil * BAU.regime[state.market.regime] * (1 - BAU.verkaufskosten));
      p.zinsen! += Math.round((schuld(p) * p.rate!) / 12);
      p.rest! -= teil;
      p.erloes! += geld;
      tilge(state, p, geld);
      if (p.rest! < 0.001) {
        const uebrig = schuld(p);
        if (uebrig > 0) {
          zahleAus(state, p.payer, -uebrig);
          p.topf! -= uebrig;
        }
        // topf: Was nach der Bank auf deinem Konto ankam.
        const gewinn = p.topf! - p.eigen;
        const steuer = p.payer === "p" ? bookEstateSale(state, gewinn, 0, false) : book(state, p.payer, "hestate", gewinn);
        z.projekte = z.projekte.filter((x) => x !== p);
        fertigMelden(state, z, p, gewinn, "einzeln");
        notes.push(`${p.name}: Alle Wohnungen sind verkauft, Gewinn ${eur(gewinn)}.`);
        ctx.mail({ kind: "system", from: "Vertrieb", subject: `${p.name}: Alles verkauft`, body: `Die letzte Wohnung ist weg. Zusammen kamen ${eur(p.erloes!)} herein, nach Kredit und Kosten ${gewinn >= 0 ? `bleibt ein Gewinn von ${eur(gewinn)}` : `ist es ein Verlust von ${eur(-gewinn)}`}.${steuer > 0 ? ` Darauf fallen rund ${eur(steuer)} Steuer an.` : ""}` });
      }
    }
  }
  for (const m of z.spaeter.filter((x) => x.month <= state.month)) {
    zahleAus(state, m.payer, -m.betrag);
    notes.push(`${m.name}: Gewährleistung ${eur(m.betrag)}.`);
    ctx.mail({ kind: "system", from: "Anwaltskanzlei", subject: `${m.name}: Käufer melden einen Mangel`, body: `${m.text} Als Bauherr haftest du fünf Jahre. Die Reparatur kostet ${eur(m.betrag)}.` });
  }
  z.spaeter = z.spaeter.filter((x) => x.month > state.month);
}

/** Was in deinen Projekten steckt: vorsichtig zu Kosten gerechnet, nicht zum erhofften Preis. */
export const bauWert = (state: Pick<GameState, "bau">): number =>
  bauRead(state).projekte.reduce((n, p) => n + (p.phase === "verkauf" ? Math.max(0, Math.round(p.preis! * p.rest! * 0.95) - schuld(p)) : p.eigen - (p.zinsen ?? 0)), 0);

export const bauAufgaben = (state: GameState): number => bauRead(state).projekte.filter((p) => p.phase === "anhoerung" || p.phase === "entwurf" || p.phase === "fertig" || p.phase === "land" || p.vorfall || p.ausbau === "offen").length;
