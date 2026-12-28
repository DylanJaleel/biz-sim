import { jetMitZeichen } from "@/lib/game/marke";
import { daysLeft } from "@/lib/game/engine";
import { halte, istNah } from "@/lib/game/route";
import { routeRead } from "@/lib/game/route-regeln";
import { alleWege, anreise, heimatort, heimwege, LEIH, maschineVon, stadtNach, vonOrt, type TravelOption } from "@/lib/game/travel";
import type { GameState } from "@/lib/game/types";
import { landeanflug, vorOrt, type WeltBild } from "@/lib/welt";

// Du bist unterwegs: Von hier geht es zum nächsten Termin oder nach Hause, jede Strecke mit ihrem Preis.

export interface WeiterWeg {
  id: string;
  name: string;
  mode: TravelOption["mode"];
  kosten: number;
  tage: number;
  /** Davon für ein Fahrzeug, das ohne dich fliegt oder fährt. */
  bringen: number;
  dauer: string;
}
export interface WeiterZiel {
  id: string;
  titel: string;
  wer: string;
  ort: string;
  km: number;
  tage: number;
  /** Was der Kunde zahlt, wenn es ein Auftrag ist. */
  zahlt: number;
  /** Aufträge starten mit dem gewählten Weg, andere Termine auf ihrer eigenen Seite. */
  auftrag: string | null;
  href: string;
  wege: WeiterWeg[];
  sperre: string | null;
}
export interface WeiterView {
  ort: string;
  titel: string;
  womit: string;
  heim: { name: string; km: number; fern: boolean; wege: WeiterWeg[]; /** Diese Jets tragen dein Zeichen. */ zeichen: string[] };
  ziele: WeiterZiel[];
  bild: WeltBild;
}

const alsWeg = (w: TravelOption): WeiterWeg => ({ id: w.id, name: w.name, mode: w.mode, kosten: w.cost, tage: w.days, bringen: w.bringen ?? 0, dauer: w.duration });

/** Der naheliegende Weg zuerst, dazu höchstens zwei andere: der günstigste und der schnellste ohne Reisetag. */
function auswahl(wege: TravelOption[], jetzt: string): WeiterWeg[] {
  const erste = wege.find((w) => w.id === jetzt) ?? wege[0];
  if (!erste) return [];
  const rest = wege.filter((w) => w !== erste).sort((a, b) => a.cost - b.cost);
  const schnell = rest.find((w) => w.days < erste.days || (w.mode !== rest[0]?.mode && w.days === 0));
  return [erste, rest[0], schnell].filter((w, i, a): w is TravelOption => !!w && a.indexOf(w) === i).map(alsWeg);
}

export function weiterView(state: GameState, hoechstens = 5): WeiterView | null {
  const hier = routeRead(state).hier;
  if (!hier) return null;
  const heim = heimatort(state);
  const geplant = new Set(routeRead(state).plan.map((h) => h.id));
  const frei = daysLeft(state);
  const strecke = (ort: string) => vonOrt(state, stadtNach(ort), hier.ort);
  const ziele = halte(state)
    .filter((h) => !istNah(state, h.ort) && (geplant.has(h.id) || h.dringend || h.art === "auftrag" || h.ort === hier.ort))
    .sort((a, b) => Number(geplant.has(b.id)) - Number(geplant.has(a.id)) || Number(b.dringend || b.art === "auftrag") - Number(a.dringend || a.art === "auftrag") || strecke(a.ort).km - strecke(b.ort).km)
    .slice(0, hoechstens)
    .map((h): WeiterZiel => {
      const ziel = stadtNach(h.ort);
      const wege = auswahl(alleWege(state, ziel, h.id).filter((w) => !w.locked), anreise(state, ziel, h.id).id);
      const gig = h.art === "auftrag" ? state.gigs.find((g) => h.id === `gig|${g.id}`) : undefined;
      const tage = h.tage + Math.min(...wege.map((w) => w.tage));
      return {
        id: h.id,
        titel: h.titel,
        wer: h.wer,
        ort: h.ort,
        km: strecke(h.ort).km,
        tage: h.tage,
        zahlt: gig ? gig.fee + (gig.pauschale ?? 0) : 0,
        auftrag: gig?.id ?? null,
        href: h.href,
        wege,
        sperre: tage > frei ? `Braucht ${tage} Tage, frei sind ${Math.max(0, frei)}` : null,
      };
    });
  const weg = heimwege(state);
  const nachHause = strecke(heim);
  const jet = hier.weg === "jetkarte" || maschineVon(hier.weg) === "g700" || hier.weg === "jet";
  return {
    ort: hier.ort,
    titel: hier.titel,
    womit: jet ? LEIH[hier.steuer].name : "",
    heim: { name: heim, km: nachHause.km, fern: nachHause.fern === true, wege: auswahl(weg, weg[0]?.id ?? ""), zeichen: weg.filter((w) => jetMitZeichen(state, w.id)).map((w) => w.id) },
    ziele,
    bild: landeanflug(hier.ort) ?? vorOrt("workshop").ankunft,
  };
}
