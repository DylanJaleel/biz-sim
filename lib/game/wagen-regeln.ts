import { luftlinie, ortVon, wegKm } from "./orte";
import type { GameState } from "./types";
import { HAUS_ORT, wohnRead, type HausId } from "./wohnen";

// Regeln für jeden einzelnen Wagen und jedes Flugzeug: wo er passt, was er wert ist, wo er steht und wann er
// zum Service muss. Hier stehen nur Daten und Ablesungen; gehandelt wird in fuhrpark.ts.

export type Anlass = "werk" | "bank" | "gruender" | "buehne";
export type Passung = -1 | 0 | 1;
export type Parkplatz = HausId | "penthouse" | "halle";

export const ANLASS: Record<Anlass, { name: string; gut: string; schlecht: string }> = {
  werk: {
    name: "Werkhalle und Familienfirma",
    gut: "Damit bist du auf dem Hof einer von ihnen.",
    schlecht: "Die Belegschaft redet danach über deinen Wagen statt über deine Pläne.",
  },
  bank: {
    name: "Bank, Beirat und Verhandlung",
    gut: "Ruhig und solide. So jemandem gibt man Kredit.",
    schlecht: "Zu laut. Die andere Seite fragt sich, wofür du das Geld brauchst.",
  },
  gruender: {
    name: "Gründer und junge Firmen",
    gut: "Schnell und ohne Getue, das kommt hier an.",
    schlecht: "Wirkt wie der Chef vom Chef. Die Gründer werden förmlich.",
  },
  buehne: {
    name: "Bühne, Gala und Presse",
    gut: "Ein Auftritt. Die Fotografen drehen sich um.",
    schlecht: "Hier fällst du nicht auf.",
  },
};

const PASST: Record<string, Partial<Record<Anlass, Passung>>> = {
  kompakt: { gruender: 1 },
  kombi: { werk: 1 },
  rs5: { gruender: 1 },
  m4: { gruender: 1, bank: -1 },
  elektro: { gruender: 1 },
  suv: { werk: 1 },
  db11: { buehne: 1, werk: -1 },
  neunelf: { gruender: 1, werk: -1 },
  urus: { buehne: 1, werk: -1, bank: -1 },
  gls: { werk: 1, bank: 1 },
  coupe: { gruender: 1, werk: -1, bank: -1 },
  cabrio: { buehne: 1, werk: -1, bank: -1 },
  maybach: { bank: 1, buehne: 1, gruender: -1 },
  ghost: { buehne: 1, bank: 1, werk: -1, gruender: -1 },
  super: { buehne: 1, gruender: 1, werk: -1, bank: -1 },
  sian: { buehne: 1, werk: -1, bank: -1 },
  p918: { buehne: 1, gruender: 1, werk: -1 },
  laferrari: { buehne: 1, werk: -1, bank: -1 },
  one1: { buehne: 1, gruender: 1, werk: -1, bank: -1 },
  kolonne3: { bank: 1, buehne: 1, werk: -1, gruender: -1 },
  kolonne5: { bank: 1, buehne: 1, werk: -1, gruender: -1 },
};

export const passungVon = (wagen: string, anlass: Anlass | null): Passung => (anlass && PASST[wagen]?.[anlass]) || 0;
/** Wo dieser Wagen hilft und wo er schadet. */
export const passungen = (wagen: string) => {
  const p = PASST[wagen] ?? {};
  const mit = (x: Passung) => (Object.keys(ANLASS) as Anlass[]).filter((a) => p[a] === x);
  return { gut: mit(1), schlecht: mit(-1) };
};

const AUFTRAG: Record<string, Anlass> = {
  workshop: "werk", dd: "werk", interim: "werk", turnaround: "werk", esg: "werk",
  bank: "bank", board: "bank", mna: "bank", corporate: "bank",
  pitch: "gruender", mentor: "gruender", expert: "gruender", podcast: "gruender",
  talk: "buehne", keynote: "buehne", lecture: "buehne",
};
export const anlassVonAuftrag = (kind: string): Anlass => AUFTRAG[kind] ?? "bank";

/** Worum es bei einem Halt der Monatsroute geht. Ohne Antwort ist egal, womit du kommst. */
export function anlassVon(state: Pick<GameState, "gigs" | "startups" | "rounds">, halt: string | undefined): Anlass | null {
  const [art, id] = (halt ?? "").split("|");
  const firma = (sid: string | undefined): Anlass => (state.startups.find((s) => s.id === sid)?.metrics.valuedOn === "ebitda" ? "werk" : "gruender");
  switch (art) {
    case "gig": {
      const g = state.gigs.find((x) => x.id === id);
      return g ? anlassVonAuftrag(g.kind) : null;
    }
    case "dd":
      return firma(id);
    case "gv":
      return firma(state.rounds.find((r) => r.id === id)?.startupId);
    case "verkauf":
      return "bank";
    case "zahlen":
    case "event":
      return "buehne";
    default:
      return null;
  }
}

/** Was passiert, wenn der Wagen passt oder nicht. Steht schon bei der Wahl da. */
export function passungFolge(halt: string | undefined, p: Passung): string {
  if (p === 0) return "";
  const v = p > 0 ? "+" : "−";
  switch ((halt ?? "").split("|")[0]) {
    case "gig":
      return `Honorar ${v}5\u00a0%`;
    case "dd":
    case "gv":
      return `Vertrauen ${v}3`;
    case "verkauf":
      return p > 0 ? "Käufer geduldiger" : "Käufer ungeduldiger";
    case "zahlen":
    case "event":
      return `Ruf ${v}1`;
    default:
      return "";
  }
}

// ---------------------------------------------------------------------------
// Wert, Kilometer, Service
// ---------------------------------------------------------------------------

export type Klasse = "alltag" | "sport" | "selten" | "flug";
/** Nur auf Wegen zu bekommen, die nicht jeder kennt: Warteliste, Auktion oder ein Kontakt. */
export const SELTEN = ["coupe", "ghost", "super", "sian", "p918", "laferrari", "one1"] as const;
const SPORT = ["db11", "neunelf", "cabrio"];

export function klasseVon(v: { id: string; kind: string }): Klasse {
  if (v.kind === "kolonne") return "alltag";
  if (v.kind !== "car") return "flug";
  return (SELTEN as readonly string[]).includes(v.id) ? "selten" : SPORT.includes(v.id) ? "sport" : "alltag";
}

export const WERT: Record<Klasse, { jahr: number; neu: number; alt: number; name: string }> = {
  alltag: { jahr: -0.13, neu: 0.92, alt: 0.6, name: "verliert im Jahr etwa 13\u00a0%" },
  sport: { jahr: -0.06, neu: 0.94, alt: 0.75, name: "verliert im Jahr etwa 6\u00a0%" },
  selten: { jahr: 0.05, neu: 0.97, alt: 0.97, name: "steigt im Jahr etwa 5\u00a0%" },
  flug: { jahr: -0.04, neu: 0.93, alt: 0.8, name: "verliert im Jahr etwa 4\u00a0%" },
};

export const SERVICE = { monate: 12, km: 25_000, satz: 0.008, min: 600, versaeumt: 0.015, jeKm: 0.04 / 10_000 } as const;
export const serviceKosten = (preis: number) => Math.max(SERVICE.min, Math.round((preis * SERVICE.satz) / 50) * 50);

export interface WagenStand {
  seit: number;
  km: number;
  wert: number;
  /** Letzter Service: Monat und Kilometerstand. */
  service: number;
  serviceKm: number;
  wo: Parkplatz;
  /** Fehlt sie, ist es die Farbe ab Werk. */
  lack?: import("./lack").Lack;
  /** Dienstwagen: So lange fährt ihn jemand aus deinem Team. */
  team?: string;
}

export interface JetWeg {
  bis: number;
  wer: string;
  ertrag: number;
}

export interface FuhrparkState {
  wagen: Record<string, WagenStand>;
  /** Diese Flugzeuge werden vermietet, wenn du nicht fliegst. */
  vermieten: string[];
  weg: Record<string, JetWeg>;
  /** Was der Charter seit Beginn eingebracht hat, je Flugzeug. */
  verdient: Record<string, number>;
  bestellt: { id: string; da: number; anzahlung: number; payer: string; bereit?: boolean }[];
  auktion?: { id: string; month: number; schaetz: number };
  naechsteAuktion: number;
  gefallen?: number;
  /** Ankünfte, bei denen der Wagen etwas bewirkt hat, neueste zuerst. */
  ankunft: { month: number; wagen: string; titel: string; folge: string; gut: boolean }[];
  naechsteGeschichte?: number;
  erzaehlt?: string[];
}

export const standVon = (state: Pick<GameState, "fuhrpark">, id: string): WagenStand | undefined => state.fuhrpark?.wagen[id];
export const istVergeben = (state: Pick<GameState, "fuhrpark">, id: string) => standVon(state, id)?.team !== undefined;
export const istWeg = (state: Pick<GameState, "fuhrpark" | "month">, id: string): JetWeg | undefined => {
  const w = state.fuhrpark?.weg[id];
  return w && w.bis >= state.month ? w : undefined;
};

export function serviceFaellig(state: Pick<GameState, "fuhrpark" | "month">, id: string): boolean {
  const s = standVon(state, id);
  return s !== undefined && (state.month - s.service >= SERVICE.monate || s.km - s.serviceKm >= SERVICE.km);
}

// ---------------------------------------------------------------------------
// Stellplätze
// ---------------------------------------------------------------------------

/** Jeder Wagen steht an genau einem Ort. An den Häusern und am Penthouse passen 18 hin, in die Halle alle. */
export const PLATZ: Record<Parkplatz, { name: string; ort: string; zahl: number }> = {
  penthouse: { name: "Garage am Penthouse", ort: "Köln", zahl: 18 },
  stadt: { name: "Vorplatz der Stadtvilla", ort: HAUS_ORT.stadt.name, zahl: 18 },
  land: { name: "Hof am Landhaus", ort: HAUS_ORT.land.name, zahl: 18 },
  provence: { name: "Hof in der Provence", ort: HAUS_ORT.provence.name, zahl: 18 },
  modern: { name: "Einfahrt in Marbella", ort: HAUS_ORT.modern.name, zahl: 18 },
  toskana: { name: "Hof in der Toskana", ort: HAUS_ORT.toskana.name, zahl: 18 },
  elbe: { name: "Hof an der Elbe", ort: HAUS_ORT.elbe.name, zahl: 10 },
  kueste: { name: "Hof auf Mallorca", ort: HAUS_ORT.kueste.name, zahl: 10 },
  hang: { name: "Hof in Kitzbühel", ort: HAUS_ORT.hang.name, zahl: 10 },
  halle: { name: "Sammlerhalle", ort: "Köln", zahl: Infinity },
};
const TIEFGARAGE = 18;
/** Stellplätze an einem Ort; eine selbst gebaute Tiefgarage fasst mehr. */
export const plaetzeIn = (state: Pick<GameState, "lifestyle">, wo: Parkplatz): number => (wohnRead(state).owned.some((h) => h.id === wo && h.eigen?.raeume.includes("garage")) ? TIEFGARAGE : PLATZ[wo].zahl);
/** Miete je Wagen und Monat in der Halle. */
export const HALLE_MIETE = 180;

export const zuhause = (state: Pick<GameState, "lifestyle">): Parkplatz => wohnRead(state).lives ?? "penthouse";
export const stehtIn = (state: Pick<GameState, "fuhrpark" | "lifestyle">, id: string): Parkplatz => standVon(state, id)?.wo ?? zuhause(state);

/** Was es kostet, den Wagen auf dem Hänger dorthin zu bringen, wo du wohnst. In der Gegend nichts. */
export function ueberfuehrung(state: Pick<GameState, "fuhrpark" | "lifestyle">, id: string, nach: Parkplatz = zuhause(state)): number {
  const a = ortVon(PLATZ[stehtIn(state, id)].ort);
  const b = ortVon(PLATZ[nach].ort);
  if (luftlinie(a, b) < 60) return 0;
  return Math.round((150 + wegKm(a, b) * 1.1) / 50) * 50;
}
