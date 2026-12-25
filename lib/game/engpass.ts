import { ENGPAESSE, NACHLASS, type EngpassArt, type EngpassDef } from "./engpass-texte";
import { imHype } from "./hyper";
import { mnaRandom } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { modellVon } from "./modell";
import { applyDelta } from "./sim";
import type { GameState, Startup } from "./types";
import { jung } from "./venture";

// Engpässe: Was schnell wächst, stößt alle paar Monate irgendwo an. Jede Aufgabe verlangt etwas anderes,
// und die Lösung steckt in dem, was dort steht. Wer gut löst, hält das Tempo; wer schlecht löst, verliert es.

export const ENGPASS = {
  /** Ab diesem Wachstum im Monat, oder im Höhenflug. */
  tempo: 0.045,
  umsatz: 40_000,
  /** Monate zwischen zwei Aufgaben derselben Firma. */
  pause: [4, 6] as [number, number],
  /** So viele warten höchstens gleichzeitig auf dich; den Rest löst die Firma allein. */
  offen: 2,
  frist: 1,
  /** So gut löst es die Firma ohne dich, und so gut ein Vorstand. */
  allein: 0.45,
  vorstand: 0.7,
  /** So viele Aufgaben merkt sich das Spiel, damit sie nicht gleich wiederkommen. */
  merkt: 14,
  leute: 10,
} as const;

export interface EngpassStand {
  id: string;
  seit: number;
  bis: number;
}

export type EngpassAction = { type: "engpass"; startupId: string; antwort: number[] };

const def = (id: string): EngpassDef | undefined => ENGPAESSE.find((e) => e.id === id);
const setze = (text: string, s: Pick<Startup, "name">) => text.replaceAll("{firma}", s.name);
const wuerfel = (state: Pick<GameState, "seed">, s: Pick<Startup, "id">, e: EngpassStand) => mnaRandom(state as GameState, `engpass|${s.id}|${e.id}|${e.seit}`);

/** Reihenfolge der Antworten: wechselt von Partie zu Partie. */
function gemischt(r: () => number, n: number): number[] {
  const l = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

const BEDARF: [number, number, number][] = [[6, 3, 1], [7, 2, 1], [6, 2, 2], [5, 4, 1]];
/** Wie viele Leute jedes Feld wirklich braucht. */
function bedarf(r: () => number): number[] {
  const muster = BEDARF[Math.floor(r() * BEDARF.length)]!;
  const platz = gemischt(r, 3);
  return platz.map((p) => muster[p]!);
}
const stufe = (n: number) => (n >= 5 ? 2 : n >= 3 ? 1 : 0);

/** Was bei diesem Nachlass von 100 Euro Listenpreis je 100 Kunden übrig bleibt. */
export const rest = (bleiben: number, nachlass: number, kosten: number) => bleiben * (100 - nachlass - kosten);

/** 0..1: Wie gut die Antwort ist. */
export function guete(state: Pick<GameState, "seed">, s: Pick<Startup, "id">, e: EngpassStand, antwort: number[]): number {
  const d = def(e.id)!;
  const r = wuerfel(state, s, e);
  if (d.art === "verteilen") {
    const soll = bedarf(r);
    const daneben = soll.reduce((n, x, i) => n + Math.abs(x - (antwort[i] ?? 0)), 0);
    return Math.max(0, 1 - daneben / 10);
  }
  const i = antwort[0] ?? 0;
  if (d.art === "zahl") return i === d.falsch ? 1 : 0.15;
  if (d.art === "preis") {
    const werte = d.bleiben.map((b, k) => rest(b, NACHLASS[k]!, d.kosten));
    const best = Math.max(...werte);
    const schlecht = Math.min(...werte);
    return (werte[i]! - schlecht) / Math.max(1, best - schlecht);
  }
  return [1, 0.5, 0][gemischt(r, 3)[i] ?? 2]!;
}

export function gueltig(d: EngpassDef, antwort: number[]): boolean {
  if (d.art === "verteilen") return antwort.length === 3 && antwort.reduce((a, b) => a + b, 0) === ENGPASS.leute;
  const n = d.art === "zahl" ? d.zeilen.length : d.art === "preis" ? NACHLASS.length : 3;
  return antwort.length === 1 && antwort[0]! < n;
}

/** Was richtig gewesen wäre, mit dem Grund. */
function loesung(state: GameState, s: Startup, e: EngpassStand): string {
  const d = def(e.id)!;
  if (d.art === "verteilen") {
    const soll = bedarf(wuerfel(state, s, e));
    return `Gebraucht wurden ${d.felder.map((f, i) => `${soll[i]} ${d.einheit === "Leute" ? "für" : "in"} ${f.name}`).join(", ")}.`;
  }
  if (d.art === "preis") {
    const werte = d.bleiben.map((b, k) => rest(b, NACHLASS[k]!, d.kosten));
    const k = werte.indexOf(Math.max(...werte));
    return `Am meisten bleibt bei ${NACHLASS[k] === 0 ? "vollem Preis" : `${NACHLASS[k]} % Nachlass`}: ${d.bleiben[k]} von 100 Kunden, und an jedem verdient ihr ${100 - NACHLASS[k]! - d.kosten} € von 100 € Listenpreis.`;
  }
  return d.warum;
}

export function playEngpass(ctx: Ctx, s: Startup, antwort: number[]): void {
  const e = s.engpass;
  const d = e && def(e.id);
  if (!e || !d) return ctx.fail("Hier gibt es gerade nichts zu lösen.");
  if (!gueltig(d, antwort)) return ctx.fail(d.art === "verteilen" ? `Verteile genau ${ENGPASS.leute} ${d.einheit}.` : "Diese Antwort gibt es nicht.");
  ctx.spend("ventureRound", `${s.name}: ${d.titel}`, 1);
  folge(ctx, s, guete(ctx.state, s, e, antwort), "du");
}

function folge(ctx: Ctx, s: Startup, g: number, wer: "du" | "vorstand" | "firma", notes?: string[]): void {
  const { state } = ctx;
  const e = s.engpass!;
  const d = def(e.id)!;
  const m = s.metrics;
  const gut = g >= 0.8;
  const mittel = !gut && g >= 0.4;
  const neueLeute = d.art === "verteilen" ? ENGPASS.leute : d.art === "kandidat" ? 1 : 0;
  const kosten = roundTo(Math.min(m.revenue * 0.05, neueLeute * 7_000), 100);
  let next = applyDelta(
    { ...s, engpass: undefined },
    gut
      ? { revenuePct: 0.05, morale: 5, trust: wer === "du" ? 3 : 0, growth: 0.006, opex: kosten, axes: { management: 3, product: 3, market: 2 } }
      : mittel
        ? { morale: -2, opex: kosten }
        : { revenuePct: -0.08, morale: -8, growth: -0.015, opex: kosten, axes: { product: -5, market: -3 } },
  );
  const lauf = imHype(s);
  // Im Höhenflug steht das Tempo selbst auf dem Spiel.
  if (lauf) next = { ...next, push: next.push?.map((p) => (p.id === "hyper" ? { ...p, growth: Math.min(modellVon(s).schub * 1.25, p.growth * (gut ? 1.08 : mittel ? 0.95 : 0.72)) } : p)), ...(gut ? { raum: (next.raum ?? 1) * 1.25 } : {}) };
  next.engpassWar = state.month;
  ctx.replace(next);
  const wie = gut
    ? `Der Knoten ist gelöst: 5 % mehr Umsatz, und das Team zieht mit.${lauf ? " Das Tempo steigt noch einmal." : ""}`
    : mittel
      ? "Es läuft weiter, aber nicht rund. Kein Verlust, kein Sprung."
      : `Das ging daneben: 8 % weniger Umsatz, und die Stimmung leidet.${lauf ? " Die Firma verliert deutlich an Tempo." : ""}`;
  if (wer !== "du") notes?.push(`${s.name}: „${d.titel}“ hat ${wer === "vorstand" ? "der Vorstand" : "die Geschäftsführung"} allein entschieden. ${wie}`);
  ctx.mail({ kind: "founder", from: `${s.name}, Geschäftsführung`, subject: `${s.name}: ${gut ? "Das hat geklappt" : mittel ? "Halb gelöst" : "Das ging schief"}`, body: `${d.titel}\n\n${wie}\n\n${loesung(state, s, e)}${kosten > 0 ? ` Die neuen Leute kosten ${eur(kosten)} im Monat.` : ""}`, startupId: s.id });
}

const schnell = (s: Startup) => s.status === "active" && s.stake > 0 && jung(s) && s.metrics.revenue >= ENGPASS.umsatz && (imHype(s) || s.metrics.growth >= ENGPASS.tempo);

/** Einmal im Monat: Fristen laufen ab, neue Engpässe tauchen auf. */
export function engpassMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const id of state.startups.filter((s) => s.engpass).map((s) => s.id)) {
    const s = state.startups.find((x) => x.id === id)!;
    if (s.status !== "active" || s.stake <= 0) ctx.replace({ ...s, engpass: undefined });
    else if (state.month > s.engpass!.bis) folge(ctx, s, s.vorstand ? ENGPASS.vorstand : ENGPASS.allein, s.vorstand ? "vorstand" : "firma", notes);
  }
  const dran = state.startups
    .filter((s) => {
      if (!schnell(s) || s.engpass || s.hyper?.frage || s.gang) return false;
      const r = mnaRandom(state, `engpass-pause|${s.id}|${s.engpassWar ?? s.joined}`);
      return state.month - (s.engpassWar ?? s.joined) >= ENGPASS.pause[0] + Math.floor(r() * (ENGPASS.pause[1] - ENGPASS.pause[0] + 1));
    })
    // Wo am meisten von dir steckt, zuerst.
    .sort((a, b) => b.stake * b.metrics.revenue - a.stake * a.metrics.revenue);
  let frei = ENGPASS.offen - state.startups.filter((s) => s.engpass).length;
  for (const s of dran) {
    if (frei <= 0) break;
    const war = state.engpaesse ?? [];
    const letzteArt = def(war[0] ?? "")?.art;
    const offen = ENGPAESSE.filter((e) => !war.includes(e.id) && e.art !== letzteArt);
    const r = mnaRandom(state, `engpass-neu|${s.id}|${state.month}`);
    const d = offen[Math.floor(r() * offen.length)]!;
    state.engpaesse = [d.id, ...war].slice(0, ENGPASS.merkt);
    ctx.replace({ ...s, engpass: { id: d.id, seit: state.month, bis: state.month + ENGPASS.frist } });
    frei -= 1;
    ctx.lesson("engpass");
    ctx.mail({ kind: "founder", from: `${s.name}, Geschäftsführung`, subject: `${s.name}: ${d.titel}`, body: `${setze(d.text, s)}\n\nWir brauchen dich dafür einen Tag. Du findest die Aufgabe auf der Seite der Firma unter „Wachstum“. Ohne dich entscheiden ${s.vorstand ? "der Vorstand" : "wir"} allein.`, startupId: s.id, action: "engpass" });
  }
}

export interface EngpassView {
  startupId: string;
  art: EngpassArt;
  titel: string;
  text: string;
  bis: number;
  frage: string;
  /** Beim Höhenflug steht das Tempo auf dem Spiel. */
  einsatz: string;
  verteilen?: { summe: number; einheit: string; felder: { name: string; befund: string }[] };
  wahl?: { titel: string; text: string }[];
  zeilen?: { was: string; vorher: string; heute: string }[];
  sagt?: { wer: string; text: string };
  preis?: { kosten: number; stufen: { nachlass: number; bleiben: number }[] };
}

export function engpassView(state: GameState, s: Startup): EngpassView | null {
  const e = s.engpass;
  const d = e && def(e.id);
  if (!e || !d || s.status !== "active") return null;
  const r = wuerfel(state, s, e);
  const basis = { startupId: s.id, art: d.art, titel: d.titel, text: setze(d.text, s), bis: e.bis, einsatz: imHype(s) ? "Gelöst: 5 % mehr Umsatz und noch mehr Tempo. Falsch: 8 % weniger Umsatz, und ein Viertel des Tempos ist weg." : "Gelöst: 5 % mehr Umsatz. Falsch: 8 % weniger, und das Wachstum lässt nach." };
  switch (d.art) {
    case "verteilen": {
      const soll = bedarf(r);
      return { ...basis, frage: `Verteile ${ENGPASS.leute} ${d.einheit}`, verteilen: { summe: ENGPASS.leute, einheit: d.einheit, felder: d.felder.map((f, i) => ({ name: f.name, befund: f.befund[stufe(soll[i]!)] })) } };
    }
    case "kandidat": {
      const l = gemischt(r, 3);
      return { ...basis, frage: `${d.stelle}: Wen stellt ihr ein?`, wahl: l.map((k) => ({ titel: d.namen[k]!, text: d.leute[k]! })) };
    }
    case "zahl":
      return { ...basis, frage: "Welche Zeile ist es?", zeilen: d.zeilen };
    case "argument": {
      const l = gemischt(r, 3);
      return { ...basis, frage: "Was bietest du an?", sagt: { wer: d.wer, text: d.sagt }, wahl: l.map((k) => ({ titel: "", text: setze(d.argumente[k]!, s) })) };
    }
    case "preis":
      return { ...basis, frage: "Wie viel Nachlass gebt ihr?", preis: { kosten: d.kosten, stufen: NACHLASS.map((n, i) => ({ nachlass: n, bleiben: d.bleiben[i]! })) } };
  }
}
