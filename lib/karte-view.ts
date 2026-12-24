import { cockpitRows } from "@/lib/game/cockpit";
import { monthLabel } from "@/lib/game/config";
import { holdingValue } from "@/lib/game/holdco";
import { luxKosten, sitzOf } from "@/lib/game/luxemburg";
import { LUX_REGELN, nachweisWort, type LuxAnlass, type LuxLeitung } from "@/lib/game/luxemburg-regeln";
import { aufKarte, KARTE, luftlinie, ortVon, wegKm, type Ort } from "@/lib/game/orte";
import { gueteWort, landOf, STANDORT, stadtOf, type AnlassArt, type LandId } from "@/lib/game/standort-regeln";
import { standortBlocker, standortRead } from "@/lib/game/standorte";
import { holdingsOf } from "@/lib/game/tax";
import type { GameState, Metrics } from "@/lib/game/types";
import { hausOf, HAUS_ORT, wohnRead } from "@/lib/game/wohnen";

// Was auf der Europakarte steht: Häuser, Firmen, Standorte, Vorschläge. Lagen in Prozent des Kartenbilds.

interface Lage {
  ort: string;
  x: number;
  y: number;
  /** Weg von dem Haus, in dem du wohnst. */
  km: number;
}
export interface KarteHaus extends Lage {
  id: string;
  name: string;
  wohnt: boolean;
}
export interface KarteFirma extends Lage {
  id: string;
  name: string;
  anteil: number;
  umsatz: number;
  /** Was dein Anteil wert ist. */
  wert: number;
  licht: "green" | "yellow" | "red";
  blocker: string | null;
}
export interface KarteStandort extends Lage {
  id: string;
  firmaId: string;
  firma: string;
  land: string;
  von: { x: number; y: number };
  status: "aufbau" | "offen";
  fort: number;
  monate: number;
  guete: string;
  stufe: "gut" | "mittel" | "schlecht";
  umsatz: number;
  ziel: number;
  bezahlt: number;
  chef: string;
  anlass?: { art: AnlassArt; gigId: string };
  log: { wann: string; text: string }[];
}
/** Eine Holding mit Sitz im Ausland. */
export interface KarteSitz extends Lage {
  id: string;
  name: string;
  /** Ohne Büro vor Ort: nur ein Briefkasten. */
  substanz: boolean;
  leitung: LuxLeitung;
  chef: string;
  monat: number;
  nachweis: string;
  stufe: "gut" | "mittel" | "schlecht";
  punkte: number;
  gespart: number;
  depot: number;
  anlass?: { art: LuxAnlass; gigId: string };
  log: { wann: string; text: string }[];
}
export interface KarteVorschlag {
  id: string;
  firmaId: string;
  firma: { name: string; ort: string; x: number; y: number; metrics: Metrics; city: string };
  laender: LandId[];
  staedte: (Lage & { id: string; land: LandId })[];
  noch: number;
}
export interface KarteView {
  haeuser: KarteHaus[];
  firmen: KarteFirma[];
  standorte: KarteStandort[];
  sitze: KarteSitz[];
  vorschlaege: KarteVorschlag[];
  /** Der Kreis um dein Zuhause, in dem ein Termin keinen Reisetag kostet, als SVG-Punkte (0 bis 1000). */
  region: string;
  regionKm: number;
  team: boolean;
  schwelle: number;
}

/** Ein Kreis auf der Erdkugel um einen Ort, auf die Karte gelegt. */
function kreis(o: Ort, km: number): string {
  const rad = Math.PI / 180;
  const r = km / 6371;
  return Array.from({ length: 48 }, (_, i) => {
    const w = (i / 48) * 2 * Math.PI;
    const lat = Math.asin(Math.sin(o.lat * rad) * Math.cos(r) + Math.cos(o.lat * rad) * Math.sin(r) * Math.cos(w));
    const lon = o.lon * rad + Math.atan2(Math.sin(w) * Math.sin(r) * Math.cos(o.lat * rad), Math.cos(r) - Math.sin(o.lat * rad) * Math.sin(lat));
    const p = aufKarte({ lon: lon / rad, lat: lat / rad });
    return `${(p.x * 10).toFixed(1)},${(p.y * 10).toFixed(1)}`;
  }).join(" ");
}

export const KARTE_VERHAELTNIS = (KARTE.x1 - KARTE.x0) / (KARTE.y1 - KARTE.y0);

export function karteView(state: GameState): KarteView {
  const w = wohnRead(state);
  const zuhause = ortVon(w.lives ? HAUS_ORT[w.lives].name : "Köln");
  const lage = (name: string): Lage => {
    const o = ortVon(name);
    return { ort: name, ...aufKarte(o), km: luftlinie(o, zuhause) < 8 ? 0 : wegKm(o, zuhause) };
  };
  const firmen = state.startups.filter((s) => s.status === "active" && !s.corporate);
  const firma = (id: string) => firmen.find((s) => s.id === id);
  const reihe = new Map(cockpitRows(state).map((r) => [r.id, r]));
  const st = standortRead(state);
  const regionKm = w.lives ? HAUS_ORT[w.lives].region : 60;
  return {
    haeuser: [
      { id: "stadt", name: "Penthouse", ...lage("Köln"), wohnt: !w.lives },
      ...w.owned.map((h) => ({ id: h.id, name: hausOf(h.id)?.name ?? "Haus", ...lage(HAUS_ORT[h.id].name), wohnt: w.lives === h.id })),
    ].map((h, i) => (i === 0 ? { ...h, id: "penthouse" } : h)),
    firmen: firmen.map((s) => ({ id: s.id, name: s.name, ...lage(s.names.city), anteil: s.stake, umsatz: Math.round(s.metrics.revenue), wert: reihe.get(s.id)?.value ?? 0, licht: reihe.get(s.id)?.light ?? "green", blocker: standortBlocker(state, s) })),
    standorte: st.liste.flatMap((x) => {
      const s = firma(x.startupId);
      if (x.status === "zu" || !s) return [];
      const stadt = stadtOf(x.land, x.stadt)!;
      const von = aufKarte(ortVon(s.names.city));
      return [
        {
          id: x.id,
          firmaId: s.id,
          firma: s.name,
          land: landOf(x.land).name,
          ...lage(stadt.name),
          von,
          status: x.status,
          fort: Math.round(x.fort),
          monate: Math.max(1, Math.ceil(((100 - x.fort) / 100) * x.dauer)),
          guete: gueteWort(x.guete),
          stufe: x.guete >= 52 ? ("gut" as const) : x.guete >= STANDORT.wackelt ? ("mittel" as const) : ("schlecht" as const),
          umsatz: Math.round(x.umsatz),
          ziel: x.ziel,
          bezahlt: Math.round(x.bezahlt),
          chef: x.chef.name,
          ...(x.anlass ? { anlass: { art: x.anlass.art, gigId: x.anlass.gigId } } : {}),
          log: x.log
            .slice(-4)
            .reverse()
            .map((l) => ({ wann: monthLabel(l.month), text: l.text })),
        },
      ];
    }),
    sitze: holdingsOf(state)
      .filter((h) => h.lux)
      .map((h) => {
        const s = sitzOf(h);
        return {
          id: h.id,
          name: h.name,
          ...lage("Luxemburg"),
          substanz: s.substance,
          leitung: s.leitung,
          chef: s.chef.name,
          monat: luxKosten(h),
          nachweis: nachweisWort(s.nachweis),
          stufe: s.nachweis >= 60 ? ("gut" as const) : s.nachweis >= LUX_REGELN.haelt ? ("mittel" as const) : ("schlecht" as const),
          punkte: Math.round(s.nachweis),
          gespart: s.gespart,
          depot: Math.round(holdingValue(state, h)),
          ...(s.anlass ? { anlass: { art: s.anlass.art, gigId: s.anlass.gigId } } : {}),
          log: (s.log ?? [])
            .slice(-4)
            .reverse()
            .map((l) => ({ wann: monthLabel(l.month), text: l.text })),
        };
      }),
    vorschlaege: st.vorschlaege.flatMap((v) => {
      const s = firma(v.startupId);
      if (!s) return [];
      return [
        {
          id: v.id,
          firmaId: s.id,
          firma: { name: s.name, ort: s.names.city, city: s.names.city, ...aufKarte(ortVon(s.names.city)), metrics: s.metrics },
          laender: v.laender,
          staedte: v.laender.flatMap((l) => landOf(l).staedte.map((c) => ({ id: c.id, land: l, ...lage(c.name) }))),
          noch: v.bis - state.month + 1,
        },
      ];
    }),
    region: kreis(zuhause, regionKm / 1.22),
    regionKm,
    team: state.team.length > 0,
    schwelle: STANDORT.umsatz,
  };
}
