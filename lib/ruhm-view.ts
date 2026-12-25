import { monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import { gesichtVon } from "./game/gesichter";
import type { Figur } from "./game/fall-regeln";
import { alleFirmen } from "./game/market";
import { eur, mio } from "./game/mna-core";
import {
  einsatzSperre,
  empfehlChance,
  gage,
  reichenPlatz,
  RUHM,
  ruhmLaune,
  ruhmPreis,
  ruhmRead,
  ruhmWucht,
  stillSperre,
  themaChance,
  vorgangText,
  werbeFirmen,
  zahler,
  type EinsatzArt,
  type Schutz,
  type Wahl,
  type Wirkung,
} from "./game/ruhm";
import { PROMIS, STUFEN_RUHM, THEMEN, type ThemaId } from "./game/ruhm-texte";
import type { GameState } from "./game/types";

// Was die Seite „Bekanntheit“ zeigt. Reine Ablesungen, als einfache Daten für den Browser.

export interface Auswahl {
  id: string;
  name: string;
  hinweis: string;
  sperre: string | null;
}

export interface RuhmView {
  stufe: { nr: number; name: string; neu: string };
  wert: number;
  einfluss: { hat: number; max: number; monat: number };
  naechste: { name: string; neu: string; bedingungen: { text: string; anteil: number; da: boolean }[] } | null;
  titel: { zeile: string; unter: string[]; platz: number | null };
  wirkung: string[];
  verlauf: { month: string; plus: number; grund: string }[];
  vorgang: null | { titel: string; text: string; von: string; figur: Figur | null; rest: number; wahl: Wahl[]; firmen: { id: string; name: string; gage: string; passt: boolean }[]; zahler: { id: string; name: string; cash: number }[] };
  empfehlen: { liste: Auswahl[]; sperre: string | null };
  themen: (Auswahl & { id: ThemaId; folge: string })[];
  bremsen: Auswahl[];
  aktien: { liste: { id: string; name: string }[]; sperre: string | null };
  kosten: typeof RUHM.kosten;
  laeuft: { text: string; monate: number }[];
  ergebnisse: { month: string; text: string; gut: boolean }[];
  still: { an: boolean; sperre: string | null };
  schutz: { stufe: Schutz; kosten: readonly number[] };
}

const prozent = (n: number) => `${Math.round(Math.abs(n) * 100)} %`;

function laeuftText(state: GameState, w: Wirkung): string {
  const firma = "startupId" in w ? (state.startups.find((s) => s.id === w.startupId)?.name ?? "eine Firma") : "";
  const promi = "promi" in w ? PROMIS.find((p) => p.id === w.promi) : undefined;
  switch (w.art) {
    case "empfehlen":
      return `Deine Empfehlung für ${firma}`;
    case "thema":
      return `Thema „${THEMEN[w.thema].titel}“`;
    case "aktie":
      return "Dein Satz zu einer Aktie. Handelst du jetzt dagegen, prüft das die Börsenaufsicht.";
    case "marke":
      return `20 % an „${promi?.marke}“ von ${promi?.name}, ${eur(w.einsatz)} eingesetzt`;
    case "werbung":
      return `${promi?.name} wirbt für ${firma}`;
    case "werk":
      return `Das neue Werk von ${firma}`;
    case "einbruch":
      return "Fremde vor deinem Haus";
  }
}

export function ruhmView(state: GameState): RuhmView {
  const worth = netWorth(state);
  const r = ruhmRead(state, worth);
  const def = STUFEN_RUHM[r.stufe]!;
  const next = STUFEN_RUHM[r.stufe + 1];
  const firmen = state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake >= 10);
  const sperre = (was: EinsatzArt) => einsatzSperre(state, r, was);
  const preis = state.ruhm ? ruhmPreis(state) : 0;
  const laune = state.ruhm ? ruhmLaune(state) : 0;
  const wucht = ruhmWucht(state);
  const v = r.vorgang;
  const t = v && vorgangText(state, v);
  const promi = v?.promi ? PROMIS.find((p) => p.id === v.promi) : undefined;
  return {
    stufe: { nr: r.stufe, name: def.name, neu: def.neu },
    wert: r.wert,
    einfluss: { hat: Math.floor(r.einfluss), max: RUHM.einfluss.max[r.stufe]!, monat: RUHM.einfluss.monat[r.stufe]! * (r.still ? 0.5 : 1) },
    naechste: next
      ? {
          name: next.name,
          neu: next.neu,
          bedingungen: [
            { text: `Vermögen ${mio(next.vermoegen)}, du hast ${mio(worth)}`, anteil: Math.min(1, Math.max(0, worth) / next.vermoegen), da: worth >= next.vermoegen },
            { text: `Bekanntheit ${next.wert}, du hast ${r.wert}`, anteil: Math.min(1, r.wert / next.wert), da: r.wert >= next.wert },
          ],
        }
      : null,
    titel: {
      zeile: def.titel || "Noch keine Titelseite",
      unter: [`${firmen.length} ${firmen.length === 1 ? "Firma" : "Firmen"}, ${mio(worth)} Vermögen`, ...(firmen.length > 0 ? [`Die Geschichte hinter ${[...firmen].sort((a, b) => b.metrics.revenue * b.stake - a.metrics.revenue * a.stake)[0]!.name}`] : [])],
      platz: reichenPlatz(worth),
    },
    wirkung: [
      ...(preis !== 0 ? [`Inhaber verlangen ${prozent(preis)} ${preis > 0 ? "mehr, weil sie dich aus der Zeitung kennen" : "weniger, weil sie nichts über dich finden"}.`] : []),
      ...(laune !== 0 ? [`Verhandlungen über eine Übernahme beginnen ${Math.abs(laune)} Punkte ${laune > 0 ? "freundlicher" : "kühler"}.`] : []),
      ...(wucht > 1 ? [`Schlechte Artikel treffen dich ${prozent(wucht - 1)} härter.`] : []),
    ],
    verlauf: r.verlauf.map((x) => ({ month: monthLabel(x.month), plus: x.plus, grund: x.grund })),
    vorgang:
      v && t
        ? {
            titel: t.titel,
            text: t.text,
            von: t.von,
            figur: promi ? gesichtVon(state, promi.name, promi.female) : null,
            rest: Math.max(0, v.month + RUHM.frist - 1 - state.month),
            wahl: t.wahl,
            firmen: v.art === "promi" ? werbeFirmen(state).map((s) => ({ id: s.id, name: s.name, gage: eur(gage(s)), passt: promi!.passt.includes(s.sector) })).sort((a, b) => Number(b.passt) - Number(a.passt)) : [],
            zahler: v.art === "promi" ? zahler(state) : [],
          }
        : null,
    empfehlen: {
      sperre: firmen.length === 0 ? "Dafür brauchst du eine Firma, an der du mindestens 10 % hältst." : null,
      liste: firmen
        .map((s) => ({ id: s.id, name: s.name, chance: empfehlChance(s), sperre: sperre({ art: "empfehlen", startupId: s.id }) }))
        .sort((a, b) => b.chance - a.chance)
        .map(({ chance, ...s }) => ({ ...s, hinweis: chance > 0.75 ? "Das Produkt hält, was du versprichst." : chance > 0.55 ? "Das Produkt ist gut, aber nicht über jeden Zweifel erhaben." : "Das Produkt ist schwach. Viele würden enttäuscht." })),
    },
    themen: (Object.keys(THEMEN) as ThemaId[]).map((id) => ({ id, name: THEMEN[id].kurz, hinweis: `${THEMEN[id].forderung}. Chance etwa ${Math.round(themaChance(state, r) * 100)} %.`, folge: THEMEN[id].folge, sperre: sperre({ art: "thema", thema: id }) })),
    bremsen: (state.press?.stories ?? []).filter((s) => !s.positive).map((s) => ({ id: s.id, name: s.title, hinweis: "Die Geschichte verliert 40 % Wucht. Das Haus nimmt dir den Anruf übel.", sperre: sperre({ art: "bremsen", storyId: s.id }) })),
    aktien: { liste: alleFirmen(state.market).map((d) => ({ id: d.id, name: d.name })), sperre: sperre({ art: "aktie", id: "x", hoch: true }) },
    kosten: RUHM.kosten,
    laeuft: r.laeuft.map((w) => ({ text: laeuftText(state, w), monate: Math.max(1, w.due - state.month) })),
    ergebnisse: r.ergebnisse.map((e) => ({ month: monthLabel(e.month), text: e.text, gut: e.gut })),
    still: { an: Boolean(r.still), sperre: stillSperre(state, r) },
    schutz: { stufe: r.schutz, kosten: RUHM.schutz },
  };
}
