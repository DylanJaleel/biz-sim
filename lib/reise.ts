import { formatCurrency } from "./format";
import { COCKPITS, WELT, type WeltBild } from "./welt";
import { jetsOf, type TravelOption, type VehicleDef } from "./game/travel";

// Wie eine Reise aussieht: welche Bilder in welcher Reihenfolge, womit du
// fährst und was dabei eingeblendet wird. Nur Darstellung, keine Spielregeln.

export type Mittel = TravelOption["mode"];

export interface Ziel {
  name: string;
  /** Wo du ankommst. */
  bild: WeltBild;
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
 * Die Etappen einer Reise. Zum Jet fährst du erst mit dem Wagen (`zubringer`) aufs Vorfeld.
 * Am Steuer siehst du das Cockpit von `wagen` (Fahrzeug-Id), in der Luft den `jet`. Auf Fernflügen (`fern`) isst und schläfst du im G700.
 */
export function etappen(mittel: Mittel, ziel: Ziel, zubringer: "car" | "chauffeur" = "chauffeur", wagen?: string, jet?: string, fern = false): Etappe[] {
  const fahrt = (art: "car" | "chauffeur", wohin: string): Etappe =>
    art === "car"
      ? { bild: COCKPITS[wagen ?? ""] ?? WELT["fahrt-selbst"], text: `Du fährst selbst${wohin}`, ms: FAHRT_MS }
      : { bild: WELT["fahrt-fahrer"], text: `Dein Fahrer fährt${wohin}, du liest dich ein`, ms: FAHRT_MS, unterlagen: true };
  const ankunft: Etappe = { bild: ziel.bild, text: `Ankunft: ${ziel.name}`, ms: BILD_MS };
  if (mittel === "car" || mittel === "chauffeur") return [fahrt(mittel, ""), ankunft];
  if (mittel === "jet" && jet === "g700")
    return [
      fahrt(zubringer, " zum Flughafen"),
      { bild: WELT["g700-vorfeld"], text: "Der Wagen hält direkt am Jet", ms: BILD_MS },
      { bild: WELT["g700-einsteigen"], text: "Einsteigen", ms: BILD_MS },
      { bild: WELT["g700-abheben"], text: "Abheben", ms: FAHRT_MS },
      { bild: WELT["g700-kabine"], text: "Nur du und deine Unterlagen", ms: BILD_MS, unterlagen: true },
      ...(fern
        ? [
            { bild: WELT["g700-tisch"], text: "Abendessen über den Wolken", ms: BILD_MS },
            { bild: WELT["g700-suite"], text: "Du schläfst an Bord und kommst ausgeruht an", ms: BILD_MS },
          ]
        : []),
      ankunft,
    ];
  if (mittel === "jet")
    return [
      fahrt(zubringer, " zum Flughafen"),
      { bild: WELT.vorfeld, text: "Der Wagen hält direkt am Jet", ms: BILD_MS },
      { bild: WELT.einsteigen, text: "Einsteigen", ms: BILD_MS },
      { bild: WELT.abheben, text: "Abheben", ms: FAHRT_MS },
      { bild: WELT["kabine-jet"], text: "Nur du und deine Unterlagen", ms: BILD_MS, unterlagen: true },
      ankunft,
    ];
  return [mittel === "train" ? { bild: WELT.zug, text: "Im Zug, die Unterlagen auf dem Tisch", ms: 4200, unterlagen: true } : { bild: WELT.linienflug, text: "Über den Wolken", ms: 4200, unterlagen: true }, ankunft];
}

export interface Anreise {
  mittel: Mittel;
  name: string;
  /** Beim Jet: wer dich aufs Vorfeld fährt. */
  zubringer?: "car" | "chauffeur";
  /** Der Wagen, den du selbst fährst. */
  wagen?: string;
  /** Dein größter Jet. */
  jet?: string;
}

/** Womit du anreist, wenn niemand fragt: Jet, dann der in der Garage gewählte Wagen, dann Fahrer, eigener Wagen, Zug. */
export function besterWeg(owned: readonly VehicleDef[], wahl?: { car: Pick<VehicleDef, "id" | "name">; driven: boolean } | null): Anreise {
  const jet = jetsOf(owned)[0];
  const eigener = wahl?.car ?? owned.filter((v) => v.kind === "car").sort((a, b) => b.impress - a.impress || b.price - a.price)[0];
  const selbst = wahl ? !wahl.driven : !owned.some((v) => v.kind === "chauffeur") && owned.some((v) => v.kind === "car");
  if (jet) return { mittel: "jet", jet: jet.id, name: jet.name, zubringer: selbst ? "car" : "chauffeur", wagen: selbst ? eigener?.id : undefined };
  if (wahl) return wahl.driven ? { mittel: "chauffeur", name: `Fahrer im ${wahl.car.name}` } : { mittel: "car", name: wahl.car.name, wagen: wahl.car.id };
  const fahrer = owned.find((v) => v.kind === "chauffeur");
  if (fahrer) return { mittel: "chauffeur", name: fahrer.name };
  if (eigener) return { mittel: "car", name: eigener.name, wagen: eigener.id };
  return { mittel: "train", name: "Zug" };
}

/** Die kleine Einblendung: was die Fahrt kostet. Ohne Betrag kostet sie nichts extra. */
export function kostenText(mittel: Mittel, name: string, kosten?: number): string {
  const betrag = kosten ? ` −${formatCurrency(kosten)}` : "";
  if (mittel === "chauffeur") return `Fahrer im Monatslohn${betrag && ` · Fahrt${betrag}`}`;
  return `${name}${betrag || " · ohne Zusatzkosten"}`;
}
