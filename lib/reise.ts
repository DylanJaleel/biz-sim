import { formatCurrency } from "./format";
import { VORBEI, WELT, type WeltBild } from "./welt";
import { jetsOf, type TravelOption, type VehicleDef } from "./game/travel";

// Wie eine Reise aussieht: welche Bilder in welcher Reihenfolge, womit du
// fährst und was dabei eingeblendet wird. Nur Darstellung, keine Spielregeln.

export type Mittel = TravelOption["mode"];

export interface Ziel {
  name: string;
  /** Wo du ankommst; ohne Bild geht es direkt weiter. */
  bild?: WeltBild;
}

export interface Etappe {
  bild: WeltBild;
  text: string;
  ms: number;
  /** Du hast die Hände frei: Telefon, Laptop, Unterlagen. */
  unterlagen?: boolean;
}

/** Kurz nach Gefühl: ein Clip dauert rund drei Sekunden, ein ruhiges Bild etwas länger. */
const FAHRT_MS = 3200;
const RUHE_MS = 4200;

/**
 * Die Etappen einer Reise, so wenige wie möglich. Wer selbst fährt, sieht den Wagen nicht von innen,
 * sondern steht gleich vor dem Haus (`ziel.bild`). Mit Fahrer, Zug oder Flugzeug sitzt du
 * unterwegs an Telefon und Laptop (`unterlagen`). Auf Fernflügen (`fern`) ist der Platz am Esstisch des G700.
 */
export function etappen(mittel: Mittel, ziel: Ziel, wagen?: string, jet?: string, fern = false): Etappe[] {
  const ankunft: Etappe[] = ziel.bild ? [{ bild: ziel.bild, text: `Ankunft: ${ziel.name}`, ms: 2400 }] : [];
  const mitFahrer: Etappe = { bild: WELT["fahrt-fahrer"], text: "Dein Fahrer fährt, du hast die Hände frei", ms: FAHRT_MS, unterlagen: true };
  const vorbei = wagen ? VORBEI[wagen] : undefined;
  switch (mittel) {
    case "car":
      return [...(vorbei ? [{ bild: vorbei, text: "Du fährst selbst", ms: FAHRT_MS }] : []), ...ankunft];
    case "chauffeur":
      return [mitFahrer, ...ankunft];
    case "jet": {
      const gross = jet === "g700";
      return [
        { bild: gross ? WELT["g700-abheben"] : WELT.abheben, text: "Abheben", ms: FAHRT_MS },
        { bild: gross ? WELT[fern ? "g700-tisch" : "g700-kabine"] : WELT["kabine-jet"], text: fern && gross ? "Über den Wolken. Danach schläfst du an Bord" : "Über den Wolken, in Ruhe", ms: RUHE_MS, unterlagen: true },
        ...ankunft,
      ];
    }
    case "heli":
      return [
        { bild: WELT["heli-abheben"], text: "Abheben", ms: FAHRT_MS },
        { bild: WELT["heli-kabine"], text: "300 Meter über dem Stau", ms: RUHE_MS, unterlagen: true },
        ...ankunft,
      ];
    default:
      return [mittel === "train" ? { bild: WELT.zug, text: "Im Zug, der Laptop auf dem Tisch", ms: RUHE_MS, unterlagen: true } : { bild: WELT.linienflug, text: "Über den Wolken", ms: RUHE_MS, unterlagen: true }, ...ankunft];
  }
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
