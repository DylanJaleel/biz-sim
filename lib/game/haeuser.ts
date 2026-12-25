import { ANKER, BANKEN, FONDSHAEUSER, INVESTOREN, type Investor } from "./haeuser-texte";
import { imHype, type Bieter } from "./hyper";
import { mnaRandom } from "./lbo";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { modellVon } from "./modell";
import { rang } from "./ruf";
import { bekannter, bekanntheitsStufe } from "./ruhm";
import { applyDelta } from "./sim";
import { kasseVon, zahleAus } from "./scout";
import { zahlerVon } from "./studio";
import type { Delta, GameState, Holder, Round, Startup } from "./types";
import { companyValue, ventureEligible } from "./venture";

// Die großen Häuser im Gesellschafterkreis: Sie melden sich, wenn eine Firma zu ihnen passt, bieten in
// Runden mit, bringen jeder etwas anderes und fragen nach einem Jahr, ob es sich gelohnt hat.
// Nach dem Börsengang übernehmen die großen Fonds und Vermögensverwalter.

export const HAEUSER = {
  /** Ab so viel Interesse bietet ein Haus mit. */
  ab: 60,
  /** Höchstens so viele Häuser in einer Runde. */
  proRunde: 2,
  /** Ein Gespräch hebt das Interesse so weit und hält so lange; so oft kannst du dasselbe Haus einladen. */
  gespraech: { plus: 12, monate: 9, pause: 6 },
  pruefung: 12,
  sog: 6,
  yc: { geld: 460_000, bewertung: 6_500_000, demo: 3, chance: 0.3 },
  rueckkauf: 0.85,
  abschlag: 0.92,
  sperre: 6,
  treu: 55,
} as const;

export interface HausStand {
  id: string;
  seit: number;
  /** Bewertung beim Einstieg. */
  ein: number;
  /** Monat des nächsten Gesprächs. */
  pruef: number;
}
export interface Haeuser {
  drin: HausStand[];
  geladen?: { id: string; month: number }[];
  frage?: { haus: string; art: "tempo" | "hilfe"; bis: number };
  /** Y Combinator: Einladung bis, danach der Monat der Vorstellung. */
  yc?: { bis?: number; demo?: number };
}
export type HausWahl = "tempo" | "plan" | "kaufen" | "kunden" | "leute" | "runde";
export type HausAction =
  | { type: "haus"; startupId: string; move: "einladen"; haus: string }
  | { type: "haus"; startupId: string; move: "antwort"; wahl: HausWahl }
  | { type: "haus"; startupId: string; move: "yc"; ja: boolean };

export const hausDef = (id: string): Investor | undefined => INVESTOREN.find((h) => h.id === id);
export const holderId = (haus: string) => `haus-${haus}`;
const hausVon = (leadId: string) => (leadId.startsWith("haus-") ? hausDef(leadId.slice(5)) : undefined);
const stand = (s: Startup): Haeuser => s.haeuser ?? { drin: [] };
const holder = (s: Startup, haus: string): Holder | undefined => s.capTable.find((h) => h.id === holderId(haus));
/** Wer geht, räumt auch den Sitz im Beirat. */
const sitzFrei = (s: Startup, name: string): Startup["board"] => s.board.map((b) => (b.seat === "vc" && b.title === name ? { ...b, title: "Unabhängiges Mitglied", zusage: undefined } : b));
const pctText = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })}\u00a0%`;
const monatlich = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })}\u00a0%`;

// ---------------------------------------------------------------------------
// Interesse
// ---------------------------------------------------------------------------

export interface Interesse {
  punkte: number;
  gruende: { text: string; plus: number }[];
  /** Warum das Haus heute gar nicht hinschaut. */
  sperre?: string;
}

export function interesse(state: GameState, s: Startup, h: Investor): Interesse {
  const wert = companyValue(s);
  const m = s.metrics;
  const z = stand(s);
  const gruende: Interesse["gruende"] = [];
  const dazu = (plus: number, text: string) => plus !== 0 && gruende.push({ plus: Math.round(plus), text });
  // Wer viel zu langsam wächst, verliert sie, egal wie gut der Rest ist.
  dazu(Math.max(-20, Math.min(38, -20 + (58 * m.growth) / (h.tempo * 1.2))), `Wachstum ${monatlich(m.growth)} im Monat, gesucht sind ${monatlich(h.tempo)}`);
  dazu(Math.max(-15, Math.min(22, m.axes.product - h.produkt + 12)), `Produkt ${Math.round(m.axes.product)} von 100, gesucht sind ${h.produkt}`);
  const modell = modellVon(s);
  dazu(h.liebt.includes(modell.id) ? 16 : -6, h.liebt.includes(modell.id) ? `${modell.name} ist ihr Lieblingsfeld` : `${modell.name} liegt ihnen nicht`);
  dazu(bekanntheitsStufe(state) * 4, "Man kennt deinen Namen");
  if (imHype(s)) dazu(14, "Die Firma startet gerade durch");
  if (z.geladen?.some((g) => g.id === h.id && state.month - g.month < HAEUSER.gespraech.monate)) dazu(HAEUSER.gespraech.plus, "Ihr habt vor Kurzem gesprochen");
  if (z.drin.some((d) => d.id === h.id)) dazu(10, "Sie sind schon dabei und kennen die Zahlen");
  else if (z.drin.length > 0) dazu(8, `${hausDef(z.drin[0]!.id)?.name} ist schon dabei`);
  const punkte = Math.max(0, Math.min(100, gruende.reduce((n, g) => n + g.plus, 0)));
  const sperre = wert < h.von ? `Steigt erst ab ${mio(h.von)} Firmenwert ein, heute sind es ${mio(wert)}.` : wert > h.bis ? "Die Firma ist für sie schon zu groß." : undefined;
  return { punkte, gruende, ...(sperre ? { sperre } : {}) };
}

/** Nimmt die interessierten Häuser in die Angebote einer Runde auf. Ohne Interesse bleibt alles, wie es war. */
export function mitHaeusern(state: GameState, s: Startup, pre: number, betrag: number, basis: Bieter[]): Bieter[] {
  const r = mnaRandom(state, `haeuser|${s.id}|${state.month}`);
  const kommen = INVESTOREN.filter((h) => h.id !== "yc")
    .map((h) => ({ h, i: interesse(state, s, h), w: r() }))
    .filter((x) => !x.i.sperre && x.i.punkte >= HAEUSER.ab && x.w < (x.i.punkte - 35) / 50)
    // Nicht immer dieselben zwei: Wer gerade Zeit und Geld hat, wechselt.
    .sort((a, b) => b.i.punkte - b.w * 40 - (a.i.punkte - a.w * 40))
    .slice(0, HAEUSER.proRunde)
    .map(({ h }): Bieter => {
      const preMoney = roundTo(pre * (1 + (h.preis - 1) * (0.7 + r() * 0.6)), 100_000);
      // Mehr als ein gutes Drittel der Firma nimmt auch SoftBank nicht.
      return { lead: h.name, haus: h.id, preMoney, betrag: Math.min(roundTo(betrag * h.geld, 100_000), roundTo(preMoney * 0.5, 100_000)), pref: h.pref, seat: h.sitz, kauft: 0, wunsch: `${h.bringt} Dafür: ${h.verlangt}` };
    });
  if (kommen.length === 0) return basis;
  // Die Angebote vom Markt behalten ihren Platz: Wer nicht wählt, bekommt keines der großen Häuser geschenkt.
  return [...basis, ...kommen];
}

// ---------------------------------------------------------------------------
// Einstieg
// ---------------------------------------------------------------------------

const BRINGT: Record<string, { delta?: Delta; schub?: number; monate?: number; raum?: number; kunde?: number }> = {
  yc: { delta: { axes: { product: 6 } } },
  accel: { raum: 1.4, delta: { axes: { market: 4 } } },
  a16z: { schub: 0.01, monate: 8, delta: { axes: { market: 6, management: 4 }, morale: 4 } },
  sequoia: { schub: 0.005, monate: 12, delta: { axes: { finance: 6, management: 4 }, morale: 4 } },
  founders: { delta: { axes: { product: 10 }, trust: 6 } },
  catalyst: { kunde: 0.08, raum: 1.2, delta: { axes: { market: 5 } } },
  tiger: {},
  softbank: { schub: 0.014, monate: 10, raum: 1.3, delta: { morale: -3 } },
};

const mitSchub = (s: Startup, id: `haus-${string}`, month: number, left: number, growth: number): Startup => ({ ...s, push: [...(s.push ?? []).filter((p) => p.id !== id), { id, month, left, growth }] });

/** Die Runde ist zu: Das Haus zieht ein, bringt mit, was es kann, und die Zeitungen schreiben. */
export function hausSteigtEin(ctx: Ctx, startupId: string, round: Round, notes: string[]): void {
  const h = hausVon(round.leadId);
  const { state } = ctx;
  const s = state.startups.find((x) => x.id === startupId);
  if (!h || !s) return;
  const z = stand(s);
  const neu = !z.drin.some((d) => d.id === h.id);
  const post = round.preMoney + round.amount;
  let next: Startup = {
    ...s,
    haeuser: { ...z, drin: neu ? [...z.drin, { id: h.id, seit: state.month, ein: post, pruef: state.month + HAEUSER.pruefung }] : z.drin.map((d) => (d.id === h.id ? { ...d, pruef: state.month + HAEUSER.pruefung } : d)) },
  };
  if (!neu) {
    ctx.replace(next);
    notes.push(`${s.name}: ${h.name} legt nach.`);
    return;
  }
  next = bringt(next, h, state.month);
  ctx.replace(next);
  ctx.reputation(2);
  bekannter(ctx, 3, `${h.name} steigt bei ${s.name} ein`);
  ctx.lesson("grosse_haeuser");
  const text = `${h.name} führt die Runde bei ${s.name} an und bewertet die Firma mit ${mio(post)}. ${h.stil}`;
  notes.push(`${h.name} steigt bei ${s.name} ein. ${h.bringt}`);
  state.news.unshift({ month: state.month, title: `${h.name} steigt bei ${s.name} ein`, text, startupIds: [s.id] });
}

function bringt(s: Startup, h: Investor, month: number): Startup {
  const b = BRINGT[h.id] ?? {};
  let next = b.delta ? applyDelta(s, b.delta) : s;
  if (b.raum) next = { ...next, raum: (next.raum ?? 1) * b.raum };
  if (b.kunde) next = { ...next, metrics: { ...next.metrics, topCustomer: Math.max(0.03, next.metrics.topCustomer - b.kunde) } };
  // Die Schlagzeile allein zieht Kunden und Bewerber an; manche Häuser legen eigenes Tempo drauf.
  return mitSchub(next, `haus-${h.id}`, month, b.monate ?? HAEUSER.sog, 0.004 + (b.schub ?? 0));
}

// ---------------------------------------------------------------------------
// Was du tun kannst
// ---------------------------------------------------------------------------

export function einladenSperre(state: GameState, s: Startup, h: Investor): string | null {
  const war = stand(s).geladen?.find((g) => g.id === h.id);
  if (war && state.month - war.month < HAEUSER.gespraech.pause) return `Wieder in ${HAEUSER.gespraech.pause - (state.month - war.month)} Monaten`;
  if (companyValue(s) < h.von * 0.5) return `Nimmt den Termin erst ab ${mio(h.von * 0.5)} Firmenwert`;
  if (companyValue(s) > h.bis) return "Die Firma ist zu groß für sie";
  return null;
}

/** Wie wahrscheinlich ein Haus sich mit deinem Plan zufriedengibt. */
export const planChance = (state: GameState, s: Startup): number => Math.min(0.9, 0.2 + rang(state) / 250 + (s.metrics.trust - 40) / 300 + (s.metrics.revenue * s.metrics.grossMargin > s.metrics.opex ? 0.15 : 0));

export function rueckkaufPreis(s: Startup, haus: string): number {
  return roundTo(((holder(s, haus)?.pct ?? 0) / 100) * companyValue(s) * HAEUSER.rueckkauf, 1_000);
}

export function playHaus(ctx: Ctx, s: Startup, a: HausAction): void {
  const { state } = ctx;
  if (s.status !== "active") return ctx.fail("Diese Firma gehört dir nicht.");
  const z = stand(s);
  if (a.move === "einladen") {
    const h = hausDef(a.haus);
    if (!h || h.id === "yc" || !ventureEligible(s) || s.notiert) return ctx.fail("Dieses Haus kommt für die Firma nicht infrage.");
    const why = einladenSperre(state, s, h);
    if (why) return ctx.fail(`${h.name}: ${why}.`);
    ctx.spend("ventureRound", `Gespräch mit ${h.name}`, 1);
    ctx.replace({ ...s, haeuser: { ...z, geladen: [...(z.geladen ?? []).filter((g) => g.id !== h.id), { id: h.id, month: state.month }] } });
    return;
  }
  if (a.move === "yc") {
    if (z.yc?.bis === undefined) return ctx.fail("Es liegt keine Einladung vor.");
    if (a.ja) ctx.spend("ventureRound", `Y Combinator: ${s.name}`, 1);
    ycAntwort(ctx, s, a.ja);
    return;
  }
  const f = z.frage;
  if (!f) return ctx.fail("Gerade wartet kein Haus auf eine Antwort.");
  const erlaubt: HausWahl[] = f.art === "tempo" ? ["tempo", "plan", "kaufen"] : ["kunden", "leute", "runde"];
  if (!erlaubt.includes(a.wahl)) return ctx.fail("Diese Antwort gibt es nicht.");
  if (a.wahl === "kaufen") {
    const preis = rueckkaufPreis(s, f.haus);
    const von = zahlerVon(state, s);
    if (kasseVon(state, von) < preis) return ctx.fail(`Dafür fehlen ${eur(preis - kasseVon(state, von))}.`);
  }
  ctx.spend("ventureRound", `${s.name}: Gespräch mit ${hausDef(f.haus)!.name}`, 1);
  antworte(ctx, s, a.wahl);
}

function antworte(ctx: Ctx, s: Startup, wahl: HausWahl | "still", notes?: string[]): void {
  const { state } = ctx;
  const z = stand(s);
  const f = z.frage!;
  const h = hausDef(f.haus)!;
  const ruhe = (monate: number): Haeuser => ({ ...z, frage: undefined, drin: z.drin.map((d) => (d.id === h.id ? { ...d, pruef: state.month + monate } : d)) });
  let text = "";
  if (wahl === "tempo") {
    const kosten = roundTo(Math.max(5_000, s.metrics.opex * 0.08), 1_000);
    ctx.replace(mitSchub({ ...applyDelta(s, { opex: kosten, morale: -6 }), haeuser: ruhe(12) }, "haus-tempo", state.month, 8, 0.012));
    text = `Ihr stellt ein und gebt mehr für Werbung aus: ${eur(kosten)} mehr Kosten im Monat, dafür acht Monate lang 1,2 Punkte mehr Wachstum. ${h.name} ist zufrieden, das Team stöhnt.`;
  } else if (wahl === "plan") {
    const r = mnaRandom(state, `hausplan|${s.id}|${h.id}|${state.month}`);
    if (r() < planChance(state, s)) {
      ctx.replace({ ...applyDelta(s, { trust: 5, morale: 2 }), haeuser: ruhe(18) });
      text = `${h.person} hört zu, stellt zwei harte Fragen und nickt. ${h.name} lässt euch anderthalb Jahre in Ruhe.`;
    } else {
      steigtAus(ctx, s, h, `${h.person} glaubt den Plan nicht.`);
      return;
    }
  } else if (wahl === "kaufen") {
    const preis = rueckkaufPreis(s, h.id);
    const pct = holder(s, h.id)?.pct ?? 0;
    zahleAus(state, zahlerVon(state, s), -preis);
    ctx.replace({ ...s, board: sitzFrei(s, h.name), stake: s.stake + pct, playerCost: (s.playerCost ?? 0) + preis, capTable: s.capTable.filter((x) => x.id !== holderId(h.id)), haeuser: { ...z, frage: undefined, drin: z.drin.filter((d) => d.id !== h.id) } });
    text = `Du kaufst ${h.name} die ${pctText(pct)} für ${eur(preis)} ab. Dir gehören jetzt ${pctText(s.stake + pct)}. Der große Name ist weg, der Druck auch.`;
  } else if (wahl === "kunden") {
    ctx.replace({ ...applyDelta(s, { revenuePct: 0.05, axes: { market: 4 } }), haeuser: ruhe(12) });
    text = `${h.name} öffnet drei Türen, zwei davon unterschreiben. 5 % mehr Umsatz.`;
  } else if (wahl === "leute") {
    ctx.replace({ ...applyDelta(s, { opex: roundTo(Math.min(40_000, s.metrics.opex * 0.03), 1_000), morale: 5, axes: { management: 9, product: 3 } }), haeuser: ruhe(12) });
    text = `Zwei erfahrene Leute aus dem Netz von ${h.name} fangen an. Die Führung wird deutlich stärker.`;
  } else if (wahl === "runde") {
    ctx.replace({ ...s, haeuser: ruhe(12), flags: [...s.flags.filter((x) => x !== "investor_intro"), "investor_intro"], ...(s.venture ? { venture: { ...s.venture, next: Math.min(s.venture.next, state.month + 1) } } : {}) });
    text = `${h.person} ruft fünf Fonds an. Die nächste Runde kann sofort beginnen, und ihr geht mit einer Empfehlung hinein.`;
  } else if (f.art === "hilfe") {
    ctx.replace({ ...s, haeuser: ruhe(12) });
    return;
  } else if (h.id === "tiger" || h.id === "a16z" || h.id === "softbank") {
    steigtAus(ctx, s, h, "Auf die Nachfrage kam keine Antwort.", notes);
    return;
  } else {
    ctx.replace({ ...applyDelta(s, { trust: -6 }), haeuser: ruhe(6) });
    text = `Auf die Nachfrage von ${h.name} kam keine Antwort. ${h.person} meldet sich in einem halben Jahr wieder, der Ton wird kühler.`;
  }
  notes?.push(`${s.name}: ${text}`);
  ctx.mail({ kind: "round", from: `${h.person}, ${h.name}`, subject: `${s.name}: So geht es weiter`, body: text, startupId: s.id });
}

/** Das Haus verkauft an einen Zweitmarkt-Fonds. Alle sehen es, und die Bewertung gibt nach. */
function steigtAus(ctx: Ctx, s: Startup, h: Investor, grund: string, notes?: string[]): void {
  const { state } = ctx;
  const z = stand(s);
  const alt = holder(s, h.id);
  const markt = s.capTable.find((x) => x.id === "zweitmarkt");
  const capTable = s.capTable
    .filter((x) => x.id !== holderId(h.id) && x.id !== "zweitmarkt")
    .concat(alt ? [{ id: "zweitmarkt", name: "Lexington Partners", kind: "investor", pct: alt.pct + (markt?.pct ?? 0), pref: (alt.pref ?? 0) + (markt?.pref ?? 0) }] : []);
  ctx.replace({
    ...applyDelta(s, { morale: -5, axes: { finance: -3 } }),
    capTable,
    board: sitzFrei(s, h.name),
    ...(s.venture ? { venture: { ...s.venture, paper: Math.round(s.venture.paper * HAEUSER.abschlag) } } : {}),
    haeuser: { ...z, frage: undefined, drin: z.drin.filter((d) => d.id !== h.id) },
  });
  const text = `${grund} ${h.name} verkauft die ${pctText(alt?.pct ?? 0)} an Lexington Partners, einen Fonds für gebrauchte Anteile. Die Bewertung gibt um 8 % nach.`;
  notes?.push(`${s.name}: ${text}`);
  state.news.unshift({ month: state.month, title: `${h.name} steigt bei ${s.name} aus`, text: "Kein gutes Zeichen, sagen andere Investoren und rechnen nach.", startupIds: [s.id] });
  ctx.mail({ kind: "round", from: `${h.person}, ${h.name}`, subject: `${s.name}: Wir steigen aus`, body: text, startupId: s.id });
}

function ycAntwort(ctx: Ctx, s: Startup, ja: boolean): void {
  const { state } = ctx;
  const z = stand(s);
  if (!ja) {
    ctx.replace({ ...s, haeuser: { ...z, yc: {} } });
    return;
  }
  const h = hausDef("yc")!;
  const post = ycBewertung(s);
  const keep = 1 - HAEUSER.yc.geld / post;
  const next: Startup = {
    ...s,
    stake: s.stake * keep,
    capTable: [...s.capTable.map((x) => ({ ...x, pct: x.pct * keep })), { id: holderId("yc"), name: h.name, kind: "investor", pct: (1 - keep) * 100, pref: HAEUSER.yc.geld }],
    metrics: { ...s.metrics, cash: s.metrics.cash + HAEUSER.yc.geld },
    haeuser: { ...z, yc: { demo: state.month + HAEUSER.yc.demo }, drin: [...z.drin, { id: "yc", seit: state.month, ein: post, pruef: state.month + 24 }] },
  };
  ctx.replace(bringt(next, h, state.month));
  ctx.reputation(1);
  bekannter(ctx, 2, `${s.name} bei Y Combinator`);
  ctx.lesson("grosse_haeuser");
  state.news.unshift({ month: state.month, title: `${s.name} zieht für drei Monate nach San Francisco`, text: "Y Combinator nimmt nur rund eine von hundert Firmen.", startupIds: [s.id] });
}
export const ycBewertung = (s: Startup): number => roundTo(Math.max(HAEUSER.yc.bewertung, companyValue(s) * 1.25), 100_000);

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

export function haeuserMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const id of state.startups.filter((s) => s.status === "active" && !s.corporate).map((s) => s.id)) {
    const hole = () => state.startups.find((x) => x.id === id)!;
    if (hole().notiert) {
      anDerBoerse(ctx, hole(), notes);
      continue;
    }
    const s = hole();
    const z = s.haeuser;
    if (z?.frage && state.month > z.frage.bis) antworte(ctx, s, "still", notes);
    else if (z?.yc?.bis !== undefined && state.month > z.yc.bis) ctx.replace({ ...s, haeuser: { ...z, yc: {} } });
    else if (z?.yc?.demo === state.month) demoTag(ctx, s, notes);
    else if (!z?.yc) ycEinladung(ctx, s);
    gespraech(ctx, hole());
  }
}

function ycEinladung(ctx: Ctx, s: Startup): void {
  const { state } = ctx;
  if (!ventureEligible(s) || s.flags.includes("round_open") || s.venture?.prep) return;
  const h = hausDef("yc")!;
  const i = interesse(state, s, h);
  if (i.sperre || i.punkte < HAEUSER.ab || mnaRandom(state, `yc|${s.id}|${state.month}`)() > HAEUSER.yc.chance) return;
  ctx.replace({ ...s, haeuser: { ...stand(s), yc: { bis: state.month + 1 } } });
  ctx.mail({
    kind: "round",
    from: `${h.person}, ${h.name}`,
    subject: `${s.name}: Drei Monate San Francisco?`,
    body: `Wir haben uns ${s.name} angesehen und möchten euch in den nächsten Jahrgang aufnehmen. Ihr bekommt ${eur(HAEUSER.yc.geld)} für ${pctText((HAEUSER.yc.geld / ycBewertung(s)) * 100)} der Firma, drei Monate Training und am Ende eine Vorstellung vor hundert Investoren. Antworte auf der Seite der Firma unter „Gesellschafter“, sonst geht der Platz an jemand anderen.`,
    startupId: s.id,
    action: "haus",
  });
}

function demoTag(ctx: Ctx, s: Startup, notes: string[]): void {
  const { state } = ctx;
  const z = stand(s);
  ctx.replace(
    mitSchub(
      {
        ...applyDelta(s, { axes: { product: 8, market: 4 }, morale: 6 }),
        haeuser: { ...z, yc: {} },
        flags: [...s.flags.filter((f) => f !== "investor_intro"), "investor_intro"],
        ...(s.venture ? { venture: { ...s.venture, next: Math.min(s.venture.next, state.month + 2) } } : {}),
      },
      "haus-yc",
      state.month,
      8,
      0.012,
    ),
  );
  const text = `${s.name} stand zwei Minuten auf der Bühne von Y Combinator, danach wollten elf Investoren sprechen. Das Produkt ist in den drei Monaten spürbar besser geworden, und die nächste Runde kann bald beginnen.`;
  notes.push(text);
  ctx.mail({ kind: "round", from: `${s.name}, Geschäftsführung`, subject: `${s.name}: Der Vorstellungstag in San Francisco`, body: text, startupId: s.id });
}

function gespraech(ctx: Ctx, s: Startup): void {
  const { state } = ctx;
  const z = s.haeuser;
  if (!z || z.frage || z.drin.length === 0) return;
  // Wer keine Anteile mehr hat, etwa nach einer Zusammenlegung, redet nicht mehr mit.
  const drin = z.drin.filter((d) => holder(s, d.id));
  const dran = drin.find((d) => d.pruef <= state.month);
  if (!dran || state.startups.filter((x) => x.status === "active" && x.haeuser?.frage).length >= 2) {
    if (drin.length !== z.drin.length) ctx.replace({ ...s, haeuser: { ...z, drin } });
    return;
  }
  const h = hausDef(dran.id)!;
  const art = s.metrics.growth >= h.ziel ? "hilfe" : "tempo";
  ctx.replace({ ...s, haeuser: { ...z, drin, frage: { haus: h.id, art, bis: state.month + 1 } } });
  const wert = companyValue(s);
  ctx.mail({
    kind: "round",
    from: `${h.person}, ${h.name}`,
    subject: art === "hilfe" ? `${s.name}: Womit können wir helfen?` : `${s.name}: Wir müssen über das Tempo reden`,
    body: `${art === "hilfe" ? `${s.name} wächst um ${monatlich(s.metrics.growth)} im Monat, das ist mehr, als wir erwartet haben.` : `${s.name} wächst noch um ${monatlich(s.metrics.growth)} im Monat. Vereinbart hatten wir ${monatlich(h.ziel)}.`} Beim Einstieg war die Firma ${mio(dran.ein)} wert, heute sind es ${mio(wert)}. ${art === "hilfe" ? "Ein Wunsch ist frei." : "Sag uns, wie es weitergeht."} Antworte auf der Seite der Firma unter „Gesellschafter“.`,
    startupId: s.id,
    action: "haus",
  });
}

// ---------------------------------------------------------------------------
// An der Börse
// ---------------------------------------------------------------------------

export interface Fondsanteil {
  id: string;
  name: string;
  kurz: string;
  farbe: string;
  stil: string;
  pct: number;
  treu: boolean;
}

/** Wer bei diesem Börsenwert dabei ist, beim ersten Handelstag. */
export const fondsFuer = (kurs: number): string[] => FONDSHAEUSER.filter((f) => kurs >= f.ab).map((f) => f.id);

/** Teilt den Streubesitz auf die großen Fonds auf; der Rest sind Privatanleger und kleinere Fonds. */
export function fondsAnteile(s: Startup): Fondsanteil[] {
  const n = s.notiert;
  const frei = s.capTable.find((h) => h.id === "boerse")?.pct ?? 0;
  if (!n || frei <= 0) return [];
  const drin = n.fonds ?? fondsFuer(n.kurs);
  const anker = n.bank ? ANKER[n.bank] : undefined;
  const liste = FONDSHAEUSER.filter((f) => drin.includes(f.id)).map((f) => ({ id: f.id, name: f.name, kurz: f.kurz, farbe: f.farbe, stil: f.stil, pct: frei * f.teil, treu: f.treu }));
  if (anker) {
    const da = liste.find((f) => f.id === anker.id);
    if (da) da.pct += frei * anker.teil;
    else liste.push({ id: anker.id, name: anker.name, kurz: anker.kurz, farbe: anker.farbe, stil: anker.stil, pct: frei * anker.teil, treu: true });
  }
  return liste.sort((a, b) => b.pct - a.pct);
}

/** Der Gesellschafterkreis zum Anzeigen: Der Streubesitz wird aufgeschlüsselt. */
export function gesellschafter(s: Startup): Holder[] {
  const f = fondsAnteile(s);
  if (f.length === 0) return s.capTable;
  const rest = (s.capTable.find((h) => h.id === "boerse")?.pct ?? 0) - f.reduce((n, x) => n + x.pct, 0);
  return [
    ...s.capTable.filter((h) => h.id !== "boerse"),
    ...f.map((x): Holder => ({ id: `fonds-${x.id}`, name: x.name, kind: "investor", pct: x.pct })),
    { id: "boerse", name: "Privatanleger und kleinere Fonds", kind: "investor", pct: rest },
  ];
}

/** Stimmen der Fonds, die zur Führung halten, solange sie ihr vertrauen. */
export const treueStimmen = (s: Startup): number => (s.metrics.trust >= HAEUSER.treu ? fondsAnteile(s).reduce((n, f) => n + (f.treu ? f.pct : 0), 0) : 0);

function anDerBoerse(ctx: Ctx, s: Startup, notes: string[]): void {
  const { state } = ctx;
  const n = s.notiert!;
  let next = s;
  // Nach der Sperrfrist machen die Wagniskapitalgeber Kasse. Sequoia bleibt gern länger.
  const gehen = (s.haeuser?.drin ?? []).filter((d) => d.id !== "sequoia" && holder(s, d.id));
  if (state.month >= n.seit + HAEUSER.sperre && gehen.length > 0) {
    const pct = gehen.reduce((sum, d) => sum + holder(s, d.id)!.pct, 0);
    const namen = gehen.map((d) => hausDef(d.id)!.name).join(" und ");
    const mal = Math.max(...gehen.map((d) => n.kurs / Math.max(1, d.ein)));
    next = {
      ...s,
      capTable: s.capTable.filter((h) => !gehen.some((d) => h.id === holderId(d.id))).map((h) => (h.id === "boerse" ? { ...h, pct: h.pct + pct } : h)),
      haeuser: { drin: s.haeuser!.drin.filter((d) => !gehen.includes(d)) },
      notiert: { ...n, kurs: roundTo(n.kurs * 0.97, 10_000) },
    };
    const text = `Die Sperrfrist ist vorbei: ${namen} ${gehen.length > 1 ? "verkaufen" : "verkauft"} ${pctText(pct)} über die Börse${mal > 1.2 ? `, bis zum ${mal.toLocaleString("de-DE", { maximumFractionDigits: 1 })}-Fachen des Einstiegs` : ""}. Der Kurs gibt kurz nach.`;
    notes.push(`${s.name}: ${text}`);
    ctx.mail({ kind: "exit", from: `${s.name}, Investor Relations`, subject: `${s.name}: Die ersten Investoren machen Kasse`, body: text, startupId: s.id });
  } else if (s.haeuser?.frage) next = { ...s, haeuser: { drin: s.haeuser.drin } };
  const drin = n.fonds ?? fondsFuer(n.kurs);
  const kommt = FONDSHAEUSER.find((f) => !drin.includes(f.id) && n.kurs >= f.ab * 1.05);
  const geht = FONDSHAEUSER.find((f) => drin.includes(f.id) && n.kurs < f.ab * 0.7);
  if (kommt || geht) {
    const f = (kommt ?? geht)!;
    next = { ...next, notiert: { ...next.notiert!, fonds: kommt ? [...drin, f.id] : drin.filter((x) => x !== f.id), kurs: roundTo(next.notiert!.kurs * (kommt ? 1.02 : 0.98), 10_000) } };
    const pct = fondsAnteile(next).find((x) => x.id === f.id)?.pct ?? 0;
    const text = kommt ? `${f.name} kauft sich mit ${pctText(pct)} ein. ${f.stil} Der Kurs steigt um 2 %.` : `${f.name} verkauft. Die Firma ist für das Haus zu klein geworden, der Kurs gibt um 2 % nach.`;
    notes.push(`${s.name}: ${text}`);
    ctx.mail({ kind: "news", from: `${s.name}, Investor Relations`, subject: kommt ? `${f.name} ist jetzt Aktionär von ${s.name}` : `${f.name} verkauft ${s.name}`, body: text, startupId: s.id });
    ctx.lesson("streubesitz");
  } else if (!n.fonds) next = { ...next, notiert: { ...next.notiert!, fonds: drin } };
  if (next !== s) ctx.replace(next);
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface HaeuserView {
  drin: { id: string; name: string; kurz: string; farbe: string; person: string; seit: number; pct: number; wert: number; ein: number; stil: string; erwartet: string; gut: boolean; pruef: number; wartet: boolean; geht?: string }[];
  schauen: { id: string; name: string; kurz: string; farbe: string; ort: string; stil: string; bringt: string; verlangt: string; punkte: number; gruende: Interesse["gruende"]; sperre?: string; einladen: string | null }[];
  fonds: Fondsanteil[];
  bank?: { name: string; kurz: string; farbe: string };
  frage?: { haus: string; kurz: string; farbe: string; person: string; titel: string; text: string; bis: number; options: { id: HausWahl; label: string; text: string; sperre?: string }[] };
  yc?: { bis: number; geld: number; pct: number; bleibt: number };
  demo?: number;
  ab: number;
}

export function haeuserView(state: GameState, s: Startup): HaeuserView | null {
  if (s.status !== "active" || s.corporate) return null;
  const z = stand(s);
  const wert = companyValue(s);
  const jung = ventureEligible(s) && !s.notiert;
  if (!jung && !s.notiert && z.drin.length === 0) return null;
  const f = z.frage;
  const h = f && hausDef(f.haus);
  const preis = f ? rueckkaufPreis(s, f.haus) : 0;
  const da = kasseVon(state, zahlerVon(state, s));
  const bank = BANKEN.find((b) => b.id === s.notiert?.bank);
  return {
    drin: z.drin.flatMap((d) => {
      const x = hausDef(d.id);
      const a = holder(s, d.id);
      return x && a
        ? [{ id: x.id, name: x.name, kurz: x.kurz, farbe: x.farbe, person: x.person, seit: d.seit, pct: a.pct, wert: (a.pct / 100) * wert, ein: d.ein, stil: x.stil, erwartet: `${monatlich(x.ziel)} Wachstum im Monat, heute sind es ${monatlich(s.metrics.growth)}`, gut: s.metrics.growth >= x.ziel, pruef: d.pruef, wartet: f?.haus === d.id, geht: s.notiert ? (d.id === "sequoia" ? "Hält auch nach dem Börsengang" : "Verkauft nach der Sperrfrist") : undefined }]
        : [];
    }),
    schauen: jung && !s.gang
      ? INVESTOREN.filter((x) => x.id !== "yc" && !z.drin.some((d) => d.id === x.id))
          .map((x) => ({ x, i: interesse(state, s, x) }))
          .filter(({ x, i }) => !i.sperre || (wert < x.von && wert >= x.von * 0.25))
          .sort((a, b) => Number(Boolean(a.i.sperre)) - Number(Boolean(b.i.sperre)) || b.i.punkte - a.i.punkte)
          .slice(0, 3)
          .map(({ x, i }) => ({ id: x.id, name: x.name, kurz: x.kurz, farbe: x.farbe, ort: x.ort, stil: x.stil, bringt: x.bringt, verlangt: x.verlangt, ...i, einladen: einladenSperre(state, s, x) }))
      : [],
    fonds: fondsAnteile(s),
    ...(bank ? { bank: { name: bank.name, kurz: bank.kurz, farbe: bank.farbe } } : {}),
    ...(f && h
      ? {
          frage: {
            haus: h.name,
            kurz: h.kurz,
            farbe: h.farbe,
            person: h.person,
            bis: f.bis,
            titel: f.art === "hilfe" ? `${h.name} will helfen` : `${h.name} will mehr Tempo`,
            text: f.art === "hilfe" ? `${h.person} ist zufrieden und hat einen Wunsch frei. Was braucht ${s.name} am meisten?` : `${h.person} hatte ${monatlich(h.ziel)} Wachstum im Monat erwartet, es sind ${monatlich(s.metrics.growth)}. Was sagst du?`,
            options:
              f.art === "hilfe"
                ? [
                    { id: "kunden", label: "Türen zu Kunden", text: "5 % mehr Umsatz, sofort." },
                    { id: "leute", label: "Erfahrene Leute", text: "Führung +9, Produkt +3. Kostet etwas mehr Gehalt." },
                    { id: "runde", label: "Die nächste Runde", text: "Kann sofort beginnen, mit Empfehlung.", ...(s.venture ? {} : { sperre: "Die Firma ist noch nicht auf dem Wachstumspfad" }) },
                  ]
                : [
                    { id: "tempo", label: "Wir geben Gas", text: "8 % mehr Kosten auf Dauer, acht Monate lang 1,2 Punkte mehr Wachstum im Monat. Die Stimmung leidet." },
                    { id: "plan", label: "Wir bleiben beim Plan", text: `Überzeugt in ${Math.round(planChance(state, s) * 100)} von 100 Fällen, dann ist anderthalb Jahre Ruhe. Sonst steigt das Haus aus, und die Bewertung fällt um 8 %.` },
                    { id: "kaufen", label: "Ich kaufe euch raus", text: `${pctText(holder(s, h.id)?.pct ?? 0)} für ${eur(preis)}, 15 % unter Wert.`, ...(da < preis ? { sperre: `Es fehlen ${eur(preis - da)}` } : {}) },
                  ],
          },
        }
      : {}),
    ...(z.yc?.bis !== undefined ? { yc: { bis: z.yc.bis, geld: HAEUSER.yc.geld, pct: (HAEUSER.yc.geld / ycBewertung(s)) * 100, bleibt: s.stake * (1 - HAEUSER.yc.geld / ycBewertung(s)) } } : {}),
    ...(z.yc?.demo !== undefined ? { demo: z.yc.demo } : {}),
    ab: HAEUSER.ab,
  };
}
