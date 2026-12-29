import { formatCurrency } from "./format";
import { JETFENSTER, WELT, type WeltBild } from "./welt";
import { jetsOf, maschineVon, type Anreiseweg, type TravelOption, type VehicleDef } from "./game/travel";

// Wie eine Reise aussieht: welche Bilder in welcher Reihenfolge, womit du
// fährst und was dabei eingeblendet wird. Nur Darstellung, keine Spielregeln.

export type Mittel = TravelOption["mode"];

export interface Ziel {
  name: string;
  /** Wo du ankommst; ohne Bild geht es direkt weiter. */
  bild?: WeltBild;
  /** Der Blick auf die Stadt beim Landen (siehe landeanflug). */
  landung?: WeltBild;
  /** Der Blick aus der Jettür auf den Wagen, der unten wartet (siehe ausstiegZu). */
  ausstieg?: WeltBild;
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
const LANDUNG_MS = 4500;
const AUSSTIEG_MS = 3000;
/** Auf einer Strecke, die du kennst, vergeht die Zeit schneller. */
const BEKANNT_MS = 5000;

/** So lange bist du unterwegs: rund vier Sekunden im Umkreis, sechs bis Mailand, zwanzig bis Tokio. */
export const unterwegsMs = (km = 0) => Math.min(20_000, Math.round(RUHE_MS + Math.min(km, 1500) * 1.6 + Math.max(0, km - 1500) * 1.7));

/** Der Start dieser Maschine, mit deinem Zeichen am Leitwerk, wenn es deine ist. */
export function startBild(jet?: string, zeichen = false): WeltBild {
  const art = jet !== undefined && maschineVon(jet) === "g700" ? "g700-abheben" : jet === "jet" ? "challenger-abheben" : "abheben";
  return WELT[zeichen ? `${art}-dj` as const : art];
}

/**
 * Die Etappen einer Reise, so wenige wie möglich. Wer selbst fährt, sieht den Wagen nicht von innen,
 * sondern steht gleich vor dem Haus (`ziel.bild`). Mit Fahrer, Zug oder Flugzeug sitzt du
 * unterwegs an Telefon und Laptop (`unterlagen`). Auf Fernflügen (`fern`) ist der Platz am Esstisch des G700.
 */
export function etappen(mittel: Mittel, ziel: Ziel, jet?: string, fern = false, km = 0, bekannt = false, zeichen = false): Etappe[] {
  const ruhe = bekannt ? Math.min(BEKANNT_MS, unterwegsMs(km)) : unterwegsMs(km);
  const ankunft: Etappe[] = ziel.bild ? [{ bild: ziel.bild, text: `Ankunft: ${ziel.name}`, ms: 2400 }] : [];
  const landung: Etappe[] = ziel.landung ? [{ bild: ziel.landung, text: "Landeanflug", ms: LANDUNG_MS }] : [];
  const mitFahrer: Etappe = { bild: WELT["fahrt-fahrer"], text: "Dein Fahrer fährt, du hast die Hände frei", ms: ruhe, unterlagen: true };
  switch (mittel) {
    case "car":
      return ankunft;
    case "chauffeur":
      return [mitFahrer, ...ankunft];
    case "jet": {
      const gross = jet !== undefined && maschineVon(jet) === "g700";
      return [
        { bild: startBild(jet, zeichen), text: "Abheben", ms: FAHRT_MS },
        { bild: gross ? WELT[fern ? "g700-tisch" : "g700-kabine"] : WELT["kabine-jet"], text: fern && gross ? "Über den Wolken. Danach schläfst du an Bord" : "Über den Wolken, in Ruhe", ms: ruhe, unterlagen: true },
        ...landung.map((l) => ({ ...l, bild: { ...l.bild, rahmen: JETFENSTER } })),
        ...(ziel.ausstieg ? [{ bild: ziel.ausstieg, text: "Gelandet, dein Wagen wartet", ms: AUSSTIEG_MS }] : []),
        ...ankunft,
      ];
    }
    case "heli":
      return [
        { bild: WELT["heli-abheben"], text: "Abheben", ms: FAHRT_MS },
        { bild: WELT["heli-kabine"], text: "300 Meter über dem Stau", ms: ruhe, unterlagen: true },
        ...landung,
        ...ankunft,
      ];
    default:
      return [mittel === "train" ? { bild: WELT.zug, text: "Im Zug, der Laptop auf dem Tisch", ms: ruhe, unterlagen: true } : { bild: WELT.linienflug, text: "Über den Wolken", ms: ruhe, unterlagen: true }, ...(mittel === "train" ? [] : landung), ...ankunft];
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
  /** Strecke, Preis und zusätzliche Tage; ohne Angabe ist es um die Ecke. */
  von?: string;
  km?: number;
  kosten?: number;
  tage?: number;
}

/** Aus dem gewählten Weg wird die Fahrt im Bild. In der Gegend kostet sie nichts extra. */
export function fahrtVon(w: Anreiseweg & { nah: boolean }): Anreise {
  return {
    mittel: w.mode,
    name: w.name,
    ...(w.mode === "jet" ? { jet: w.id } : {}),
    ...(w.mode === "car" ? { wagen: w.id } : {}),
    ...(w.nah ? {} : { von: w.von, km: w.km, kosten: w.cost, tage: w.days }),
  };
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
  // Eine Kolonne kostet je Einsatz, der eigene Fahrer steht auf der Gehaltsliste.
  if (mittel === "chauffeur" && !name.startsWith("Kolonne")) return `Fahrer im Monatslohn${betrag && ` · Fahrt${betrag}`}`;
  return `${name} ·${betrag || " ohne Zusatzkosten"}`;
}
