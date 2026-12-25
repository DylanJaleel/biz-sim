import { markenSkandal } from "./marke";
import { zielGroesse } from "./angebot";
import { controlPct } from "./captable";
import { BERATER, KRISEN, type KrisenFall, type Weg } from "./krise-texte";
import { mnaRandom, targetDeal } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { modellVon } from "./modell";
import { bekannter } from "./ruhm";
import { applyDelta } from "./sim";
import type { Delta, GameState, Regime, Startup } from "./types";
import { companyValue } from "./venture";

// Krisensitzungen (etwa alle zwei Jahre, eine Firma, drei Runden) und die große Krise (etwa alle acht Jahre,
// zwei Quartale knappes Geld für alle). Wer die richtige Person fragt, kennt die Lage und entscheidet besser.

export const KRISE = {
  erste: 18,
  abstand: [20, 28] as [number, number],
  /** Ab diesem Firmenwert lohnt sich eine Sitzung. */
  wert: 5_000_000,
  tage: 1,
  sicher: 0.6,
  allein: 0.35,
  vorstand: 0.6,
  spaeter: 3,
  gross: { erste: 60, abstand: [90, 102] as [number, number], dauer: 6, umsatz: -0.05, preis: 0.6 },
} as const;

export type KrisenPlan = "schuetzen" | "halten" | "angreifen";
export interface KriseOffen {
  id: string;
  firma: string;
  seit: number;
  bis: number;
  /** Laufende Runde, 0 bis 2; 3 = vorbei, das Ergebnis steht noch da. */
  runde: number;
  da?: true;
  gefragt?: 0 | 1;
  /** Gewählter Weg und ob er passte. */
  wege: { weg: number; gut: boolean }[];
  ergebnis?: { note: number; umsatz: number; kosten: number; ruf: number };
}
export interface KriseState {
  naechste: number;
  war: string[];
  offen?: KriseOffen;
  spaeter?: { month: number; id: string; firma: string; gut: boolean };
  gross: number;
  tief?: { seit: number; bis: number; plan?: KrisenPlan };
}
export type KriseAction =
  | { type: "krise"; move: "beginnen" | "schliessen" }
  | { type: "krise"; move: "fragen"; frage: 0 | 1 }
  | { type: "krise"; move: "entscheiden"; weg: 0 | 1 | 2 }
  | { type: "krise"; move: "plan"; plan: KrisenPlan };

const zwischen = (r: () => number, [a, b]: readonly [number, number]) => a + Math.floor(r() * (b - a + 1));

export function kriseRead(state: GameState): KriseState {
  if (state.krise) return state.krise;
  const r = mnaRandom(state, "krise|start");
  // Alte Spielstände bekommen die erste Sitzung bald, aber nicht sofort.
  const jetzt = Math.max(KRISE.erste, state.month + 2);
  return { naechste: jetzt + Math.floor(r() * 5), war: [], gross: Math.max(KRISE.gross.erste + Math.floor(r() * 24), state.month + 14 + Math.floor(r() * 18)) };
}
/** Umsatz geht verloren. Familienfirmen bauen dann auch Kosten ab, sonst wäre bei schmaler Marge gleich der ganze Gewinn weg. */
export const verlust = (s: Startup, pct: number): Delta => ({ revenuePct: pct, ...(s.metrics.valuedOn === "ebitda" ? { opex: s.metrics.opex * pct * 0.8 } : {}) });
const krisenFall = (id: string): KrisenFall => KRISEN.find((k) => k.id === id)!;
const setze = (t: string, s: Pick<Startup, "name">) => t.replaceAll("{firma}", s.name);
/** Wie es in dieser Runde wirklich steht. Aus dem Spielstand abgeleitet, damit Fragen und Folgen zusammenpassen. */
const wahrheit = (state: Pick<GameState, "seed">, o: Pick<KriseOffen, "id" | "firma" | "seit">, runde: number): boolean => mnaRandom(state as GameState, `krise|${o.id}|${o.firma}|${o.seit}|${runde}`)() < 0.5;
const passt = (w: Weg, ja: boolean): boolean => w.richtig === "sicher" || (w.richtig === "ja") === ja;
/** Reihenfolge der drei Wege, damit der sichere nicht immer unten steht. */
export function reihe(state: Pick<GameState, "seed">, o: Pick<KriseOffen, "id" | "firma" | "seit">, runde: number): number[] {
  const r = mnaRandom(state as GameState, `krisenwege|${o.id}|${o.seit}|${runde}`);
  const l = [0, 1, 2];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

// ---------------------------------------------------------------------------
// Sitzung
// ---------------------------------------------------------------------------

function firmaVon(state: GameState, o: KriseOffen): Startup | undefined {
  return state.startups.find((s) => s.id === o.firma && s.status === "active");
}

export function playKrise(ctx: Ctx, a: KriseAction): void {
  const { state } = ctx;
  const z = structuredClone(kriseRead(state));
  state.krise = z;
  if (a.move === "plan") return setzePlan(ctx, z, a.plan);
  const o = z.offen;
  const s = o && firmaVon(state, o);
  if (!o || !s) return ctx.fail("Gerade gibt es keine Krisensitzung.");
  if (a.move === "beginnen") {
    if (o.da) return;
    ctx.spend("platform", `Krisensitzung ${s.name}`, KRISE.tage);
    o.da = true;
    return;
  }
  if (a.move === "schliessen") {
    if (!o.ergebnis) return ctx.fail("Die Sitzung läuft noch.");
    z.offen = undefined;
    return;
  }
  if (!o.da) return ctx.fail("Die Sitzung hat noch nicht begonnen.");
  if (o.runde > 2) return ctx.fail("Alles ist entschieden.");
  if (a.move === "fragen") {
    if (o.gefragt !== undefined) return ctx.fail("Für mehr als eine Frage ist keine Zeit.");
    o.gefragt = a.frage;
    return;
  }
  if (a.move !== "entscheiden") return;
  const w = krisenFall(o.id).runden[o.runde]!.wege[a.weg];
  if (!w) return ctx.fail("Diesen Weg gibt es nicht.");
  o.wege.push({ weg: a.weg, gut: passt(w, wahrheit(state, o, o.runde)) });
  o.runde += 1;
  o.gefragt = undefined;
  if (o.runde === 3) abrechnen(ctx, z, o, s, "du");
}

const punkte = (w: Weg, gut: boolean) => (w.richtig === "sicher" ? KRISE.sicher : gut ? 1 : 0);

/** Zieht den Strich: Umsatz, Vertrauen, Kosten, Ruf, und merkt sich, was in drei Monaten nachkommt. */
function abrechnen(ctx: Ctx, z: KriseState, o: KriseOffen, s: Startup, wer: "du" | "vorstand" | "firma", notes?: string[]): void {
  const { state } = ctx;
  const f = krisenFall(o.id);
  const note = wer === "du" ? o.wege.reduce((n, x, i) => n + punkte(f.runden[i]!.wege[x.weg]!, x.gut), 0) / 3 : wer === "vorstand" ? KRISE.vorstand : KRISE.allein;
  const anteil = wer === "du" ? o.wege.reduce((n, x, i) => n + f.runden[i]!.wege[x.weg]!.kosten, 0) : 0.3;
  const umsatz = -f.schaden * (1 - note);
  // Die Rechnung kann die Kasse leeren, aber nicht unter null drücken.
  const kosten = roundTo(Math.min(Math.max(0, s.metrics.cash), s.metrics.revenue * anteil), 100);
  const ruf = note >= 0.85 ? 3 : note >= 0.5 ? 0 : -4;
  const next = applyDelta(s, { ...verlust(s, umsatz), cash: -kosten, morale: Math.round((note - 0.55) * 20), trust: Math.round((note - 0.55) * 24), axes: { market: Math.round((note - 0.6) * 12), management: note >= 0.85 ? 4 : 0 } });
  ctx.replace(s.notiert ? { ...next, notiert: { ...s.notiert, kurs: roundTo(s.notiert.kurs * (1 - 0.18 * (1 - note)), 10_000), aufschlag: s.notiert.aufschlag * (1 - 0.18 * (1 - note)) } } : next);
  if (ruf !== 0) ctx.reputation(ruf);
  if (note >= 0.85) bekannter(ctx, 3, `Krise bei ${s.name} gemeistert`);
  if (note < 0.5) markenSkandal(ctx, `${s.name}: ${f.titel}`, note < 0.25 ? 3 : 2, s.id);
  ctx.lesson("krise");
  o.ergebnis = { note, umsatz, kosten, ruf };
  z.spaeter = { month: state.month + KRISE.spaeter, id: o.id, firma: s.id, gut: note >= 0.6 };
  state.news.unshift({ month: state.month, title: setze(f.zeile, s), text: note >= 0.85 ? "Die Firma reagiert schnell und offen. Fachleute loben das Krisenmanagement." : note >= 0.5 ? "Die Firma bekommt die Lage in den Griff, mit Kratzern." : "Die Firma wirkt überfordert. Kunden springen ab.", startupIds: [s.id] });
  if (wer !== "du") {
    const text = `${wer === "vorstand" ? "Der Vorstand hat die Krise ohne dich gelöst, solide" : "Niemand war da, der entscheidet, und das hat man gemerkt"}: ${eur(kosten)} Kosten und ${pct(-umsatz)} weniger Umsatz.`;
    notes?.push(`${s.name}: ${text}`);
    ctx.mail({ kind: "news", from: `${s.name}, ${wer === "vorstand" ? "Vorstand" : "Geschäftsführung"}`, subject: `${s.name}: So ging es ohne dich aus`, body: `${f.titel}. ${text}`, startupId: s.id });
    z.offen = undefined;
  }
}
const pct = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

function setzePlan(ctx: Ctx, z: KriseState, plan: KrisenPlan): void {
  const { state } = ctx;
  if (!z.tief) return ctx.fail("Gerade gibt es keine große Krise.");
  if (z.tief.plan) return ctx.fail("Der Plan steht schon.");
  ctx.spend("platform", "Krisenplan für alle Firmen", 1);
  z.tief.plan = plan;
  for (const s of gruppe(state)) {
    if (plan === "schuetzen") ctx.replace(applyDelta(s, { opex: -roundTo(s.metrics.opex * 0.08, 100), growth: -0.008, morale: -7 }));
    else if (plan === "halten") ctx.replace(applyDelta(s, { morale: 5, trust: 4 }));
    else {
      ctx.replace({
        ...applyDelta(s, { opex: roundTo(s.metrics.opex * 0.05, 100), morale: 2, axes: { market: 4 } }),
        push: [...(s.push ?? []).filter((p) => p.id !== "krise"), { id: "krise", month: state.month, left: 14, growth: 0.007 }],
      });
    }
  }
}
/** Die Firmen, bei denen du das Sagen hast. */
const gruppe = (state: GameState): Startup[] => state.startups.filter((s) => s.status === "active" && !s.corporate && controlPct(s) > 50);

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

/** In der großen Krise bestimmt sie die Stimmung an der Börse: erst Crash, dann schwach. */
export function krisenRegime(state: GameState): Regime | null {
  const t = state.krise?.tief;
  return t ? (state.month - t.seit < KRISE.gross.dauer / 2 ? "crash" : "weak") : null;
}
/** Was Verkäufer von Familienfirmen in der Krise noch verlangen. */
export const krisenPreis = (state: Pick<GameState, "krise">): number => (state.krise?.tief ? KRISE.gross.preis : 1);

export function kriseMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const z = structuredClone(kriseRead(state));
  state.krise = z;
  const r = mnaRandom(state, `krise|${state.month}`);
  if (z.offen) {
    const s = firmaVon(state, z.offen);
    if (!s || z.offen.ergebnis) z.offen = undefined;
    else if (state.month > z.offen.bis) abrechnen(ctx, z, z.offen, s, s.vorstand ? "vorstand" : "firma", notes);
  }
  if (z.spaeter && state.month >= z.spaeter.month) nachspiel(ctx, z, notes);
  grosseKrise(ctx, z, r, notes);
  if (!z.offen && !z.tief && state.month >= z.naechste) neueSitzung(ctx, z, r, notes);
}

export function moeglich(s: Startup, k: KrisenFall): boolean {
  if (k.modelle && !k.modelle.includes(modellVon(s).id)) return false;
  if (k.nur === "boerse") return Boolean(s.notiert);
  if (k.nur === "grosskunde") return s.metrics.topCustomer >= 0.14;
  if (k.nur === "team") return s.metrics.team >= 80;
  return true;
}

function neueSitzung(ctx: Ctx, z: KriseState, r: () => number, notes: string[]): void {
  const { state } = ctx;
  z.naechste = state.month + zwischen(r, KRISE.abstand);
  const firmen = state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake >= 25 && companyValue(s) >= KRISE.wert && !s.gang && !s.flags.includes("round_open"));
  if (firmen.length === 0) {
    z.naechste = state.month + 3;
    return;
  }
  // Je größer die Firma, desto eher trifft es sie: Dort steht mehr auf dem Spiel.
  const lose = firmen.flatMap((s) => Array<Startup>(Math.max(1, Math.min(6, Math.round(Math.log10(companyValue(s) / 1e6) * 2)))).fill(s));
  const s = lose[Math.floor(r() * lose.length)]!;
  const alle = KRISEN.filter((k) => moeglich(s, k));
  const neu = alle.filter((k) => !z.war.includes(k.id));
  const topf = neu.length > 0 ? neu : alle.filter((k) => k.id !== z.war.at(-1));
  const k = topf[Math.floor(r() * topf.length)]!;
  z.war = [...z.war.filter((x) => x !== k.id), k.id];
  z.offen = { id: k.id, firma: s.id, seit: state.month, bis: state.month, runde: 0, wege: [] };
  notes.push(`Krise bei ${s.name}: ${k.titel}. Alle warten auf dich.`);
  ctx.mail({
    kind: "news",
    from: `${s.name}, Geschäftsführung`,
    subject: `${s.name}: ${k.titel}`,
    body: `${setze(k.runden[0].lage, s)} Wir sitzen im Krisenraum und brauchen dich, diesen Monat noch. Kommst du nicht, entscheidet ${s.vorstand ? "der Vorstand" : "die Geschäftsführung"} allein.`,
    startupId: s.id,
    action: "krise",
  });
}

function nachspiel(ctx: Ctx, z: KriseState, notes: string[]): void {
  const { state } = ctx;
  const n = z.spaeter!;
  z.spaeter = undefined;
  const s = state.startups.find((x) => x.id === n.firma && x.status === "active");
  if (!s) return;
  const kosten = n.gut ? 0 : roundTo(Math.min(Math.max(0, s.metrics.cash) * 0.5, s.metrics.revenue * 0.2), 100);
  ctx.replace(applyDelta(s, n.gut ? { revenuePct: 0.04, axes: { market: 3 } } : { cash: -kosten, trust: -3 }));
  const text = `${setze(krisenFall(n.id).spaeter[n.gut ? 0 : 1], s)} ${n.gut ? "4 % mehr Umsatz." : `${eur(kosten)} Kosten.`}`;
  notes.push(text);
  ctx.mail({ kind: "news", from: `${s.name}, Geschäftsführung`, subject: `${s.name}: Drei Monate nach der Krise`, body: text, startupId: s.id });
}

/** Eine gute Firma, deren Inhaber jetzt verkaufen muss. Der Preis ist über krisenPreis schon gesenkt. */
function notverkauf(ctx: Ctx, r: () => number): void {
  targetDeal(ctx, r, { ev: zielGroesse(ctx, r), source: "market", weg: "krise" });
}

function grosseKrise(ctx: Ctx, z: KriseState, r: () => number, notes: string[]): void {
  const { state } = ctx;
  if (z.tief) {
    if (state.month < z.tief.bis) {
      // Alle zwei Monate muss noch jemand verkaufen.
      if ((state.month - z.tief.seit) % 2 === 0) notverkauf(ctx, r);
      return;
    }
    z.tief = undefined;
    z.gross = state.month + zwischen(r, KRISE.gross.abstand);
    const text = "Die Krise ist vorbei: Banken geben wieder Kredit, die Kurse erholen sich, und die Preise für Firmen steigen zurück auf das alte Niveau.";
    notes.push(text);
    state.news.unshift({ month: state.month, title: "Das Schlimmste ist überstanden", text, startupIds: [] });
    ctx.mail({ kind: "news", from: "Wirtschaftsblatt", subject: "Das Schlimmste ist überstanden", body: text });
    return;
  }
  if (state.month < z.gross) return;
  z.tief = { seit: state.month, bis: state.month + KRISE.gross.dauer };
  state.market = { ...state.market, regime: "crash" };
  for (const s of state.startups.filter((x) => x.status === "active")) ctx.replace(applyDelta(s, verlust(s, KRISE.gross.umsatz)));
  ctx.lesson("grosse_krise");
  notverkauf(ctx, r);
  notverkauf(ctx, r);
  const grund = ["Eine große Bank ist über Nacht zusammengebrochen", "Die Zinsen sind so schnell gestiegen wie seit vierzig Jahren nicht", "Eine Blase bei Technikfirmen ist geplatzt", "Ein Handelsstreit legt die Häfen lahm"][Math.floor(r() * 4)]!;
  notes.push(`${grund}. Zwei Quartale lang ist Geld knapp: Alle Firmen verlieren 5 % Umsatz, die Börse bricht ein, gute Firmen werden billig.`);
  state.news.unshift({ month: state.month, title: "Die große Krise ist da", text: `${grund}. Banken geben kaum noch Kredit.`, startupIds: [] });
  ctx.mail({
    kind: "news",
    from: "Wirtschaftsblatt, Sonderausgabe",
    subject: "Die große Krise ist da",
    body: `${grund}. Alle deine Firmen verlieren 5 % Umsatz, Investoren und Banken halten ihr Geld fest, und an der Börse fallen die Kurse. Wer jetzt Geld hat, kauft Familienfirmen rund 40 % billiger. Das hält etwa ein halbes Jahr. Lege fest, wie deine Firmen durchkommen sollen.`,
    action: "krise",
  });
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface KriseView {
  firma: { id: string; name: string; umsatz: number; kasse: number; wert: number; anteil: number };
  titel: string;
  da: boolean;
  runde: number;
  uhr: string;
  lage: string;
  schaden: number;
  fragen: { an: string; rolle: string; figur: string; frage: string; antwort?: string }[];
  gefragt: boolean;
  wege: { i: 0 | 1 | 2; label: string; text: string; kosten: number }[];
  bisher: { uhr: string; label: string; folge: string; gut: boolean; kosten: number }[];
  ergebnis?: { titel: string; text: string; umsatz: number; kosten: number; ruf: number; note: number };
  frei: number;
  tage: number;
}

export function kriseView(state: GameState, frei: number): KriseView | null {
  const o = state.krise?.offen;
  const s = o && firmaVon(state, o);
  if (!o || !s) return null;
  const f = krisenFall(o.id);
  const nr = Math.min(2, o.runde);
  const r = f.runden[nr]!;
  const ja = wahrheit(state, o, nr);
  const e = o.ergebnis;
  return {
    firma: { id: s.id, name: s.name, umsatz: s.metrics.revenue, kasse: s.metrics.cash, wert: companyValue(s), anteil: s.stake },
    titel: f.titel,
    da: Boolean(o.da),
    runde: o.runde,
    uhr: r.uhr,
    lage: setze(r.lage, s),
    schaden: f.schaden,
    fragen: r.fragen.map((q, i) => ({ an: BERATER[q.an].name, rolle: BERATER[q.an].rolle, figur: BERATER[q.an].figur, frage: q.frage, ...(o.gefragt === i ? { antwort: setze(q.klar ? q.klar[ja ? 0 : 1] : q.egal!, s) } : {}) })),
    gefragt: o.gefragt !== undefined,
    wege: reihe(state, o, nr).map((i) => ({ i: i as 0, label: r.wege[i]!.label, text: r.wege[i]!.text, kosten: roundTo(s.metrics.revenue * r.wege[i]!.kosten, 100) })),
    bisher: o.wege.map((x, i) => {
      const w = f.runden[i]!.wege[x.weg]!;
      return { uhr: f.runden[i]!.uhr, label: w.label, folge: x.gut ? w.gut : w.schlecht, gut: x.gut, kosten: roundTo(s.metrics.revenue * w.kosten, 100) };
    }),
    ...(e
      ? {
          ergebnis: {
            titel: e.note >= 0.85 ? "Das war stark" : e.note >= 0.5 ? "Mit Kratzern davongekommen" : "Das hat Spuren hinterlassen",
            text: e.note >= 0.85 ? "Morgen steht in der Zeitung, wie schnell ihr reagiert habt." : e.note >= 0.5 ? "Der Laden läuft wieder. Ein paar Kunden sind weg, die meisten sind geblieben." : "Kunden springen ab, und im Haus fragt man sich, wer hier eigentlich entscheidet.",
            ...e,
          },
        }
      : {}),
    frei,
    tage: KRISE.tage,
  };
}

export interface TiefView {
  rest: number;
  plan?: string;
  firmen: number;
  guenstig: { id: string; name: string; was: string; preis: number }[];
  optionen: { id: KrisenPlan; label: string; text: string }[];
}
const PLAN: Record<KrisenPlan, { label: string; text: string }> = {
  schuetzen: { label: "Kosten runter", text: "8 % weniger Kosten in jeder Firma, dafür weniger Wachstum und schlechte Stimmung. Das Geld reicht länger." },
  halten: { label: "Niemand geht", text: "Du versprichst allen ihren Job. Stimmung und Vertrauen steigen, an den Kosten ändert sich nichts." },
  angreifen: { label: "Jetzt angreifen", text: "5 % mehr Kosten für Werbung und Leute, während andere sparen. 14 Monate lang wachsen die Firmen schneller." },
};
export function tiefView(state: GameState): TiefView | null {
  const t = state.krise?.tief;
  if (!t) return null;
  const guenstig = state.startups
    .filter((s) => s.status === "offered" && s.offer?.multiple)
    .slice(-2)
    .map((s) => ({ id: s.id, name: s.name, was: s.tagline, preis: s.offer!.ticket }));
  return { rest: t.bis - state.month, ...(t.plan ? { plan: PLAN[t.plan].label } : {}), firmen: gruppe(state).length, guenstig, optionen: (Object.keys(PLAN) as KrisenPlan[]).map((id) => ({ id, ...PLAN[id] })) };
}
