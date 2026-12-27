import { eur } from "@/components/game/format";
import { bauRead, ortDef } from "@/lib/game/bau";
import { bauView } from "@/lib/game/bau-view";
import { cockpitRows } from "@/lib/game/cockpit";
import { daysLeft } from "@/lib/game/engine";
import { estateCity, estateRead, propertyValue } from "@/lib/game/estate";
import { luftlinie, ortVon, wegKm } from "@/lib/game/orte";
import { halte, type Halt } from "@/lib/game/route";
import { standortRead } from "@/lib/game/standorte";
import { stadtOf } from "@/lib/game/standort-regeln";
import { holdingsOf } from "@/lib/game/tax";
import type { GameState } from "@/lib/game/types";
import type { Property } from "@/lib/game/wealth-types";
import { hausIn, HAUS_ORT, wohnRead } from "@/lib/game/wohnen";
import { imBild, STAEDTE, stadtOrt, verteile, type Platz } from "./stadt-orte";

// Eine Stadt von oben: was dir dort gehört, was gerade ansteht und was auf dieselbe Reise passt.

export interface StadtPin {
  id: string;
  art: "firma" | "standort" | "immobilie" | "hotel" | "haus" | "bau" | "fertig" | "termin";
  name: string;
  adresse: string;
  x: number;
  y: number;
  /** Liegt außerhalb des Bildes: Die Nadel sitzt am Rand. */
  rand: boolean;
  licht: "green" | "yellow" | "red" | "";
  /** Eine Zeile, was es ist. */
  was: string;
  zahlen: [string, string][];
  wert: number;
  href: string;
  knopf: string;
  /** Was in diesem Monat dort ansteht. */
  termine: StadtTermin[];
}
export interface StadtTermin {
  id: string;
  titel: string;
  wer: string;
  tage: number;
  href: string;
  bringt: string;
  ohne: string | null;
  dringend: boolean;
}
export interface StadtView {
  id: string;
  name: string;
  text: string;
  abend: boolean;
  frei: number;
  /** Straßenkilometer von dort, wo du wohnst; 0 heißt, du wohnst hier. */
  km: number;
  pins: StadtPin[];
  wert: number;
  /** Termine in höchstens 250 km Entfernung, die auf dieselbe Reise passen. */
  nah: { ort: string; km: number; titel: string; href: string }[];
  /** Ein fertiger oder wachsender Bau von dir an der ersten Bauadresse. */
  skyline: "" | "baustelle" | "haus" | "turm";
  andere: { id: string; name: string; zahl: number }[];
}

const termin = (h: Halt): StadtTermin => ({ id: h.id, titel: h.titel, wer: h.wer, tage: h.tage, href: h.href, bringt: h.bringt, ohne: h.ohne, dringend: h.dringend });
const ART = { mfh: "Mehrfamilienhaus", wohnung: "Wohnung", gewerbe: "Gewerbehaus", penthouse: "Penthouse", logistik: "Logistik", buero: "Bürohaus", hotel: "Hotel", center: "Einkaufszentrum", quartier: "Quartier" } as const;

/** Wie viel dir in einer Stadt gehört oder dort ansteht. */
export function stadtZahl(state: GameState, name: string): number {
  const firmen = state.startups.filter((s) => s.status === "active" && !s.corporate && s.names.city === name).length;
  const haeuser = wohnRead(state).owned.filter((h) => HAUS_ORT[h.id].name === name).length + (name === "Köln" ? 1 : 0);
  const immo = estateRead(state).owned.filter((p) => estateCity(p.city).name === name).length;
  const bau = bauRead(state).projekte.filter((p) => ortDef(p.ort).name === name).length;
  const orte = standortRead(state).liste.filter((x) => x.status !== "zu" && stadtOf(x.land, x.stadt)?.name === name).length;
  return firmen + haeuser + immo + bau + orte;
}

/** Dein höchster selbst gebauter Bau in einer Stadt: Er steht dort in der Skyline. */
const eigenerBau = (state: GameState, stadt: string) =>
  estateRead(state)
    .owned.filter((p) => p.gebaut && estateCity(p.city).name === stadt)
    .sort((x, y) => y.gebaut!.etagen - x.gebaut!.etagen)[0];
const bauArt = (p: Property): "haus" | "turm" => (p.gebaut!.etagen > 14 ? "turm" : "haus");

/** Was beim Landeanflug von dir zu sehen ist. */
export function bauIn(state: GameState, stadt: string): "haus" | "turm" | undefined {
  const p = eigenerBau(state, stadt);
  return p && bauArt(p);
}

export function stadtView(state: GameState, id: string): StadtView | null {
  const s = stadtOrt(id);
  if (!s) return null;
  const w = wohnRead(state);
  const zuhause = ortVon(w.lives ? HAUS_ORT[w.lives].name : "Köln");
  const hier = ortVon(s.name);
  const offen = halte(state);
  const da = offen.filter((h) => h.ort === s.name);
  const pins: StadtPin[] = [];
  const setze = (p: Platz, q: Omit<StadtPin, "x" | "y" | "rand" | "adresse" | "termine">, h = 25, termine: StadtTermin[] = []) => pins.push({ ...q, adresse: p.name, ...imBild(s, p, h), termine });

  // Firmen und Auslandsstandorte sitzen immer an derselben Adresse.
  const firmen = state.startups.filter((x) => x.status === "active" && !x.corporate && x.names.city === s.name);
  const orte = standortRead(state).liste.filter((x) => x.status !== "zu" && stadtOf(x.land, x.stadt)?.name === s.name);
  const reihe = new Map(cockpitRows(state).map((r) => [r.id, r]));
  // Ein Termin gehört zu seiner Firma, wenn deren Name im Titel steht.
  const verteilt = new Set<string>();
  const termineVon = (name: string) => {
    const t = da.filter((h) => h.titel.includes(name) && !verteilt.has(h.id));
    for (const h of t) verteilt.add(h.id);
    return t.map(termin);
  };
  const lose = da.filter((h) => ![...firmen.map((f) => f.name)].some((n) => h.titel.includes(n)));
  const buero = verteile([...firmen.map((f) => f.id), ...orte.map((o) => o.id), ...lose.map((h) => h.id)], s.buero);
  for (const f of firmen) {
    const r = reihe.get(f.id);
    setze(
      buero.get(f.id)!,
      {
        id: f.id,
        art: "firma",
        name: f.name,
        licht: r?.light ?? "green",
        was: `Du hältst ${f.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })}\u00a0%`,
        zahlen: [["Umsatz im Monat", eur(f.metrics.revenue)], ["Dein Anteil", r && r.value > 0 ? eur(r.value) : "–"], ["Leute", Math.round(f.metrics.team).toLocaleString("de-DE")]],
        wert: r?.value ?? 0,
        href: `/firma/${f.id}`,
        knopf: "Zur Firma",
      },
      35,
      termineVon(f.name),
    );
  }
  for (const o of orte) {
    const f = state.startups.find((x) => x.id === o.startupId);
    if (!f) continue;
    setze(buero.get(o.id)!, { id: o.id, art: "standort", name: `${f.name} ${s.name}`, licht: o.status === "aufbau" ? "yellow" : "green", was: o.status === "aufbau" ? `Wird aufgebaut, ${Math.round(o.fort)} %` : "Auslandsstandort", zahlen: [["Umsatz im Monat", eur(o.umsatz)], ["Geplant", eur(o.ziel)]], wert: 0, href: `/karte?ort=${o.id}`, knopf: "Auf der Europakarte" }, 30);
  }
  for (const h of lose) {
    if (h.art === "objekt") continue;
    setze(buero.get(h.id)!, { id: h.id, art: "termin", name: h.titel, licht: h.dringend ? "red" : "", was: h.wer, zahlen: [], wert: 0, href: h.href, knopf: "Ansehen" }, 25, [termin(h)]);
  }

  // Immobilien stehen in dem Viertel, das im Kaufvertrag steht.
  const besitz = estateRead(state).owned.filter((p) => estateCity(p.city).name === s.name);
  const hotels = verteile(besitz.filter((p) => p.kind === "hotel").map((p) => p.id), s.hotel);
  const je = new Map<string, number>();
  const viertel = (name: string): Platz => {
    const v = s.viertel.find((q) => q.name === name) ?? s.viertel[0]!;
    const n = je.get(v.name) ?? 0;
    je.set(v.name, n + 1);
    // Mehrere Häuser im selben Viertel stehen ein paar Straßen auseinander.
    return { ...v, name: s.viertel.some((q) => q.name === name) ? name : v.name, lon: v.lon + [0, 0.0032, -0.0032, 0.0016, -0.0016][n % 5]!, lat: v.lat + [0, 0.0012, -0.0012, -0.0022, 0.0022][n % 5]! };
  };
  // Dein höchster eigener Bau steht im Stadtbild am ersten Bauplatz, also gehört auch seine Nadel dorthin.
  const gebaut = eigenerBau(state, s.name);
  for (const p of besitz) {
    const hotel = p.kind === "hotel";
    const wem = p.owner ? (holdingsOf(state).find((h) => h.id === p.owner)?.name ?? "Holding") : "Privat";
    const wert = propertyValue(p, state.month) - (p.loan?.balance ?? 0);
    setze(p === gebaut ? s.bau[0]! : hotel ? hotels.get(p.id)! : viertel(p.district), {
      id: p.id,
      art: p.gebaut ? "fertig" : hotel ? "hotel" : "immobilie",
      name: p.name,
      licht: p.condition <= 2 ? "yellow" : "",
      was: `${ART[p.kind]}, ${wem}`,
      zahlen: [["Wert", eur(propertyValue(p, state.month))], ["Miete im Jahr", eur(p.rent)], ["Kredit", p.loan ? eur(p.loan.balance) : "keiner"]],
      wert,
      href: hotel && p.betrieb ? "/hotels" : "/immobilien",
      knopf: hotel && p.betrieb ? "Zum Hotel" : "Zu den Immobilien",
    });
  }
  for (const h of da.filter((x) => x.art === "objekt")) {
    const o = state.wealth?.estate?.offers.find((x) => h.titel.endsWith(x.name));
    setze(viertel(o?.district ?? ""), { id: h.id, art: "termin", name: o?.name ?? h.titel, licht: "", was: "Steht zum Verkauf", zahlen: o ? [["Preis", eur(o.price)], ["Miete im Jahr", eur(o.rent)]] : [], wert: 0, href: "/immobilien", knopf: "Zum Angebot" }, 25, [termin(h)]);
  }

  const wohnen = [...(s.name === "Köln" ? [{ id: "penthouse", name: "Penthouse", wohnt: !w.lives }] : []), ...w.owned.filter((h) => HAUS_ORT[h.id].name === s.name).map((h) => ({ id: h.id as string, name: hausIn(state, h.id)?.name ?? "Haus", wohnt: w.lives === h.id }))];
  // Das Penthouse steht in der Altstadt, Villen im Grünen.
  const gruen = s.id === "koeln" ? "Lindenthal" : s.id === "hamburg" ? "Ottensen" : "";
  for (const h of wohnen) setze(viertel(h.id === "penthouse" ? "" : gruen), { id: h.id, art: "haus", name: h.name, licht: "", was: h.wohnt ? "Hier wohnst du" : "Dein Haus", zahlen: [], wert: 0, href: h.wohnt ? "/schreibtisch" : "/wohnen", knopf: h.wohnt ? "Nach Hause" : "Umziehen" });

  const projekte = bauView(state, 0).projekte.filter((p) => p.stadt === s.name);
  projekte.forEach((p, i) => setze(s.bau[(gebaut ? i + 1 : i) % s.bau.length]!, { id: p.id, art: "bau", name: p.name, licht: p.offen ? "red" : "", was: p.text, zahlen: [], wert: 0, href: `/bauen/${p.id}`, knopf: p.offen ? "Entscheiden" : "Zur Baustelle" }, 60));

  const nah = offen
    .filter((h) => h.ort !== s.name && h.ort !== zuhause.name)
    .map((h) => ({ ort: h.ort, km: wegKm(ortVon(h.ort), hier), titel: h.titel, href: h.href }))
    .filter((h) => h.km <= 250)
    .sort((a, b) => a.km - b.km)
    .slice(0, 3);
  return {
    id: s.id,
    name: s.name,
    text: s.text,
    abend: daysLeft(state) <= 0,
    frei: daysLeft(state),
    km: luftlinie(hier, zuhause) < 8 ? 0 : wegKm(hier, zuhause),
    pins,
    wert: pins.reduce((n, p) => n + p.wert, 0),
    nah,
    skyline: gebaut ? bauArt(gebaut) : projekte.length > 0 ? "baustelle" : "",
    andere: STAEDTE.filter((x) => x.id !== s.id).map((x) => ({ id: x.id, name: x.name, zahl: stadtZahl(state, x.name) })),
  };
}
