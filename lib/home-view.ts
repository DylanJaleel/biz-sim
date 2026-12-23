import { ABENDE, abendeFrei, aktenTitel, anrufSperre, dinnerAbende, dinnerFrage, flaschen, flaschenWert, FORM_FIT, FORM_MUEDE, gastSperre, homeRead, istReif, KELLER_VERKAUF, kellerPlatz, kellerWert, KISTE, MENUS, menuPreis, offeneAkten, STAFF, WINES, wineOf, type MenuId, type SoloId, type StaffId, type WineId } from "./game/home-life";
import { personOf, TRAIT_LABEL } from "./game/network";
import type { GameState } from "./game/types";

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
  dinner?: { frage: string; wahl: { label: string; text: string }[]; gesagt: string[]; gaeste: { name: string; laune: string; gut: number }[] };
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
}

export type SoloArt = SoloId;

const laune = (m: number) => (m >= 80 ? "begeistert" : m >= 65 ? "gelöst" : m >= 50 ? "freundlich" : m >= 35 ? "höflich" : "verstimmt");

export function abendView(state: GameState): AbendView {
  const h = homeRead(state);
  const d = h.dinner;
  const frage = dinnerFrage(state);
  const namen = (id: string) => personOf(state, state.contacts.find((c) => c.id === id)!).name;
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
    ...(d && frage ? { dinner: { ...frage, gesagt: d.said, gaeste: d.guests.map((g, i) => ({ name: namen(g), laune: laune(d.moods[i]!), gut: Math.round(d.moods[i]!) })) } } : {}),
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
  };
}
