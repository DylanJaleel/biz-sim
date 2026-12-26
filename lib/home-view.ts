import type { Figur } from "./game/fall-regeln";
import { figurFuer } from "./game/faelle";
import { ABENDE, abendeFrei, aktenTitel, anrufSperre, dinnerAbende, dinnerFrage, flaschen, flaschenWert, FORM_FIT, FORM_MUEDE, gastSperre, homeRead, istReif, KELLER_VERKAUF, kellerPlatz, kellerWert, KISTE, MENUS, menuPreis, offeneAkten, STAFF, WINES, wineOf, type Dinner, type MenuId, type SoloId, type StaffId, type WineId } from "./game/home-life";
import { bekanntRead, istSaison, nachbarAbend, nachbarnVon, nachbarSperre, VERTRAUT } from "./game/nachbarn";
import { SAISON } from "./game/nachbarn-texte";
import { personOf, TRAIT_LABEL } from "./game/network";
import type { GameState } from "./game/types";
import { hausIn, wohnRead, type HausId } from "./game/wohnen";

// Alles, was die Räume zuhause über deine Abende zeigen. Nur Ablesungen, als einfache Daten für den Browser.

export interface AbendView {
  frei: number;
  gesamt: number;
  form: number;
  formText: string;
  gaeste: { id: string; name: string; rolle: string; art: string; waerme: number; sperre: string | null; anruf: string | null }[];
  menus: { id: MenuId; name: string; text: string; preis: number; zuTeuer: boolean }[];
  weine: { id: WineId; name: string; flaschen: number; reif: boolean }[];
  dinnerAbende: number;
  /** Gäste in Sitzordnung: links neben dir, rechts, dahinter. `stehen`: Noch hat niemand Platz genommen. */
  dinner?: { frage: string; wahl: { label: string; text: string }[]; gesagt: string[]; stehen: boolean; gaeste: { name: string; laune: string; gut: number; figur: Figur }[] };
  zuletzt?: { kopf: string; zeilen: string[]; gaeste: { name: string; laune: string; waerme: number }[]; diesenMonat: boolean };
  keller: {
    platz: number;
    belegt: number;
    wert: number;
    kisten: { name: string; flaschen: number; wert: number; bezahlt: number; reifIn: number }[];
    laden: { id: WineId; name: string; von: string; preis: number; reif: number; sperre: string | null }[];
  };
  personal: { id: StaffId; name: string; text: string; lohn: number; da: boolean }[];
  akten: { id: string; titel: string; firma: string }[];
  familie: boolean;
  nachbarn?: NachbarnView;
}

export interface NachbarnView {
  ort: string;
  saison: string;
  leute: {
    id: string;
    name: string;
    rolle: string;
    kann: string;
    naehe: number;
    vertraut: boolean;
    figur: Figur;
    stand: string;
    sperre: string | null;
    /** Was die Person am letzten Abend geantwortet hat. */
    antwort?: string;
    abend?: { einstieg?: string; frage: string; wahl: { label: string; text: string; zuTeuer: boolean }[] };
  }[];
}

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/** „Juni bis September“: die Saison an einem Ort. */
export function saisonText(haus: HausId): string {
  const s = SAISON[haus];
  return `${s.name}, ${MONATE[s.monate[0]! - 1]} bis ${MONATE[s.monate.at(-1)! - 1]}`;
}

/** Wer in der Nähe des Hauses lebt, in dem du gerade wohnst. */
function nachbarnView(state: GameState): NachbarnView | undefined {
  const haus = wohnRead(state).lives;
  if (!haus) return undefined;
  const vergeben: Figur[] = [];
  return {
    ort: hausIn(state, haus)!.ort,
    saison: istSaison(haus, state.month) ? `Gerade ist Saison: ${saisonText(haus)}. Alle sind da.` : `Saison ist wieder zu ${saisonText(haus)}. Bis dahin trefft ihr euch seltener.`,
    leute: nachbarnVon(haus).map((n) => {
      const b = bekanntRead(state, n.id);
      const abend = nachbarAbend(state, n.id);
      const figur = figurFuer(n.name, n.female, vergeben);
      vergeben.push(figur);
      const vertraut = !abend && (b?.naehe ?? 0) >= VERTRAUT;
      return {
        id: n.id,
        name: n.name,
        rolle: n.rolle,
        kann: n.kann,
        naehe: Math.round(b?.naehe ?? 0),
        vertraut,
        figur,
        stand: !b ? "Noch nicht kennengelernt" : vertraut ? "Vertraut dir und meldet sich einmal im Jahr in der Saison" : abend ? "Ihr kennt euch flüchtig" : "Ihr grüßt euch, mehr nicht",
        sperre: nachbarSperre(state, n.id),
        ...(b?.antwort ? { antwort: b.antwort } : {}),
        ...(abend ? { abend: { ...(abend.einstieg ? { einstieg: abend.einstieg } : {}), frage: abend.frage, wahl: abend.wahl.map((w) => ({ label: w.label, text: w.text, zuTeuer: (w.geld ?? 0) < 0 && state.cash < -w.geld! })) } } : {}),
      };
    }),
  };
}

export type SoloArt = SoloId;

const laune = (m: number) => (m >= 80 ? "begeistert" : m >= 65 ? "gelöst" : m >= 50 ? "freundlich" : m >= 35 ? "höflich" : "verstimmt");

/** Wer wo sitzt, jeder mit eigenem Gesicht. */
function amTisch(state: GameState, d: Dinner) {
  const vergeben: Figur[] = [];
  const reihe = d.guests.map((_, i) => i).sort((a, b) => Number(b === d.neben) - Number(a === d.neben) || a - b);
  return reihe.map((i) => {
    const p = personOf(state, state.contacts.find((c) => c.id === d.guests[i])!);
    const figur = figurFuer(p.name, p.female, vergeben);
    vergeben.push(figur);
    return { name: p.name, laune: laune(d.moods[i]!), gut: Math.round(d.moods[i]!), figur };
  });
}

export function abendView(state: GameState): AbendView {
  const h = homeRead(state);
  const d = h.dinner;
  const frage = dinnerFrage(state);
  const voll = flaschen(h) + KISTE > kellerPlatz(state);
  return {
    frei: abendeFrei(state),
    gesamt: ABENDE,
    form: Math.round(h.form),
    formText:
      h.form >= FORM_FIT
        ? "Ausgeruht und fit. Bleibt es so, hast du nächsten Monat einen Arbeitstag mehr."
        : h.form < FORM_MUEDE
          ? "Erschöpft. Ohne Pause fehlt dir nächsten Monat ein Arbeitstag."
          : "In Ordnung. Mit Sport und freien Abenden gewinnst du nächsten Monat einen Arbeitstag.",
    gaeste: state.contacts
      .filter((c) => c.met)
      .map((c) => {
        const p = personOf(state, c);
        return { id: c.id, name: p.name, rolle: p.role, art: TRAIT_LABEL[p.trait], waerme: Math.round(c.warmth), sperre: gastSperre(state, c.id), anruf: anrufSperre(state, c.id) };
      })
      .sort((a, b) => Number(a.sperre !== null) - Number(b.sperre !== null) || b.waerme - a.waerme),
    menus: (Object.keys(MENUS) as MenuId[]).map((id) => ({ id, name: MENUS[id].name, text: MENUS[id].text, preis: menuPreis(h, id), zuTeuer: state.cash < menuPreis(h, id) })),
    weine: WINES.flatMap((w) => {
      const kisten = h.cellar.filter((c) => c.wine === w.id);
      if (kisten.length === 0) return [];
      // Geöffnet wird die älteste Kiste.
      return [{ id: w.id, name: w.name, flaschen: kisten.reduce((n, c) => n + c.bottles, 0), reif: istReif(w, state.month - Math.min(...kisten.map((c) => c.bought))) }];
    }),
    dinnerAbende: dinnerAbende(h),
    ...(d && frage ? { dinner: { ...frage, gesagt: d.said, stehen: d.step === 0, gaeste: amTisch(state, d) } } : {}),
    ...(h.last ? { zuletzt: { kopf: h.last.head, zeilen: h.last.lines, gaeste: h.last.guests.map((g) => ({ name: g.name, laune: laune(g.mood), waerme: g.warmth })), diesenMonat: h.last.month === state.month } } : {}),
    keller: {
      platz: kellerPlatz(state),
      belegt: flaschen(h),
      wert: kellerWert(state),
      kisten: h.cellar.map((c) => {
        const w = wineOf(c.wine)!;
        const alt = state.month - c.bought;
        return { name: w.name, flaschen: c.bottles, wert: Math.round(flaschenWert(w, alt) * c.bottles * KELLER_VERKAUF), bezahlt: c.paid * c.bottles, reifIn: Math.max(0, w.reif - alt) };
      }),
      laden: WINES.map((w) => ({ id: w.id, name: w.name, von: w.von, preis: w.preis * KISTE, reif: w.reif, sperre: voll ? "Keller voll" : state.cash < w.preis * KISTE ? "Zu teuer" : null })),
    },
    personal: STAFF.map((p) => ({ ...p, da: h.staff.includes(p.id) })),
    akten: offeneAkten(state).map((i) => ({ id: i.id, titel: aktenTitel(state, i), firma: state.startups.find((s) => s.id === i.startupId)?.name ?? "" })),
    familie: state.wealth?.dynasty !== undefined,
    nachbarn: nachbarnView(state),
  };
}
