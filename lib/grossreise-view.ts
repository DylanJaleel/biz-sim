import { monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import {
  aktuellesTreffen, antworten, bedingungen, bordSperre, firmaSperre, fuelle, grossreiseRead, reiseFirmen, reiseSperre, reiseWegListe, reiseZahler, REISE, schlafWert, verhandelChance, vorfallText, zielDef, zielSperre, bordzeit,
  type Bordzeit,
  eigenesHotel,
} from "./game/grossreise";
import { REISEZIELE, type ReiseZiel } from "./game/grossreise-texte";
import { figurFuer, type Figur } from "./game/fall-regeln";
import { jetMitZeichen } from "./game/marke";
import { mio } from "./game/mna-core";
import { contactRead, personOf } from "./game/network";
import { CITIES, maschineVon, vonZuhause } from "./game/travel";
import type { GameState } from "./game/types";
import { companyValue } from "./game/venture";
import { startBild } from "./reise";
import { mitBegleitung, WELT, type WeltBild } from "./welt";

// Große Reisen als einfache Daten für den Browser. Was die Gegenseite hören will, bleibt auf dem Server, bis du das Dossier gelesen hast.

export interface UnterwegsView {
  km: number;
  ziel: string;
  firma: string;
  grund: string;
  phase: "flug" | "vorfall" | "treffen" | "abschluss";
  start: WeltBild | null;
  /** Landeanflug: einmal, bevor vor Ort etwas passiert. */
  ankunft: { bild: WeltBild; zeit: string } | null;
  bild: WeltBild;
  kraft: number;
  muede: boolean;
  vertrauen: number;
  angebotAb: number;
  zuletzt: { text: string; plus: number } | null;
  schritt: string;
  bord?: { rest: number; wahl: { id: Bordzeit; name: string; text: string; sperre: string | null }[] };
  vorfall?: { titel: string; text: string; wege: { text: string; hinweis: string }[] };
  treffen?: { name: string; rolle: string; figur: Figur; lage: string; sagt: string; tipp: string | null; wege: string[] };
  abschluss?: { angebot: { kopf: string; zeilen: string[] } | null; verhandelt: "besser" | "schlechter" | null; chance: number };
}

export interface PlanView {
  sperre: string | null;
  tage: number;
  hotel: number;
  ziele: { id: ReiseZiel; name: string; grund: string; bringt: string; km: number; stunden: number; bord: number; kennt: string; sperre: string | null; eingeladen: boolean; eigenesHotel: string | null; firmen: { id: string; name: string; wert: string; sperre: string | null }[]; wege: { id: string; name: string; dauer: string; tage: number; kosten: number; schlaf: number; sperre: string | null }[] }[];
  zahler: { id: string; name: string; cash: number }[];
  leute: { id: string; name: string; rolle: string }[];
  einladung: { ziel: ReiseZiel; startupId: string; text: string } | null;
  berichte: { neu: boolean; monat: string; ziel: string; gut: boolean; text: string; zeilen: string[] }[];
}

/** Ortszeit bei der Landung, passend zum Licht im Bild. */
const LANDUNG: Record<ReiseZiel, string> = { newyork: "17:10", dubai: "17:50", tokio: "17:20", singapur: "19:15" };

const KENNT = ["Man hat dich schon einmal gesehen", "Man erinnert sich gern an dich", "Man kennt dich gut", "Du gehörst zum Kreis"];

export function planView(state: GameState): PlanView {
  const z = grossreiseRead(state);
  const e = z.einladung;
  return {
    sperre: reiseSperre(state, netWorth(state)),
    tage: REISE.tage,
    hotel: REISE.hotel,
    ziele: REISEZIELE.map((d) => ({
      id: d.id,
      name: d.name,
      eigenesHotel: eigenesHotel(state, d.id)?.name ?? null,
      grund: d.grund,
      bringt: d.bringt,
      km: vonZuhause(state, CITIES[d.id]!).km,
      stunden: Math.round(vonZuhause(state, CITIES[d.id]!).km / 850),
      bord: bordzeit(CITIES[d.id]!.km),
      kennt: z.war[d.id] === undefined ? "Noch nie dort gewesen" : KENNT[z.freund[d.id] ?? 0]!,
      sperre: zielSperre(state, d.id),
      eingeladen: e?.ziel === d.id,
      firmen: reiseFirmen(state).map((s) => ({ id: s.id, name: s.name, wert: mio(companyValue(s)), sperre: firmaSperre(state, s, d.id) })),
      wege: reiseWegListe(state, d.id).map((w) => ({ id: w.id, name: w.name, dauer: w.duration, tage: w.days, kosten: w.cost, schlaf: w.schlaf, sperre: w.locked ?? null })),
    })),
    zahler: reiseZahler(state),
    leute: state.contacts
      .filter((c) => c.met && c.warmth >= REISE.warm)
      .sort((a, b) => b.warmth - a.warmth)
      .map((c) => ({ id: c.id, name: personOf(state, contactRead(state, c.id)).name, rolle: personOf(state, contactRead(state, c.id)).role })),
    einladung: e ? { ziel: e.ziel, startupId: e.startupId, text: `${zielDef(e.ziel).gastgeber} lädt dich nach ${zielDef(e.ziel).name} ein und zahlt das Hotel. Es geht um ${state.startups.find((s) => s.id === e.startupId)?.name ?? "eine deiner Firmen"}. Die Einladung gilt bis ${monthLabel(e.bis)}.` } : null,
    berichte: z.berichte.map((b) => ({ neu: b.month === state.month, monat: monthLabel(b.month), ziel: zielDef(b.ziel).name, gut: b.gut, text: b.text, zeilen: b.zeilen })),
  };
}

export function unterwegsView(state: GameState): UnterwegsView | null {
  const g = grossreiseRead(state).reise;
  if (!g) return null;
  const s = state.startups.find((x) => x.id === g.startupId);
  const gross = maschineVon(g.weg.id) === "g700";
  const jet = g.weg.mode === "jet";
  const letzt = g.getan.at(-1);
  const leer = !jet ? WELT.linienflug : !gross ? WELT["kabine-jet"] : letzt === "schlafen" ? WELT["g700-suite"] : letzt === "reden" ? WELT["g700-tisch"] : WELT["g700-kabine"];
  const mit = g.mit ? personOf(state, contactRead(state, g.mit)) : undefined;
  const kabine = mitBegleitung(leer, mit && figurFuer(mit.name, mit.female), mit?.name);
  const t = g.phase === "treffen" ? aktuellesTreffen(g) : undefined;
  const drinnen = g.vorfall === "einladung" ? WELT["presse-foyer"] : kabine;
  return {
    ziel: zielDef(g.ziel).name,
    km: g.weg.km,
    firma: s?.name ?? "",
    grund: zielDef(g.ziel).grund,
    phase: g.phase,
    start: g.phase === "flug" && g.getan.length === 0 && jet ? startBild(g.weg.id, jetMitZeichen(state, g.weg.id)) : null,
    // Nebel und Technik passieren in der Luft, die Einladung liegt schon im Hotel.
    ankunft: (g.vorfall === "einladung" ? g.phase === "vorfall" : g.phase === "treffen" && g.i === 0) ? { bild: WELT[`ankunft-${g.ziel}`], zeit: LANDUNG[g.ziel] } : null,
    bild: g.phase === "flug" ? kabine : g.phase === "vorfall" ? drinnen : t ? WELT[t.raum] : WELT.kanzlei,
    kraft: g.kraft,
    muede: g.kraft < REISE.muede,
    vertrauen: g.vertrauen,
    angebotAb: REISE.angebotAb,
    zuletzt: g.log.at(-1) ?? null,
    schritt: g.phase === "flug" ? `Flug nach ${zielDef(g.ziel).name}, ${g.weg.name}` : g.phase === "vorfall" ? "Etwas kommt dazwischen" : t ? `Treffen ${g.i + 1} von ${g.treffen.length}` : "Das letzte Gespräch",
    ...(g.phase === "flug"
      ? {
          bord: {
            rest: g.zeit - g.getan.length,
            wahl: [
              { id: "lesen" as const, name: "Das Dossier lesen", text: "Danach weißt du bei jedem Treffen, worauf die Person achtet. Kraft −8", sperre: bordSperre(g, "lesen") },
              { id: "reden" as const, name: g.mit ? `Mit ${personOf(state, contactRead(state, g.mit)).name} reden` : "Mit jemandem reden", text: "Eine Empfehlung öffnet Türen: Vertrauen +7, eure Beziehung +8, Kraft −4", sperre: bordSperre(g, "reden") },
              { id: "schlafen" as const, name: gross ? "In der Suite schlafen" : "Schlafen", text: `Kraft +${schlafWert(g)}. Wer müde landet, überzeugt schlechter`, sperre: bordSperre(g, "schlafen") },
            ],
          },
        }
      : {}),
    ...(g.phase === "vorfall" ? { vorfall: vorfallText(state, g) } : {}),
    ...(t ? { treffen: { name: t.name, rolle: t.rolle, figur: t.figur, lage: fuelle(t.lage, s), sagt: fuelle(t.sagt, s), tipp: g.dossier ? t.tipp : null, wege: antworten(state, g).map((w) => fuelle(w.text, s)) } } : {}),
    ...(g.phase === "abschluss" ? { abschluss: { angebot: bedingungen(state, g), verhandelt: g.angebot?.verhandelt ?? null, chance: Math.round(verhandelChance(g) * 100) } } : {}),
  };
}
