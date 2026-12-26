import { eurShort } from "@/components/game/format";
import { monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import { ausblickText, drehbuch, einsaetze, erwartungText, kursAn, kursVor, NACHT, nachtFirma, nachtFirmen, nachtRead, nachtSperre, naechsteBerichtszeit, sicherheit, type Position } from "./game/nachtboerse";
import type { NachtFirma } from "./game/nachtboerse-texte";
import { holdingsOf } from "./game/tax";
import type { GameState } from "./game/types";
import { eigenesHaus, wohnRead } from "./game/wohnen";
import { raumBasis, wohnsitzVon } from "./heim";
import { kiHinweis } from "./ki-view";

// Was die Nachtbörse zeigt. Der Kursverlauf eines Abschnitts kommt erst, wenn er läuft: Vorher steht nichts davon in der Seite.

type Drehbuch = ReturnType<typeof drehbuch>;

export interface FirmaKarte {
  id: string;
  name: string;
  kuerzel: string;
  branche: string;
  spanne: number;
  hinweise: { text: string; ton: 1 | -1 }[];
  erwartung: string;
  /** Was deine KI zu dieser Firma gesagt hat; `hinweis` ist die Zeile, der sie nicht traut. */
  ki?: { name: string; titel: string; sicher: number; hinweis?: number };
}

export interface Laufend extends FirmaKarte {
  schritt: 0 | 1 | 2 | 3 | 4;
  kurs: number;
  /** Alle Kursstände bis zum Beginn dieses Abschnitts und der Abschnitt selbst, in Dollar. */
  vorher: number[];
  jetzt: number[];
  /** Was gemeldet wurde, das Neueste zuletzt. */
  meldungen: { wann: string; titel: string; zeilen: string[]; ton: -1 | 0 | 1 }[];
  position?: Position & { einKurs: number; konto: string };
  handel: { richtung: 1 | -1; einsatz: number; hebel: number; konto: string; gewinn: number; aus: boolean; ein: number; raus: number }[];
  ende?: {
    summe: number;
    bewegung: number;
    pruefung: { text: string; stimmt: boolean | null }[];
    europa: { name: string; pct: number }[];
  };
}

export interface NachtView {
  sperre: string | null;
  /** Nächster Monat mit Zahlen. */
  wieder: string;
  bild: string;
  einsaetze: number[];
  hebel: readonly number[];
  kosten: number;
  /** Was in einer Nacht drin ist, mit vollem Einsatz und größtem Hebel, wenn der Kurs das Anderthalbfache der erwarteten Bewegung macht. */
  moeglich: number;
  konten: { id: string; name: string; sicher: number }[];
  firmen: FirmaKarte[];
  nacht?: Laufend;
  bilanz: { naechte: number; gewonnen: number; summe: number; beste: number };
}

const karte = (f: NachtFirma, d: Drehbuch): FirmaKarte => ({ id: f.id, name: f.name, kuerzel: f.kuerzel, branche: f.branche, spanne: f.spanne, hinweise: d.hinweise.map((h) => ({ text: h.text, ton: h.ton })), erwartung: erwartungText(d) });

const zahl = (n: number, stellen = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

function meldungen(d: Drehbuch, f: NachtFirma, schritt: number, month: number): Laufend["meldungen"] {
  const l: Laufend["meldungen"] = [];
  // Der Umsatz ist das Maß der Überraschung, der Markt hatte das Quartal des Vorjahrs plus Wachstum im Kopf.
  const erwartet = f.umsatz;
  const stark = 0.018 + Math.abs(d.sprung[1]!) * 0.12;
  if (schritt >= 1)
    l.push({
      wann: "22:05",
      titel: d.zahlen > 0 ? "Zahlen über der Erwartung" : "Zahlen unter der Erwartung",
      zeilen: [`Umsatz ${zahl(erwartet * (1 + d.zahlen * stark), 2)} Mrd. $, erwartet waren ${zahl(erwartet, 2)} Mrd. $`, `Im Kleingedruckten: ${d.klein.text}`],
      ton: d.zahlen,
    });
  if (schritt >= 2) l.push({ wann: "22:20", titel: "Der Ausblick", zeilen: [ausblickText(d, month)], ton: d.ausblick });
  if (schritt >= 3) {
    const bestaetigt = d.klein.ton === 0 || d.wirkt === d.klein.ton;
    l.push({ wann: "23:00", titel: "Fragen der Analysten", zeilen: [bestaetigt ? d.klein.frage : d.klein.ton < 0 ? "Der Finanzvorstand erklärt das Kleingedruckte überzeugend. Der Punkt ist vom Tisch." : "Auf Nachfrage bleibt vom guten Punkt im Kleingedruckten wenig übrig."], ton: d.wirkt as -1 | 0 | 1 });
  }
  return l;
}

export function nachtView(state: GameState): NachtView {
  const worth = netWorth(state);
  const wohnen = wohnRead(state);
  const ns = nachtRead(state);
  const n = ns.nacht?.month === state.month ? ns.nacht : undefined;
  const stufen = einsaetze(worth);
  const konten = [{ id: "p", name: "Privat" }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name }))].map((k) => ({ ...k, sicher: sicherheit(state, k.id) }));
  const name = (id: string) => konten.find((k) => k.id === id)?.name ?? "Holding";
  const mitKi = (id: string) => {
    const x = kiHinweis(state, "nacht", id);
    return x ? { ki: x } : {};
  };
  const firmen = n ? [] : nachtFirmen(state).map((f) => ({ ...karte(f, drehbuch(state.seed, state.month, f)), ...mitKi(f.id) }));
  let nacht: Laufend | undefined;
  if (n) {
    const f = nachtFirma(n.firma);
    const d = drehbuch(state.seed, n.month, f);
    // Ist die Nacht vorbei, steht der neue Kurs schon im Spielstand.
    const ende = kursAn(d, 3, NACHT.takte - 1);
    const start = kursVor(state, f) / (n.schritt === 4 ? ende : 1);
    const abschnitt = (s: number) => Array.from({ length: NACHT.takte }, (_, t) => start * kursAn(d, s, t));
    const s = Math.min(3, n.schritt);
    nacht = {
      ...karte(f, d),
      ...mitKi(f.id),
      schritt: n.schritt,
      kurs: start,
      vorher: Array.from({ length: s }, (_, i) => abschnitt(i)).flat(),
      jetzt: abschnitt(s),
      meldungen: meldungen(d, f, n.schritt, n.month),
      ...(n.position ? { position: { ...n.position, einKurs: start * kursAn(d, ...n.position.ab), konto: name(n.position.owner) } } : {}),
      handel: n.handel.map((h) => ({ richtung: h.richtung, einsatz: h.einsatz, hebel: h.hebel, konto: name(h.owner), gewinn: h.gewinn, aus: !!h.aus, ein: start * kursAn(d, ...h.ab), raus: start * kursAn(d, ...h.bis) })),
      ...(n.schritt === 4
        ? {
            ende: {
              summe: n.handel.reduce((a, h) => a + h.gewinn, 0),
              bewegung: ende - 1,
              pruefung: d.hinweise.map((h) => ({ text: h.text, stimmt: h.stimmt })),
              europa: (n.europa ?? []).map((e) => ({ name: e.name, pct: e.pct })),
            },
          }
        : {}),
    };
  }
  const spanne = Math.max(0.1, ...firmen.map((f) => f.spanne));
  return {
    sperre: n ? null : nachtSperre(state, worth),
    wieder: monthLabel(naechsteBerichtszeit(state.month)),
    bild: `${raumBasis("arbeiten", wohnsitzVon(wohnen.lives, eigenesHaus(wohnen, wohnen.lives)), true)}1.webp`,
    einsaetze: stufen,
    hebel: NACHT.hebel,
    kosten: NACHT.kosten,
    moeglich: Math.round(stufen[2]! * NACHT.hebel[2] * (1.5 * spanne - 2 * NACHT.kosten)),
    konten,
    firmen,
    ...(nacht ? { nacht } : {}),
    bilanz: { naechte: ns.naechte, gewonnen: ns.gewonnen, summe: ns.summe, beste: ns.beste },
  };
}

/** Der Hinweis im Arbeitszimmer: nur, wenn heute Nacht wirklich etwas geht. */
export function nachtRuf(state: GameState): string | null {
  const n = nachtRead(state).nacht;
  if (n?.month === state.month && n.schritt < 4) return "Nachtbörse läuft";
  if (nachtSperre(state, netWorth(state))) return null;
  const v = nachtView(state);
  return `Nachtbörse, bis ${eurShort(v.moeglich)} € Gewinn`;
}
