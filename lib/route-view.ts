import { daysLeft } from "@/lib/game/engine";
import { fahrtZu } from "@/lib/game/fahrt";
import { aufKarte, ortVon } from "@/lib/game/orte";
import { halte, istFern, istNah, routeMax, videoGeht, videoHonorar, type Halt } from "@/lib/game/route";
import { routeRead, rundreise } from "@/lib/game/route-regeln";
import { anreise, heimatort, stadtNach } from "@/lib/game/travel";
import type { GameState } from "@/lib/game/types";

// Was der Kalender von der Monatsroute zeigt.

export interface HaltView extends Halt {
  km: number;
  /** Bester Weg, wenn du nur dafür losfährst. */
  allein: { tage: number; kosten: number; womit: string };
  geplant: boolean;
  /** Anteil an der Reise, wenn der Halt auf der Route liegt. */
  anteil: number | null;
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
  reise: { orte: string[]; km: number; tage: number; kosten: number; allein: { tage: number; kosten: number }; unterwegs: boolean } | null;
  punkte: RoutePunkt[];
  /** Die Linie von zuhause über alle Halte und zurück. */
  linie: { x: number; y: number }[];
  weit: HaltView[];
  nah: HaltView[];
  fern: HaltView[];
  gefahren: { titel: string; ort: string; tage: number; kosten: number; gespart: number }[];
}

export function routeView(state: GameState): RouteView {
  const r = routeRead(state);
  const heim = heimatort(state);
  const tour = r.fahrten.filter((f) => f.tour === r.tour);
  const offen = r.plan.filter((h) => !r.fahrten.some((f) => f.id === h.id));
  const alle = halte(state).map((h): HaltView => {
    const stadt = stadtNach(h.ort);
    const solo = anreise(state, stadt);
    const geplant = offen.some((x) => x.id === h.id);
    const gig = h.art === "auftrag" ? state.gigs.find((g) => h.id === `gig|${g.id}`) : undefined;
    return {
      ...h,
      km: solo.km,
      allein: { tage: solo.days, kosten: solo.cost, womit: solo.name },
      geplant,
      anteil: geplant ? fahrtZu(state, h.id, h.ort).cost : null,
      video: gig && videoGeht(gig) ? { gigId: gig.id, honorar: videoHonorar(gig), voll: gig.fee } : null,
    };
  });
  const weit = alle.filter((h) => !istNah(state, h.ort) && !istFern(h.ort)).sort((a, b) => Number(b.geplant) - Number(a.geplant) || Number(b.dringend) - Number(a.dringend) || a.km - b.km);
  const plan = weit.filter((h) => h.geplant);
  const { km, folge } = rundreise(state, [...tour.map((f) => f.ort), ...plan.map((h) => h.ort)]);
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
            // Den Reisetag zahlt der erste Halt für alle.
            tage: summe(tour.map((f) => f.tage)) + Math.max(0, ...plan.map((h) => fahrtZu(state, h.id, h.ort).days)),
            kosten: summe([...tour.map((f) => f.kosten), ...plan.map((h) => h.anteil!)]),
            allein: { tage: summe([...tour.map((f) => f.allein.tage), ...plan.map((h) => h.allein.tage)]), kosten: summe([...tour.map((f) => f.allein.kosten), ...plan.map((h) => h.allein.kosten)]) },
            unterwegs: tour.length > 0,
          }
        : null,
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
