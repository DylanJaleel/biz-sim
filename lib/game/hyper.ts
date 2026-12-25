import { SCALE_REVENUE } from "./config";
import { mnaRandom } from "./lbo";
import { modellVon, raumVon } from "./modell";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { applyDelta } from "./sim";
import type { GameState, HypeWahl, Round, Startup } from "./types";
import { companyValue, ventureEligible } from "./venture";

// Hypergrowth: Manche junge Firma startet durch, mit einem Trend im Rücken oder weil ihr Geschäft es
// hergibt (modell.ts). Wie schnell, bestimmt das Geschäftsmodell. Sie verdoppelt sich mehrmals, und die Investoren überbieten sich. Das kostet viel Geld, zerrt an der Gründung
// und endet irgendwann. Wer vorher Anteile abgibt, hat sein Geld; wer zu spät ist, sitzt auf Papier.

export interface Trend {
  id: string;
  name: string;
  sectors: string[];
  text: string;
}

export const TRENDS: Trend[] = [
  { id: "ki", name: "Künstliche Intelligenz", sectors: ["Software für Firmen", "Bildung", "Gesundheit"], text: "Jede Firma sucht Software, die Arbeit abnimmt." },
  { id: "fin", name: "Finanz-Apps", sectors: ["Finanzen", "Software für Firmen"], text: "Junge Leute legen ihr Geld am Handy an, die Banken schauen zu." },
  { id: "energie", name: "Energie und Speicher", sectors: ["Energie", "Mobilität", "Bau und Handwerk"], text: "Strom wird knapp, und jeder Speicher ist vor dem Bau verkauft." },
  { id: "robotik", name: "Robotik", sectors: ["Logistik", "Lebensmittel", "Bau und Handwerk"], text: "Es fehlen Leute, also kommen Maschinen." },
  { id: "medizin", name: "Digitale Medizin", sectors: ["Gesundheit", "Software für Firmen"], text: "Die Kassen zahlen zum ersten Mal für Behandlungen per App." },
  { id: "reise", name: "Reisen und Mobilität", sectors: ["Tourismus", "Mobilität", "Logistik"], text: "Alle wollen weg, und die alten Anbieter kommen nicht mit." },
];

export const HYPER = {
  /** Ein Trend dauert so lange; erst kommt er auf, dann läuft er heiß, dann kippt er. */
  dauer: 30,
  heissAb: 6,
  kipptAb: 22,
  alter: 4,
  wachstum: 0.022,
  produkt: 52,
  umsatz: 8_000,
  chance: 0.05,
  /** So viel mehr Wachstum, wenn die Firma auch noch den Trend trifft. */
  rueckenwind: 0.02,
  runde: [4, 7] as [number, number],
  /** Mehr als das Hundertfache des Jahresumsatzes zahlt auch im Hype niemand. */
  mal: 100,
  /** So viel zahlen sie mindestens, wenn der Umsatz der letzten Bewertung davongelaufen ist. */
  malMin: 15,
  /** Im eigenen Lauf zählt, ob der Markt noch Platz hat. */
  platzt: { heiss: 0.012, kippt: 0.06, vorbei: 0.12, frei: 0.008, eng: 0.07 },
  engAb: 0.3,
  streitAb: 5,
  frist: 1,
} as const;

/** Der Trend eines Monats. Folgt nur aus dem Spielstand, nichts wird gespeichert. */
export function trendOf(state: Pick<GameState, "seed" | "month">, month = state.month): { trend: Trend; phase: "kommt" | "heiss" | "kippt"; seit: number; rest: number } {
  const n = Math.floor(Math.max(0, month) / HYPER.dauer);
  let i = -1;
  // Nie derselbe Trend zweimal hintereinander.
  for (let k = 0; k <= n; k++) {
    const pick = Math.floor(mnaRandom(state as GameState, `trend|${k}`)() * (TRENDS.length - (k > 0 ? 1 : 0)));
    i = k > 0 && pick >= i ? pick + 1 : pick;
  }
  const seit = Math.max(0, month) % HYPER.dauer;
  return { trend: TRENDS[i % TRENDS.length]!, phase: seit < HYPER.heissAb ? "kommt" : seit < HYPER.kipptAb ? "heiss" : "kippt", seit, rest: HYPER.dauer - seit };
}

export const PHASE_TEXT = { kommt: "kommt auf", heiss: "läuft heiß", kippt: "kippt" } as const;

export const imHype = (s: Pick<Startup, "hyper">) => s.hyper !== undefined && s.hyper.vorbei === undefined;

/** Kann diese Firma den Trend treffen? */
export function passtZumTrend(state: GameState, s: Startup): boolean {
  return s.status === "active" && s.stake > 0 && !s.hyper && !s.gang && ventureEligible(s) && trendOf(state).trend.sectors.includes(s.sector);
}

export interface HypeOption {
  id: HypeWahl;
  label: string;
  text: string;
  days: number;
}

export const FRAGE: Record<"streit" | "platzt", { titel: (s: Startup) => string; text: string; options: HypeOption[]; sonst: HypeWahl }> = {
  streit: {
    titel: (s) => `${s.name}: Die Gründung ist zerstritten`,
    text: "Zu schnell gewachsen: Die eine Hälfte will noch mehr Tempo, die andere erst einmal Ordnung. Beide rufen dich an.",
    sonst: "laufen",
    options: [
      { id: "vermitteln", label: "Hinfahren und vermitteln", text: "Kostet zwei Tage. Klappt meist, wenn dir die Gründung vertraut. Dann bleiben beide.", days: 2 },
      { id: "profi", label: "Erfahrene Führung einsetzen", text: "Ordnung ab morgen, die Führung wird stärker. Das Tempo leidet, und die Gründung nimmt es dir übel.", days: 1 },
      { id: "laufen", label: "Selbst klären lassen", text: "Kostet nichts. In jedem zweiten Fall geht jemand aus der Gründung, und das Produkt leidet.", days: 0 },
    ],
  },
  platzt: {
    titel: (s) => `${s.name}: Der Hype ist vorbei`,
    text: "Die Investoren schauen wieder auf Zahlen. Die Kosten stammen aber noch aus der Zeit, in der Geld keine Rolle spielte.",
    sonst: "durchhalten",
    options: [
      { id: "umbau", label: "Hart umbauen", text: "Vier von zehn Leuten müssen gehen. Die Firma steht danach auf eigenen Beinen, wächst aber nur noch normal.", days: 2 },
      { id: "durchhalten", label: "Kurs halten", text: "Weiter investieren und auf die nächste Welle setzen. Eine von drei Firmen schafft es, den anderen geht das Geld aus.", days: 0 },
      { id: "verkaufen", label: "An einen Großen verkaufen", text: "Ein Konzern bietet sofort, aber nur einen Teil der letzten Bewertung. Darüber stimmen dann alle Gesellschafter ab.", days: 1 },
    ],
  },
};

export function playHype(ctx: Ctx, s: Startup, wahl: HypeWahl): void {
  const frage = s.hyper?.frage;
  if (!frage) return ctx.fail("Hier gibt es gerade nichts zu entscheiden.");
  const option = FRAGE[frage.art].options.find((o) => o.id === wahl);
  if (!option) return ctx.fail("Diese Möglichkeit gibt es nicht.");
  if (option.days > 0) ctx.spend("ventureRound", `${option.label}: ${s.name}`, option.days);
  folge(ctx, s, wahl);
}

function folge(ctx: Ctx, s: Startup, wahl: HypeWahl, notes?: string[]): void {
  const { state } = ctx;
  const r = mnaRandom(state, `hype|${wahl}|${s.id}|${state.month}`);
  const hyper = { ...s.hyper!, frage: undefined };
  const m = s.metrics;
  let text = "";
  if (wahl === "vermitteln") {
    const ok = r() < 0.45 + m.trust / 200;
    ctx.replace(applyDelta({ ...s, hyper }, ok ? { trust: 6, morale: 6, axes: { management: 4 } } : { morale: -6, axes: { product: -8, management: -3 } }));
    text = ok ? "Nach zwei langen Tagen steht eine klare Aufteilung. Beide bleiben, das Team atmet auf." : "Ihr habt geredet, aber es war zu spät: Eine Person aus der Gründung geht. Das Produkt verliert seinen besten Kopf.";
  } else if (wahl === "profi") {
    const next = applyDelta({ ...s, hyper }, { trust: -10, axes: { management: 14, finance: 6 }, opex: roundTo(m.revenue * 0.03, 1000) });
    ctx.replace({ ...next, push: next.push?.map((p) => (p.id === "hyper" ? { ...p, growth: p.growth * 0.8 } : p)) });
    text = "Eine erfahrene Führung übernimmt das Tagesgeschäft. Es wächst etwas langsamer, dafür stimmen die Zahlen. Die Gründung ist verstimmt.";
  } else if (wahl === "laufen") {
    const ok = r() < 0.5;
    ctx.replace(applyDelta({ ...s, hyper }, ok ? { morale: -3 } : { morale: -10, axes: { product: -12, management: -5 } }));
    text = ok ? "Sie haben sich zusammengerauft. Es knirscht noch, aber alle sind da." : "Jemand aus der Gründung ist gegangen und hat zwei gute Leute mitgenommen. Das Produkt leidet.";
  } else if (wahl === "umbau") {
    const team = Math.max(2, Math.round(m.team * 0.6));
    // Danach trägt sich die Firma: Die Kosten passen wieder zum Rohertrag.
    const opex = Math.min(m.opex * 0.62, m.revenue * m.grossMargin * 0.96);
    ctx.replace({ ...applyDelta({ ...s, hyper }, { trust: -4, axes: { management: 5, finance: 6 } }), metrics: { ...applyDelta(s, { trust: -4, axes: { management: 5, finance: 6 } }).metrics, team, opex: Math.round(opex), morale: Math.max(20, m.morale - 16), growth: Math.min(m.growth, 0.015) } });
    text = `${m.team - team} Leute müssen gehen. Die Firma verdient jetzt ihr eigenes Geld und braucht niemanden mehr, der sie rettet.`;
  } else if (wahl === "verkaufen") {
    const price = roundTo(companyValue(s) * (0.55 + r() * 0.2), 100_000);
    const exit = { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: "Nordstern Konzern", price, status: "open" as const };
    state.exits.push(exit);
    ctx.replace({ ...s, hyper });
    ctx.mail({ kind: "exit", from: "Nordstern Konzern", subject: `Kaufangebot für ${s.name}: ${mio(price)}`, body: `Uns interessieren Technik und Team, nicht die letzte Bewertung. Für die ganze Firma bieten wir ${mio(price)}. Die Gesellschafterversammlung entscheidet.`, startupId: s.id, exitId: exit.id });
    return;
  } else {
    const ok = r() < 0.33;
    if (ok) {
      ctx.replace({ ...s, hyper, raum: (s.raum ?? 1) * 2, push: [...(s.push ?? []).filter((p) => p.id !== "hyper"), { id: "hyper", month: state.month, left: 12, growth: 0.03 }] });
      text = "Die Kunden bleiben, auch ohne Schlagzeilen. Aus dem Hype ist ein echtes Geschäft geworden, das weiter wächst.";
    } else {
      ctx.replace(applyDelta({ ...s, hyper }, { revenuePct: -0.18, morale: -8, growth: -0.02 }));
      text = "Fast ein Fünftel der Kunden kündigt, die Kosten laufen weiter. Behalte die Kasse im Blick: Ohne neues Geld wird es eng.";
    }
  }
  notes?.push(`${s.name}: ${text}`);
  ctx.mail({ kind: "founder", from: `${s.name}, Geschäftsführung`, subject: `${s.name}: So geht es weiter`, body: text, startupId: s.id });
}

function fragen(ctx: Ctx, s: Startup, art: "streit" | "platzt"): void {
  const f = FRAGE[art];
  ctx.replace({ ...s, hyper: { ...s.hyper!, frage: { art, bis: ctx.state.month + HYPER.frist }, ...(art === "streit" ? { streit: ctx.state.month } : {}) } });
  ctx.mail({ kind: "founder", from: `${s.name}, Geschäftsführung`, subject: f.titel(s), body: `${f.text} Entscheide auf der Seite der Firma unter „Wachstum“. Hörst du nichts von dir, läuft es ohne dich weiter.`, startupId: s.id, action: "hype" });
}

/** Einmal im Monat, vor den Runden: Trends wechseln, Firmen zünden, Fragen laufen ab, der Hype endet. */
export function hyperMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const t = trendOf(state);
  const dabei = state.startups.filter((s) => s.status === "active" && s.stake > 0 && ventureEligible(s));
  if (dabei.length > 0 && (t.seit === 0 || t.seit === HYPER.kipptAb)) {
    const treffer = dabei.filter((s) => t.trend.sectors.includes(s.sector)).map((s) => s.name);
    ctx.mail({
      kind: "news",
      from: "Wirtschaftsblatt",
      subject: t.seit === 0 ? `Der nächste Trend: ${t.trend.name}` : `${t.trend.name}: Die Stimmung kippt`,
      body:
        t.seit === 0
          ? `${t.trend.text} Investoren suchen jetzt Firmen aus ${t.trend.sectors.join(", ")}. ${treffer.length > 0 ? `Aus deinem Portfolio passen: ${treffer.join(", ")}.` : "In deinem Portfolio passt noch keine Firma dazu."} Ein starkes Produkt und Wachstum entscheiden, wer mitgerissen wird.`
          : `Die ersten Fonds prüfen wieder Zahlen statt Geschichten. Wer Anteile zu den hohen Preisen abgeben will, hat nicht mehr lange Zeit.`,
    });
  }
  for (const id of state.startups.map((s) => s.id)) {
    const s = state.startups.find((x) => x.id === id)!;
    if (s.status !== "active" || s.stake <= 0) continue;
    const h = s.hyper;
    const r = mnaRandom(state, `hyper|${s.id}|${state.month}`);
    if (h?.frage) {
      if (state.month > h.frage.bis) folge(ctx, s, FRAGE[h.frage.art].sonst, notes);
      continue;
    }
    if (!h) {
      const m = s.metrics;
      if (s.gang || !ventureEligible(s)) continue;
      // Im Trend zündet es leichter. Wer das richtige Geschäft hat, kann aber jederzeit durchstarten.
      const passt = t.phase !== "kippt" && passtZumTrend(state, s);
      const modell = modellVon(s);
      if (state.month - s.joined < HYPER.alter || m.growth < HYPER.wachstum || m.axes.product < HYPER.produkt || m.revenue < HYPER.umsatz) continue;
      if (r() >= Math.max(passt ? HYPER.chance : 0, modell.funke) * (1 + (m.axes.product - HYPER.produkt) / 40)) continue;
      const next = applyDelta(s, { morale: 8, axes: { market: 10 } });
      ctx.replace({
        ...next,
        hyper: { trend: passt ? t.trend.id : "", since: state.month },
        raum: Math.max((s.raum ?? 1) * 4, modell.sprung / modell.raum),
        push: [...(s.push ?? []).filter((p) => p.id !== "hyper"), { id: "hyper", month: state.month, left: 60, growth: modell.schub + (passt ? HYPER.rueckenwind : 0) }],
        ...(next.venture ? { venture: { ...next.venture, next: Math.min(next.venture.next, state.month + 2), ended: undefined } } : {}),
      });
      ctx.lesson("hypergrowth");
      notes.push(passt ? `${s.name} trifft den Trend ${t.trend.name}: Die Kunden stehen Schlange.` : `${s.name} startet durch: Die Kunden stehen Schlange.`);
      state.news.unshift({ month: state.month, title: `${s.name} geht durch die Decke`, text: passt ? `Der Trend heißt ${t.trend.name}, und ${s.name} ist mittendrin.` : `${modell.name}, ${modell.tempo}: So schnell wächst gerade kaum jemand.`, startupIds: [s.id] });
      ctx.mail({
        kind: "founder",
        from: `${s.name}, Geschäftsführung`,
        subject: `${s.name}: Wir kommen nicht mehr hinterher`,
        body: `${passt ? `${t.trend.text} ` : ""}Seit drei Wochen melden sich mehr Kunden, als wir bedienen können. Das kann uns in zwei Jahren verzehnfachen. Es kostet aber viel Geld, und wir werden schnell neue Runden brauchen. Die Investoren rufen schon an. Behalte im Blick, wie lange der Trend läuft: Auf der Seite „Wachstum“ siehst du es, und du kannst dort nach jeder großen Runde eigene Anteile verkaufen.`,
        startupId: s.id,
      });
      continue;
    }
    if (h.vorbei !== undefined) continue;
    // Tempo kostet: Die Ausgaben laufen dem Rohertrag davon, solange Geld da ist.
    const m = s.metrics;
    const soll = m.revenue * m.grossMargin + Math.max(0, m.cash) / 9;
    // Neue Leute kommen nach und nach: Ohne frisches Geld aus einer Runde steigen die Kosten höchstens um 40 % im Monat.
    if (m.opex < soll) ctx.replace({ ...s, metrics: { ...m, opex: Math.round(Math.min(m.opex + (soll - m.opex) * 0.35, s.buch?.some((b) => b.betrag > 1_000_000) ? Infinity : m.opex * 1.4)) } });
    if (state.rounds.some((x) => x.startupId === s.id && x.status === "open") || state.exits.some((e) => e.startupId === s.id && e.status === "open")) continue;
    const eigener = t.trend.id === h.trend;
    const platzt = h.trend === "" ? (s.metrics.revenue > HYPER.engAb * 12 * SCALE_REVENUE * raumVon(s) ? HYPER.platzt.eng : HYPER.platzt.frei) : !eigener ? HYPER.platzt.vorbei : t.phase === "kippt" ? HYPER.platzt.kippt : HYPER.platzt.heiss;
    if (state.month - h.since >= 6 && r() < platzt) {
      ende(ctx, notes, state.startups.find((x) => x.id === id)!);
      continue;
    }
    if (h.streit === undefined && state.month - h.since >= HYPER.streitAb && r() < 0.12) fragen(ctx, state.startups.find((x) => x.id === id)!, "streit");
  }
}

function ende(ctx: Ctx, notes: string[], s: Startup): void {
  const { state } = ctx;
  const v = s.venture;
  const paper = v ? Math.max(v.paper * 0.45, 0) : 0;
  const next: Startup = {
    ...applyDelta(s, { morale: -10, growth: -Math.max(0, s.metrics.growth - 0.02) }),
    push: s.push?.filter((p) => p.id !== "hyper"),
    // Der Markt ist verteilt: Ab jetzt wächst die Firma wie jede andere ihrer Größe.
    raum: Math.min(s.raum ?? 1, Math.max(1, (s.metrics.revenue * 2) / (SCALE_REVENUE * modellVon(s).raum))),
    hyper: { ...s.hyper!, vorbei: state.month },
    ...(v ? { venture: { ...v, paper, next: state.month + 9, log: [...v.log, { stage: v.stage, month: state.month, lead: "", amount: 0, post: Math.round(paper), down: true }] } } : {}),
  };
  notes.push(`${s.name}: Der Hype ist vorbei.${v ? ` Die Bewertung fällt von ${mio(v.paper)} auf ${mio(paper)}.` : ""}`);
  state.news.unshift({ month: state.month, title: `Katerstimmung bei ${s.name}`, text: "Der Hype ist vorbei, die Investoren rechnen wieder nach.", startupIds: [s.id] });
  ctx.lesson("blase");
  fragen(ctx, next, "platzt");
}

// ---------------------------------------------------------------------------
// Bieterstreit
// ---------------------------------------------------------------------------

export interface Bieter {
  lead: string;
  preMoney: number;
  pref: number;
  seat: boolean;
  /** Kauft dir zusätzlich so viel Prozent deines Anteils zum selben Preis ab. */
  kauft: number;
  wunsch: string;
  /** Eines der großen Häuser (haeuser.ts), und wie viel es gibt, wenn es nicht der übliche Betrag ist. */
  haus?: string;
  betrag?: number;
  /** Dieser Investor macht den Markt der Firma größer. */
  raum?: number;
}

/** Drei Angebote für dieselbe Runde, die sich wirklich unterscheiden: Preis, Ruhe oder Geld für dich. */
export function bieterFuer(preMoney: number, names: string[], r: () => number): Bieter[] {
  const start = Math.floor(r() * names.length);
  const name = (i: number) => names[(start + i) % names.length]!;
  const rund = (v: number) => roundTo(v, 100_000);
  return [
    { lead: name(0), preMoney: rund(preMoney * (1.18 + r() * 0.12)), pref: 1.5, seat: true, kauft: 0, wunsch: "Höchster Preis. Dafür bekommt der Fonds bei einem schlechten Verkauf zuerst das Anderthalbfache zurück." },
    { lead: name(1), preMoney: rund(preMoney), pref: 1, seat: false, kauft: 0, raum: 1.25, wunsch: "Saubere Bedingungen, kein Sitz im Beirat. Kennt die Branche und macht Türen auf: Der Markt der Firma wächst mit." },
    { lead: name(2), preMoney: rund(preMoney * 0.95), pref: 1, seat: true, kauft: 25, wunsch: "Kauft dir zum selben Preis ein Viertel deiner Anteile ab. Das Geld gehört sofort dir oder deiner Holding." },
  ];
}

export const leadIdVon = (b: Pick<Bieter, "lead" | "haus">): string => (b.haus ? `haus-${b.haus}` : `growth-${b.lead.toLowerCase().replace(/[^a-z]+/g, "-")}`);

export function waehleBieter(ctx: Ctx, round: Round, i: number): void {
  const b = round.bieter?.[i];
  if (!b) return ctx.fail("Dieses Angebot gibt es nicht.");
  Object.assign(round, {
    lead: b.lead,
    leadId: leadIdVon(b),
    preMoney: b.preMoney,
    ...(b.betrag ? { amount: b.betrag } : {}),
    gewaehlt: i,
    terms: { ...round.terms!, pref: b.pref, seat: b.seat },
  });
}

export interface HypeView {
  trend: string;
  /** Kein Trend trägt sie, sondern ihr eigenes Geschäft. */
  eigen: boolean;
  phase: string;
  /** Monate seit Beginn und bis zum Ende des Trends (nur solange er der aktuelle ist). */
  seit: number;
  rest: number | null;
  laeuft: boolean;
  brennt: string;
  frage?: { art: "streit" | "platzt"; titel: string; text: string; bis: number; options: HypeOption[] };
}

export function hypeView(state: GameState, s: Startup): HypeView | null {
  const h = s.hyper;
  if (!h || s.status !== "active") return null;
  const t = trendOf(state);
  const eigener = t.trend.id === h.trend;
  const f = h.frage ? FRAGE[h.frage.art] : undefined;
  const flow = s.metrics.revenue * s.metrics.grossMargin - s.metrics.opex;
  return {
    trend: TRENDS.find((x) => x.id === h.trend)?.name ?? modellVon(s).name,
    eigen: h.trend === "",
    phase: eigener ? PHASE_TEXT[t.phase] : "vorbei",
    seit: state.month - h.since,
    rest: eigener ? t.rest : null,
    laeuft: h.vorbei === undefined,
    brennt: flow < 0 ? `Die Firma gibt ${eur(-flow)} im Monat mehr aus, als sie verdient.` : "Die Firma verdient trotz des Tempos Geld.",
    ...(f ? { frage: { art: h.frage!.art, titel: f.titel(s), text: f.text, bis: h.frage!.bis, options: f.options } } : {}),
  };
}
