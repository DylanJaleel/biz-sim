import { daysLeft } from "@/lib/game/engine";
import { aufKarte, luftlinie, ortVon, wegKm } from "@/lib/game/orte";
import { halte, istFern, istNah, routeMax, videoGeht, videoHonorar, type Halt } from "@/lib/game/route";
import { routeRead, rundreise } from "@/lib/game/route-regeln";
import { anreise, heimatort, heimwege, stadtNach, steuerVon } from "@/lib/game/travel";
import type { GameState } from "@/lib/game/types";

// Was der Kalender von der Monatsroute zeigt.

export interface HaltView extends Halt {
  km: number;
  /** Bester Weg, wenn du nur dafür losfährst, hin und zurück. */
  allein: { tage: number; kosten: number; womit: string };
  geplant: boolean;
  /** Was die Strecke dorthin kostet, wenn der Halt auf der Route liegt, und von wo du kommst. */
  strecke: { von: string; kosten: number; tage: number } | null;
  video: { gigId: string; honorar: number; voll: number } | null;
}
export interface RoutePunkt {
  ort: string;
  x: number;
  y: number;
  /** Reihenfolge auf der Reise, 0 für dein Zuhause, null für Orte ohne Plan. */
  nr: number | null;
  /** Hier warst du auf dieser Reise schon. */
  war: boolean;
  termine: number;
}
export interface RouteView {
  heim: string;
  frei: number;
  max: number;
  assistenz: boolean;
  reise: { orte: string[]; km: number; tage: number; kosten: number; heimweg: number; allein: { tage: number; kosten: number }; unterwegs: boolean } | null;
  /** Wo du gerade bist, wenn nicht zuhause. */
  hier: string | null;
  punkte: RoutePunkt[];
  /** Die Linie von zuhause über alle Halte und zurück. */
  linie: { x: number; y: number }[];
  weit: HaltView[];
  nah: HaltView[];
  fern: HaltView[];
  gefahren: { titel: string; ort: string; tage: number; kosten: number; gespart: number }[];
}

/** Reihenfolge der Reise: Wo du schon warst, steht fest, der Rest nimmt den kürzesten Weg. */
function reihe(state: GameState, war: string[], offen: string[]): { km: number; folge: string[] } {
  if (war.length === 0) return rundreise(state, offen);
  const folge = [...new Set(war)];
  const neu = [...new Set(offen)].filter((o) => !folge.includes(o));
  const abstand = (a: string, b: string) => luftlinie(ortVon(a), ortVon(b));
  while (neu.length > 0) {
    neu.sort((a, b) => abstand(folge.at(-1)!, a) - abstand(folge.at(-1)!, b));
    folge.push(neu.shift()!);
  }
  const heim = heimatort(state);
  const punkte = [heim, ...folge, heim];
  return { km: punkte.slice(1).reduce((s, o, i) => s + wegKm(ortVon(punkte[i]!), ortVon(o)), 0), folge };
}

export function routeView(state: GameState): RouteView {
  const r = routeRead(state);
  const heim = heimatort(state);
  const tour = r.fahrten.filter((f) => f.tour === r.tour && !istFern(f.ort));
  const offen = r.plan.filter((h) => !r.fahrten.some((f) => f.id === h.id));
  const vonHier = (h: Halt) => {
    if (!r.hier) return null;
    const w = anreise(state, stadtNach(h.ort), h.id);
    return { von: w.von, kosten: w.cost, tage: w.days };
  };
  const alle = halte(state).map((h): HaltView => {
    const stadt = stadtNach(h.ort);
    const solo = anreise(state, stadt);
    const geplant = offen.some((x) => x.id === h.id);
    const gig = h.art === "auftrag" ? state.gigs.find((g) => h.id === `gig|${g.id}`) : undefined;
    return {
      ...h,
      km: solo.km,
      allein: { tage: solo.days, kosten: solo.cost * (istNah(state, h.ort) ? 1 : 2), womit: solo.name },
      geplant,
      // Unterwegs zählt der Weg von hier, nicht der von zuhause.
      strecke: vonHier(h),
      video: gig && videoGeht(gig) ? { gigId: gig.id, honorar: videoHonorar(gig), voll: gig.fee } : null,
    };
  });
  const weit = alle.filter((h) => !istNah(state, h.ort) && !istFern(h.ort)).sort((a, b) => Number(b.geplant) - Number(a.geplant) || Number(b.dringend) - Number(a.dringend) || a.km - b.km);
  const plan = weit.filter((h) => h.geplant);
  const { km, folge } = reihe(state, tour.map((f) => f.ort), plan.map((h) => h.ort));
  // Die Reise im Kopf abfahren: jede Strecke von dort, wo die letzte endet, am Schluss nach Hause.
  const probe: GameState = { ...state, route: { ...r, fahrten: [...r.fahrten] } };
  for (const ort of folge)
    for (const h of plan.filter((x) => x.ort === ort)) {
      const weg = anreise(probe, stadtNach(ort), h.id);
      h.strecke = { von: weg.von, kosten: weg.cost, tage: weg.days };
      const hier = probe.route!.hier;
      probe.route!.fahrten.push({ id: h.id, ort, titel: h.titel, km: weg.km, einzel: weg.km, tage: weg.days, kosten: weg.cost, allein: { tage: weg.days, kosten: weg.cost }, tour: r.tour });
      probe.route!.hier = { ort, weg: hier?.ort === ort ? hier.weg : weg.id, steuer: steuerVon(probe), titel: h.titel };
    }
  const heimweg = heimwege(probe)[0]?.cost ?? 0;
  const lage = (ort: string) => aufKarte(ortVon(ort));
  const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const orte = [...new Set([...folge, ...weit.map((h) => h.ort)])];
  return {
    heim,
    frei: daysLeft(state),
    max: routeMax(state),
    assistenz: !!state.assistenz,
    reise:
      plan.length > 0
        ? {
            orte: folge,
            km,
            tage: summe([...tour.map((f) => f.tage), ...plan.map((h) => h.strecke!.tage)]),
            kosten: summe([...tour.map((f) => f.kosten), ...plan.map((h) => h.strecke!.kosten), heimweg]),
            heimweg,
            allein: { tage: summe([...tour.map((f) => f.allein.tage), ...plan.map((h) => h.allein.tage)]), kosten: summe([...tour.map((f) => f.allein.kosten), ...plan.map((h) => h.allein.kosten)]) },
            unterwegs: r.hier !== undefined,
          }
        : null,
    hier: r.hier?.ort ?? null,
    punkte: [
      { ort: heim, ...lage(heim), nr: 0, war: true, termine: 0 },
      ...orte.map((ort): RoutePunkt => {
        const i = folge.indexOf(ort);
        return { ort, ...lage(ort), nr: i < 0 ? null : i + 1, war: tour.some((f) => f.ort === ort), termine: weit.filter((h) => h.ort === ort).length };
      }),
    ],
    linie: folge.length > 0 ? [heim, ...folge, heim].map(lage) : [],
    weit,
    nah: alle.filter((h) => istNah(state, h.ort)),
    fern: alle.filter((h) => istFern(h.ort)),
    gefahren: r.fahrten.map((f) => ({ titel: f.titel, ort: f.ort, tage: f.tage, kosten: f.kosten, gespart: f.allein.kosten - f.kosten })),
  };
}
