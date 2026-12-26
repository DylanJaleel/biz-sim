import { kalenderMonat } from "./config";
import { luftlinie, ortVon } from "./orte";
import type { GameState } from "./types";
import { ORTE, RAEUME, STILE, type RaumExtra, type Stil } from "./villa-texte";

// Wohnen: fünf Häuser zum Kaufen und Einziehen, drei Bauplätze für ein eigenes (villa.ts), dazu Möbel, die danach im Wohnzimmer stehen.
// Hier stehen nur Daten und Ablesungen; gekauft und bezahlt wird in lifestyle.ts.

/** Bauplätze für das selbst gebaute Haus. */
export type EigenId = "elbe" | "kueste" | "hang";
export type HausId = "stadt" | "land" | "provence" | "modern" | "toskana" | EigenId;
export type Platz = "sofa" | "sessel" | "lampe" | "arbeit";

export interface HausDef {
  id: HausId;
  name: string;
  ort: string;
  text: string;
  /** Was das Haus dir bringt, solange du dort wohnst. */
  nutzen: string;
  preis: number;
  unterhalt: number;
  ruf: number;
  /** Sommerfest einmal im Jahr: so viele Gäste, so viel Wärme, so viel Ruf. */
  fest: { gaeste: number; waerme: number; ruf: number };
}

export const HAEUSER: HausDef[] = [
  {
    id: "provence",
    name: "Mas des Lavandes",
    ort: "bei Gordes, Provence",
    text: "Naturstein, Olivenbäume und Lavendel bis zur Terrasse. Das kleinste der fünf Häuser und das, in dem Gäste am längsten bleiben.",
    nutzen: "Beim Sommerfest werden drei Kontakte deutlich wärmer.",
    preis: 6_800_000,
    unterhalt: 11_000,
    ruf: 45,
    fest: { gaeste: 3, waerme: 12, ruf: 0 },
  },
  {
    id: "stadt",
    name: "Stadtvilla Lindenhof",
    ort: "Köln-Hahnwald",
    text: "Heller Kalkstein, Mansarddach aus Schiefer, Bogenfenster über dem Portal. In der Halle brennen Kerzen, in der Garage stehen deine Wagen.",
    nutzen: "Zum Sommerfest kommt die Kölner Wirtschaft: fünf Kontakte werden wärmer, dazu Ruf.",
    preis: 9_500_000,
    unterhalt: 15_000,
    ruf: 50,
    fest: { gaeste: 5, waerme: 6, ruf: 1 },
  },
  {
    id: "land",
    name: "Gut Eichenhain",
    ort: "Bergisches Land",
    text: "Landhaus mit Buchsgarten, Koppel und Wald bis zum Horizont. Am Wochenende ist die ganze Familie hier.",
    nutzen: "Der Zusammenhalt in der Familie steigt jedes Quartal.",
    preis: 13_500_000,
    unterhalt: 24_000,
    ruf: 55,
    fest: { gaeste: 4, waerme: 5, ruf: 1 },
  },
  {
    id: "modern",
    name: "Casa Blanca",
    ort: "Marbella, Sierra Blanca",
    text: "Weiße Kuben hinter Zypressen, Tor aus Bronze, Glas vom Boden bis zur Decke. Architekten zeigen es ihren Studenten.",
    nutzen: "Architekturmagazine berichten jedes Jahr über das Haus: spürbar mehr Ruf.",
    preis: 16_000_000,
    unterhalt: 21_000,
    ruf: 60,
    fest: { gaeste: 3, waerme: 5, ruf: 2 },
  },
  {
    id: "toskana",
    name: "Tenuta del Volo",
    ort: "Val d’Orcia, Toskana",
    text: "Travertin zwischen Weinbergen, Zypressenallee, und hinter dem Haus eine eigene Landebahn. Der Jet steht vor der Terrasse.",
    nutzen: "Eigene Landebahn: Jeder Flug mit dem Jet kostet 40 % weniger.",
    preis: 32_000_000,
    unterhalt: 52_000,
    ruf: 70,
    fest: { gaeste: 6, waerme: 8, ruf: 1 },
  },
];

/** Wo die Häuser stehen. `region`: so weit kostet ein Termin keinen Reisetag; `land`: Städte im selben Land. Ohne `land` gilt Köln. */
export const HAUS_ORT: Record<HausId, { name: string; region: number; land?: string[] }> = {
  stadt: { name: "Köln", region: 60 },
  land: { name: "Bergisches Land", region: 60 },
  provence: { name: "Gordes", region: 420, land: ["lyon", "paris"] },
  modern: { name: "Marbella", region: 650, land: ["madrid", "barcelona"] },
  toskana: { name: "Val d’Orcia", region: 480, land: ["mailand", "bologna"] },
  elbe: { name: "Hamburg", region: 300, land: ["koeln", "wuppertal", "berlin", "frankfurt", "muenchen"] },
  kueste: { name: "Port d’Andratx", region: 700, land: ["madrid", "barcelona"] },
  hang: { name: "Kitzbühel", region: 200, land: ["wien", "graz"] },
};

/** Arbeitstage, die der Umzug kostet: in der Gegend keiner, ans Mittelmeer und zurück einer. */
export function umzugTage(von: HausId | undefined, nach: HausId | "penthouse"): 0 | 1 {
  const ort = (h: HausId | "penthouse" | undefined) => ortVon(h && h !== "penthouse" ? HAUS_ORT[h].name : "Köln");
  return luftlinie(ort(von), ort(nach)) > 250 ? 1 : 0;
}

export const LANDEBAHN = 0.6;
/** Wertzuwachs im Jahr und Abschlag beim Verkauf (Makler, Notar, Zeit). */
export const HAUS_WACHSTUM = 0.03;
export const HAUS_VERKAUF = 0.95;
/** Monat im Jahr (1 bis 12), in dem das Sommerfest stattfindet. */
const FEST_MONAT = 7;

export interface MoebelDef {
  id: string;
  platz: Platz;
  name: string;
  von: string;
  preis: number;
  /** Steht von Anfang an da und kostet nichts. */
  dabei?: boolean;
}

export const PLAETZE: Record<Platz, string> = { sofa: "Sofa", sessel: "Sessel am Fenster", lampe: "Stehleuchte", arbeit: "Arbeitsplatz" };

export const MOEBEL: MoebelDef[] = [
  { id: "sofa-rund", platz: "sofa", name: "Rundes Sofa in Bouclé", von: "Maßanfertigung", preis: 0, dabei: true },
  { id: "sofa-samt", platz: "sofa", name: "Rundes Sofa in Samt", von: "Maßanfertigung", preis: 18_500 },
  { id: "sofa-camaleonda", platz: "sofa", name: "Camaleonda", von: "Mario Bellini, B&B Italia", preis: 29_000 },
  { id: "sofa-minotti", platz: "sofa", name: "Freeman", von: "Rodolfo Dordoni, Minotti", preis: 46_000 },
  { id: "sessel-eames", platz: "sessel", name: "Lounge Chair", von: "Charles & Ray Eames, Vitra", preis: 0, dabei: true },
  { id: "sessel-wassily", platz: "sessel", name: "Wassily", von: "Marcel Breuer, Knoll", preis: 3_200 },
  { id: "sessel-lc4", platz: "sessel", name: "LC4", von: "Le Corbusier, Cassina", preis: 6_400 },
  { id: "sessel-swan", platz: "sessel", name: "Schwan", von: "Arne Jacobsen, Fritz Hansen", preis: 5_800 },
  { id: "sessel-elda", platz: "sessel", name: "Elda", von: "Joe Colombo, Longhi", preis: 9_900 },
  { id: "lampe-keine", platz: "lampe", name: "Keine Stehleuchte", von: "", preis: 0, dabei: true },
  { id: "lampe-akari", platz: "lampe", name: "Akari 10A", von: "Isamu Noguchi, Vitra", preis: 1_100 },
  { id: "lampe-panthella", platz: "lampe", name: "Panthella", von: "Verner Panton, Louis Poulsen", preis: 1_400 },
  { id: "lampe-arco", platz: "lampe", name: "Arco", von: "Achille Castiglioni, Flos", preis: 3_100 },
  { id: "arbeit-duo", platz: "arbeit", name: "Zwei Monitore", von: "Je zwei Ansichten zum Umschalten", preis: 0, dabei: true },
];

/** Was du selbst entworfen hast; steht am Haus, solange es dir gehört. */
export interface Eigenbau {
  name: string;
  stil: Stil;
  raeume: RaumExtra[];
  platz: 0 | 1;
  /** Wie gut die Nachbarn vom ersten Tag an auf dich zu sprechen sind. */
  naehe: number;
}
export interface WohnState {
  owned: { id: HausId; bought: number; paid: number; eigen?: Eigenbau }[];
  /** Wo du wohnst; ohne Angabe im Penthouse in der Stadt. */
  lives?: HausId;
  /** Gekaufte Möbel und was gerade steht. */
  moebel: string[];
  steht: Partial<Record<Platz, string>>;
  /** Wen du rund um deine Häuser kennst (nachbarn.ts). */
  nachbarn?: Record<string, import("./nachbarn").Bekannt>;
}

export const LEER: WohnState = { owned: [], moebel: [], steht: {} };

/** Haus aus dem Katalog der Makler; Bauplätze erscheinen hier mit ihrem Ort als Namen. */
export const hausOf = (id: string): HausDef | undefined => HAEUSER.find((h) => h.id === id) ?? ORTE.filter((o) => o.id === id).map((o) => eigenHaus(o.id, { name: `Haus in ${HAUS_ORT[o.id].name}`, stil: "stein", raeume: [], platz: 0, naehe: 0 }, 0))[0];

const UNTERHALT_EIGEN = 14_000;
/** Das selbst gebaute Haus, wie es alle anderen Seiten brauchen. */
export function eigenHaus(id: EigenId, e: Eigenbau, wert: number): HausDef {
  const o = ORTE.find((x) => x.id === id)!;
  const stil = STILE.find((x) => x.id === e.stil)!;
  const raeume = RAEUME.filter((r) => e.raeume.includes(r.id));
  const pool = e.raeume.includes("pool");
  return {
    id,
    name: e.name,
    ort: o.ort,
    text: `${stil.name}, gebaut nach deinem Entwurf${raeume.length > 0 ? `, mit ${raeume.map((r) => r.name).join(", ")}` : ""}.`,
    nutzen: o.bringt,
    preis: wert,
    unterhalt: Math.round((UNTERHALT_EIGEN + raeume.reduce((n, r) => n + r.unterhalt, 0)) * stil.unterhalt),
    ruf: 0,
    fest: { gaeste: pool ? 6 : 3, waerme: pool ? 9 : 6, ruf: e.stil === "beton" ? 2 : 0 },
  };
}

/** Das Haus, wie es bei dir steht: gekauft aus dem Katalog oder selbst gebaut. */
export function hausIn(state: Pick<GameState, "lifestyle">, id: string): HausDef | undefined {
  const h = wohnRead(state).owned.find((x) => x.id === id);
  return h?.eigen ? eigenHaus(h.id as EigenId, h.eigen, h.paid) : hausOf(id);
}

/** Ort und Stil, wenn dieses Haus selbst gebaut ist: Danach richtet sich sein Bild. */
export function eigenesHaus(w: WohnState, id: string | undefined): { id: EigenId; stil: Stil } | undefined {
  const h = w.owned.find((x) => x.id === id);
  return h?.eigen ? { id: h.id as EigenId, stil: h.eigen.stil } : undefined;
}

/** Steht dieser besondere Raum in dem Haus, in dem du gerade wohnst? */
export function hatRaum(state: Pick<GameState, "lifestyle">, raum: RaumExtra): boolean {
  const w = wohnRead(state);
  return w.lives !== undefined && (w.owned.find((h) => h.id === w.lives)?.eigen?.raeume.includes(raum) ?? false);
}
export const moebelOf = (id: string): MoebelDef | undefined => MOEBEL.find((m) => m.id === id);
export const wohnRead = (state: Pick<GameState, "lifestyle">): WohnState => state.lifestyle?.wohnen ?? LEER;

export function hausWert(h: { paid: number; bought: number }, month: number): number {
  return Math.round(h.paid * (1 + HAUS_WACHSTUM) ** (Math.max(0, month - h.bought) / 12));
}

/** Zählt mit dem Verkaufserlös zum Vermögen. */
export const hausErloes = (h: { paid: number; bought: number }, month: number) => Math.round(hausWert(h, month) * HAUS_VERKAUF);

export function wohnWert(state: GameState): number {
  // Ein halb fertiges Haus ist weniger wert, als bisher hineingeflossen ist.
  const bau = state.villa?.bau;
  return wohnRead(state).owned.reduce((sum, h) => sum + hausErloes(h, state.month), 0) + (bau ? Math.round(bau.land * 0.92 + bau.bezahlt * 0.85) : 0);
}

export const hatMoebel = (w: WohnState, m: MoebelDef) => m.dabei === true || w.moebel.includes(m.id);

/** Das Stück, das auf diesem Platz steht. */
export function stehtDa(w: WohnState, platz: Platz): MoebelDef {
  const gewaehlt = w.steht[platz] && moebelOf(w.steht[platz]!);
  return gewaehlt && hatMoebel(w, gewaehlt) ? gewaehlt : MOEBEL.find((m) => m.platz === platz && m.dabei)!;
}

/** Eigene Landebahn vor der Tür: Faktor auf die Flugkosten des Jets. */
export const jetFaktor = (state: Pick<GameState, "lifestyle">) => (wohnRead(state).lives === "toskana" ? LANDEBAHN : 1);

export const istFest = (month: number) => kalenderMonat(month) === FEST_MONAT;
