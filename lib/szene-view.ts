import { FUND_MAX_DEAL, monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import { trendOf } from "./game/hyper";
import { FONDS } from "./game/scout";
import {
  anteileAn, anteilWert, ausDieser, befund, imFondsBesitz, kennt, kernPreis, meinAnteil, mitarbeiterPreis, mitarbeiterSperre, mitarbeiterTickets, platz, ratChance, ratSperre, rundenTickets, SZENE, szeneDef, szeneRead, szeneSperre,
  szeneZahler, tueren, verkaufErloes, verkaufSperre, zugangPunkte, type SzeneFrage, type Ticket,
} from "./game/szene";
import { STUFEN } from "./game/szene-texte";
import { holdingsOf } from "./game/tax";
import { fundId, fundsRead } from "./game/funds";
import type { GameState } from "./game/types";

// Was die Seite „Große Startups“ zeigt: fertige Sätze und Zahlen, ohne Spielregeln.

const FRAGEN: { id: SzeneFrage; text: string }[] = [
  { id: "wachstum", text: "Ist das Wachstum echt oder mit Werbung gekauft?" },
  { id: "kasse", text: "Wie lange reicht das Geld?" },
  { id: "vorrecht", text: "Wer wird bei einem Verkauf zuerst bezahlt?" },
];
const PLATZ = ["Kein Platz", "Kleiner Platz", "Guter Platz", "Du führst an"];

export function szeneView(state: GameState) {
  const z = szeneRead(state);
  const worth = netWorth(state);
  const t = trendOf(state);
  const besitzer = (von: string) => (von === "p" ? "privat" : von.startsWith(FONDS) ? (fundsRead(state).find((f) => fundId(f) === von)?.name ?? "Fonds") : (holdingsOf(state).find((h) => h.id === von)?.name ?? "Holding"));
  const firmen = z.firmen
    .filter((f) => f.status !== "weg")
    .map((f) => {
      const d = szeneDef(f.id);
      const meine = anteileAn(z, f.id);
      const p = platz(state, f);
      const spitze = Math.max(...f.verlauf);
      const kern = f.status === "stern" ? state.startups.find((s) => s.name === d.name) : undefined;
      const stand =
        f.status === "stern" ? (f.uebernommen ? "Insolvent, du verhandelst" : "Insolvent, der Kern steht zum Verkauf") : f.status === "boerse" ? "An der Börse" : f.runde ? `${STUFEN[f.runde.stufe]} läuft: ${meine.some((a) => ausDieser(f, a)) ? "gezeichnet" : ["kein Platz", "kleiner Platz", "guter Platz", "du führst an"][p]}` : `${STUFEN[f.stufe]}, gerade keine Runde`;
      const zu = szeneSperre(worth);
      return {
        id: f.id,
        name: d.name,
        was: d.was,
        ort: d.ort,
        spitze: d.spitze,
        farbe: d.farbe,
        ruf: d.ruf,
        status: f.status as "da" | "boerse" | "stern",
        stand,
        gemerkt: Boolean(f.merken),
        wert: f.status === "stern" ? 0 : f.wert,
        hoechst: spitze,
        umsatz: f.umsatz * 12,
        wachstum: Math.round(((1 + f.tempo) ** 12 - 1) * 100),
        verlauf: f.verlauf,
        dabei: meine.length > 0,
        log: f.log.map((l) => ({ monat: monthLabel(l.month), text: l.text })),
        runde: f.runde
          ? {
              name: STUFEN[f.runde.stufe]!,
              betrag: f.runde.betrag,
              pre: f.runde.pre,
              lead: f.runde.lead,
              bis: monthLabel(f.runde.bis),
              platz: p,
              platzText: PLATZ[p]!,
              punkte: zugangPunkte(state, f),
              noetig: f.runde.andrang,
              tickets: doppelteWeg(rundenTickets(state, f, worth)),
              schon: meine.some((a) => ausDieser(f, a)),
            }
          : null,
        tueren: f.status === "da" ? tueren(state, f) : [],
        fragen: FRAGEN.map((q) => ({ ...q, antwort: kennt(z, f, q.id) ? befund(f, q.id) : null })),
        belegschaft: f.status === "da" ? { sperre: mitarbeiterSperre(state, f), preis: mitarbeiterPreis(f), tickets: doppelteWeg(mitarbeiterTickets(f, worth)) } : null,
        anteile: meine.map((a) => ({
          id: a.id,
          art: a.art === "runde" ? "aus einer Runde" : "aus der Belegschaft",
          besitzer: besitzer(a.von),
          fonds: imFondsBesitz(a),
          pct: a.pct,
          kosten: a.kosten,
          wert: anteilWert(z, a),
          neu: a.seit === state.month,
          erloes: ([25, 50, 100] as const).map((teil) => ({ teil, betrag: verkaufErloes(f, a, teil) })),
        })),
        verkauf: verkaufSperre(state, f),
        rat: meine.some((a) => a.art === "runde") ? { sperre: ratSperre(state, z, f), chance: Math.round(ratChance(z, f) * 100), pct: meinAnteil(z, f.id) } : null,
        kern: f.status === "stern" ? { preis: kernPreis(f), href: kern ? (kern.status === "offered" ? `/uebernahme/${kern.id}` : kern.status === "active" ? `/firma/${kern.id}` : null) : null, weg: Boolean(f.uebernommen) } : null,
        sperre: zu,
      };
    })
    .sort((a, b) => rangfolge(b) - rangfolge(a) || b.wert - a.wert);
  const eigen = z.anteile.filter((a) => !imFondsBesitz(a));
  return {
    sperre: szeneSperre(worth),
    trend: { name: t.trend.name, phase: t.phase },
    tage: { zeichnen: 2, klein: 1 },
    pruefung: SZENE.pruefung,
    fondsHinweis: `Ein Fonds darf höchstens ${Math.round(FUND_MAX_DEAL * 100)} % seines Geldes in eine Firma stecken.`,
    firmen,
    zahler: szeneZahler(state),
    summe: { eingesetzt: z.anteile.reduce((n, a) => n + a.kosten, 0), wert: z.anteile.reduce((n, a) => n + anteilWert(z, a), 0), fonds: z.anteile.length > eigen.length, zurueck: z.fertig.reduce((n, x) => n + x.erloes, 0), zahl: new Set(z.anteile.map((a) => a.firma)).size },
    fertig: z.fertig.slice(0, 8).map((x) => ({ ...x, monat: monthLabel(x.month) })),
  };
}

const rangfolge = (f: { runde: { platz: number } | null; dabei: boolean; kern: { weg: boolean } | null }) => (f.runde && f.runde.platz > 0 ? 4 : 0) + (f.dabei ? 3 : 0) + (f.runde ? 1 : 0) + (f.kern && !f.kern.weg ? 2 : 0);

/** Ist der Platz klein, sind alle drei Größen gleich: Dann bleibt eine. */
const doppelteWeg = (l: Ticket[]) => l.map((t, wahl) => ({ ...t, wahl: wahl as 0 | 1 | 2 })).filter((t, i, a) => t.betrag > 0 && a.findIndex((x) => x.betrag === t.betrag) === i);

export type SzeneView = ReturnType<typeof szeneView>;
export type SzeneFirmaView = SzeneView["firmen"][number];
