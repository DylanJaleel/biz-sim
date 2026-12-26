import { hatRaum } from "./wohnen";
import { kundenSatz } from "./kunden";
import { assistenzDef, assistenzName, STUFEN } from "./assistenz";
import { monthName } from "./config";
import { fahrtZu, reiseHin } from "./fahrt";
import { reisekosten } from "./fluss";
import { monthDays } from "./office";
import { monthlyEbitda } from "./ebitda";
import { gastSperre, playHome, type MenuId, type StaffId } from "./home-life";
import { eur, type Ctx } from "./mna-core";
import { assistenzThema, AUSBAU, firmenThemen, personThema, presseThema, type Vorlage } from "./runde-themen";
import { reach } from "./lbo";
import { applyDelta, stepMonth } from "./sim";
import { schlageVor } from "./standorte";
import type { LandId } from "./standort-regeln";
import { besetze, currentMandates, fitNow, inStelle, istFrau, learn, loadOf, OP, opTypeOf, profileOf, rolleVon, trustOf, type Stelle } from "./team";
import type { Delta, GameState, Startup, TeamMember } from "./types";

// Die Quartalsrunde: Einmal im Quartal sitzen alle am Tisch, die für dich arbeiten.
// Jeder zeigt seine Firmen mit den Zahlen aus den Büchern und bringt genau eine Sache
// mit. Du fragst nach, entscheidest und setzt ein Ziel. Jede Antwort ändert Geld, Ziel
// oder Vertrauen, und in der nächsten Runde steht am Anfang, was daraus geworden ist.
// Alles, was jemand sagt, wird beim Einberufen aus dem Spielstand gebaut und festgehalten.

export type Kennzahl = "umsatz" | "ergebnis" | "kunde" | "kasse" | "stimmung";
export const KENNZAHL: Record<Kennzahl, string> = { umsatz: "Umsatz im Quartal", ergebnis: "EBITDA im Quartal", kunde: "Anteil des größten Kunden", kasse: "Geld in der Kasse", stimmung: "Stimmung im Team" };

/** Was eine Antwort auslöst, über Zahlen der Firma hinaus. */
export type Besonderes =
  | { art: "bindung"; monate: number }
  | { art: "ausland"; laender: [LandId, LandId] }
  | { art: "abgeben"; startupId: string }
  | { art: "entlasten" }
  | { art: "gehalt"; faktor: number }
  | { art: "anteil"; running: number; carry: number }
  | { art: "gehen" }
  | { art: "leitung"; faktor: number; stelle?: Stelle; wer?: string }
  | { art: "reisen" }
  | { art: "essen"; gast: string; menu: MenuId }
  | { art: "kuendigen"; zeile: string }
  | { art: "stufe"; stufe: 1 | 2; gehalt: number }
  | { art: "ruhe" }
  | { art: "linie"; linie: "kolumne" | "werbung"; stand: number };

export interface Wahl {
  id: string;
  text: string;
  /** Was es kostet, steht vor der Entscheidung da. */
  preis: string;
  sofort: string;
  dann: string;
  /** Was die Person sich merkt. */
  merkt: string;
  vertrauen: number;
  /** Wirkt sofort auf die Firma. */
  jetzt?: Delta;
  /** Wirkt nach so vielen Monaten; der Text steht dann im Monatsbericht. */
  spaeter?: { monate: number; delta: Delta; text: string };
  /** Trifft dich selbst. */
  geld?: number;
  ruf?: number;
  /** Haltung der Presse dir gegenüber. */
  presse?: number;
  tag?: number;
  extra?: Besonderes;
  /** Kommt als Post zurück. */
  post?: { monate: number; von: string; betreff: string; text: string; geld?: number; ruf?: number };
  sperre?: string;
  /** Vorsichtig, machbar, ehrgeizig: was nach dieser Wahl im nächsten Quartal möglich ist. */
  ziele?: [number, number, number];
}

export interface Vortrag {
  /** Id aus dem Team, „presse“ oder „assistenz“. */
  wer: string;
  name: string;
  rolle: string;
  female: boolean;
  thema: string;
  startupId?: string;
  firma?: string;
  titel: string;
  /** Was aus dem letzten Quartal wurde. */
  rueckblick?: { text: string; gut: boolean };
  sagt: string;
  fragen: { frage: string; antwort: string }[];
  gefragt: number[];
  /** Was die Person weglässt, wenn sie dir nicht traut. Kommt nur auf Nachfrage heraus. */
  verschwiegen?: string;
  kennzahl?: Kennzahl;
  wahl: Wahl[];
  antwort?: { id: string; ziel?: 0 | 1 | 2 };
}

export interface Ziel {
  startupId: string;
  wer: string;
  kennzahl: Kennzahl;
  soll: number;
  stufe: 0 | 1 | 2;
  gesetzt: number;
  /** Was damals beschlossen wurde. */
  beschluss: string;
}

export interface RundeState {
  nr: number;
  offen?: { month: number; vortraege: Vortrag[]; notizen: string[]; begonnen: boolean };
  /** Wann zuletzt eine stattfand oder ausfiel. */
  letzte?: number;
  ziele: Ziel[];
  /** Zugesagte Entlastung, wird in der nächsten Runde geprüft. */
  versprochen: { wer: string; last: number; month: number }[];
  log: { key: string; month: number }[];
  /** Presse baut aufeinander auf: wie weit Kolumne und Werbung sind. */
  linien: { kolumne: number; werbung: number };
}

export type RundeAction =
  | { type: "runde"; move: "einberufen" }
  | { type: "runde"; move: "beginnen"; /** Wohnst du weit weg: selbst nach Köln reisen oder das Team kommen lassen. */ wie?: "hin" | "her" }
  | { type: "runde"; move: "leiten" }
  | { type: "runde"; move: "fragen"; wer: string; frage: number }
  | { type: "runde"; move: "antworten"; wer: string; wahl: string; ziel?: 0 | 1 | 2 }
  | { type: "runde"; move: "ende" };

export const RUNDE = { ort: "Köln", flug: 480, besuch: 2, pause: 2, tage: 1, versaeumt: -4, ehrgeiz: [{ treffer: 2, daneben: -4 }, { treffer: 6, daneben: -3 }, { treffer: 10, daneben: -6 }] } as const;

export const rundeRead = (state: Pick<GameState, "runde">): RundeState => state.runde ?? { nr: 0, ziele: [], versprochen: [], log: [], linien: { kolumne: 0, werbung: 0 } };
const rundeOf = (state: GameState): RundeState => (state.runde ??= rundeRead(state));

// ---------------------------------------------------------------------------
// Zahlen: dieselben, die im Portfolio stehen
// ---------------------------------------------------------------------------

export interface Quartal {
  /** „Jan–Mär“ */
  label: string;
  umsatz: number;
  /** Fehlt, solange nicht alle drei Monate erfasst sind. */
  ergebnis?: number;
  kasse: number;
}

const kurz = (month: number) => monthName(month).slice(0, 3);

/** Je drei abgeschlossene Monate, die neuesten zuletzt. */
export function quartale(s: Startup, hoechstens = 8): Quartal[] {
  const h = s.history;
  const out: Quartal[] = [];
  for (let i = h.length; i >= 3 && out.length < hoechstens; i -= 3) {
    const drei = h.slice(i - 3, i);
    const da = drei.every((p) => p.profit !== undefined);
    out.unshift({
      // Der Eintrag trägt den Monat nach dem Abschluss.
      label: `${kurz(drei[0]!.month - 1)}–${kurz(drei[2]!.month - 1)}`,
      umsatz: drei.reduce((n, p) => n + p.revenue, 0),
      ...(da ? { ergebnis: drei.reduce((n, p) => n + p.profit!, 0) } : {}),
      kasse: drei[2]!.cash,
    });
  }
  return out;
}

export function istWert(s: Startup, k: Kennzahl): number | null {
  const q = quartale(s, 1)[0];
  switch (k) {
    case "umsatz":
      return q?.umsatz ?? null;
    case "ergebnis":
      return q?.ergebnis ?? null;
    case "kasse":
      return s.metrics.cash;
    case "kunde":
      return s.metrics.topCustomer;
    case "stimmung":
      return s.metrics.morale;
  }
}

export function zeigeWert(k: Kennzahl, v: number): string {
  if (k === "kunde") return `${Math.round(v * 100)} %`;
  if (k === "stimmung") return `${Math.round(v)} von 100`;
  const b = Math.abs(v);
  return (v < 0 ? "−" : "") + (b >= 999_500_000 ? `${(b / 1_000_000_000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Mrd. €` : b >= 1_000_000 ? `${(b / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Mio. €` : eur(Math.round(b / 1000) * 1000));
}

/** Was in drei Monaten zu erwarten ist, wenn nichts Unerwartetes passiert: so rechnet auch der CFO. */
export function vorschau(s: Startup, w: Pick<Wahl, "jetzt" | "spaeter">, k: Kennzahl): number {
  let x: Startup = { ...s, status: "active" };
  if (w.jetzt) x = applyDelta(x, w.jetzt);
  let umsatz = 0;
  let ergebnis = 0;
  for (let i = 1; i <= 3; i++) {
    if (w.spaeter?.monate === i) x = applyDelta(x, w.spaeter.delta);
    x = stepMonth(x).startup;
    umsatz += x.metrics.revenue;
    ergebnis += monthlyEbitda(x.metrics);
  }
  return { umsatz, ergebnis, kasse: x.metrics.cash, kunde: x.metrics.topCustomer, stimmung: x.metrics.morale }[k];
}

function rund(k: Kennzahl, v: number): number {
  if (k === "kunde") return Math.round(v * 100) / 100;
  if (k === "stimmung") return Math.round(v);
  const schritt = Math.abs(v) >= 1_000_000 ? 10_000 : Math.abs(v) >= 100_000 ? 1_000 : 500;
  return Math.round(v / schritt) * schritt;
}

/** Drei Ziele rund um das, was zu erwarten ist. */
function ziele(s: Startup, w: Wahl, k: Kennzahl): [number, number, number] {
  const v = vorschau(s, w, k);
  if (k === "kunde") return [rund(k, v + 0.02), rund(k, v + 0.005), rund(k, Math.max(0.05, v - 0.02))];
  if (k === "stimmung") return [rund(k, v - 3), rund(k, v), rund(k, Math.min(98, v + 4))];
  const spanne = k === "umsatz" ? [0.04, 0.005, 0.05] : [0.12, 0.02, 0.12];
  const basis = k === "umsatz" ? v : Math.max(Math.abs(v), s.metrics.revenue * 0.1);
  return [rund(k, v - basis * spanne[0]!), rund(k, v - basis * spanne[1]!), rund(k, v + basis * spanne[2]!)];
}

export const erreicht = (k: Kennzahl, ist: number, soll: number) => (k === "kunde" ? ist <= soll + 0.0001 : ist >= soll - 0.5);

/** Woran es lag: der Monat, der am stärksten herausfällt. */
function woran(s: Startup): string {
  const h = s.history.slice(-4);
  let tief = { fall: 0, month: 0 };
  for (let i = 1; i < h.length; i++) {
    const d = (h[i]!.revenue - h[i - 1]!.revenue) / Math.max(1, h[i - 1]!.revenue);
    if (d < tief.fall) tief = { fall: d, month: h[i]!.month - 1 };
  }
  if (tief.fall < -0.05) return `Im ${monthName(tief.month)} brach der Umsatz um ${Math.round(-tief.fall * 100)} % ein.`;
  if (s.metrics.growth < 0) return "Der Umsatz ist Monat für Monat ein Stück gefallen.";
  return "Es ging in die richtige Richtung, nur langsamer als gedacht.";
}

// ---------------------------------------------------------------------------
// Einberufen
// ---------------------------------------------------------------------------

const frisch = (state: GameState, key: string, pause: number) => !rundeRead(state).log.some((l) => l.key === key && state.month - l.month < pause);

/** Wer etwas vorzutragen hat. */
export function teilnehmer(state: GameState): number {
  return (state.team ?? []).filter((m) => currentMandates(m).length > 0).length + (state.press?.chief ? 1 : 0) + (state.assistenz ? 1 : 0);
}

/** Warum gerade keine Runde einberufen werden kann. */
export function rundeSperre(state: GameState): string | null {
  const r = rundeRead(state);
  if (r.offen) return "Die Runde steht schon im Kalender.";
  if (teilnehmer(state) === 0) return "Es arbeitet noch niemand für dich, der berichten könnte.";
  if (r.letzte !== undefined && state.month - r.letzte < RUNDE.pause) return "Die letzte Runde ist gerade erst vorbei.";
  return null;
}

const firmenVon = (state: GameState, m: TeamMember) => currentMandates(m).flatMap((x) => state.startups.filter((s) => s.id === x.id && s.status === "active"));

/** Der Wunsch einer Person kommt nur auf den Tisch, wenn sie an der Reihe ist (`wunsch`). `schon`: Themen, die heute schon jemand bringt. */
function vortragVon(state: GameState, m: TeamMember, wunsch: Vorlage | null, schon: Set<string>): Vortrag {
  const r = rundeOf(state);
  const firmen = firmenVon(state, m);
  const alle = firmen
    .filter((s) => !s.corporate)
    .flatMap((s) => firmenThemen(state, s, m).filter((t) => frisch(state, `${t.id}|${s.id}`, t.pause)).map((t) => ({ s, t, punkte: t.gewicht * (1 + Math.log10(1 + s.metrics.revenue / 50_000) / 4) })))
    .sort((a, b) => b.punkte - a.punkte);
  const persoenlich = wunsch;
  // Dasselbe Thema nicht zweimal am selben Tag, außer es drängt.
  const erste = alle.find((x) => x.t.gewicht >= 60 || !schon.has(x.t.id)) ?? alle[0];
  const s = persoenlich ? undefined : erste?.s;
  const t: Vorlage = persoenlich ?? erste?.t ?? ruhig(m);
  const zweite = alle.find((x) => x.s !== s && x.t.gewicht >= 40);
  const z = r.ziele.find((x) => x.wer === m.id);
  const zf = z && state.startups.find((x) => x.id === z.startupId);
  let rueckblick: Vortrag["rueckblick"];
  if (z && zf && zf.status === "active") {
    const ist = istWert(zf, z.kennzahl);
    if (ist !== null) {
      const gut = erreicht(z.kennzahl, ist, z.soll);
      const e = RUNDE.ehrgeiz[z.stufe];
      m.trust = klemm(trustOf(m) + (gut ? e.treffer : e.daneben));
      learn(m, opTypeOf(zf), gut ? 2 : 0.5);
      rueckblick = {
        gut,
        text: `${zf.name}, beschlossen war „${z.beschluss}“. Ziel ${KENNZAHL[z.kennzahl]}: ${z.kennzahl === "kunde" ? "höchstens " : ""}${zeigeWert(z.kennzahl, z.soll)}. Heute: ${zeigeWert(z.kennzahl, ist)}. ${gut ? "Erreicht." : `Verfehlt. ${woran(zf)}`}`,
      };
    }
  }
  const v = r.versprochen.find((x) => x.wer === m.id);
  if (v) {
    const jetzt = loadOf(state, m);
    const gehalten = jetzt < v.last;
    m.trust = klemm(trustOf(m) + (gehalten ? 5 : -12));
    if (!rueckblick) rueckblick = { gut: gehalten, text: gehalten ? "Du hattest Entlastung zugesagt, und sie kam. Das merkt man." : `Du hattest Entlastung zugesagt. Es sind immer noch ${jetzt} Firmen.` };
  }
  const p = profileOf(m);
  return {
    wer: m.id,
    name: m.name,
    rolle: `${rolleVon(m)}, ${firmen.length === 1 ? "eine Firma" : `${firmen.length} Firmen`}`,
    female: istFrau(p),
    ...fertig(t, s, state),
    ...(rueckblick ? { rueckblick } : {}),
    // Wer dir nicht traut, erzählt nur die halbe Wahrheit.
    ...(zweite && trustOf(m) < 45 ? { verschwiegen: `${zweite.s.name}: ${zweite.t.kurz}` } : {}),
  };
}

function ruhig(m: TeamMember): Vorlage {
  return {
    id: "aufsicht",
    pause: 0,
    gewicht: 0,
    titel: "Nichts, was dich braucht",
    kurz: "läuft",
    sagt: "„Der Aufsichtsrat tagt, die Zahlen kommen pünktlich. Heute habe ich nichts, wofür ich dich brauche.“",
    fragen: [],
    wahl: [{ id: "gut", text: "Gut, weiter so", preis: "Kostet nichts", sofort: "Ihr geht zum nächsten Punkt über.", dann: "In drei Monaten hörst du wieder von den Firmen.", merkt: `${m.name} nimmt mit, dass du nicht mehr willst, als nötig ist.`, vertrauen: 1 }],
  };
}

function fertig(t: Vorlage, s?: Startup, state?: GameState): Omit<Vortrag, "wer" | "name" | "rolle" | "female"> {
  const k = s && t.kennzahl;
  return {
    thema: t.id,
    ...(s ? { startupId: s.id, firma: s.name } : {}),
    titel: t.titel,
    sagt: t.sagt,
    fragen: s && state && s.metrics.revenue > 0 && !s.corporate ? [...t.fragen, { frage: "Was sagen die Kunden?", antwort: kundenSatz(state, s) }] : t.fragen,
    gefragt: [],
    ...(k ? { kennzahl: k } : {}),
    wahl: t.wahl.map((w) => ({
      ...w,
      ...(s && w.jetzt?.cash && w.jetzt.cash < 0 && s.metrics.cash + w.jetzt.cash < 0 ? { sperre: `In der Kasse von ${s.name} liegen nur ${eur(Math.max(0, s.metrics.cash))}.` } : {}),
      ...(k ? { ziele: ziele(s, w, k) } : {}),
    })),
  };
}

function berufeEin(ctx: Ctx): void {
  const { state } = ctx;
  const r = rundeOf(state);
  const leute = (state.team ?? []).filter((m) => currentMandates(m).length > 0);
  // Für sich selbst fragt höchstens eine Person: die mit dem dringendsten Anliegen, bei Gleichstand wer am längsten nichts wollte.
  const zuletzt = (m: TeamMember) => Math.max(-1, ...r.log.filter((l) => l.key.endsWith(`|${m.id}`)).map((l) => l.month));
  const wunsch = leute
    .flatMap((m) => {
      const t = personThema(state, m, frisch);
      return t ? [{ m, t }] : [];
    })
    .sort((a, b) => b.t.gewicht - a.t.gewicht || zuletzt(a.m) - zuletzt(b.m) || trustOf(b.m) - trustOf(a.m))[0];
  const schon = new Set<string>();
  const vortraege = leute.map((m) => {
    const v = vortragVon(state, m, wunsch?.m === m ? wunsch.t : null, schon);
    schon.add(v.thema);
    return v;
  });
  if (wunsch?.t.auch) r.log.push({ key: wunsch.t.auch, month: state.month });
  // Die Ziele sind jetzt abgerechnet; neue setzt du in dieser Runde.
  r.ziele = [];
  r.versprochen = [];
  const notizen = ausDemBereich(ctx, vortraege);
  if (state.press?.chief) {
    const t = presseThema(state, r, frisch);
    if (t) vortraege.push({ wer: "presse", name: state.press.chief.name, rolle: "Pressestelle", female: true, ...fertig(t) });
  }
  if (state.assistenz) {
    const t = assistenzThema(state, frisch);
    if (t?.auch) r.log.push({ key: t.auch, month: state.month });
    if (t) vortraege.push({ wer: "assistenz", name: assistenzName(state), rolle: STUFEN[state.assistenz.stufe], female: assistenzDef(state.assistenz.id)!.female, ...fertig(t) });
  }
  if (state.press?.chief && !vortraege.some((v) => v.wer === "presse")) notizen.push(`${state.press.chief.name}: „Nichts Neues, und das ist eine gute Nachricht.“`);
  if (state.assistenz && !vortraege.some((v) => v.wer === "assistenz")) notizen.push(`${assistenzName(state)}: „Kalender und Gehälter sind in Ordnung.“`);
  r.nr += 1;
  r.offen = { month: state.month, vortraege, notizen, begonnen: false };
  for (const v of vortraege) r.log.push({ key: schluessel(v), month: state.month });
  if (r.log.length > 240) r.log.splice(0, r.log.length - 240);
}

const ohneNot = (thema: string) => thema === "ruhig" || AUSBAU.some((a) => a.id === thema);

/** Was in einem Bereich ohne Not anliegt, entscheidet dessen Leitung selbst. Du liest es in den Notizen. */
function ausDemBereich(ctx: Ctx, vortraege: Vortrag[]): string[] {
  const { state } = ctx;
  const notizen: string[] = [];
  for (const v of [...vortraege]) {
    if (vortraege.length <= 1) break;
    const s = state.startups.find((x) => x.id === v.startupId);
    const kopf = s && ohneNot(v.thema) ? inStelle(state.team, opTypeOf(s)) : undefined;
    if (!kopf || kopf.id === v.wer || v.verschwiegen || v.rueckblick?.gut === false) continue;
    const w = v.wahl.find((x) => !x.sperre && !x.geld && !x.tag && !x.extra && (v.thema !== "ruhig" || x.id === "weiter"));
    if (!w) continue;
    antworte(ctx, v, w, w.ziele ? 1 : undefined);
    vortraege.splice(vortraege.indexOf(v), 1);
    notizen.push(`${kopf.name}: „${v.firma}, ${v.name}: ${v.titel}. Ich habe entschieden: ${w.text}.“`);
  }
  return notizen;
}

const WUNSCH = ["leitung", "abwerbung", "last"];

/** Runden aus der Zeit, als alle gleichzeitig dasselbe wollten: Ein Wunsch bleibt stehen, die anderen berichten aus ihren Firmen. */
export function aufgeraeumteRunde(state: GameState): GameState {
  const o = state.runde?.offen;
  const offen = o?.vortraege.filter((v) => !v.antwort && WUNSCH.includes(v.thema)) ?? [];
  const vergeben = state.team?.some((m) => m.chair) && offen.some((v) => v.thema === "leitung" && !v.wahl.some((w) => w.extra?.art === "leitung" && w.extra.stelle));
  if (!o || (offen.length < 2 && !vergeben)) return state;
  const next = structuredClone(state);
  const liste = next.runde!.offen!.vortraege;
  let einer = false;
  const schon = new Set(liste.filter((v) => !WUNSCH.includes(v.thema)).map((v) => v.thema));
  next.runde!.offen!.vortraege = liste.map((v) => {
    const m = next.team.find((x) => x.id === v.wer);
    if (v.antwort || !m || !WUNSCH.includes(v.thema)) return v;
    const besetzt = v.thema === "leitung" && Boolean(inStelle(next.team, "holding"));
    if (!einer && !besetzt) {
      einer = true;
      return v;
    }
    const neu = vortragVon(next, m, null, schon);
    schon.add(neu.thema);
    next.runde!.log.push({ key: schluessel(neu), month: next.month });
    return { ...neu, ...(v.rueckblick ? { rueckblick: v.rueckblick } : {}) };
  });
  return next;
}

const schluessel = (v: Vortrag) => `${v.thema}|${v.startupId ?? v.wer}`;
const klemm = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

// ---------------------------------------------------------------------------
// Spielen
// ---------------------------------------------------------------------------

/** Was es kostet, wenn alle zu dir fliegen. */
export const teamFlug = (state: GameState): number => (fahrtZu(state, "runde", RUNDE.ort).nah ? 0 : (state.runde?.offen?.vortraege.length ?? 0) * RUNDE.flug);

export function playRunde(ctx: Ctx, a: RundeAction): void {
  const { state } = ctx;
  if (a.move === "einberufen") {
    const why = rundeSperre(state);
    if (why) return ctx.fail(why);
    return berufeEin(ctx);
  }
  const r = rundeOf(state);
  const o = r.offen ?? ctx.fail("Gerade steht keine Runde an.");
  if (a.move === "beginnen") {
    if (o.begonnen) return;
    if (a.wie === "hin" && !fahrtZu(state, "runde", RUNDE.ort).nah) for (const m of state.team) m.trust = klemm(trustOf(m) + RUNDE.besuch);
    if (a.wie === "hin") reiseHin(ctx, "runde", RUNDE.ort, "Quartalsrunde", "runde", RUNDE.tage, monthDays(state) - state.daysUsed);
    if (a.wie === "her") {
      if (hatRaum(state, "saal")) for (const m of state.team) m.trust = klemm(trustOf(m) + RUNDE.besuch);
      const kosten = teamFlug(state);
      if (state.cash < kosten) return ctx.fail(`Für die Flüge deines Teams brauchst du privat ${eur(kosten)}.`);
      state.cash -= kosten;
      reisekosten(state, kosten);
    }
    ctx.spend("runde", "Quartalsrunde", RUNDE.tage);
    o.begonnen = true;
    return;
  }
  if (a.move === "leiten") {
    if (o.begonnen) return ctx.fail("Du sitzt schon am Tisch.");
    const chef = state.team.find((m) => m.chair) ?? ctx.fail("Dafür muss jemand die Holding leiten.");
    vertreten(ctx, chef.name);
    return;
  }
  if (!o.begonnen) return ctx.fail("Die Runde hat noch nicht begonnen.");
  if (a.move === "ende") {
    if (o.vortraege.some((v) => !v.antwort)) return ctx.fail("Es wartet noch jemand auf deine Antwort.");
    beende(ctx);
    return;
  }
  const v = o.vortraege.find((x) => x.wer === a.wer) ?? ctx.fail("Diese Person sitzt nicht am Tisch.");
  if (v.antwort) return ctx.fail("Das ist schon entschieden.");
  if (a.move === "fragen") {
    // Die letzte Frage ist immer dieselbe: Was zeigst du mir nicht?
    if (a.frage > v.fragen.length || v.gefragt.includes(a.frage)) return ctx.fail("Das hast du schon gefragt.");
    v.gefragt.push(a.frage);
    const m = a.frage === v.fragen.length ? state.team.find((x) => x.id === v.wer) : undefined;
    if (m) m.trust = klemm(trustOf(m) + (v.verschwiegen ? 2 : -1));
    return;
  }
  const w = v.wahl.find((x) => x.id === a.wahl) ?? ctx.fail("Diese Antwort gibt es nicht.");
  if (w.sperre) return ctx.fail(w.sperre);
  if (w.ziele && a.ziel === undefined) return ctx.fail("Setz noch ein Ziel fürs nächste Quartal.");
  antworte(ctx, v, w, w.ziele ? a.ziel : undefined);
}

function antworte(ctx: Ctx, v: Vortrag, w: Wahl, ziel?: 0 | 1 | 2): void {
  const { state } = ctx;
  const r = rundeOf(state);
  if (w.geld && w.geld < 0 && state.cash + w.geld < 0) return ctx.fail(`Dafür brauchst du ${eur(-w.geld)} auf deinem Konto.`);
  if (w.tag) ctx.spend("runde", v.titel, w.tag);
  const m = state.team.find((x) => x.id === v.wer);
  // Erst das Besondere: Es kann noch scheitern, danach nichts mehr.
  if (w.extra) besonderes(ctx, v, w.extra, m);
  const s = v.startupId ? state.startups.find((x) => x.id === v.startupId && x.status === "active") : undefined;
  if (s) {
    let x = s;
    if (w.jetzt) x = applyDelta(x, w.jetzt);
    // Ein ehrgeiziges Ziel treibt an und kostet Kraft, ein bequemes bremst.
    if (ziel === 2) x = applyDelta(x, { growth: 0.003, morale: -2 });
    if (ziel === 0) x = applyDelta(x, { growth: -0.002, morale: 1 });
    ctx.replace(x);
    if (w.spaeter) state.effects.push({ delay: w.spaeter.monate, due: state.month + w.spaeter.monate, startupId: s.id, itemId: `runde-${r.nr}-${v.wer}`, text: w.spaeter.text, delta: w.spaeter.delta });
    if (ziel !== undefined && w.ziele && v.kennzahl) r.ziele.push({ startupId: s.id, wer: v.wer, kennzahl: v.kennzahl, soll: w.ziele[ziel], stufe: ziel, gesetzt: state.month, beschluss: w.text });
  }
  if (w.geld) state.cash += w.geld;
  if (w.ruf) ctx.reputation(w.ruf);
  if (w.presse && state.press) for (const j of Object.values(state.press.people)) if (j) j.att = Math.max(-100, Math.min(100, j.att + w.presse));
  if (w.post) (state.faelle ??= { log: [], nach: [] }).nach.push({ month: state.month + w.post.monate, von: w.post.von, betreff: w.post.betreff, text: w.post.text, ...(w.post.geld ? { geld: w.post.geld } : {}), ...(w.post.ruf ? { ruf: w.post.ruf } : {}) });
  if (m) m.trust = klemm(trustOf(m) + w.vertrauen);
  if (v.wer === "assistenz" && state.assistenz) state.assistenz.vertrauen = klemm(state.assistenz.vertrauen + w.vertrauen);
  v.antwort = { id: w.id, ...(ziel !== undefined ? { ziel } : {}) };
}

function besonderes(ctx: Ctx, v: Vortrag, e: Besonderes, m?: TeamMember): void {
  const { state } = ctx;
  const r = rundeOf(state);
  switch (e.art) {
    case "bindung": {
      const s = state.startups.find((x) => x.id === v.startupId);
      if (s) ctx.replace({ ...s, bindung: e.monate });
      return;
    }
    case "ausland": {
      const s = state.startups.find((x) => x.id === v.startupId);
      if (s) schlageVor(ctx, s, true, e.laender);
      return;
    }
    case "abgeben":
      if (m) m.mandates = (m.mandates ?? []).filter((x) => x.id !== e.startupId || x.until !== undefined);
      return;
    case "entlasten":
      if (m) r.versprochen.push({ wer: m.id, last: loadOf(state, m), month: state.month });
      return;
    case "gehalt":
      if (m) m.salary = Math.round((m.salary * e.faktor) / 100) * 100;
      return;
    case "anteil":
      if (m) m.extra = { running: (m.extra?.running ?? 0) + e.running, carry: (m.extra?.carry ?? 0) + e.carry };
      return;
    case "gehen":
      if (m) state.team = state.team.filter((x) => x !== m);
      return;
    case "leitung":
      besetze(ctx, e.wer ?? v.wer, e.stelle ?? "holding");
      return;
    case "reisen":
      if (state.assistenz) state.assistenz.buendelt = state.month + 2;
      return;
    case "essen": {
      const why = gastSperre(state, e.gast);
      if (why) return ctx.fail(why);
      playHome(ctx, { type: "home", move: "dinner", guests: [e.gast], menu: e.menu });
      return;
    }
    case "kuendigen": {
      if (e.zeile === "presse") {
        if (state.press?.chief) state.cash -= state.press.chief.salary;
        if (state.press) delete state.press.chief;
      } else if (e.zeile === "fahrer") state.garage = state.garage.filter((x) => x !== "fahrer");
      else if (state.home?.staff.includes(e.zeile as StaffId)) state.home.staff = state.home.staff.filter((x) => x !== e.zeile);
      else state.team = state.team.filter((x) => x.id !== e.zeile);
      return;
    }
    case "stufe":
      if (state.assistenz) {
        state.assistenz.stufe = e.stufe;
        state.assistenz.gehalt = e.gehalt;
      }
      return;
    case "ruhe":
      if (state.home) state.home.form = Math.min(100, state.home.form + 20);
      return;
    case "linie":
      r.linien[e.linie] = e.stand;
  }
}

/** Jemand anderes führt durch die Runde: Es gilt der erste Vorschlag, der nichts von dir selbst verlangt. */
function vertreten(ctx: Ctx, name: string): void {
  const { state } = ctx;
  const r = rundeOf(state);
  const o = r.offen!;
  const zeilen: string[] = [];
  for (const v of o.vortraege) {
    // Was dich persönlich betrifft, wartet auf dich.
    const w = v.startupId ? v.wahl.find((x) => !x.sperre && !x.geld && !x.tag && x.extra?.art !== "ausland") : undefined;
    if (w) antworte(ctx, v, w, w.ziele ? 1 : undefined);
    if (w) zeilen.push(`${v.name}, ${v.firma}: ${w.text}.`);
    else r.log = r.log.filter((l) => l.month !== state.month || l.key !== schluessel(v));
  }
  ctx.mail({ kind: "system", from: name, subject: "Protokoll der Quartalsrunde", body: `${zeilen.length > 0 ? zeilen.join("\n") : "Zu entscheiden gab es nichts."}\n\nAlles, was dich selbst betrifft, habe ich liegen lassen. Es kommt in der nächsten Runde wieder.` });
  beende(ctx);
}

function beende(ctx: Ctx): void {
  const { state } = ctx;
  const r = rundeOf(state);
  // Wer dir nicht mehr traut, kündigt. Zum Abschied nimmt er etwas mit.
  for (const m of [...state.team]) {
    if (trustOf(m) >= OP.trustLeave) continue;
    const s = firmenVon(state, m)
      .filter((x) => !x.corporate)
      .sort((a, b) => b.metrics.revenue - a.metrics.revenue)[0];
    if (s) ctx.replace(applyDelta(s, { revenuePct: -0.03, morale: -4, trust: -3 }));
    state.team = state.team.filter((x) => x !== m);
    r.ziele = r.ziele.filter((x) => x.wer !== m.id);
    ctx.mail({ kind: "system", from: m.name, subject: "Ich höre auf", body: `Ich habe zu oft vergeblich gefragt. Ich gehe zu einem Haus, in dem ich entscheiden darf.${s ? `\n\nZwei Kunden von ${s.name} haben mich gefragt, wohin ich gehe. Ich habe es ihnen gesagt.` : ""}` });
  }
  if (state.assistenz && state.assistenz.vertrauen < OP.trustLeave) {
    ctx.mail({ kind: "system", from: assistenzName(state), subject: "Meine Kündigung", body: "Ich habe Ihnen jeden Monat den Rücken freigehalten. Gemerkt haben Sie es offenbar nicht. Der Kalender liegt auf Ihrem Tisch." });
    delete state.assistenz;
  }
  r.letzte = state.month;
  delete r.offen;
}

/** Zu Monatsbeginn: Die versäumte Runde kostet Vertrauen, im neuen Quartal steht die nächste an. */
export function rundeMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const r = state.runde;
  if (r?.offen && r.offen.month < state.month) {
    const chef = state.team.find((m) => m.chair);
    const warten = r.offen.vortraege.filter((v) => !v.antwort);
    if (warten.length === 0) beende(ctx);
    else if (chef && !r.offen.begonnen) {
      vertreten(ctx, chef.name);
      notes.push(`${chef.name} hat die Quartalsrunde für dich geleitet.`);
    } else {
      for (const v of warten) {
        const m = state.team.find((x) => x.id === v.wer);
        if (m) m.trust = klemm(trustOf(m) + RUNDE.versaeumt);
        if (v.wer === "assistenz" && state.assistenz) state.assistenz.vertrauen = klemm(state.assistenz.vertrauen + RUNDE.versaeumt);
      }
      notes.push(`Die Quartalsrunde fand ohne dich statt. ${warten.length === 1 ? `${warten[0]!.name} hat` : `${warten.length} Leute haben`} umsonst gewartet und merken sich das.`);
      beende(ctx);
    }
  }
  if (!state.runde?.offen && (state.month - 1) % 3 === 0 && rundeSperre(state) === null) {
    berufeEin(ctx);
    const o = rundeOf(state).offen!;
    ctx.mail({
      kind: "system",
      from: state.assistenz ? assistenzName(state) : "Family Office",
      subject: "Quartalsrunde: Alle sitzen am Tisch",
      body: `${o.vortraege.map((v) => `${v.name}${v.firma ? `, ${v.firma}` : ""}: ${v.titel}`).join("\n")}\n\nDie Runde kostet dich einen Tag. Du findest sie in der Terminmappe, und sie wartet bis zum Monatsende.`,
      runde: true,
    });
  }
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface FirmenZeile {
  id: string;
  name: string;
  quartale: Quartal[];
  reicht: number | null;
  kunde: number;
  stimmung: number;
  ueberfordert: boolean;
}

export type WahlView = Pick<Wahl, "id" | "text" | "preis" | "sofort" | "dann" | "merkt" | "ziele" | "sperre">;

export interface VortragView extends Omit<Vortrag, "wahl"> {
  wahl: WahlView[];
  firmen: FirmenZeile[];
  vertrauen?: number;
}

export function rundeView(state: GameState): { nr: number; monat: number; begonnen: boolean; tage: number; chef: string | null; notizen: string[]; vortraege: VortragView[] } | null {
  const r = rundeRead(state);
  if (!r.offen) return null;
  return {
    nr: r.nr,
    monat: r.offen.month,
    begonnen: r.offen.begonnen,
    tage: RUNDE.tage,
    chef: (state.team ?? []).find((m) => m.chair)?.name ?? null,
    notizen: r.offen.notizen,
    vortraege: r.offen.vortraege.map((v) => {
      const m = (state.team ?? []).find((x) => x.id === v.wer);
      const firmen = m ? firmenVon(state, m) : [];
      return {
        ...v,
        // Was jemand verschweigt, bleibt auf dem Server, bis du fragst.
        verschwiegen: v.gefragt.includes(v.fragen.length) ? (v.verschwiegen ?? "") : undefined,
        wahl: v.wahl.map(({ id, text, preis, sofort, dann, merkt, ziele, sperre }) => ({ id, text, preis, sofort, dann, merkt, ...(ziele ? { ziele } : {}), ...(sperre ? { sperre } : {}) })),
        firmen: firmen.map((s) => ({
          id: s.id,
          name: s.name,
          quartale: quartale(s),
          reicht: Number.isFinite(reach(s)) ? Math.floor(reach(s)) : null,
          kunde: s.metrics.topCustomer,
          stimmung: s.metrics.morale,
          ueberfordert: fitNow(state, m!, s) === "weak",
        })),
        ...(m ? { vertrauen: trustOf(m) } : v.wer === "assistenz" ? { vertrauen: state.assistenz?.vertrauen } : {}),
      };
    }),
  };
}

