import { eurShort } from "@/components/game/format";
import { abschluesse, type AbschlussZeile } from "./bilanz-view";
import { monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import { nextGoals, SHELF_ORDER, TROPHIES, type TrophyGoal } from "./game/trophies";
import type { GameState } from "./game/types";
import { WAND } from "./heim";

// Die Vitrine im Arbeitszimmer: in der Mitte deine größten Verkäufe als Acrylblöcke, außen die
// Auszeichnungen. Daneben warten immer ein paar leere Fächer auf das, was als Nächstes kommt.
// Reichen die Fächer nicht mehr, kommt eine weitere Wand dazu: Vorn steht das Beste und das Neue.

export type BlockFarbe = "weiss" | "bronze" | "silber" | "gold" | "schwarz";

export interface Fach {
  id: string;
  art: "deal" | "stueck" | "leer" | "tuer";
  /** Dateiname unter /boardroom/tomb. */
  bild: string;
  name: string;
  /** Gravur auf dem Block. */
  gravur?: { art: string; summe: string; wann: string };
  farbe?: BlockFarbe;
  text?: string;
  /** Seit dem letzten Monatswechsel dazugekommen. */
  neu?: boolean;
  /** Wie nah du dem Stück bist, 0 bis 1. */
  weit?: number;
  werte?: { name: string; wert: string; ton?: "pos" | "neg" }[];
}

/** Je größer der Verkauf, desto edler der Block. */
export const blockFarbe = (erloes: number): BlockFarbe => (erloes >= 500e6 ? "schwarz" : erloes >= 100e6 ? "gold" : erloes >= 20e6 ? "silber" : erloes >= 5e6 ? "bronze" : "weiss");

/** Nur das Jahr: Der Monat steht in der Tafel. */
const jahr = (monat: number) => monthLabel(monat).split("·").at(-1)!.trim();

function dealFach(z: AbschlussZeile): Fach {
  const farbe = blockFarbe(z.erloes);
  return {
    id: `deal-${z.id}`,
    art: "deal",
    bild: `deal-${farbe}`,
    farbe,
    name: z.name,
    gravur: { art: z.art === "Börsengang" ? "Börsengang" : "Verkauft", summe: `${eurShort(z.erloes)} €`, wann: jahr(z.monat) },
    werte: [
      { name: z.art === "Börsengang" ? "Börsengang" : "Verkauft", wert: z.wann },
      { name: "Eingesetzt", wert: z.einsatz >= 1_000 ? `${eurShort(z.einsatz)} €` : "nichts" },
      { name: "Zurückbekommen", wert: `${eurShort(z.erloes)} €` },
      { name: z.gewinn >= 0 ? "Gewinn" : "Verlust", wert: `${eurShort(Math.abs(z.gewinn))} €`, ton: z.gewinn >= 0 ? "pos" : "neg" },
      ...(z.faktor !== null ? [{ name: "Aus jedem Euro wurden", wert: `${z.faktor.toLocaleString("de-DE", { maximumFractionDigits: 1 })} €` }] : []),
    ],
  };
}

/** Aus jedem Schrank zuerst das höchste Stück, dann das nächste: Die Wand zeigt von allem etwas. */
function auszeichnungen(state: GameState): Fach[] {
  const hat = new Map(state.trophies.map((t) => [t.id, t]));
  const reihen = SHELF_ORDER.map((s) => TROPHIES.filter((t) => t.shelf === s && hat.has(t.id)).reverse());
  const folge = Array.from({ length: Math.max(0, ...reihen.map((r) => r.length)) }, (_, i) => reihen.flatMap((r) => r[i] ?? [])).flat();
  return folge.map((t) => ({ id: t.id, art: "stueck", bild: t.id, name: t.title, text: t.story, werte: [{ name: "Verliehen", wert: monthLabel(hat.get(t.id)!.month) }, ...(hat.get(t.id)!.detail ? [{ name: "Gravur", wert: hat.get(t.id)!.detail! }] : [])] }));
}

/** Fächer, die auf der ersten Wand für die nächsten Ziele frei bleiben. */
const FREI = 3;

const zeile = (i: number) => Math.floor(i / WAND.spalten);
const spalte = (i: number) => i % WAND.spalten;
/** Das Beste auf Augenhöhe und zur Mitte. */
const abstand = (i: number) => Math.abs(spalte(i) - (WAND.spalten - 1) / 2) + 1.3 * Math.abs(zeile(i) - 1.4);
const innen = (i: number) => spalte(i) >= WAND.spalten / 4 && spalte(i) < (WAND.spalten * 3) / 4;

/** Eine Wand füllen: Verkäufe in die Mitte, Auszeichnungen nach außen, der Rest sind Ziele und geschlossene Türen. */
function fuelle(deals: Fach[], stuecke: Fach[], ziele: Fach[], wand: number): Fach[] {
  const plaetze = Array.from({ length: WAND.spalten * WAND.zeilen }, (_, i) => i).sort((a, b) => abstand(a) - abstand(b) || a - b);
  const fach: (Fach | undefined)[] = [];
  for (const i of plaetze.slice(0, plaetze.length - ziele.length)) fach[i] = innen(i) ? (deals.shift() ?? stuecke.shift()) : (stuecke.shift() ?? deals.shift());
  for (const i of plaetze) fach[i] ??= ziele.shift() ?? { id: `tuer-${wand}-${i}`, art: "tuer", bild: "tuer", name: "Geschlossenes Fach" };
  return fach as Fach[];
}

const stand = (g: TrophyGoal): string => {
  const n = g.unit === "eur" ? (x: number) => `${eurShort(x)} €` : (x: number) => Math.floor(x).toLocaleString("de-DE");
  return `${n(Math.max(0, g.now))} von ${n(g.target)}`;
};

/** Alle Wände hintereinander, je `WAND.spalten * WAND.zeilen` Fächer. */
export function wandView(state: GameState): Fach[] {
  const neu = (monat: number) => monat >= state.month - 1;
  const deals = abschluesse(state)
    .filter((z) => z.art !== "insolvent" && z.erloes > 0)
    .sort((a, b) => b.erloes - a.erloes)
    .map((z) => ({ ...dealFach(z), ...(neu(z.monat) ? { neu: true } : {}) }));
  const verliehen = new Map(state.trophies.map((t) => [t.id, t.month]));
  const stuecke = auszeichnungen(state).map((f) => ({ ...f, ...(neu(verliehen.get(f.id)!) ? { neu: true } : {}) }));
  const ziele = nextGoals(state, netWorth(state), FREI, true).map(
    ({ def, goal }): Fach => ({
      id: def.id,
      art: "leer",
      bild: "leer",
      name: def.title,
      text: `Dieses Fach ist dafür frei. Bedingung: ${def.requirement}.`,
      weit: Math.max(0, Math.min(1, goal.now / goal.target)),
      werte: [{ name: "Stand heute", wert: stand(goal) }],
    }),
  );
  const alle = WAND.spalten * WAND.zeilen;
  const waende: Fach[] = [];
  for (let w = 0; w === 0 || deals.length + stuecke.length > 0; w++) {
    const frei = w === 0 ? ziele : [];
    const platz = alle - frei.length;
    // Verkäufe bekommen die inneren Spalten, Auszeichnungen die äußeren; was eine Seite nicht braucht, gehört der anderen.
    const d = Math.min(deals.length, Math.max(alle / 2, platz - stuecke.length));
    const nimm = (l: Fach[], n: number) => {
      const wahl = new Set([...l].sort((a, b) => Number(!!b.neu) - Number(!!a.neu)).slice(0, n));
      const raus = l.filter((f) => wahl.has(f));
      l.splice(0, l.length, ...l.filter((f) => !wahl.has(f)));
      return raus;
    };
    waende.push(...fuelle(nimm(deals, d), nimm(stuecke, platz - d), [...frei], w));
  }
  return waende;
}
