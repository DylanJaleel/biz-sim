import { kalenderMonat } from "./game/config";
import { bauView } from "@/lib/game/bau-view";
import { cockpitRows } from "@/lib/game/cockpit";
import { daysLeft } from "@/lib/game/engine";
import { monthLabel } from "@/lib/game/config";
import { holdingValue } from "@/lib/game/holdco";
import { luxKosten, sitzOf } from "@/lib/game/luxemburg";
import { LUX_REGELN, nachweisWort, type LuxAnlass, type LuxLeitung } from "@/lib/game/luxemburg-regeln";
import { fernGastgeber, FERN_MONAT, FERN_RUF } from "@/lib/game/gigs";
import { YACHTS } from "@/lib/game/lifestyle";
import { aufKarte, aufWelt, FERN_ORTE, flugweg, KARTE, luftlinie, ortVon, wegKm, type Ort } from "@/lib/game/orte";
import { gueteWort, landOf, STANDORT, stadtOf, type AnlassArt, type LandId } from "@/lib/game/standort-regeln";
import { standortBlocker, standortRead } from "@/lib/game/standorte";
import { holdingsOf } from "@/lib/game/tax";
import { TOERN, toernRead, toernSperre } from "@/lib/game/toern";
import { CITIES, cityOf, gigStats, vehicleOf } from "@/lib/game/travel";
import type { GameState, Metrics } from "@/lib/game/types";
import { halte } from "@/lib/game/route";
import { hausIn, HAUS_ORT, wohnRead } from "@/lib/game/wohnen";
import { STAEDTE } from "./stadt-orte";
import { stadtZahl } from "./stadt-view";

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
/** Eine Stadt auf einem anderen Kontinent. */
export interface KarteFern {
  id: string;
  name: string;
  x: number;
  y: number;
  km: number;
  stunden: number;
  /** Der Flugweg als SVG-Punkte (0 bis 1000). */
  weg: string;
  gastgeber: string;
  warDa: boolean;
  auftrag?: { id: string; titel: string; kunde: string; tage: number; honorar: number; gebucht: boolean };
}
export interface KarteYacht {
  name: string;
  ort: string;
  x: number;
  y: number;
  /** Warum gerade kein Törn geht, oder null. */
  sperre: string | null;
  ziele: { ort: string; x: number; y: number }[];
}
export interface KarteView {
  fern: KarteFern[];
  heim: { ort: string; x: number; y: number };
  /** Dein bestes Flugzeug für die Langstrecke. */
  flugzeug: { name: string; nonstop: boolean } | null;
  /** Was noch fehlt, bis Einladungen von anderen Kontinenten kommen, oder null. */
  fernFehlt: string | null;
  yacht: KarteYacht | null;
  /** Die Tage des Monats sind verplant: Es ist Abend, die Karte wird dunkel. */
  abend: boolean;
  haeuser: KarteHaus[];
  firmen: KarteFirma[];
  standorte: KarteStandort[];
  sitze: KarteSitz[];
  /** Deine Baustellen in Europa. */
  bauten: { id: string; name: string; x: number; y: number; km: number; text: string; offen: boolean }[];
  vorschlaege: KarteVorschlag[];
  /** Städte, die du von oben sehen kannst, und wie viel dir dort gehört. */
  staedte: { id: string; name: string; x: number; y: number; zahl: number; ruf: boolean; wohnt: boolean }[];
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
  const flugzeug = ["g700", "jet", "jetkarte"].filter((id) => state.garage.includes(id)).map((id) => vehicleOf(id)!)[0];
  const yacht = state.lifestyle?.yacht;
  const t = toernRead(state);
  const monat = kalenderMonat(state.month);
  const liegt = t.fahrt && t.fahrt.route !== "mallorca" ? (t.fahrt.route === "monaco" ? "Monaco" : "Porto Cervo") : "Palma";
  const anstehend = halte(state);
  const regionKm = w.lives ? HAUS_ORT[w.lives].region : 60;
  return {
    fern: Object.entries(FERN_ORTE).map(([id, o]) => {
      const g = state.gigs.find((x) => x.month === state.month && x.status !== "expired" && cityOf(x).id === id);
      const km = Math.round(luftlinie(zuhause, o) / 50) * 50;
      return {
        id,
        name: CITIES[id as keyof typeof CITIES].name,
        ...aufWelt(o),
        km,
        stunden: Math.round(km / 890 + (flugzeug?.nonstop ? 0.8 : flugzeug ? 2.3 : 3.5)),
        weg: flugweg(zuhause, o)
          .map((p) => aufWelt(p))
          .map((p) => `${(p.x * 10).toFixed(1)},${(p.y * 10).toFixed(1)}`)
          .join(" "),
        gastgeber: fernGastgeber(id),
        warDa: gigStats(state).cities.includes(id),
        ...(g ? { auftrag: { id: g.id, titel: g.title, kunde: g.client, tage: g.days, honorar: g.fee, gebucht: g.status === "booked" } } : {}),
      };
    }),
    heim: { ort: zuhause.name, ...aufWelt(zuhause) },
    flugzeug: flugzeug ? { name: flugzeug.name, nonstop: !!flugzeug.nonstop } : null,
    fernFehlt: state.month < FERN_MONAT ? `Einladungen von anderen Kontinenten kommen ab deinem dritten Jahr und Ruf ${FERN_RUF}.` : state.reputation < FERN_RUF ? `Einladungen von anderen Kontinenten kommen ab Ruf ${FERN_RUF}. Du stehst bei ${Math.round(state.reputation)}.` : null,
    yacht: yacht
      ? { name: YACHTS[yacht.id].name, ort: (TOERN.saison as readonly number[]).includes(monat) ? liegt : "Palma, Winterlager", ...aufKarte(ortVon(liegt)), sperre: toernSperre(state), ziele: ["Porto Cervo", "Monaco"].filter((o) => o !== liegt).map((o) => ({ ort: o, ...aufKarte(ortVon(o)) })) }
      : null,
    abend: daysLeft(state) <= 0,
    haeuser: [
      { id: "stadt", name: "Penthouse", ...lage("Köln"), wohnt: !w.lives },
      ...w.owned.map((h) => ({ id: h.id, name: hausIn(state, h.id)?.name ?? "Haus", ...lage(HAUS_ORT[h.id].name), wohnt: w.lives === h.id })),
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
    staedte: STAEDTE.map((c) => ({ id: c.id, name: c.name, ...aufKarte(ortVon(c.name)), zahl: stadtZahl(state, c.name), ruf: anstehend.some((h) => h.ort === c.name && h.dringend), wohnt: zuhause.name === c.name })),
    bauten: bauView(state, 0)
      .projekte.filter((p) => p.stadt !== "New York")
      .map((p) => ({ id: p.id, name: p.name, ...lage(p.stadt), text: p.text, offen: p.offen })),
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
