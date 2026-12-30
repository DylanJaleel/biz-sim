import { hatRaum, HAUS_ORT, jetFaktor, wohnRead } from "./wohnen";
import { FERN_AB, FERN_ORTE, luftlinie, ortVon, wegKm } from "./orte";
import type { Wirkung } from "./fall-regeln";
import type { GameState, Gig, GigApproach } from "./types";
import { rang } from "./ruf";
import { KOLONNE, KOLONNEN, kolonneEigen, kolonneId, kolonneName, kolonneVon, type KolonnenGroesse } from "./kolonne";
import { anlassVon, HALLE_MIETE, istVergeben, istWeg, klasseVon, passungVon, passungFolge, standVon, stehtIn, ueberfuehrung, WERT, type Anlass, type Passung } from "./wagen-regeln";
import { routeRead, weitereTage, type Hier } from "./route-regeln";

// Fuhrpark und Anreise. Wer zu einem Auftrag fährt, entscheidet, wie: Der Zug
// lässt dich unterwegs arbeiten, das eigene Auto ist schnell, der Fahrer bringt
// dich ausgeruht hin, der Jet macht Eindruck. Vor Ort entscheidest du, wie du
// den Auftrag angehst, und die Anreise verschiebt deine Chancen.

export const HOME_CITY = "Köln";

export type Distance = "local" | "national" | "international";

export interface City {
  id: string;
  name: string;
  distance: Distance;
  km: number;
  /** Fernziel: nur mit dem Flugzeug zu erreichen. */
  fern?: true;
  /** Nur für eigene Standorte (standorte.ts), nicht für Aufträge. */
  eigen?: true;
}

export const CITIES: Record<string, City> = {
  koeln: { id: "koeln", name: "Köln", distance: "local", km: 15 },
  wuppertal: { id: "wuppertal", name: "Wuppertal", distance: "local", km: 50 },
  hamburg: { id: "hamburg", name: "Hamburg", distance: "national", km: 425 },
  berlin: { id: "berlin", name: "Berlin", distance: "national", km: 575 },
  frankfurt: { id: "frankfurt", name: "Frankfurt", distance: "national", km: 190 },
  muenchen: { id: "muenchen", name: "München", distance: "national", km: 575 },
  luzern: { id: "luzern", name: "Luzern", distance: "international", km: 520 },
  wien: { id: "wien", name: "Wien", distance: "international", km: 910 },
  luxemburg: { id: "luxemburg", name: "Luxemburg", distance: "international", km: 195, eigen: true },
  graz: { id: "graz", name: "Graz", distance: "international", km: 1050, eigen: true },
  zuerich: { id: "zuerich", name: "Zürich", distance: "international", km: 585, eigen: true },
  basel: { id: "basel", name: "Basel", distance: "international", km: 490, eigen: true },
  amsterdam: { id: "amsterdam", name: "Amsterdam", distance: "international", km: 265, eigen: true },
  rotterdam: { id: "rotterdam", name: "Rotterdam", distance: "international", km: 245, eigen: true },
  paris: { id: "paris", name: "Paris", distance: "international", km: 495, eigen: true },
  lyon: { id: "lyon", name: "Lyon", distance: "international", km: 730, eigen: true },
  mailand: { id: "mailand", name: "Mailand", distance: "international", km: 850, eigen: true },
  bologna: { id: "bologna", name: "Bologna", distance: "international", km: 1040, eigen: true },
  madrid: { id: "madrid", name: "Madrid", distance: "international", km: 1745, eigen: true },
  barcelona: { id: "barcelona", name: "Barcelona", distance: "international", km: 1360, eigen: true },
  warschau: { id: "warschau", name: "Warschau", distance: "international", km: 1195, eigen: true },
  breslau: { id: "breslau", name: "Breslau", distance: "international", km: 860, eigen: true },
  prag: { id: "prag", name: "Prag", distance: "international", km: 665, eigen: true },
  bruenn: { id: "bruenn", name: "Brünn", distance: "international", km: 870, eigen: true },
  kopenhagen: { id: "kopenhagen", name: "Kopenhagen", distance: "international", km: 785, eigen: true },
  aarhus: { id: "aarhus", name: "Aarhus", distance: "international", km: 755, eigen: true },
  london: { id: "london", name: "London", distance: "international", km: 605, eigen: true },
  manchester: { id: "manchester", name: "Manchester", distance: "international", km: 840, eigen: true },
  dubai: { id: "dubai", name: "Dubai", distance: "international", km: 5_000, fern: true },
  newyork: { id: "newyork", name: "New York", distance: "international", km: 6_050, fern: true },
  tokio: { id: "tokio", name: "Tokio", distance: "international", km: 9_350, fern: true },
  singapur: { id: "singapur", name: "Singapur", distance: "international", km: 10_250, fern: true },
};

/** Where each kind of job takes place. */
export const GIG_CITY: Record<string, string> = {
  workshop: "wuppertal",
  pitch: "hamburg",
  expert: "berlin",
  mentor: "hamburg",
  dd: "muenchen",
  bank: "koeln",
  lecture: "koeln",
  talk: "frankfurt",
  interim: "hamburg",
  turnaround: "frankfurt",
  corporate: "muenchen",
  board: "wien",
  podcast: "berlin",
  esg: "koeln",
  mna: "luzern",
  keynote: "luzern",
};

export function cityOf(gig: Gig): City {
  return CITIES[gig.city ?? GIG_CITY[gig.kind] ?? "koeln"] ?? CITIES.koeln!;
}

/** Jobs invoiced before this month, read from the (six-month) job list: the start of the log for games saved before it existed. */
function derivedGigLog(state: GameState): { done: number; cities: string[] } {
  const past = state.gigs.filter((g) => g.status === "booked" && g.month < state.month);
  return { done: past.length, cities: [...new Set(past.map((g) => cityOf(g).id))] };
}

/** The running count of finished jobs; created from the job list the first time it is needed. */
export function ensureGigLog(state: GameState): { done: number; cities: string[] } {
  if (!state.gigLog) state.gigLog = derivedGigLog(state);
  return state.gigLog;
}

/** Read-only view for tombstones: never writes into the state. */
export function gigStats(state: GameState): { done: number; cities: string[] } {
  return state.gigLog ?? derivedGigLog(state);
}

// ---------------------------------------------------------------------------
// Fuhrpark: was man kaufen kann.
// ---------------------------------------------------------------------------

export type VehicleKind = "car" | "chauffeur" | "kolonne" | "heli" | "jet";

export interface VehicleDef {
  id: string;
  kind: VehicleKind;
  name: string;
  text: string;
  price: number;
  upkeep: number;
  /** Saves the travel day on national and international trips. */
  fast: boolean;
  /** 0..3: how much the arrival impresses. */
  impress: number;
  /** Cost of one trip there and back (fuel, maintenance per hour, landing, handling), calibrated at 50, 450 and 800 km. */
  trip: Record<Distance, number>;
  /** Jets: Fernflug hin und zurück, je Kilometer Entfernung. */
  fern?: number;
  /** Jets: so weit kommt er mit vollem Tank. */
  reichweite?: number;
  /** Fliegt jedes Fernziel ohne Zwischenlandung: Du schläfst an Bord und verlierst keinen Tag. */
  nonstop?: true;
  reputation: number;
  needs?: "familyOffice" | "fund";
  image: string;
  /** Hinten sitzt man gut: Damit kann dich dein Fahrer fahren. */
  fond?: boolean;
}

/** Der Hubschrauber wird erst angeboten, wenn seine Bilder und Filme fertig sind. */
export const HELI_DA: boolean = true;

const ALLE: VehicleDef[] = [
  {
    id: "kompakt",
    kind: "car",
    name: "VW Golf R32",
    text: "Flink, sparsam, unauffällig. Für den Anfang genau richtig.",
    price: 38_000,
    upkeep: 450,
    fast: false,
    impress: 0,
    trip: { local: 25, national: 95, international: 130 },
    reputation: 0,
    image: "wagen-golf",
  },
  {
    id: "kombi",
    kind: "car",
    name: "Mercedes-AMG E 63 Kombi",
    text: "Viel Platz für Akten und Muster. Wirkt solide beim Mittelstand.",
    price: 62_000,
    upkeep: 700,
    fast: false,
    impress: 1,
    trip: { local: 30, national: 110, international: 150 },
    reputation: 20,
    image: "wagen-e63",
  },
  {
    id: "rs5",
    kind: "car",
    name: "Audi RS 5",
    text: "Unauffällig, bis du aufs Gas gehst. 450 PS und trotzdem alltagstauglich.",
    price: 96_000,
    upkeep: 950,
    fast: true,
    impress: 1,
    trip: { local: 35, national: 125, international: 170 },
    reputation: 30,
    image: "wagen-rs5",
  },
  {
    id: "m4",
    kind: "car",
    name: "BMW M4 Competition",
    text: "Breite Schultern, sechs Zylinder, Carbondach. Der Wagen, über den die Gründer reden.",
    price: 108_000,
    upkeep: 1_100,
    fast: true,
    impress: 1,
    trip: { local: 35, national: 130, international: 175 },
    reputation: 35,
    image: "wagen-m4",
  },
  {
    id: "elektro",
    kind: "car",
    name: "Porsche Taycan",
    text: "Leise, schnell und günstig im Verbrauch. Lädt, während du beim Kunden bist.",
    price: 112_000,
    upkeep: 900,
    fast: true,
    impress: 1,
    trip: { local: 10, national: 40, international: 60 },
    reputation: 40,
    image: "wagen-taycan",
  },
  {
    id: "suv",
    kind: "car",
    name: "Range Rover",
    text: "Groß, ruhig, sicher. Kommt auch im Winter auf jede Werkseinfahrt.",
    price: 165_000,
    upkeep: 1_400,
    fast: false,
    impress: 1,
    trip: { local: 40, national: 140, international: 190 },
    reputation: 45,
    image: "wagen-suv",
    fond: true,
  },
  {
    id: "db11",
    kind: "car",
    name: "Aston Martin DB11",
    text: "Ein Gran Turismo aus Gaydon, innen rotes Leder von Hand vernäht. Schnell da, ohne laut zu sein.",
    price: 218_000,
    upkeep: 1_900,
    fast: true,
    impress: 2,
    trip: { local: 50, national: 170, international: 230 },
    reputation: 50,
    image: "wagen-db11",
  },
  {
    id: "neunelf",
    kind: "car",
    name: "Porsche 911 Turbo S",
    text: "In 2,7 Sekunden auf hundert, und abends steht er trotzdem ruhig vor der Oper.",
    price: 245_000,
    upkeep: 2_100,
    fast: true,
    impress: 2,
    trip: { local: 50, national: 175, international: 240 },
    reputation: 50,
    image: "wagen-neunelf",
  },
  {
    id: "urus",
    kind: "car",
    name: "Lamborghini Urus",
    text: "Platz für vier und trotzdem schneller als fast alles auf der Autobahn.",
    price: 255_000,
    upkeep: 2_300,
    fast: true,
    impress: 2,
    trip: { local: 55, national: 190, international: 260 },
    reputation: 50,
    image: "wagen-urus",
    fond: true,
  },
  {
    id: "gls",
    kind: "car",
    name: "Mercedes-Maybach GLS",
    text: "Hinten zwei Einzelsitze, viel Ruhe und genug Platz für die Unterlagen.",
    price: 225_000,
    upkeep: 2_000,
    fast: false,
    impress: 2,
    trip: { local: 45, national: 160, international: 220 },
    reputation: 55,
    image: "wagen-gls",
    fond: true,
  },
  {
    id: "coupe",
    kind: "car",
    name: "Ferrari 488 Pista",
    text: "Für die Rennstrecke gebaut, mit Straßenzulassung. Laut, tief und sehr blau.",
    price: 380_000,
    upkeep: 3_000,
    fast: true,
    impress: 2,
    trip: { local: 60, national: 210, international: 290 },
    reputation: 55,
    image: "wagen-coupe",
  },
  {
    id: "cabrio",
    kind: "car",
    name: "Ferrari 812 Superfast",
    text: "Zwölf Zylinder vorn, lange Strecken im Handumdrehen. Kommst du an, ist der Termin schon halb gewonnen.",
    price: 340_000,
    upkeep: 2_800,
    fast: true,
    impress: 2,
    trip: { local: 60, national: 220, international: 300 },
    reputation: 60,
    image: "wagen-cabrio",
  },
  {
    id: "maybach",
    kind: "car",
    name: "Mercedes-Maybach S-Klasse",
    text: "Die Rückbank ist ein Büro mit Fußstütze. Vorn sitzt besser jemand anderes.",
    price: 240_000,
    upkeep: 2_100,
    fast: false,
    impress: 2,
    trip: { local: 45, national: 160, international: 220 },
    reputation: 60,
    image: "wagen-maybach",
    fond: true,
  },
  {
    id: "ghost",
    kind: "car",
    name: "Rolls-Royce Ghost",
    text: "Wer so vorfährt, muss sich nicht mehr vorstellen.",
    price: 360_000,
    upkeep: 3_200,
    fast: false,
    impress: 3,
    trip: { local: 60, national: 210, international: 290 },
    reputation: 70,
    image: "wagen-ghost",
    fond: true,
  },
  {
    id: "super",
    kind: "car",
    name: "Lamborghini Aventador SVJ",
    text: "Mehr Auftritt geht auf der Straße kaum. Unterwegs arbeiten geht dafür gar nicht.",
    price: 520_000,
    upkeep: 4_200,
    fast: true,
    impress: 3,
    trip: { local: 75, national: 260, international: 350 },
    reputation: 75,
    image: "wagen-super",
  },
  {
    id: "sian",
    kind: "car",
    name: "Lamborghini Sián",
    text: "63 Stück weltweit. Eines davon könnte bei dir stehen.",
    price: 3_300_000,
    upkeep: 14_000,
    fast: true,
    impress: 3,
    trip: { local: 90, national: 300, international: 400 },
    reputation: 85,
    image: "wagen-sian",
  },
  {
    id: "p918",
    kind: "car",
    name: "Porsche 918 Spyder",
    text: "Leise durch die Stadt, danach 887 PS. Bei Gründern kommt der Elektroantrieb an, beim Fotografen der Rest.",
    price: 1_800_000,
    upkeep: 8_500,
    fast: true,
    impress: 3,
    trip: { local: 80, national: 270, international: 360 },
    reputation: 80,
    image: "wagen-p918",
  },
  {
    id: "laferrari",
    kind: "car",
    name: "Ferrari LaFerrari",
    text: "499 Stück, und Ferrari hat sich die Käufer selbst ausgesucht. Heute gibt es ihn nur noch aus einer Sammlung.",
    price: 3_900_000,
    upkeep: 16_000,
    fast: true,
    impress: 3,
    trip: { local: 95, national: 310, international: 410 },
    reputation: 85,
    image: "wagen-laferrari",
  },
  {
    id: "one1",
    kind: "car",
    name: "Koenigsegg One:1",
    text: "Ein PS je Kilogramm. Sieben Stück gibt es, und fast keiner wechselt je den Besitzer.",
    price: 8_500_000,
    upkeep: 29_000,
    fast: true,
    impress: 3,
    trip: { local: 110, national: 350, international: 460 },
    reputation: 90,
    image: "wagen-one1",
  },
  {
    id: "fahrer",
    kind: "chauffeur",
    name: "Fahrer mit Limousine",
    text: "Du sitzt hinten und arbeitest, vorn fährt jemand, der jede Abkürzung kennt.",
    price: 0,
    upkeep: 6_500,
    fast: false,
    impress: 2,
    trip: { local: 60, national: 250, international: 350 },
    reputation: 0,
    needs: "familyOffice",
    image: "fahrer",
  },
  {
    id: "kolonne3",
    kind: "kolonne",
    name: "Kolonne, drei Cadillac Escalade",
    text: `Drei schwarze Escalades mit Fahrern und Begleitschutz. Bis zu ${KOLONNE.plaetze[3]} Leute aus deinem Team fahren mit. Beim Konzern und bei der Bank weiß jeder sofort, wer kommt.`,
    price: 435_000,
    upkeep: 6_900,
    fast: false,
    impress: 3,
    trip: { local: 1_100, national: 2_400, international: 3_500 },
    reputation: 70,
    image: "kolonne3",
  },
  {
    id: "kolonne5",
    kind: "kolonne",
    name: "Kolonne, fünf Cadillac Escalade",
    text: `Fünf Wagen, Platz für bis zu ${KOLONNE.plaetze[5]} deiner Leute. Wer so ankommt, wird immer fotografiert.`,
    price: 725_000,
    upkeep: 11_500,
    fast: false,
    impress: 3,
    trip: { local: 1_800, national: 3_900, international: 5_700 },
    reputation: 80,
    image: "kolonne5",
  },
  {
    id: "heli",
    kind: "heli",
    name: "Airbus H135",
    text: "Bis 300 Kilometer schlägt ihn nichts: kein Stau, kein Flughafen, du landest direkt beim Kunden. In der Kabine sitzt ihr zu zweit in Leder.",
    price: 6_200_000,
    upkeep: 28_000,
    fast: true,
    impress: 3,
    trip: { local: 1_250, national: 6_650, international: 11_500 },
    reputation: 75,
    image: "heli-h135",
  },
  {
    id: "jetkarte",
    kind: "jet",
    name: "Jet-Karte",
    text: "Flugstunden im Voraus gekauft. Ein Anruf, und vier Stunden später steht ein kleiner Jet bereit. Er kommt überall in Europa hin, nicht über den Atlantik.",
    price: 90_000,
    upkeep: 0,
    fast: true,
    impress: 3,
    trip: { local: 4_500, national: 9_500, international: 14_500 },
    reichweite: 3_700,
    reputation: 85,
    image: "jetkarte",
  },
  {
    id: "jet",
    kind: "jet",
    name: "Bombardier Challenger 650",
    text: "Dein eigener Jet mit eigener Crew. In Europa überall in zwei Stunden, ohne Halt bis New York oder Dubai. Nach Asien muss er zwischendurch tanken.",
    price: 18_000_000,
    upkeep: 65_000,
    fast: true,
    impress: 3,
    trip: { local: 5_900, national: 10_500, international: 14_500 },
    fern: 11.5,
    reichweite: 7_400,
    reputation: 85,
    needs: "fund",
    image: "jet-eigen",
  },
  {
    id: "g700",
    kind: "jet",
    name: "Gulfstream G700",
    text: "33 Meter, vier Bereiche, am Ende eine Suite mit Bett. Nonstop nach New York, Tokio oder Singapur: Du schläfst an Bord und verlierst keinen Tag.",
    price: 72_000_000,
    upkeep: 165_000,
    fast: true,
    impress: 3,
    trip: { local: 7_700, national: 14_200, international: 19_500 },
    fern: 15,
    reichweite: 13_900,
    nonstop: true,
    reputation: 90,
    needs: "fund",
    image: "jet-g700",
  },
];
export const VEHICLES: VehicleDef[] = ALLE.filter((v) => HELI_DA || v.kind !== "heli");

/** Was ein Händler heute dafür zahlt: der Wert dieses einen Wagens mit seinen Kilometern. */
export function resaleValue(state: Pick<GameState, "fuhrpark">, v: VehicleDef): number {
  return standVon(state, v.id)?.wert ?? Math.round(v.price * WERT[klasseVon(v)].alt);
}

export function vehicleOf(id: string): VehicleDef | undefined {
  return VEHICLES.find((v) => v.id === id);
}

export function garageOf(state: Pick<GameState, "garage">): VehicleDef[] {
  return (state.garage ?? []).map((id) => vehicleOf(id)).filter((v): v is VehicleDef => v !== undefined);
}

/** Womit du fährst, wenn du es dir ausgesucht hast und der Wagen noch da ist. Ohne Fahrer fährst du selbst. */
export function rideOf(state: Pick<GameState, "garage" | "ride" | "fuhrpark">): { car: VehicleDef; driven: boolean } | null {
  const car = state.ride && (state.garage ?? []).includes(state.ride.id) && !istVergeben(state, state.ride.id) ? vehicleOf(state.ride.id) : undefined;
  if (!car) return null;
  return { car, driven: Boolean(state.ride?.driven && car.fond && state.garage.includes("fahrer")) };
}

/** Der Wagen, in dem dich dein Fahrer fährt: deine Wahl, sonst was zum Termin passt und hier steht, sonst seine Limousine. */
export function chauffeurCar(state: Pick<GameState, "garage" | "ride" | "fuhrpark" | "lifestyle">, anlass: Anlass | null = null): VehicleDef | undefined {
  const wahl = rideOf(state);
  if (wahl?.car.fond) return wahl.car;
  const hier = (v: VehicleDef) => (ueberfuehrung(state, v.id) === 0 ? 1 : 0);
  return garageOf(state)
    .filter((v) => v.fond && !istVergeben(state, v.id))
    .sort((a, b) => hier(b) - hier(a) || passungVon(b.id, anlass) - passungVon(a.id, anlass) || b.impress - a.impress || b.price - a.price)[0];
}

export function garageValue(state: GameState): number {
  return garageOf(state).reduce((sum, v) => sum + (v.price > 0 ? resaleValue(state, v) : 0), 0);
}

export function garageUpkeep(state: GameState): number {
  // In der Sammlerhalle zahlst du je Wagen Miete.
  return garageOf(state).reduce((sum, v) => sum + v.upkeep + (v.kind === "car" && !istVergeben(state, v.id) && stehtIn(state, v.id) === "halle" ? HALLE_MIETE : 0), 0);
}

/** Why a vehicle can't be bought right now, or null. `cash`: the payer's money (a holding's, if it pays). */
export function vehicleBlocker(state: GameState, v: VehicleDef, cash = state.cash): string | null {
  if ((state.garage ?? []).includes(v.id)) return "Hast du schon.";
  if (rang(state) < v.reputation) return `Braucht ${v.reputation} Ruf.`;
  if (v.needs === "familyOffice" && state.familyOffice === undefined) return "Braucht ein Family Office.";
  if (v.needs === "fund" && state.fund === undefined) return "Braucht einen eigenen Fonds.";
  if (cash < v.price) return "Dafür reicht das Konto nicht.";
  return null;
}

// ---------------------------------------------------------------------------
// Anreise: welche Wege es zu einem Auftrag gibt.
// ---------------------------------------------------------------------------

export interface TravelOption {
  id: string;
  name: string;
  /** What kind of trip, for the pictures. */
  mode: "train" | "car" | "chauffeur" | "flight" | "heli" | "jet";
  days: number;
  cost: number;
  /** Time to work on the way: better prepared. */
  prep: boolean;
  /** Arrive rested. */
  rest: boolean;
  impress: number;
  duration: string;
  locked?: string;
  /** Ob der Wagen zum Termin passt, und was das bewirkt. */
  passt?: Passung;
  folge?: string;
  /** Kosten dafür, dass Wagen oder Flugzeug herkommen oder leer nach Hause müssen; im Preis enthalten. */
  bringen?: number;
  /** Mit dem Jet: Der Wagen, der am Zielflughafen auf dich wartet. */
  leih?: string;
}

function hours(km: number, speed: number, extra = 0): string {
  const h = km / speed + extra;
  const whole = Math.floor(h);
  const min = Math.round(((h - whole) * 60) / 5) * 5;
  return `${whole}:${String(min === 60 ? 0 : min).padStart(2, "0")} h`;
}

/** Bis hierhin schafft ein schneller Wagen hin und zurück ohne eigenen Reisetag. */
const SCHNELL_KM = 650;
/** Über dieser Strecke dauert die Fahrt am Boden zwei Tage. */
const ZWEI_TAGE_KM = 1_100;

/** Die Stadt, gesehen von dem Haus, in dem du gerade wohnst: In der Region kostet ein Termin keinen Reisetag. */
export function vonZuhause(state: Pick<GameState, "lifestyle">, city: City): City {
  const lives = wohnRead(state).lives;
  const ort = lives && HAUS_ORT[lives];
  if (!ort || !ort.land) return city;
  if (city.fern) return { ...city, km: Math.round(luftlinie(ortVon(ort.name), FERN_ORTE[city.id]!) / 50) * 50 };
  const km = wegKm(ortVon(ort.name), ortVon(city.name));
  return { ...city, km, distance: km <= ort.region ? "local" : ort.land.includes(city.id) ? "national" : "international" };
}

/** Die Stadt, gesehen von einem anderen Ort aus: So rechnet jede Strecke, wenn du schon unterwegs bist. */
export function vonOrt(state: Pick<GameState, "lifestyle">, ziel: City, von: string): City {
  if (von === heimatort(state)) return vonZuhause(state, ziel);
  const [a, b] = [ortVon(von), ortVon(ziel.name)];
  const city = { ...ziel };
  delete city.fern;
  const l = luftlinie(a, b);
  if (l >= FERN_AB) return { ...city, km: Math.round(l / 50) * 50, distance: "international", fern: true };
  const km = wegKm(a, b);
  return { ...city, km, distance: km <= 60 ? "local" : km <= 500 ? "national" : "international" };
}

/** Eine Stadt nach ihrem Namen, auch wenn dort nur eine deiner Firmen sitzt. */
export function stadtNach(name: string): City {
  const bekannt = Object.values(CITIES).find((c) => c.name === name);
  if (bekannt) return bekannt;
  const km = wegKm(ortVon(CITIES.koeln!.name), ortVon(name));
  return { id: name, name, km, distance: km <= 60 ? "local" : "national", eigen: true };
}

/** Wo du gerade wohnst: Hier beginnt jede Reise. */
export function heimatort(state: Pick<GameState, "lifestyle">): string {
  const lives = wohnRead(state).lives;
  return (lives && HAUS_ORT[lives]?.name) || CITIES.koeln!.name;
}

/** Für diese Strecken gelten die Preise im Fuhrpark. */
const EICHUNG = { local: 50, national: 450, international: 800 } as const;

/** Was eine Strecke kostet: nach Kilometern, zwischen den Preisen aus dem Fuhrpark und darüber hinaus im selben Maß. */
export function streckenKosten(trip: Record<Distance, number>, km: number): number {
  const { local, national, international } = EICHUNG;
  const wert =
    km <= local
      ? trip.local
      : km <= national
        ? trip.local + ((trip.national - trip.local) * (km - local)) / (national - local)
        : trip.national + ((trip.international - trip.national) * (km - national)) / (international - national);
  const stufe = wert >= 1_000 ? 50 : 5;
  return Math.round(wert / stufe) * stufe;
}

const ZUG: Record<Distance, number> = { local: 30, national: 120, international: 160 };

/** Kennung eines Auftrags auf der Route. */
export const gigHalt = (gigId: string) => `gig|${gigId}`;

/** Every way to get to this job, cheapest first; locked ones say why. On a planned route a stop costs only its share of the way. */
export function travelOptions(state: GameState, gig: Gig): TravelOption[] {
  return alleWege(state, cityOf(gig), gigHalt(gig.id));
}

/** Wo du für einen Termin losfährst: dort, wo du gerade bist, sonst zuhause. */
export const abOrt = (state: GameState, halt?: string): string => (halt && routeRead(state).hier?.ort) || heimatort(state);

/** Mit Jet: ein Wagen am Zielflughafen. Mit Fahrer reist deiner mit, sonst sitzt du selbst am Steuer. */
export const LEIH = { fahrer: { wagen: "gls", kosten: 900, name: "Maybach GLS mit Fahrer", kurz: "ein Maybach GLS" }, selbst: { wagen: "neunelf", kosten: 350, name: "Porsche 911, du fährst selbst", kurz: "ein Porsche 911" } } as const;

/** Wer auf dieser Reise am Steuer sitzt. Unterwegs lässt sich das nicht mehr ändern. */
export function steuerVon(state: GameState): Hier["steuer"] {
  const hier = routeRead(state).hier;
  if (hier) return hier.steuer;
  const wahl = rideOf(state);
  return wahl && !wahl.driven ? "selbst" : "fahrer";
}

/** Was es kostet, das eigene Fahrzeug nach Hause zu bringen, wenn du ohne es weiterreist. */
export function heimbringen(state: GameState, hier: Hier): number {
  const v = garageOf(state).find((x) => x.id === hier.weg) ?? (hier.weg === "fahrer" ? vehicleOf("fahrer") : undefined);
  if (!v || v.id === "jetkarte") return 0;
  return leerflug(state, v, vonOrt(state, stadtNach(heimatort(state)), hier.ort));
}

/** Ein Fahrzeug bewegt sich ohne dich über diese Strecke. */
function leerflug(state: GameState, v: VehicleDef, strecke: City): number {
  if (strecke.fern) return Math.round(((v.fern ?? JET_MIETE.jeKm) * strecke.km * jetFaktor(state)) / 2_000) * 1_000;
  if (v.kind === "jet" || v.kind === "heli") return Math.round((streckenKosten(v.trip, strecke.km) * (v.kind === "jet" ? jetFaktor(state) : 1)) / 2);
  return Math.round((150 + strecke.km * 1.1) / 50) * 50;
}

/**
 * Alle Wege zu einem Ort, jeder als einzelne Strecke. Mit Kennung des Termins geht es dort los, wo du gerade bist,
 * ohne sie von zuhause. Der Rückweg kommt erst dazu, wenn du nach Hause willst.
 */
export function alleWege(state: GameState, ziel: City, halt?: string): TravelOption[] {
  const hier = halt ? routeRead(state).hier : undefined;
  const city = hier ? vonOrt(state, ziel, hier.ort) : vonZuhause(state, ziel);
  const wege = city.fern ? fernWege(state, city, hier) : wegeNach(state, city, hier, halt);
  const anlass = anlassVon(state, halt);
  const zurueck = hier ? heimbringen(state, hier) : 0;
  const leih = LEIH[steuerVon(state)];
  return wege.map((w) => {
    let o = w;
    if (hier && city.distance !== "local" && w.id !== hier.weg && zurueck > 0) o = { ...o, cost: o.cost + zurueck, bringen: (o.bringen ?? 0) + zurueck };
    if (w.mode === "jet" && halt !== HEIMWEG) {
      const passt = passungVon(leih.wagen, anlass);
      o = { ...o, cost: o.cost + leih.kosten, leih: leih.wagen, ...(anlass ? { passt, folge: passungFolge(halt, passt) } : {}) };
    }
    return o;
  });
}

function wegeNach(state: GameState, city: City, hier: Hier | undefined, halt?: string): TravelOption[] {
  const d = city.distance;
  const far = d !== "local";
  const km = city.km;
  /** Die Preise im Fuhrpark gelten hin und zurück; in der Gegend fährst du am selben Tag zurück. */
  const strecke = (trip: Record<Distance, number>, faktor = 1) => {
    const ganz = streckenKosten(trip, km) * faktor;
    return Math.round(far ? ganz / 2 : ganz);
  };
  const options: TravelOption[] = [];
  const trainCost = strecke(ZUG);
  const heim = halt === HEIMWEG;
  const boden = !far || heim ? 0 : hier ? weitereTage(state, city.name) : city.km > ZWEI_TAGE_KM ? 2 : 1;
  const trainDays = far ? boden : 0;
  options.push({
    id: "bahn2",
    name: "Zug, 2. Klasse",
    mode: "train",
    days: trainDays,
    cost: trainCost,
    prep: true,
    rest: false,
    impress: 0,
    duration: hours(city.km, 110, 0.3),
  });
  options.push({
    id: "bahn1",
    name: "Zug, 1. Klasse",
    mode: "train",
    days: trainDays,
    cost: Math.round(trainCost * 1.8),
    prep: true,
    rest: true,
    impress: 0,
    duration: hours(city.km, 110, 0.3),
  });

  // Unterwegs hast du nur, womit du gekommen bist. Alles andere steht zuhause.
  const flieger = hier && garageOf(state).concat(vehicleOf("g700")!).some((x) => x.kind === "jet" && x.id === maschineVon(hier.weg));
  if (hier && !far && flieger) {
    // Zwei Termine am selben Ort: Der Wagen vom Flughafen steht noch vor der Tür.
    const l = LEIH[hier.steuer];
    options.push({ id: "leih", name: l.name, mode: hier.steuer === "fahrer" ? "chauffeur" : "car", days: 0, cost: 0, leih: l.wagen, prep: hier.steuer === "fahrer", rest: true, impress: 3, duration: hours(city.km, 60) });
  }
  const owned = garageOf(state).filter((x) => !hier || x.id === hier.weg || (x.kind === "chauffeur" && hier.weg === "fahrer"));
  const anlass = anlassVon(state, halt);
  const auftritt = (v: VehicleDef | undefined) => {
    if (!v || !anlass) return {};
    const passt = passungVon(v.id, anlass);
    return { passt, folge: passungFolge(halt, passt) };
  };
  for (const v of owned.filter((x) => x.kind === "car" && !istVergeben(state, x.id))) {
    const bringen = hier ? 0 : ueberfuehrung(state, v.id);
    options.push({
      id: v.id,
      name: v.name,
      mode: "car",
      days: !far ? 0 : v.fast && city.km <= SCHNELL_KM ? Math.max(0, boden - 1) : boden,
      cost: strecke(v.trip) + bringen,
      ...(bringen > 0 ? { bringen } : {}),
      ...auftritt(v),
      prep: false,
      // Fast cars are comfortable: you arrive rested even from far away.
      rest: !far || v.fast,
      impress: v.impress,
      duration: hours(city.km, v.fast ? 120 : 105),
    });
  }
  const fahrer = owned.find((x) => x.kind === "chauffeur");
  if (fahrer) {
    const wagen = chauffeurCar(state, anlass);
    const bringen = wagen && !hier ? ueberfuehrung(state, wagen.id) : 0;
    options.push({
      id: fahrer.id,
      name: wagen ? `Fahrer im ${wagen.name}` : fahrer.name,
      mode: "chauffeur",
      days: far ? boden : 0,
      cost: strecke(fahrer.trip) + bringen,
      ...(bringen > 0 ? { bringen } : {}),
      ...auftritt(wagen),
      prep: true,
      rest: true,
      impress: Math.max(fahrer.impress, wagen?.impress ?? 0),
      duration: hours(city.km, 105),
    });
  }
  // Wer am Anfang steht, muss davon noch nichts sehen.
  for (const n of rang(state) >= KOLONNE.zeigen || kolonneEigen(state, 3) ? KOLONNEN : []) {
    if (hier && hier.weg !== kolonneId(n)) continue;
    const v = vehicleOf(kolonneId(n))!;
    options.push({
      id: v.id,
      name: kolonneEigen(state, n) ? kolonneName(n) : `${kolonneName(n)}, gemietet`,
      mode: "chauffeur",
      days: far ? boden : 0,
      cost: far ? Math.round(kolonneKosten(state, n, km) / 2) : kolonneKosten(state, n, km),
      ...auftritt(v),
      prep: true,
      rest: true,
      impress: v.impress,
      duration: hours(city.km, 105),
      locked: kolonneSperre(state, n),
    });
  }
  options.push(...heliWeg(state, city, hier, strecke));
  if (far) {
    const flight = (id: string, name: string, cost: number, rest: boolean, prep: boolean, impress: number, locked?: string): TravelOption => ({
      id,
      name,
      mode: "flight",
      days: 0,
      cost,
      prep,
      rest,
      impress,
      duration: `${hours(city.km, 700, 2.4)} Tür zu Tür`,
      locked,
    });
    const intl = d === "international";
    options.push(flight("eco", "Flug, Economy", intl ? 130 : 90, false, false, 0));
    options.push(flight("business", "Flug, Business", intl ? 310 : 240, true, false, 0));
    options.push(flight("first", "Flug, First", intl ? 800 : 600, true, true, 1, rang(state) < 70 ? "Ab 70 Ruf" : undefined));
    options.push(...jetWege(state, hier, (jet) => ({ days: 0, cost: strecke(jet.trip), duration: `${hours(city.km, 750, 0.8)} Tür zu Tür` })), ...jetMiete(state, city));
  }
  return options;
}

/** Was die Kolonne für eine Strecke kostet: eigene Wagen nur Sprit und Fahrer, gemietet mit allem. Am Flughafen holt sie dich ab und bringt dich zurück. */
export function kolonneKosten(state: Pick<GameState, "garage">, n: KolonnenGroesse, km = 50): number {
  const eigen = streckenKosten(vehicleOf(kolonneId(n))!.trip, km);
  return kolonneEigen(state, n) ? eigen : Math.round((eigen * KOLONNE.miete) / 100) * 100;
}

export const kolonneSperre = (state: GameState, n: KolonnenGroesse) => (kolonneEigen(state, n) || rang(state) >= KOLONNE.ruf ? undefined : `Kolonne ab ${KOLONNE.ruf} Ruf`);

/** Du fliegst, und an beiden Flughäfen wartet die Kolonne: ihr Preis kommt dazu, und sie entscheidet, wie du ankommst. */
export function mitKolonne(state: GameState, gig: Gig, weg: TravelOption, n: KolonnenGroesse): TravelOption {
  const halt = gigHalt(gig.id);
  const passt = passungVon(kolonneId(n), anlassVon(state, halt));
  const flug = { ...weg };
  delete flug.leih;
  return { ...flug, name: `${weg.name} und ${kolonneName(n)}`, cost: weg.cost - LEIH[steuerVon(state)].kosten + kolonneKosten(state, n), passt, folge: passungFolge(halt, passt), impress: 3, locked: weg.locked ?? kolonneSperre(state, n) };
}

export interface Anreiseweg extends TravelOption {
  von: string;
  ziel: string;
  km: number;
}

/** Fragt niemand nach, nimmst du teure Wege nur, wenn sie gegen dein Geld kaum auffallen. */
const AUTO = { ab: 2_000, anteil: 0.02 } as const;
/** Ab hier lohnt sich der Weg zum Flughafen. */
const JET_AB_KM = 300;
/** Ab hier nimmst du ohne eigenen Jet den Linienflug. */
const LINIE_AB_KM = 650;

/**
 * Womit du zu einem Termin kommst, wenn niemand fragt (Notar, Konferenz): erst was Tage spart,
 * dann was zur Strecke passt. In der Gegend dein Wagen, bis 300 km der eigene Hubschrauber, darüber dein Jet.
 */
export function anreise(state: GameState, ziel: City, halt?: string): Anreiseweg {
  const von = abOrt(state, halt);
  const city = vonOrt(state, ziel, von);
  const wahl = rideOf(state);
  const womit = halt ? routeRead(state).hier?.weg : undefined;
  const rang = (w: TravelOption) => {
    // Womit du gekommen bist, damit reist du weiter.
    if (w.id === womit) return -1;
    if (w.mode === "jet") return city.km <= JET_AB_KM ? 9 : w.id === "jetkarte" ? 4 : 0;
    if (w.mode === "heli") return city.km < 80 ? 8 : 1;
    if (w.mode === "car") return wahl && !wahl.driven && wahl.car.id === w.id ? 2 : 3 - (w.passt ?? 0) / 2 - w.impress / 10;
    if (w.mode === "chauffeur") return wahl && !wahl.driven ? 3 : 2;
    return w.mode === "flight" ? 5 : 6;
  };
  const alle = alleWege(state, ziel, halt).filter((w) => !w.locked);
  // Selbst ausgesucht gilt immer, solange es noch geht.
  const wunsch = halt ? alle.find((w) => w.id === routeRead(state).womit?.[halt]) : undefined;
  const wege = wunsch ? [wunsch] : alle.filter((w) => !istMiete(w.id) && !kolonneVon(w.id) && w.cost <= Math.max(500, state.cash) && (w.cost <= AUTO.ab || w.cost <= state.cash * AUTO.anteil) && (w.mode !== "flight" || city.fern || city.km > LINIE_AB_KM));
  const weg = wege.sort((a, b) => a.days - b.days || rang(a) - rang(b) || a.cost - b.cost)[0]!;
  return { ...weg, von, ziel: city.name, km: city.km };
}

/** Ab diesem Vermögen zahlt der Kunde deine Anreise mit: erst Business, dann den Preis eines eigenen Jets. */
export const PAUSCHALE = { linie: 5_000_000, jet: 25_000_000, business: 500, businessFern: 4_400 } as const;

/** Was der Kunde für die Reise zahlt: hin und zurück von deinem Zuhause. Reist du günstiger oder verbindest Termine, bleibt der Rest bei dir. */
export function reisePauschale(state: GameState, gig: Gig, vermoegen: number): number {
  if (vermoegen < PAUSCHALE.linie || gig.standort || gig.lux) return 0;
  const city = vonZuhause(state, cityOf(gig));
  if (city.distance === "local") return 0;
  if (vermoegen < PAUSCHALE.jet) return city.fern ? PAUSCHALE.businessFern : PAUSCHALE.business;
  const jet = vehicleOf("jet")!;
  const preis = city.fern ? (jet.fern ?? 0) * city.km : streckenKosten(jet.trip, city.km);
  return Math.round((preis + LEIH.fahrer.kosten) / 500) * 500;
}

/** Kennung für den Weg nach Hause: Er kostet Geld, aber keinen weiteren Tag. */
export const HEIMWEG = "heim";

/** Alle Wege nach Hause, der naheliegende zuerst: womit du gekommen bist. Leer, wenn du zuhause bist. */
export function heimwege(state: GameState): TravelOption[] {
  const hier = routeRead(state).hier;
  if (!hier) return [];
  const alle = alleWege(state, stadtNach(heimatort(state)), HEIMWEG).filter((w) => !w.locked).map((w) => ({ ...w, days: 0 }));
  return alle.sort((a, b) => Number(b.id === hier.weg) - Number(a.id === hier.weg) || a.cost - b.cost);
}

/** Dein Notar sitzt in Köln, egal wo du wohnst. In der Gegend kostet der Weg nichts extra. */
export function wegZumNotar(state: GameState, halt?: string): Anreiseweg & { nah: boolean } {
  const weg = anreise(state, CITIES.koeln!, halt);
  return { ...weg, nah: weg.km <= NAH_KM };
}

/** Bis hierhin fährst du nebenbei hin. */
const NAH_KM = 60;

/** So weit fliegt ein Hubschrauber sinnvoll; darunter lohnt sich das Einsteigen nicht. */
export const HELI = { von: 40, bis: 300, landeplatz: 0.7, charterRuf: 60, charter: { local: 3_200, national: 13_000, international: 22_000 } } as const;

/** Mit dem Hubschrauber: der eigene oder einer zum Mieten. */
function heliWeg(state: GameState, city: City, hier: Hier | undefined, strecke: (trip: Record<Distance, number>, faktor?: number) => number): TravelOption[] {
  if (!HELI_DA || city.fern || city.km < HELI.von || city.km > HELI.bis) return [];
  const eigener = garageOf(state).find((v) => v.kind === "heli" && !istWeg(state, v.id) && (!hier || hier.weg === v.id));
  return [
    {
      id: eigener ? eigener.id : "helicharter",
      name: eigener ? eigener.name : "Hubschrauber, gemietet",
      mode: "heli",
      days: 0,
      cost: strecke(eigener?.trip ?? HELI.charter, hatRaum(state, "heli") ? HELI.landeplatz : 1),
      // Zu kurz und zu laut, um unterwegs zu lesen.
      prep: false,
      rest: true,
      impress: 3,
      duration: `${hours(city.km, 230, 0.4)} Tür zu Tür`,
      locked: eigener || rang(state) >= HELI.charterRuf ? undefined : `Ab ${HELI.charterRuf} Ruf`,
    },
  ];
}

/** Womit du fliegen kannst: deine eigenen Jets, der größte zuerst; ohne eigenen die Jet-Karte. */
export function jetsOf(owned: readonly VehicleDef[]): VehicleDef[] {
  const jets = owned.filter((v) => v.kind === "jet").sort((a, b) => b.price - a.price);
  const eigene = jets.filter((v) => v.id !== "jetkarte");
  return eigene.length > 0 ? eigene : jets;
}

/** Den G700 für eine Reise mieten: mit Crew, ab langen Strecken. Je Kilometer Fernflug, in Europa nach Strecke. */
export const JET_MIETE = { id: "g700miete", ab: 1_000, ruf: 60, jeKm: 36, trip: { local: 16_000, national: 30_000, international: 45_000 } } as const;

/** Gemietet, nicht im Fuhrpark: wird nie von allein gewählt. */
export const istMiete = (id: string) => id === "helicharter" || id === JET_MIETE.id;
/** Welche Maschine man sieht: Der gemietete G700 ist derselbe wie der eigene. */
export const maschineVon = (id: string) => (id === JET_MIETE.id ? "g700" : id);

function jetMiete(state: GameState, city: City): TravelOption[] {
  // Steht dein eigener am Boden, brauchst du keinen fremden. Ist er vermietet, mietest du selbst.
  const eigene = garageOf(state).filter((v) => v.id === "jet" || v.id === "g700");
  const ohne = eigene.length > 0 && eigene.every((v) => istWeg(state, v.id));
  if (city.km < (ohne ? JET_AB_KM : JET_MIETE.ab) || (eigene.some((v) => v.id === "g700") && !ohne)) return [];
  const cost = city.fern ? Math.round((city.km * JET_MIETE.jeKm) / 2_000) * 1_000 : Math.round(streckenKosten(JET_MIETE.trip, city.km) / 2);
  return [
    {
      id: JET_MIETE.id,
      name: "Gulfstream G700, gemietet",
      mode: "jet",
      days: 0,
      cost,
      prep: true,
      rest: true,
      impress: 3,
      duration: city.fern ? `${hours(city.km, 890, 0.8)}, nonstop, du schläfst an Bord` : `${hours(city.km, 750, 0.8)} Tür zu Tür`,
      locked: rang(state) >= JET_MIETE.ruf ? undefined : `Ab ${JET_MIETE.ruf} Ruf`,
    },
  ];
}

function jetWege(state: GameState, hier: Hier | undefined, flug: (jet: VehicleDef) => Pick<TravelOption, "days" | "cost" | "duration"> & { sperre?: string }): TravelOption[] {
  const meine = garageOf(state);
  const da = meine.filter((v) => !istWeg(state, v.id));
  // Eigene Jets zeigen auch dann, dass es sie gibt, wenn sie gerade vermietet sind.
  const jets = [...new Set([...jetsOf(da), ...jetsOf(meine)])].filter((v) => v.kind === "jet");
  return (jets.length > 0 ? jets : [vehicleOf("jetkarte")!]).map((jet) => {
    const { days, cost, duration, sperre } = flug(jet);
    // Dein Jet steht zuhause, du nicht: Er kommt erst leer zu dir.
    const holen = hier && hier.weg !== jet.id && jet.id !== "jetkarte" && jets.length > 0 ? leerflug(state, jet, vonOrt(state, stadtNach(heimatort(state)), hier.ort)) : 0;
    return {
      id: jet.id,
      name: jet.id === "jetkarte" ? "Privatjet" : jet.name,
      mode: "jet",
      days,
      cost: Math.round(cost * jetFaktor(state)) + holen,
      ...(holen > 0 ? { bringen: holen } : {}),
      prep: true,
      rest: true,
      impress: 3,
      duration,
      locked: istWeg(state, jet.id) ? "Diesen Monat vermietet" : jets.length > 0 ? sperre : "Braucht eine Jet-Karte (Fuhrpark)",
    };
  });
}

/**
 * Auf einen anderen Kontinent geht es nur mit dem Flugzeug, und die Reise kostet Tage. Wie weit ein Jet kommt,
 * entscheidet sein Tank: Mit der Karte bleibst du in Europa, der Challenger muss nach Asien tanken, der G700 fliegt durch.
 */
function fernWege(state: GameState, city: City, hier?: Hier): TravelOption[] {
  // Die Reisetage zahlt der Weg in die Ferne; von dort zurück kostet es nur Geld.
  const hin = ortVon(city.name) === FERN_ORTE[city.id];
  const linie = (id: string, name: string, days: number, cost: number, rest: boolean, prep: boolean, impress: number, locked?: string): TravelOption => ({
    id,
    name,
    mode: "flight",
    days: hin ? days : 0,
    cost,
    prep,
    rest,
    impress,
    duration: `${hours(city.km, 850, 3.5)} Tür zu Tür`,
    locked,
  });
  return [
    linie("eco", "Flug, Economy", 2, 480, false, false, 0),
    linie("business", "Flug, Business", 1, 2_200, true, true, 0),
    linie("first", "Flug, First", 1, 5_800, true, true, 1, rang(state) < 70 ? "Ab 70 Ruf" : undefined),
    ...jetWege(state, hier, (jet) => {
      const direkt = (jet.reichweite ?? 0) >= city.km;
      return {
        days: !hin || jet.nonstop ? 0 : direkt ? 1 : 2,
        cost: Math.round(((jet.fern ?? 0) * city.km * (direkt ? 1 : 1.15)) / 2_000) * 1_000,
        duration: `${hours(city.km, 890, direkt ? 0.8 : 2.8)}, ${direkt ? "nonstop" : "Tankstopp unterwegs"}`,
        sperre: jet.fern === undefined ? `Fliegt nur bis ${(jet.reichweite ?? 0).toLocaleString("de-DE")} km, ${city.name} liegt ${city.km.toLocaleString("de-DE")} km weit weg` : undefined,
      };
    }),
    ...jetMiete(state, city),
  ];
}

// ---------------------------------------------------------------------------
// Vor Ort ohne Gespräch: So rechnen die simulierten Spieler und alte Aufträge ab. Gespielt wird in faelle.ts.
// ---------------------------------------------------------------------------

type Family = "beratung" | "buehne" | "netzwerk";

const FAMILY: Record<string, Family> = {
  workshop: "beratung",
  dd: "beratung",
  bank: "beratung",
  interim: "beratung",
  turnaround: "beratung",
  corporate: "beratung",
  board: "beratung",
  esg: "beratung",
  mna: "beratung",
  pitch: "buehne",
  talk: "buehne",
  keynote: "buehne",
  lecture: "buehne",
  podcast: "buehne",
  expert: "netzwerk",
  mentor: "netzwerk",
};

/** Chance that the bold way works, given how you arrive. */
export function boldChance(option: Pick<TravelOption, "prep" | "rest" | "impress">): number {
  return Math.min(0.9, 0.35 + (option.prep ? 0.15 : 0) + (option.rest ? 0.1 : 0) + option.impress * 0.05);
}

export interface TripResult {
  fee: number;
  reputation: number;
  days: number;
  warmth: number;
  success: boolean;
  head: string;
  text: string;
  /** Nur bei gespielten Fällen. */
  wirkungen?: Wirkung[];
}

/** Was der Auftritt am Honorar ändert: beim Wagen zählt, ob er passt, beim Flugzeug der Eindruck. */
export const aufschlag = (o: Pick<TravelOption, "impress" | "passt" | "leih">): number => (o.leih ? 0.05 : 0) + (o.passt !== undefined ? o.passt * 0.05 : !o.leih && o.impress >= 2 ? 0.05 : 0);

/** What happens at the client. `roll` is a number in [0, 1). */
export function resolveTrip(gig: Gig, option: TravelOption, approach: GigApproach, roll: number): TripResult {
  const stage = FAMILY[gig.kind] === "buehne";
  let feeMul = 1;
  let reputation = 0;
  let dayDelta = 0;
  let warmth = 0;
  let success = true;
  let head = "";
  let text = "";
  if (approach === "safe") {
    if (gig.days >= 3) dayDelta = -1;
    head = stage ? "Freundlicher Applaus" : "Sauber erledigt";
    text =
      gig.days >= 3
        ? "Der Kunde ist zufrieden, und du bist einen Tag früher zurück."
        : "Der Kunde ist zufrieden. Niemand wird sich besonders an dich erinnern, aber das Honorar stimmt.";
  } else if (approach === "thorough") {
    feeMul = 1.2;
    dayDelta = 1;
    warmth = 10;
    success = roll < 0.5 + (option.prep ? 0.15 : 0);
    reputation = success ? 1 : 0;
    head = success ? "Das bleibt hängen" : "Gute Arbeit, wenig Echo";
    text = success
      ? "Du lieferst mehr als verlangt. Der Kunde zahlt einen Aufschlag und erzählt es weiter."
      : "Du lieferst mehr als verlangt und bekommst einen Aufschlag. Weitererzählt hat es leider niemand.";
  } else {
    success = roll < boldChance(option);
    feeMul = success ? 1.3 : 0.8;
    reputation = success ? 2 : -1;
    head = success ? (stage ? "Das Zitat des Tages" : "Volltreffer") : stage ? "Das kam nicht gut an" : "Der Kunde ist verstimmt";
    text = success
      ? stage
        ? "Deine These steht am nächsten Tag in der Zeitung. Danach klingelt das Telefon."
        : "Deine Empfehlung sitzt. Der Kunde zahlt einen Bonus, und die Branche spricht über dich."
      : stage
        ? "Ein Verbandschef widerspricht scharf, die Presse schreibt von einem Eklat. Der Veranstalter kürzt das Honorar."
        : "Der Kunde fühlt sich überrumpelt und kürzt das Honorar. Ein zweites Mal ruft er nicht an.";
  }
  feeMul += aufschlag(option);
  if (option.impress >= 3 && success) reputation += 1;
  return {
    fee: Math.round((gig.fee * feeMul) / 50) * 50,
    reputation,
    days: Math.max(1, gig.days + option.days + dayDelta),
    warmth,
    success,
    head,
    text,
  };
}
