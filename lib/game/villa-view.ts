import { payerChoices } from "./consumption";
import { FESTE, ORTE, RAEUME, STELLEN, STILE, type FestArt, type RaumExtra, type Stelle, type Stil } from "./villa-texte";
import type { GameState } from "./types";
import { bauOrt, bauPlatz, landPreis, rate, VILLA, villaFall, villaKosten, villaMonate, villaRead, villaSperre, villaWert, type VillaBau } from "./villa";
import type { EigenId } from "./wohnen";

// Alles, was die Seite „Selbst bauen“ zeigt: Bauplätze, Entwurf, Baustelle, Rundgang, Einzug.

export type Kasse = ReturnType<typeof payerChoices>;

export interface BauplatzView {
  id: EigenId;
  ort: string;
  text: string;
  bringt: string;
  bild: string;
  sperre: string | null;
  plaetze: { name: string; preis: number; raeume: number; reiz: string; haken: string; kassen: Kasse }[];
}

export interface VillaView {
  haus: EigenId;
  name: string;
  ort: string;
  phase: VillaBau["phase"];
  schritt: number;
  bild: string;
  bildText: string;
  gezahlt: number;
  konto: string;
  kontoStand: number;
  /** Offene Rate, wenn eine ansteht. */
  rate?: number;
  fertigIn?: number;
  max: number;
  log: VillaBau["log"];
  entwurf?: {
    stile: { id: Stil; name: string; von: string; text: string; bringt: string; nachteil: string; bild: string; passt: string }[];
    raeume: { id: RaumExtra; name: string; text: string; kosten: number }[];
  };
  fall?: { titel: string; wer: string; text: string; wahl: { label: string; text: string }[] };
  rundgang?: { rest: number; stellen: { id: Stelle; name: string; x: number; y: number; befund?: { text: string; mangel: boolean } }[]; hinweis: string };
  einzug?: { stil: string; raeume: string[]; feste: { id: FestArt; name: string; text: string; preis: number }[]; bar: number };
  aufgeben: number;
}

export const villaBild = (haus: EigenId, stil: Stil, abend = false) => `/boardroom/villa-${haus}-${stil}${abend ? "-abend" : ""}.webp`;
/** Zahl und Prozentzeichen bleiben in einer Zeile. */
const fest = (t: string) => t.replace(/ %/g, "\u00a0%");
const passt = (v: number) => (v >= 0.05 ? "Passt sehr gut hierher: höherer Wert" : v > 0 ? "Passt gut hierher" : v === 0 ? "Fällt hier nicht auf" : "Fremd in dieser Gegend: etwas weniger Wert");

export function bauplaetze(state: GameState): BauplatzView[] {
  return ORTE.map((o) => ({
    id: o.id,
    ort: o.ort,
    text: o.text,
    bringt: o.bringt,
    bild: villaBild(o.id, (Object.keys(o.passt) as Stil[]).sort((a, b) => o.passt[b] - o.passt[a])[0]!),
    sperre: villaSperre(state, o.id),
    plaetze: o.plaetze.map((p) => ({ name: p.name, preis: landPreis(p), raeume: p.raeume, reiz: p.reiz, haken: p.haken, kassen: payerChoices(state, landPreis(p), "villa") })),
  }));
}

const SCHRITT: Record<VillaBau["phase"], number> = { entwurf: 1, roh: 2, rundgang: 3, innen: 4, schluessel: 5 };

export function villaView(state: GameState): VillaView | null {
  const b = villaRead(state).bau;
  if (!b) return null;
  const p = bauPlatz(b);
  const kasse = payerChoices(state, 0, "villa").find((k) => k.id === b.payer);
  const fertig = b.phase === "schluessel";
  const roh = b.phase === "rundgang" || b.phase === "innen";
  const f = b.fall ? villaFall(b.fall) : undefined;
  return {
    haus: b.haus,
    name: p.name,
    ort: bauOrt(b.haus).ort,
    phase: b.phase,
    schritt: SCHRITT[b.phase],
    bild: fertig ? villaBild(b.haus, b.stil!) : `/boardroom/villa-${b.haus}-${roh ? "rohbau" : "grube"}.webp`,
    bildText: fertig ? "Fertig" : b.phase === "rundgang" ? "Der Rohbau steht" : b.phase === "innen" ? "Der Innenausbau läuft" : "Das Fundament liegt",
    gezahlt: b.land + b.bezahlt,
    konto: kasse?.name ?? "Holding verkauft",
    kontoStand: kasse?.cash ?? 0,
    ...(b.phase === "rundgang" || fertig ? { rate: rate(b) } : {}),
    ...(b.bis !== undefined && (b.phase === "roh" || b.phase === "innen") ? { fertigIn: Math.max(1, b.bis - state.month) } : {}),
    max: p.raeume,
    log: b.log,
    ...(b.phase === "entwurf"
      ? {
          entwurf: {
            stile: STILE.map((s) => ({ id: s.id, name: s.name, von: s.von, text: s.text, bringt: fest(s.bringt), nachteil: fest(s.nachteil), bild: villaBild(b.haus, s.id), passt: passt(bauOrt(b.haus).passt[s.id]) })),
            raeume: RAEUME.map((r) => ({ id: r.id, name: r.name, text: r.text, kosten: r.kosten })),
          },
        }
      : {}),
    ...(f ? { fall: { titel: f.titel, wer: f.wer, text: f.text, wahl: f.wahl.map((w) => ({ label: w.label, text: w.text })) } } : {}),
    ...(b.phase === "rundgang"
      ? {
          rundgang: {
            rest: VILLA.blicke - b.gesehen.length,
            hinweis: STELLEN.find((s) => s.id === b.maengel[0])!.hinweis,
            stellen: STELLEN.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, ...(b.gesehen.includes(s.id) ? { befund: { text: b.maengel.includes(s.id) ? s.mangel : s.gut, mangel: b.maengel.includes(s.id) } } : {}) })),
          },
        }
      : {}),
    ...(fertig ? { einzug: { stil: STILE.find((s) => s.id === b.stil)!.name, raeume: RAEUME.filter((r) => b.raeume!.includes(r.id)).map((r) => r.name), feste: (Object.keys(FESTE) as FestArt[]).map((id) => ({ id, ...FESTE[id] })), bar: state.cash } } : {}),
    aufgeben: Math.round((b.land / (1 + VILLA.erwerb)) * VILLA.aufgeben + b.bezahlt * 0.6),
  };
}

/** Rechnung zum Entwurf, für jede Auswahl im Browser vorab: Preis je Stil ohne Räume und Aufschlag je Raum. */
export function villaRechnung(state: GameState): Record<Stil, { basis: number; raum: Record<RaumExtra, number>; monate: number[]; wert: number }> | null {
  const b = villaRead(state).bau;
  if (!b || b.phase !== "entwurf") return null;
  const aus = {} as Record<Stil, { basis: number; raum: Record<RaumExtra, number>; monate: number[]; wert: number }>;
  for (const s of STILE) {
    const basis = villaKosten(b, s.id, []);
    aus[s.id] = {
      basis,
      raum: Object.fromEntries(RAEUME.map((r) => [r.id, villaKosten(b, s.id, [r.id]) - basis])) as Record<RaumExtra, number>,
      monate: Array.from({ length: RAEUME.length + 1 }, (_, n) => villaMonate(b, s.id, RAEUME.slice(0, n).map((r) => r.id))),
      // Faktor auf Bauplatz und Bau, wenn alles normal läuft.
      wert: villaWert(b, s.id, 10_000_000, VILLA.guete.start) / (b.land / (1 + VILLA.erwerb) + 10_000_000),
    };
  }
  return aus;
}
