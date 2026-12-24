// Regeln für dein Privatleben: Lebensstil, Gehalt aus der Holding, Lohnsteuer.
// Ohne weitere Importe, damit auch der Browser beim Schieben sofort rechnen kann.

export type StilId = "bescheiden" | "gehoben" | "gross";

export interface StilDef {
  id: StilId;
  name: string;
  text: string;
  /** Lebenshaltung im Monat. */
  kosten: number;
  /** Anteil, den die Presse als sichtbaren Luxus zählt. */
  sichtbar: number;
  /** Stimmung, mit der ein Inhaber sich an den Verhandlungstisch setzt. */
  inhaber: number;
  /** So viel Ruf früher kommen Einladungen. */
  einladung: number;
  /** So viel weniger kühlen Kontakte im Monat ab. */
  naehe: number;
  /** Was es bringt und was es kostet, wie es auf der Karte steht. */
  gut: string[];
  schlecht: string[];
}

export const STILE: readonly StilDef[] = [
  {
    id: "bescheiden",
    name: "Bescheiden",
    text: "Du kochst selbst, fliegst Linie und gehst früh ins Bett.",
    kosten: 1_800,
    sichtbar: 0,
    inhaber: 5,
    einladung: 0,
    naehe: 0,
    gut: ["Inhaber im Mittelstand vertrauen dir schneller: Verhandlungen über eine Übernahme beginnen 5 Punkte freundlicher, sobald man dich kennt (ab Ruf 40)."],
    schlecht: ["Einladungen kommen erst, wenn dein Ruf dafür reicht."],
  },
  {
    id: "gehoben",
    name: "Gehoben",
    text: "Gute Restaurants, Maßanzüge, ein fester Tisch, an dem man dich findet.",
    kosten: 9_000,
    sichtbar: 0.3,
    inhaber: 0,
    einladung: 5,
    naehe: 1,
    gut: ["Kontakte kühlen jeden Monat 1 Punkt weniger ab.", "Einladungen kommen schon mit 5 Ruf weniger."],
    schlecht: ["Knapp ein Drittel davon zählt für die Presse als sichtbarer Luxus."],
  },
  {
    id: "gross",
    name: "Groß",
    text: "Suiten, Fahrer vor der Tür, Einladungen an zwanzig Leute auf einmal.",
    kosten: 45_000,
    sichtbar: 1,
    inhaber: -8,
    einladung: 12,
    naehe: 2,
    gut: ["Kontakte kühlen jeden Monat 2 Punkte weniger ab.", "Einladungen kommen schon mit 12 Ruf weniger."],
    schlecht: ["Inhaber im Mittelstand sind vorsichtiger: Verhandlungen beginnen 8 Punkte kühler.", "Alles zählt als sichtbarer Luxus. Ist es zu viel für dein Vermögen, schreibt die Presse darüber."],
  },
];

export const stilDef = (id: StilId | undefined): StilDef => STILE.find((s) => s.id === id) ?? STILE[0]!;
/** Ab diesem Ruf kennt man dich so gut, dass dein Lebensstil am Verhandlungstisch zählt. */
export const STIL_AB_RUF = 40;
/** So lange bleibst du bei einer Wahl. */
export const STIL_MONATE = 3;

/** Mehr im Monat hält das Finanzamt für eine verdeckte Gewinnausschüttung. */
export const GEHALT_MAX = 60_000;
export const GEHALT_SCHRITT = 1_000;

/** Einkommensteuer nach dem Grundtarif 2026 auf ein Jahreseinkommen, mit Solidaritätszuschlag. */
export function einkommensteuer(jahr: number): number {
  const x = Math.floor(Math.max(0, jahr));
  let st: number;
  if (x <= 12_348) st = 0;
  else if (x <= 17_799) {
    const y = (x - 12_348) / 10_000;
    st = (914.51 * y + 1_400) * y;
  } else if (x <= 69_878) {
    const z = (x - 17_799) / 10_000;
    st = (173.1 * z + 2_397) * z + 1_034.87;
  } else if (x <= 277_825) st = 0.42 * x - 11_135.63;
  else st = 0.45 * x - 19_470.38;
  const soli = st > 20_350 ? Math.min(0.055 * st, 0.119 * (st - 20_350)) : 0;
  return Math.round(st + soli);
}

/** Lohnsteuer auf ein Monatsgehalt, von der Holding gleich einbehalten. */
export const lohnsteuer = (brutto: number) => Math.round(einkommensteuer(brutto * 12) / 12);

export interface GehaltRechnung {
  brutto: number;
  steuer: number;
  netto: number;
  /** So viel Körperschaft- und Gewerbesteuer spart die Holding im Monat; ohne steuerpflichtigen Gewinn nichts. */
  spart: number;
  /** Was bei dir ankäme, wenn die Holding denselben Betrag ausschüttet. */
  alsAusschuettung: number;
}

/** `steuerJahr`: Steuer, die die Holding in diesem Jahr sonst zahlt; mehr kann das Gehalt nicht sparen. */
export function gehaltRechnung(brutto: number, satzHolding: number, satzAusschuettung: number, steuerJahr: number): GehaltRechnung {
  const steuer = lohnsteuer(brutto);
  return {
    brutto,
    steuer,
    netto: brutto - steuer,
    spart: Math.round(Math.min(brutto * satzHolding, Math.max(0, steuerJahr) / 12)),
    alsAusschuettung: Math.round(brutto * (1 - satzAusschuettung)),
  };
}
