import { controlPct } from "./captable";
import { covenantOutlook, COVENANTS, optionValues, templateTopic, themeOf, type ThemeId } from "./covenants";
import { covenantsOf } from "./engine";
import { hausDef } from "./haeuser";
import { bestOf } from "./judge";
import { eur, roundTo, type Ctx } from "./mna-core";
import { contactDef, personOf } from "./network";
import { applyDelta } from "./sim";
import { templateOf } from "./content";
import { fill } from "./templates";
import type { BoardItem, BoardMember, CovenantId, Fachrat, GameState, Holder, Interest, SeatId, Startup, Vote } from "./types";
import { LEAD_PARTNERS } from "./venture-config";

// Wer im Beirat sitzt, folgt aus den Anteilen: ab 10 % ein Sitz, dazu die
// Geschäftsführung, zugesagte Sitze und bis zu zwei Fachleute, die du berufst.

export const BEIRAT = { ab: 10, fachleute: 2, waerme: 40, jeKontakt: 3, geduld: 3, stimmen: 20 } as const;

type Fach = { was: string; themen: ThemeId[]; interests: Interest[] };
export const FACH: Record<string, Fach> = {
  steuer: { was: "Steuern und Ausschüttung", themen: ["ausschuettung"], interests: ["cash"] },
  vertrieb: { was: "Vertrieb und Preise", themen: ["vertrieb"], interests: ["customer", "growth"] },
  anwalt: { was: "Verträge und Führung", themen: ["governance"], interests: ["control"] },
  recruiter: { was: "Team und Einstellungen", themen: ["team"], interests: ["team"] },
  bank: { was: "Kredit und Finanzierung", themen: ["finanzierung"], interests: ["cash", "control"] },
  growth: { was: "Wachstum und Vertrieb", themen: ["vertrieb", "produkt"], interests: ["growth", "customer"] },
  einkauf: { was: "Einkauf und Krisen", themen: ["krise"], interests: ["cash", "customer"] },
  foerder: { was: "Entwicklung und Förderung", themen: ["produkt"], interests: ["product"] },
  wp: { was: "Zahlen und Ausschüttung", themen: ["ausschuettung", "finanzierung"], interests: ["cash", "control"] },
  kanzlei: { was: "Zukäufe und Verkauf", themen: ["zukauf"], interests: ["control"] },
  boutique: { was: "Zukäufe und Verkauf", themen: ["zukauf"], interests: ["growth", "control"] },
  levfin: { was: "Kredit und Finanzierung", themen: ["finanzierung"], interests: ["cash"] },
  interim: { was: "Krisen und Team", themen: ["krise", "team"], interests: ["team", "cash"] },
  kartell: { was: "Zukäufe und Aufsicht", themen: ["zukauf", "governance"], interests: ["control"] },
};

const pctText = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const vorname = (name: string) => name.replace(/^((Prof\.|Dr\.)\s*)+/g, "").split(" ")[0]!;
/** Wer selbst nie am Tisch sitzt: der Mitarbeiterpool, die Börse und alles, was ohnehin wie du stimmt. */
export const ohneSitz = (h: Holder): boolean => h.kind === "esop" || h.kind === "fund" || h.kind === "syndicate" || h.id === "boerse";
const mir = (s: Startup) => controlPct(s) + s.capTable.filter((h) => h.kind === "syndicate").reduce((n, h) => n + h.pct, 0);

/** Der Mensch hinter einem Anteil: jemand, den die Firma schon kennt, sonst die Partnerin des Fonds. */
function mensch(s: Startup, h: Holder): Omit<BoardMember, "seat"> {
  const da = s.board.find((b) => b.name === h.name || b.title === h.name);
  if (da) return { ...da, title: h.kind === "founder" || h.kind === "cofounder" ? (da.seat === "ceo" ? "Gesellschafter" : da.title) : da.title };
  if (h.kind === "vc" || h.kind === "investor") {
    const haus = h.id.startsWith("haus-") ? hausDef(h.id.slice(5)) : undefined;
    let n = 0;
    for (const c of h.id + s.id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    const name = haus?.person ?? LEAD_PARTNERS[n % LEAD_PARTNERS.length]!;
    return { name, short: vorname(name), title: h.name, personality: "numbers", interests: ["growth", "cash"] };
  }
  const gruendung = h.kind === "founder" || h.kind === "cofounder";
  return { name: h.name, short: vorname(h.name), title: "Gesellschafter", personality: gruendung ? "doer" : "diplomat", interests: gruendung ? ["product", "team"] : ["cash", "growth"] };
}

const rolleVon = (h: Holder, familie: boolean): string =>
  h.kind === "vc" || h.kind === "investor" ? "Investor" : h.kind === "angel" ? "Angel" : h.kind === "founder" ? (familie ? "Familie" : "Gründung") : h.kind === "cofounder" ? (familie ? "Familie" : "Mitgründung") : "Gesellschafter";

/** Alle, die heute wirklich am Tisch sitzen, die Geschäftsführung zuerst. */
export function beirat(state: GameState, s: Startup): BoardMember[] {
  if (s.corporate) return s.board;
  const familie = s.flags.includes("mittelstand");
  const chef = s.board.find((b) => b.seat === "ceo")!;
  const chefAnteil = s.capTable.find((h) => h.name === chef.name && !ohneSitz(h));
  const chefPct = chefAnteil?.pct ?? 0;
  const out: BoardMember[] = [
    {
      ...chef,
      title: s.vorstand?.name === chef.name ? "Vorstand" : "Geschäftsführung",
      rolle: s.vorstand?.name === chef.name ? "Vorstand" : "Leitung",
      warum: chefPct >= BEIRAT.ab ? `Leitet die Firma und hält ${pctText(chefPct)}` : chefPct > 0.05 ? `Leitet die Firma, hält ${pctText(chefPct)}. Berichtet, stimmt nicht mit` : "Leitet die Firma, angestellt. Berichtet, stimmt nicht mit",
      stimmen: chefPct >= BEIRAT.ab ? BEIRAT.stimmen : 0,
    },
  ];
  const frei: SeatId[] = ["vc", "cto", "angel", "indep"];
  const setze = (m: Omit<BoardMember, "seat">, wunsch?: SeatId) => {
    const i = wunsch ? frei.indexOf(wunsch) : -1;
    const seat = i >= 0 ? frei.splice(i, 1)[0] : frei.shift();
    if (seat) out.push({ ...m, seat });
  };
  const zugesagt = s.board.filter((b) => b.zusage && b.seat !== "ceo");
  const grosse = s.capTable.filter((h) => !ohneSitz(h) && h !== chefAnteil && h.pct >= BEIRAT.ab).sort((a, b) => b.pct - a.pct);
  for (const h of grosse) {
    const m = mensch(s, h);
    const wunsch = s.board.find((b) => b.name === m.name)?.seat;
    setze({ ...m, zusage: undefined, rolle: rolleVon(h, familie), warum: `Sitzt hier wegen ${pctText(h.pct)}`, stimmen: BEIRAT.stimmen }, wunsch === "ceo" ? undefined : wunsch);
  }
  for (const b of zugesagt) if (!out.some((m) => m.name === b.name)) setze({ ...b, rolle: "Investor", warum: b.zusage, stimmen: BEIRAT.stimmen }, b.seat);
  for (const f of s.fachleute ?? []) {
    const c = state.contacts.find((x) => x.id === f.id);
    const fach = FACH[f.id];
    if (!c || !fach) continue;
    const p = personOf(state, c);
    setze({ name: p.name, short: vorname(p.name), title: p.role, personality: "numbers", interests: fach.interests, rolle: "Fachrat", warum: `Von dir berufen für ${fach.was}. Berät, stimmt nicht mit`, stimmen: 0 }, "indep");
  }
  return out;
}

/**
 * Deine Stimmen. Unter 50 % zählt im Beirat jeder Sitz gleich. Mit der Mehrheit
 * der Anteile wiegt dein Wort nach Prozenten: Dann entscheidest du.
 */
export function meineStimmen(s: Startup, tisch: BoardMember[]): number {
  const andere = tisch.reduce((n, m) => n + (m.stimmen ?? 0), 0);
  const p = Math.min(99, mir(s));
  if (andere === 0 || p <= 50) return BEIRAT.stimmen;
  return Math.min(120, Math.max(andere + 2, Math.round((andere * p) / (100 - p))));
}

/** Was rechnerisch das Beste für diese Vorlage ist. */
export function besterWeg(s: Startup, state: GameState, item: BoardItem): { vote: Vote; text: string } {
  const t = templateOf(item.templateId);
  const best = bestOf(optionValues(covenantOutlook(t, s, covenantsOf(state, item))));
  if (best === "go" || best === "no") return { vote: best, text: fill(t.outcomes[best].label, s) };
  return { vote: "conditions", text: best === "standard" ? fill(t.outcomes.conditions.label, s) : `Auflage „${COVENANTS[best as CovenantId].name}“` };
}

const passt = (f: Fachrat, item: BoardItem) => templateTopic(item.templateId) !== undefined && FACH[f.id]!.themen.includes(themeOf(item.templateId));

/** Die Firma, wie sie in die Sitzung geht: am Tisch nur, wer dort sitzt. */
export function amTisch(state: GameState, s: Startup, item?: BoardItem): Startup {
  if (s.corporate) return s;
  const board = beirat(state, s);
  const rat = item ? (s.fachleute ?? []).filter((f) => FACH[f.id] && passt(f, item)).map((f) => fachName(state, f.id)) : [];
  if (item && rat.length > 0) {
    const weg = besterWeg(s, state, item).vote;
    for (const m of board) if (m.rolle === "Fachrat" && rat.includes(m.name)) m.rat = weg;
  }
  return { ...s, board, leute: s.board, meineStimmen: meineStimmen(s, board) };
}

export const fachName = (state: GameState, id: string) => {
  const c = state.contacts.find((x) => x.id === id);
  return c ? personOf(state, c).name : contactDef(id).name;
};

/** Was die Fachleute zu einer Vorlage sagen, die in ihr Gebiet fällt. */
export function fachRat(state: GameState, s: Startup, item: BoardItem): { name: string; was: string; text: string }[] {
  const wer = (s.fachleute ?? []).filter((f) => FACH[f.id] && passt(f, item));
  if (wer.length === 0) return [];
  const { text } = besterWeg(s, state, item);
  return wer.map((f) => ({ name: fachName(state, f.id), was: FACH[f.id]!.was, text }));
}

/** Nach der Entscheidung: Wer dreimal in Folge umsonst geraten hat, geht. */
export function nachDemRat(ctx: Ctx, s: Startup, item: BoardItem, rat: Vote | undefined, vote: Vote): void {
  if (!rat || !s.fachleute) return;
  const bleibt: Fachrat[] = [];
  let next = s;
  for (const f of s.fachleute) {
    if (!passt(f, item)) bleibt.push(f);
    else if (rat === vote) bleibt.push({ ...f, gegen: 0 });
    else if (f.gegen + 1 < BEIRAT.geduld) bleibt.push({ ...f, gegen: f.gegen + 1 });
    else {
      next = applyDelta(next, { opex: -f.kosten });
      const c = ctx.state.contacts.find((x) => x.id === f.id);
      if (c) c.warmth = Math.max(0, c.warmth - 10);
      ctx.mail({ kind: "network", from: fachName(ctx.state, f.id), subject: `${s.name}: Ich gebe den Sitz zurück`, body: `Dreimal in Folge habt ihr anders entschieden, als ich geraten habe. Das ist euer Recht. Aber dann braucht ihr mich dafür nicht.`, startupId: s.id });
    }
  }
  ctx.replace({ ...next, fachleute: bleibt });
}

export function fachKosten(s: Startup): number {
  return roundTo(Math.min(15_000, Math.max(2_000, s.metrics.revenue * 0.002)), 500);
}

export function berufenSperre(s: Startup): string | null {
  if (s.corporate || s.status !== "active") return "Hier berufst du niemanden.";
  if (controlPct(s) <= 50) return "Leute berufen kannst du mit mehr als 50 % der Anteile.";
  if ((s.fachleute?.length ?? 0) >= BEIRAT.fachleute) return `Mehr als ${BEIRAT.fachleute} Fachleute braucht kein Beirat.`;
  return null;
}

export interface FachWahl {
  id: string;
  name: string;
  rolle: string;
  was: string;
  sperre: string | null;
}

export function fachWahl(state: GameState, s: Startup): FachWahl[] {
  return state.contacts
    .filter((c) => FACH[c.id] && c.met && !(s.fachleute ?? []).some((f) => f.id === c.id))
    .map((c) => {
      const p = personOf(state, c);
      const sitze = state.startups.filter((x) => x.status === "active" && x.fachleute?.some((f) => f.id === c.id)).length;
      const sperre = c.warmth < BEIRAT.waerme ? `Ihr kennt euch noch zu wenig (${Math.round(c.warmth)} von ${BEIRAT.waerme})` : sitze >= BEIRAT.jeKontakt ? `Sitzt schon in ${sitze} deiner Firmen` : null;
      return { id: c.id, name: p.name, rolle: p.role, was: FACH[c.id]!.was, sperre };
    })
    .sort((a, b) => Number(Boolean(a.sperre)) - Number(Boolean(b.sperre)));
}

export function playBeirat(ctx: Ctx, s: Startup, move: "berufen" | "abberufen", kontakt: string): void {
  const da = s.fachleute?.find((f) => f.id === kontakt);
  if (move === "abberufen") {
    if (!da) return ctx.fail("Diese Person sitzt nicht im Beirat.");
    ctx.replace({ ...applyDelta(s, { opex: -da.kosten }), fachleute: s.fachleute!.filter((f) => f !== da) });
    return;
  }
  const sperre = berufenSperre(s);
  if (sperre) return ctx.fail(sperre);
  const wer = fachWahl(ctx.state, s).find((w) => w.id === kontakt);
  if (!wer) return ctx.fail("Diese Person kennst du nicht oder sie sitzt schon hier.");
  if (wer.sperre) return ctx.fail(`${wer.name}: ${wer.sperre}.`);
  ctx.spend("platform", `Beirat ${s.name}: ${wer.name}`, 1);
  const kosten = fachKosten(s);
  ctx.replace({ ...applyDelta(s, { opex: kosten }), fachleute: [...(s.fachleute ?? []), { id: kontakt, seit: ctx.state.month, kosten, gegen: 0 }] });
  ctx.mail({ kind: "network", from: wer.name, subject: `${s.name}: Ich bin dabei`, body: `Bei allem rund um ${wer.was} sage ich dir vor der Sitzung, was ich tun würde. Dafür zahlt die Firma ${eur(kosten * 12)} im Jahr. Wenn ihr nie auf mich hört, sage ich euch das auch.`, startupId: s.id });
}

/**
 * Hält die Leute der Firma aktuell: Ein neuer Vorstand leitet wirklich, und wer
 * die Leitung abgibt, steht nur noch mit seinen Anteilen in der Liste.
 */
export function beiratPflegen(state: GameState): void {
  for (const s of state.startups) {
    if (s.corporate || s.status !== "active") continue;
    const chef = s.board.find((b) => b.seat === "ceo");
    if (s.vorstand && chef && chef.name !== s.vorstand.name) {
      const v = s.vorstand;
      s.board = s.board.map((b) => (b.seat === "ceo" ? { ...b, name: v.name, short: vorname(v.name), title: "Vorstand", personality: v.art === "ertrag" ? "numbers" : "doer", interests: v.art === "ertrag" ? ["cash", "control"] : ["growth", "customer"] } : b));
    }
    const falk = s.board.find((b) => b.title === "Falkenstein Aktionärsfonds" && !b.zusage);
    if (falk) s.board = s.board.map((b) => (b === falk ? { ...b, zusage: "Sitz nach der Einigung mit dem Aktionärsfonds" } : b));
  }
}
