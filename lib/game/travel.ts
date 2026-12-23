import { jetFaktor } from "./wohnen";
import type { GameState, Gig, GigApproach } from "./types";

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

export type VehicleKind = "car" | "chauffeur" | "jet";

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
  /** Cost of one trip by distance (fuel, crew, landing fees). */
  trip: Record<Distance, number>;
  /** Jets: ein Flug auf einen anderen Kontinent. */
  fern?: number;
  /** Fliegt jedes Fernziel ohne Zwischenlandung: Du schläfst an Bord und verlierst keinen Tag. */
  nonstop?: true;
  reputation: number;
  needs?: "familyOffice" | "fund";
  image: string;
  /** Hinten sitzt man gut: Damit kann dich dein Fahrer fahren. */
  fond?: boolean;
}

export const VEHICLES: VehicleDef[] = [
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
    id: "jetkarte",
    kind: "jet",
    name: "Jet-Karte",
    text: "Flugstunden im Voraus gekauft. Ein Anruf, und vier Stunden später steht ein Jet bereit.",
    price: 90_000,
    upkeep: 0,
    fast: true,
    impress: 3,
    trip: { local: 1_500, national: 3_500, international: 4_500 },
    fern: 58_000,
    reputation: 85,
    image: "jetkarte",
  },
  {
    id: "jet",
    kind: "jet",
    name: "Bombardier Challenger 650",
    text: "Dein eigener Jet mit eigener Crew. In Europa überall in zwei Stunden, auf andere Kontinente mit einer Zwischenlandung.",
    price: 4_500_000,
    upkeep: 45_000,
    fast: true,
    impress: 3,
    trip: { local: 600, national: 1_200, international: 1_800 },
    fern: 21_000,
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
    trip: { local: 900, national: 1_900, international: 2_900 },
    fern: 34_000,
    nonstop: true,
    reputation: 90,
    needs: "fund",
    image: "jet-g700",
  },
];

export const RESALE = 0.6;
/** Flugzeuge halten ihren Wert besser als Wagen. */
const RESALE_JET = 0.8;

/** Was ein Händler heute dafür zahlt. */
export function resaleValue(v: VehicleDef): number {
  return Math.round(v.price * (v.id === "jet" || v.id === "g700" ? RESALE_JET : RESALE));
}

export function vehicleOf(id: string): VehicleDef | undefined {
  return VEHICLES.find((v) => v.id === id);
}

export function garageOf(state: Pick<GameState, "garage">): VehicleDef[] {
  return (state.garage ?? []).map((id) => vehicleOf(id)).filter((v): v is VehicleDef => v !== undefined);
}

/** Womit du fährst, wenn du es dir ausgesucht hast und der Wagen noch da ist. Ohne Fahrer fährst du selbst. */
export function rideOf(state: Pick<GameState, "garage" | "ride">): { car: VehicleDef; driven: boolean } | null {
  const car = state.ride && (state.garage ?? []).includes(state.ride.id) ? vehicleOf(state.ride.id) : undefined;
  if (!car) return null;
  return { car, driven: Boolean(state.ride?.driven && car.fond && state.garage.includes("fahrer")) };
}

/** Der Wagen, in dem dich dein Fahrer fährt: deine Wahl, sonst der eindrucksvollste mit guter Rückbank, sonst seine Limousine. */
export function chauffeurCar(state: Pick<GameState, "garage" | "ride">): VehicleDef | undefined {
  const wahl = rideOf(state);
  if (wahl?.car.fond) return wahl.car;
  return garageOf(state).filter((v) => v.fond).sort((a, b) => b.impress - a.impress || b.price - a.price)[0];
}

export function garageValue(state: GameState): number {
  return garageOf(state).reduce((sum, v) => sum + resaleValue(v), 0);
}

export function garageUpkeep(state: GameState): number {
  return garageOf(state).reduce((sum, v) => sum + v.upkeep, 0);
}

/** Why a vehicle can't be bought right now, or null. `cash`: the payer's money (a holding's, if it pays). */
export function vehicleBlocker(state: GameState, v: VehicleDef, cash = state.cash): string | null {
  if ((state.garage ?? []).includes(v.id)) return "Hast du schon.";
  if (state.reputation < v.reputation) return `Braucht ${v.reputation} Ruf.`;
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
  mode: "train" | "car" | "chauffeur" | "flight" | "jet";
  days: number;
  cost: number;
  /** Time to work on the way: better prepared. */
  prep: boolean;
  /** Arrive rested. */
  rest: boolean;
  impress: number;
  duration: string;
  locked?: string;
}

function hours(km: number, speed: number, extra = 0): string {
  const h = km / speed + extra;
  const whole = Math.floor(h);
  const min = Math.round(((h - whole) * 60) / 5) * 5;
  return `${whole}:${String(min === 60 ? 0 : min).padStart(2, "0")} h`;
}

/** Every way to get to this job, cheapest first; locked ones say why. */
export function travelOptions(state: GameState, gig: Gig): TravelOption[] {
  const city = cityOf(gig);
  const d = city.distance;
  const far = d !== "local";
  if (city.fern) return fernWege(state, city);
  const options: TravelOption[] = [];
  const trainCost = { local: 30, national: 120, international: 160 }[d];
  const trainDays = far ? 1 : 0;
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

  const owned = garageOf(state);
  for (const v of owned.filter((x) => x.kind === "car")) {
    options.push({
      id: v.id,
      name: v.name,
      mode: "car",
      days: far && !v.fast ? 1 : 0,
      cost: v.trip[d],
      prep: false,
      // Fast cars are comfortable: you arrive rested even from far away.
      rest: !far || v.fast,
      impress: v.impress,
      duration: hours(city.km, v.fast ? 120 : 105),
    });
  }
  const fahrer = owned.find((x) => x.kind === "chauffeur");
  if (fahrer) {
    const wagen = chauffeurCar(state);
    options.push({
      id: fahrer.id,
      name: wagen ? `Fahrer im ${wagen.name}` : fahrer.name,
      mode: "chauffeur",
      days: far ? 1 : 0,
      cost: fahrer.trip[d],
      prep: true,
      rest: true,
      impress: Math.max(fahrer.impress, wagen?.impress ?? 0),
      duration: hours(city.km, 105),
    });
  }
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
    options.push(flight("eco", "Flug, Economy", intl ? 260 : 180, false, false, 0));
    options.push(flight("business", "Flug, Business", intl ? 620 : 480, true, false, 0));
    options.push(flight("first", "Flug, First", intl ? 1_600 : 1_200, true, true, 1, state.reputation < 70 ? "Ab 70 Ruf" : undefined));
    options.push(...jetWege(state, (jet) => ({ days: 0, cost: jet.trip[d], duration: `${hours(city.km, 750, 0.8)} Tür zu Tür` })));
  }
  return options;
}

/** Womit du fliegen kannst: deine eigenen Jets, der größte zuerst; ohne eigenen die Jet-Karte. */
export function jetsOf(owned: readonly VehicleDef[]): VehicleDef[] {
  const jets = owned.filter((v) => v.kind === "jet").sort((a, b) => b.price - a.price);
  const eigene = jets.filter((v) => v.id !== "jetkarte");
  return eigene.length > 0 ? eigene : jets;
}

function jetWege(state: GameState, flug: (jet: VehicleDef) => Pick<TravelOption, "days" | "cost" | "duration">): TravelOption[] {
  const jets = jetsOf(garageOf(state));
  return (jets.length > 0 ? jets : [vehicleOf("jetkarte")!]).map((jet) => {
    const { days, cost, duration } = flug(jet);
    return {
      id: jet.id,
      name: jet.id === "jetkarte" ? "Privatjet" : jet.name,
      mode: "jet",
      days,
      cost: Math.round(cost * jetFaktor(state)),
      prep: true,
      rest: true,
      impress: 3,
      duration,
      locked: jets.length > 0 ? undefined : "Braucht eine Jet-Karte (Fuhrpark)",
    };
  });
}

/** Auf einen anderen Kontinent geht es nur mit dem Flugzeug, und die Reise kostet Tage. Nur der G700 fliegt durch. */
function fernWege(state: GameState, city: City): TravelOption[] {
  const linie = (id: string, name: string, days: number, cost: number, rest: boolean, prep: boolean, impress: number, locked?: string): TravelOption => ({
    id,
    name,
    mode: "flight",
    days,
    cost,
    prep,
    rest,
    impress,
    duration: `${hours(city.km, 850, 3.5)} Tür zu Tür`,
    locked,
  });
  return [
    linie("eco", "Flug, Economy", 2, 950, false, false, 0),
    linie("business", "Flug, Business", 1, 4_300, true, true, 0),
    linie("first", "Flug, First", 1, 11_500, true, true, 1, state.reputation < 70 ? "Ab 70 Ruf" : undefined),
    ...jetWege(state, (jet) => ({ days: jet.nonstop ? 0 : 1, cost: jet.fern ?? jet.trip.international, duration: `${hours(city.km, 890, jet.nonstop ? 0.8 : 2.3)}, ${jet.nonstop ? "nonstop" : "eine Zwischenlandung"}` })),
  ];
}

// ---------------------------------------------------------------------------
// Vor Ort: wie du den Auftrag angehst.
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

export const BRIEF: Record<string, string> = {
  workshop: "Die Geschäftsführung sitzt bereit, das Whiteboard ist leer. Sie wollen wissen, wohin der Betrieb in fünf Jahren soll.",
  pitch: "Zehn Teams, je fünf Minuten. Die meisten reden zu lange über die Technik und zu wenig über Kunden.",
  expert: "Sechs Investoren, je eine Stunde. Alle wollen wissen, ob ein bestimmtes Startup hält, was es verspricht.",
  mentor: "Junge Teams mit großen Plänen und wenig Zeit. Sophie Brandt vom Angel-Netzwerk sitzt in der letzten Reihe.",
  dd: "Der Datenraum ist offen, das Family Office will in drei Tagen eine Einschätzung. Die Zahlen sehen fast zu gut aus.",
  bank: "Ralf Becker legt dir die Akte eines Firmenkunden hin. Die Bank überlegt, die Kreditlinie zu kürzen.",
  lecture: "Ein voller Hörsaal mit Studierenden, die selbst gründen wollen. Die Folien vom letzten Jahr liegen bereit.",
  talk: "Fünfhundert Unternehmer, dreißig Minuten. Vor dir hat ein Minister gesprochen, und alle schauen auf ihr Telefon.",
  interim: "Montag, 8:30 Uhr. Die Hausbank will bis Freitag eine Liquiditätsplanung, das Controlling ist ein Stapel Excel-Dateien.",
  turnaround: "Die Halle steht still, der Insolvenzverwalter will wissen, ob sich die Rettung lohnt. Die Belegschaft wartet vor der Tür.",
  corporate: "Der Konzern sucht Startups für ein Pilotprojekt. Im Raum sitzen Einkauf, Rechtsabteilung und ein skeptischer Vorstand.",
  board: "Die Familie streitet über die Nachfolge. Der Senior will nicht loslassen, die Tochter hat eigene Pläne.",
  podcast: "Zwei Mikrofone, eine Stunde. Der Moderator ist gut vorbereitet und fragt gern nach Fehlern.",
  esg: "Der Bericht muss in drei Wochen fertig sein. Niemand im Betrieb weiß, wie viel Strom die Spritzgießmaschinen verbrauchen.",
  mna: "Der Unternehmer will verkaufen, der Käufer drückt den Preis. Die Kanzlei hat dich als Bewerter an den Tisch geholt.",
  keynote: "Zweitausend Gäste, in der ersten Reihe sitzt die Wirtschaftspresse. Zwanzig Minuten gehören dir.",
};

const OPTIONS: Record<Family, Record<GigApproach, { label: string; text: string }>> = {
  beratung: {
    safe: { label: "Pragmatisch: das Nötige sauber erledigen", text: "Sicher. Bei längeren Aufträgen bist du einen Tag früher fertig." },
    thorough: { label: "Gründlich: tiefer einsteigen als verlangt", text: "Ein Tag mehr, dafür mehr Honorar und vielleicht ein Kontakt, der bleibt." },
    bold: { label: "Mutig: mit einer klaren Empfehlung herausfordern", text: "Wenn es sitzt, spricht die Branche über dich. Wenn nicht, ist der Kunde verstimmt." },
  },
  buehne: {
    safe: { label: "Sicher: Bewährtes gut erzählt", text: "Freundlicher Applaus, keine Überraschungen." },
    thorough: { label: "Vorbereitet: neue Zahlen und eigene Beispiele", text: "Ein Tag Vorbereitung mehr, dafür bleibt etwas hängen." },
    bold: { label: "Zugespitzt: eine These, die polarisiert", text: "Die Presse greift es auf, so oder so." },
  },
  netzwerk: {
    safe: { label: "Zuhören und gezielt helfen", text: "Sicher und angenehm für alle." },
    thorough: { label: "Danach jeden einzeln nachfassen", text: "Ein Tag mehr, dafür wärmere Kontakte." },
    bold: { label: "Offen sagen, was nicht funktioniert", text: "Ehrlichkeit macht Eindruck, aber nicht bei allen." },
  },
};

export function approachesFor(gig: Gig): { id: GigApproach; label: string; text: string }[] {
  const family = OPTIONS[FAMILY[gig.kind] ?? "beratung"];
  return (["safe", "thorough", "bold"] as const).map((id) => ({ id, ...family[id] }));
}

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
}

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
  if (option.impress >= 2) feeMul += 0.05;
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
