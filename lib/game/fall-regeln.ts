import type { Delta } from "./types";

// Ein Termin vor Ort als kleiner Verlauf: Bausteine und Spielregeln. Ohne weitere
// Abhängigkeiten, weil Browser und Spiel denselben Verlauf rechnen.

export interface Spaeter {
  /** Nach so vielen Monaten kommt es zurück. */
  monate: number;
  von: string;
  betreff: string;
  text: string;
  geld?: number;
  ruf?: number;
  /** Wirkt auf eine deiner Firmen ({firma} im Text). Ohne Firma bleibt es bei etwas Ruf. */
  firma?: Delta;
  /** Der Kunde fragt wieder an, dein Team übernimmt: Honorar gegenüber dem ersten Auftrag. */
  auftrag?: { titel: string; faktor: number };
}

export interface Wirkung {
  /** Veränderung des Honorars, 0,1 = +10 %. */
  honorar?: number;
  ruf?: number;
  tage?: number;
  waerme?: number;
  /** Hebt oder senkt einen eigenen Standort (standorte.ts), in Punkten von 100. */
  guete?: number;
  /** Geld der Luxemburger Holding (luxemburg.ts). */
  kasse?: number;
  /** Trifft deine größte Beteiligung sofort. */
  jetzt?: Delta;
  spaeter?: Spaeter;
}

export interface Weg extends Wirkung {
  text: string;
  /** Geht nur, wenn du das weißt. */
  nur?: string;
  /** Geht nur, solange du das nicht weißt. */
  ohne?: string;
  antwort: string;
  merkt?: string;
  /** Der nächste Knoten; ohne ist der Termin zu Ende. */
  dann?: string;
}

export type Knoten =
  | { art: "wahl"; sagt: string; wege: Weg[] }
  | { art: "umsehen"; text: string; zeit: number; blicke: { ort: string; text: string; merkt?: string }[]; dann: string }
  | { art: "zahl"; sagt: string; von: number; bis: number; schritt: number; start: number; einheit: string; stufen: (Omit<Weg, "text"> & { bis: number })[] }
  | { art: "pruefen"; text: string; zeilen: string[]; falsch: number; richtig: Omit<Weg, "text">; daneben: Omit<Weg, "text"> };

export type Figur = "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "f1" | "f2" | "f3" | "f4" | "f5" | "f6";

export interface Fall {
  id: string;
  kind: string;
  /** Nur für Aufträge in dieser Stadt (Fernreisen). */
  stadt?: string;
  person: { name: string; rolle: string; figur: Figur };
  titel: string;
  lage: string;
  /** Wer unterwegs Zeit zum Lesen hatte (Fahrer, Zug, Jet), weiß das schon: Schlüssel „vorab“. */
  vorab: string;
  start: string;
  knoten: Record<string, Knoten>;
}

export interface Zeile {
  wer: "du" | "person" | "blick";
  text: string;
}

export interface Stand {
  verlauf: Zeile[];
  merkt: string[];
  wirkungen: Wirkung[];
  /** null: der Termin ist vorbei. */
  knoten: Knoten | null;
  /** Schon angesehene Stellen im aktuellen „umsehen“. */
  gesehen: number[];
  /** Stimmung der Person: −1 verstimmt, 0 neutral, 1 zufrieden. */
  laune: -1 | 0 | 1;
}

export class FallFehler extends Error {}

/** Ob eine Änderung der Firma eher hilft, grob gewichtet. */
const hilft = (d: Delta) => (d.revenuePct ?? 0) * 50 + (d.cash ?? 0) / 40_000 - (d.opex ?? 0) / 1_500 + (d.grossMargin ?? 0) * 100 + ((d.trust ?? 0) + (d.morale ?? 0)) / 4 + Object.values(d.axes ?? {}).reduce((a, v) => a + (v ?? 0), 0) / 4;
const wert = (w: Wirkung) => (w.honorar ?? 0) * 10 + (w.ruf ?? 0) + (w.waerme ?? 0) / 10 + (w.guete ?? 0) / 4 + (w.jetzt ? hilft(w.jetzt) : 0);
export const offen = (w: Pick<Weg, "nur" | "ohne">, merkt: readonly string[]) => (!w.nur || merkt.includes(w.nur)) && (!w.ohne || !merkt.includes(w.ohne));

/** Spielt die Züge nach. Wahl: Nummer des Wegs. Umsehen: Nummer der Stelle, −1 bricht ab. Zahl: der Wert. Prüfen: die Zeile, −1 „alles in Ordnung“. */
export function spiele(fall: Fall, zuege: readonly number[], vorab: boolean): Stand {
  const s: Stand = { verlauf: [], merkt: vorab ? ["vorab"] : [], wirkungen: [], knoten: fall.knoten[fall.start]!, gesehen: [], laune: 0 };
  const weiter = (w: Omit<Weg, "text">) => {
    const v = wert(w);
    if (v !== 0) s.laune = v > 0 ? 1 : -1;
    if (w.merkt) s.merkt.push(w.merkt);
    s.wirkungen.push({ honorar: w.honorar, ruf: w.ruf, tage: w.tage, waerme: w.waerme, guete: w.guete, kasse: w.kasse, jetzt: w.jetzt, spaeter: w.spaeter });
    s.verlauf.push({ wer: "person", text: w.antwort });
    s.knoten = w.dann ? (fall.knoten[w.dann] ?? null) : null;
    s.gesehen = [];
  };
  for (const z of zuege) {
    const k = s.knoten;
    if (!k) throw new FallFehler("Der Termin ist schon vorbei.");
    if (k.art === "wahl") {
      const w = k.wege[z];
      if (!w || !offen(w, s.merkt)) throw new FallFehler("Das geht hier nicht.");
      s.verlauf.push({ wer: "person", text: k.sagt }, { wer: "du", text: w.text });
      weiter(w);
    } else if (k.art === "umsehen") {
      const b = k.blicke[z];
      if (z !== -1 && (!b || s.gesehen.includes(z))) throw new FallFehler("Dort warst du schon.");
      if (b) {
        s.gesehen.push(z);
        s.verlauf.push({ wer: "blick", text: b.text });
        if (b.merkt) s.merkt.push(b.merkt);
      }
      if (z === -1 || s.gesehen.length >= k.zeit) {
        s.knoten = fall.knoten[k.dann] ?? null;
        s.gesehen = [];
      }
    } else if (k.art === "zahl") {
      const stufe = k.stufen.find((x) => z <= x.bis);
      if (!Number.isFinite(z) || z < k.von || z > k.bis || !stufe) throw new FallFehler("Diese Zahl geht nicht.");
      s.verlauf.push({ wer: "person", text: k.sagt }, { wer: "du", text: `${z.toLocaleString("de-DE")} ${k.einheit}` });
      weiter(stufe);
    } else {
      if (z !== -1 && !k.zeilen[z]) throw new FallFehler("Diese Zeile gibt es nicht.");
      s.verlauf.push({ wer: "du", text: z === -1 ? "„Hier ist alles in Ordnung.“" : `„${k.zeilen[z]}“ – da stimmt etwas nicht.` });
      weiter(z === k.falsch ? k.richtig : k.daneben);
    }
  }
  return s;
}

const klemm = (v: number, von: number, bis: number) => Math.min(bis, Math.max(von, v));

export function bilanz(w: readonly Wirkung[]): { honorar: number; ruf: number; tage: number; waerme: number } {
  const sum = (f: (x: Wirkung) => number | undefined) => w.reduce((a, x) => a + (f(x) ?? 0), 0);
  return { honorar: klemm(sum((x) => x.honorar), -0.6, 0.8), ruf: klemm(sum((x) => x.ruf), -4, 5), tage: klemm(sum((x) => x.tage), -1, 2), waerme: klemm(sum((x) => x.waerme), -20, 25) };
}

/** Wer jemanden mitnimmt, hat vor Ort vier Augen: einen Blick mehr. */
export function zuZweit(fall: Fall, mehr = 1): Fall {
  return { ...fall, knoten: Object.fromEntries(Object.entries(fall.knoten).map(([k, n]) => [k, n.art === "umsehen" ? { ...n, zeit: Math.min(n.blicke.length, n.zeit + mehr) } : n])) };
}

/** Gibt es dort etwas zu entdecken? Sonst hilft Begleitung beim Ruf. */
export const gibtZuSehen = (fall: Fall) => Object.values(fall.knoten).some((n) => n.art === "umsehen");

const FRAUEN = new Set("Anna Clara Elif Greta Ida Katja Mira Olga Rosa Tilda Vera Zoe Leonie Sophie Nora Hanna Jasmin Pia Lena Selma Yasemin Miriam Svenja Marlene Ines Viktoria Cornelia".split(" "));
/** Am Vornamen aus den Namenslisten des Spiels erkennen, ob eine Frau am Tisch sitzt. */
export const istFrauenname = (name: string) => FRAUEN.has(name.replace(/^(Dr\.|Prof\.)\s+/g, "").split(" ")[0] ?? "");

/** Jeder Name behält sein Gesicht. Stehen mehrere im Raum, bekommt niemand ein schon vergebenes. */
export function figurFuer(name: string, female: boolean, vergeben: readonly Figur[] = []): Figur {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const wahl = (n: number) => `${female ? "f" : "m"}${1 + ((h + n) % 6)}` as Figur;
  for (let n = 0; n < 6; n++) if (!vergeben.includes(wahl(n))) return wahl(n);
  return wahl(0);
}
