import { formatCurrency } from "./format";
import { modelliert, WELT, type WeltBild } from "./welt";
import type { TravelOption, VehicleDef } from "./game/travel";

// Wie eine Reise aussieht: welche Bilder in welcher Reihenfolge, womit du
// fährst und was dabei eingeblendet wird. Nur Darstellung, keine Spielregeln.

export type Mittel = TravelOption["mode"];

export interface Ziel {
  name: string;
  /** Bild der Ankunft; ohne Angabe „ankunft-stadt“. */
  bild?: WeltBild;
}

export interface Etappe {
  bild: WeltBild;
  text: string;
  ms: number;
  /** Die Unterlagen zum Termin liegen daneben. */
  unterlagen?: boolean;
}

/** Kurz nach Gefühl: ein Clip dauert rund drei Sekunden, ein Zwischenbild weniger. */
const FAHRT_MS = 3200;
const BILD_MS = 2400;

/**
 * Die Etappen einer Reise. Wer die Strecke mit diesem Verkehrsmittel schon
 * kennt, sieht nur noch zwei Szenen: die typische und die Ankunft.
 * Gezeigt wird nur, was modelliert ist (public/welt); ohne Szene geht es direkt ans Ziel.
 * `kabine`: Innenbild bei Zug und Flug (je nach Klasse).
 */
export function etappen(mittel: Mittel, ziel: Ziel, kennt = false, kabine?: string): Etappe[] {
  const ankunft: Etappe = { bild: ziel.bild ?? WELT["ankunft-stadt"], text: `Ankunft: ${ziel.name}`, ms: BILD_MS };
  const innen = (alt: string, fallback: string): WeltBild => ({ img: `/boardroom/${kabine ?? fallback}.webp`, alt });
  // [Etappe, typisch für dieses Verkehrsmittel]
  const weg: [Etappe, boolean?][] =
    mittel === "jet"
      ? [
          [{ bild: WELT.vorfeld, text: "Der Wagen fährt aufs Vorfeld", ms: BILD_MS }],
          [{ bild: WELT.einsteigen, text: "Einsteigen", ms: BILD_MS }],
          [{ bild: WELT.abheben, text: "Abheben", ms: FAHRT_MS }, true],
          [{ bild: WELT["kabine-jet"], text: "Nur du und deine Unterlagen", ms: BILD_MS, unterlagen: true }],
        ]
      : mittel === "chauffeur"
        ? [[{ bild: WELT["fahrt-fahrer"], text: "Dein Fahrer fährt, du liest dich ein", ms: FAHRT_MS, unterlagen: true }, true]]
        : mittel === "car"
          ? [
              [{ bild: WELT.garage, text: "Tiefgarage", ms: BILD_MS }],
              [{ bild: WELT["fahrt-selbst"], text: "Du fährst selbst", ms: FAHRT_MS }, true],
            ]
          : mittel === "flight"
            ? [
                [{ bild: { img: "/boardroom/reise-lounge.webp", alt: "Am Gate" }, text: "Am Gate in Köln/Bonn", ms: BILD_MS }],
                [{ bild: innen("In der Kabine", "kabine-business"), text: "Über den Wolken", ms: BILD_MS, unterlagen: true }, true],
              ]
            : [
                [{ bild: { img: "/boardroom/zug-ice.webp", alt: "Der ICE am Bahnsteig" }, text: "Köln Hbf", ms: BILD_MS }],
                [{ bild: innen("Am Platz im Zug", "kabine-zug2"), text: "Unterwegs gehst du die Unterlagen durch", ms: BILD_MS, unterlagen: true }, true],
              ];
  const vor = kennt ? weg.filter(([, typisch]) => typisch) : weg;
  return [...vor.map(([e]) => e), ankunft].filter((e) => modelliert(e.bild));
}

/** Womit du anreist, wenn niemand fragt: Jet, dann der in der Garage gewählte Wagen, dann Fahrer, eigener Wagen, Zug. */
export function besterWeg(owned: readonly Pick<VehicleDef, "id" | "kind" | "name" | "impress" | "price">[], wahl?: { car: Pick<VehicleDef, "name">; driven: boolean } | null): { mittel: Mittel; name: string } {
  const jet = owned.find((v) => v.id === "jet") ?? owned.find((v) => v.kind === "jet");
  if (jet) return { mittel: "jet", name: jet.name };
  if (wahl) return wahl.driven ? { mittel: "chauffeur", name: `Fahrer im ${wahl.car.name}` } : { mittel: "car", name: wahl.car.name };
  const fahrer = owned.find((v) => v.kind === "chauffeur");
  if (fahrer) return { mittel: "chauffeur", name: fahrer.name };
  const wagen = owned.filter((v) => v.kind === "car").sort((a, b) => b.impress - a.impress || b.price - a.price)[0];
  if (wagen) return { mittel: "car", name: wagen.name };
  return { mittel: "train", name: "Zug" };
}

/** Die kleine Einblendung: was die Fahrt kostet. Ohne Betrag kostet sie nichts extra. */
export function kostenText(mittel: Mittel, name: string, kosten?: number): string {
  const betrag = kosten ? ` −${formatCurrency(kosten)}` : "";
  if (mittel === "chauffeur") return `Fahrer im Monatslohn${betrag && ` · Fahrt${betrag}`}`;
  return `${name}${betrag || " · ohne Zusatzkosten"}`;
}
