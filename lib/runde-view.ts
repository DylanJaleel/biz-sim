import { assistenzDef, ASSISTENZEN, assistenzSperre, assistenzTage, auffaelligkeiten, gehaltsliste, STUFEN, vermittlung } from "./game/assistenz";
import { monthLabel } from "./game/config";
import { daysLeft, netWorth } from "./game/engine";
import { gesichtVon } from "./game/gesichter";
import type { Figur } from "./game/fall-regeln";
import { KENNZAHL, rundeRead, rundeSperre, rundeView, teilnehmer, zeigeWert, type Quartal, type VortragView } from "./game/runde";
import type { GameState } from "./game/types";

// Was der Sitzungssaal und die Gehaltsseite zeigen. Reine Ablesungen, als einfache Daten für den Browser.

export interface TafelSeite {
  id: string;
  name: string;
  /** Eine Zeile je Firma … */
  zeilen?: { name: string; wert: string; aenderung: number | null }[];
  /** … oder eine große Zahl mit Verlauf. */
  zahl?: { wert: string; vergleich: { um: string; zu: string }[]; balken: { label: string; wert: number; text: string }[]; hinweis?: string };
}

export interface RundePerson extends Omit<VortragView, "firmen" | "wahl"> {
  firmen?: undefined;
  figur: Figur;
  tafel: TafelSeite[];
  zielName?: string;
  wahl: (Omit<VortragView["wahl"][number], "ziele"> & { ziele?: string[] })[];
}

const wandel = (jetzt?: number, vor?: number) => (jetzt === undefined || vor === undefined || Math.abs(vor) < 1 ? null : (jetzt - vor) / Math.abs(vor));

/** Mit einem Minus auf einer Seite sagt ein Prozentwert nichts mehr: Dann steht dort der alte Betrag. */
const vergleich = (jetzt: number, vor: number, zu: string) => {
  const w = jetzt > 0 && vor > 0 ? wandel(jetzt, vor) : null;
  return w === null || w > 3 ? { um: zeigeWert("umsatz", vor), zu: `im ${zu}` } : { um: prozent(w), zu: `zum ${zu}` };
};
const prozent = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

function zahlSeite(id: string, name: string, q: Quartal[], lies: (x: Quartal) => number | undefined): TafelSeite {
  const da = q.filter((x) => lies(x) !== undefined);
  const jetzt = da.at(-1);
  if (!jetzt || lies(q.at(-1)!) === undefined) return { id, name, zahl: { wert: "–", vergleich: [], balken: [], hinweis: "Wird seit diesem Update aufgezeichnet und steht ab dem nächsten vollen Quartal hier." } };
  return {
    id,
    name,
    zahl: {
      wert: zeigeWert("umsatz", lies(jetzt)!),
      vergleich: ([["Vorquartal", q.at(-2)], ["Vorjahr", q.at(-5)]] as const).flatMap(([zu, x]) => (x && lies(x) !== undefined ? [vergleich(lies(jetzt)!, lies(x)!, zu)] : [])),
      balken: da.map((x) => ({ label: x.label, wert: lies(x)!, text: zeigeWert("umsatz", lies(x)!) })),
    },
  };
}

function tafel(v: VortragView): TafelSeite[] {
  if (v.firmen.length === 0) return [];
  const out: TafelSeite[] = [];
  const f = v.firmen.find((x) => x.id === v.startupId) ?? v.firmen[0]!;
  if (v.firmen.length > 1)
    out.push({
      id: "alle",
      name: "Alle Firmen",
      zeilen: [...v.firmen]
        .sort((a, b) => (b.quartale.at(-1)?.umsatz ?? 0) - (a.quartale.at(-1)?.umsatz ?? 0))
        .slice(0, 6)
        .map((x) => ({ name: x.name, wert: x.quartale.length > 0 ? zeigeWert("umsatz", x.quartale.at(-1)!.umsatz) : "neu dabei", aenderung: wandel(x.quartale.at(-1)?.umsatz, x.quartale.at(-2)?.umsatz) })),
    });
  out.push(zahlSeite("umsatz", "Umsatz", f.quartale, (x) => x.umsatz), zahlSeite("ergebnis", "EBITDA", f.quartale, (x) => x.ergebnis), zahlSeite("kasse", "Kasse", f.quartale, (x) => x.kasse));
  return out;
}

export function sitzungssaal(state: GameState) {
  const r = rundeView(state);
  if (!r) return null;
  return {
    nr: r.nr,
    monat: monthLabel(r.monat),
    begonnen: r.begonnen,
    tage: r.tage,
    frei: daysLeft(state),
    chef: r.chef,
    notizen: r.notizen,
    leute: r.vortraege.map((v): RundePerson => {
      const { wahl, ...rest } = v;
      const figur = gesichtVon(state, v.name, v.female);
      return {
        ...rest,
        firmen: undefined,
        figur,
        tafel: tafel(v),
        ...(v.kennzahl ? { zielName: KENNZAHL[v.kennzahl] } : {}),
        wahl: wahl.map(({ ziele, ...w }) => ({ ...w, ...(ziele ? { ziele: ziele.map((z) => `${v.kennzahl === "kunde" ? "höchstens " : ""}${zeigeWert(v.kennzahl!, z)}`) } : {}) })),
      };
    }),
  };
}

export type Sitzungssaal = NonNullable<ReturnType<typeof sitzungssaal>>;

export function gehaelterView(state: GameState) {
  const liste = gehaltsliste(state, netWorth(state));
  const income = state.reports[0]?.income;
  const ein = income ? Object.values(income).reduce((n: number, v) => n + Math.max(0, typeof v === "number" ? v : 0), 0) : 0;
  const a = state.assistenz;
  const d = a && assistenzDef(a.id)!;
  const r = rundeRead(state);
  return {
    liste,
    summe: liste.reduce((n, z) => n + z.betrag, 0),
    koepfe: liste.length,
    /** Einnahmen des letzten Monats, zum Vergleich. */
    ein,
    auffaellig: auffaelligkeiten(state),
    assistenz: a && d ? { name: d.name, figur: gesichtVon(state, d.name, d.female), rolle: STUFEN[a.stufe], gehalt: a.gehalt, seit: monthLabel(a.seit), vertrauen: Math.round(a.vertrauen), tage: assistenzTage(state), kann: d.kann, stufe: a.stufe, buendelt: (a.buendelt ?? 0) >= state.month } : null,
    bewerber: a ? [] : ASSISTENZEN.map((x) => ({ id: x.id, name: x.name, figur: gesichtVon(state, x.name, x.female), alter: x.alter, vita: x.vita, kann: x.kann, aber: x.aber, gehalt: x.gehalt, haus: x.haus, kosten: vermittlung(x), sperre: assistenzSperre(state, x.id) })),
    runde: { offen: r.offen !== undefined, sperre: rundeSperre(state), teilnehmer: teilnehmer(state), naechste: monthLabel(state.month + ((3 - ((state.month - 1) % 3)) % 3 || 3)), letzte: r.letzte ? monthLabel(r.letzte) : null, ziele: r.ziele.map((z) => ({ firma: state.startups.find((s) => s.id === z.startupId)?.name ?? "", was: z.beschluss, ziel: `${KENNZAHL[z.kennzahl]}: ${z.kennzahl === "kunde" ? "höchstens " : ""}${zeigeWert(z.kennzahl, z.soll)}` })) },
  };
}
