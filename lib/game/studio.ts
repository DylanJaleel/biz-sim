import { generateDeal, SECTORS, FIRST, LAST } from "./dealgen";
import { mnaRandom } from "./lbo";
import { personOf } from "./network";
import { monthDays } from "./office";
import { offerStartup, type StartupDefinition } from "./startups";
import { applyDelta, runwayMonths, valuation } from "./sim";
import { askLpacForStudio, familyRead, fundsOf, investingFund, termsOf } from "./funds";
import { eur, roundTo, type Ctx } from "./mna-core";
import { kasseVon, zahleAus } from "./scout";
import { KNAPP, WEICHEN, type Lage, type Weiche, type Wirkung } from "./studio-fragen";
import { PROBLEME, PROBLEME_ALLGEMEIN } from "./studio-probleme";
import { MACKE, STUDIO_TEAM, teamWerte, type Macke } from "./studio-team";
import { addEinlage, holdingList, holdingOf, holdingsOf } from "./tax";
import type { GameState, Startup, StudioIdea, StudioPerson, StudioState, StudioTranche } from "./types";
import {
  LPAC_SEAT_DAYS,
  STUDIO_BUILD_MONTHS,
  STUDIO_DAYS,
  STUDIO_ESOP,
  STUDIO_EXITS,
  STUDIO_FOUND_DAYS,
  STUDIO_FRAGE_MONATE,
  STUDIO_KEEP,
  STUDIO_MAX,
  STUDIO_MILESTONE,
  STUDIO_POOL_MONTHS,
  STUDIO_REPUTATION,
  STUDIO_TEAM_MIN,
  STUDIO_TRANCHES,
  STUDIO_UMFANG,
} from "./venture-config";
import { rang } from "./ruf";

// Venture Studio: Ein Problem aus deinen eigenen Firmen, ein Gründerteam aus Leuten mit
// Stärken und Macken, und Geld, das mit jedem erreichten Schritt weiterfließt. Deine
// Firma ist der erste Kunde. Alle paar Monate stellt das Team dir eine Weiche.

function exitsDone(state: GameState): number {
  return state.exits.filter((e) => e.status === "accepted").length;
}

/** Why the studio is still closed, or null. */
export function studioBlocker(state: GameState): string | null {
  if (rang(state) < STUDIO_REPUTATION) return `Ein Venture Studio startest du ab Ruf ${STUDIO_REPUTATION}. Gründer und Investoren müssen deinen Namen kennen.`;
  const exits = exitsDone(state);
  if (exits < STUDIO_EXITS) return `Dafür brauchst du ${STUDIO_EXITS} erfolgreiche Verkäufe, bisher ${exits}. Erst wer verkauft hat, weiß, wofür man eine Firma baut.`;
  return null;
}

/** Text for the menu while the studio is closed. */
export function studioLock(reputation: number, exits: number): string | null {
  return reputation >= STUDIO_REPUTATION && exits >= STUDIO_EXITS ? null : `ab Ruf ${STUDIO_REPUTATION} und ${STUDIO_EXITS} Verkäufen`;
}

const period = (month: number) => Math.floor(month / STUDIO_POOL_MONTHS);

/** Own companies that can bring a problem: running, and you have a say there. */
const eigene = (state: GameState) => state.startups.filter((s) => s.status === "active" && s.stake > 0 && !s.corporate && !(s.studio && s.studio.built === undefined));

/** The problems and market ideas on the table this half-year; pure, derived from the seed. */
function drawPool(state: GameState, p: number): StudioIdea[] {
  const r = mnaRandom(state, `studio|pool|${p}`);
  const taken = new Set(state.startups.map((s) => s.name));
  const ideas: StudioIdea[] = [];
  const quellen = eigene(state)
    .map((s) => ({ s, k: r() + Math.min(1, s.metrics.revenue / 1_000_000) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.s);
  for (const s of quellen) {
    if (ideas.length >= 3) break;
    const liste = [...(PROBLEME[s.sector] ?? []), ...PROBLEME_ALLGEMEIN];
    const start = Math.floor(r() * Math.max(1, liste.length - PROBLEME_ALLGEMEIN.length));
    const x = [...liste.slice(start), ...liste.slice(0, start)].find((y) => !taken.has(y.name) && !ideas.some((i) => i.name === y.name));
    if (!x) continue;
    const roll = r();
    ideas.push({
      id: `idea${p}-${ideas.length}`,
      name: x.name,
      tagline: x.tagline,
      pitch: x.problem,
      sector: s.sector,
      market: Math.round(48 + r() * 42),
      risk: roll < 0.55 ? "low" : roll < 0.9 ? "mid" : "high",
      need: roundTo(400_000 + r() * 800_000, 10_000),
      problem: { firma: s.id, name: s.name, kostet: roundTo(Math.min(150_000, Math.max(4_000, s.metrics.revenue * (0.012 + r() * 0.02))), 500) },
    });
  }
  for (let i = 0; i < 16 && ideas.length < 4; i++) {
    const sec = SECTORS[Math.floor(r() * SECTORS.length) % SECTORS.length]!;
    const idea = sec.ideas[Math.floor(r() * sec.ideas.length) % sec.ideas.length]!;
    const name = idea.name.join("");
    const roll = r();
    if (taken.has(name) || ideas.some((x) => x.name === name)) continue;
    ideas.push({
      id: `idea${p}-${ideas.length}`,
      name,
      tagline: idea.tagline,
      pitch: idea.pitch,
      sector: sec.sector,
      market: Math.round(35 + r() * 50),
      risk: roll < 0.25 ? "low" : roll < 0.65 ? "mid" : "high",
      need: roundTo(380_000 + r() * 1_020_000, 10_000),
    });
  }
  return ideas;
}

const MACKEN = Object.keys(MACKE) as Macke[];
const HERKUNFT = ["War früh bei einem Startup, das verkauft wurde.", "Kommt aus einem Konzern und will endlich selbst bauen.", "Hat das Studium für die erste eigene Firma abgebrochen.", "Hat zehn Jahre in der Branche gearbeitet.", "Hat ein Produkt gebaut, das heute Tausende nutzen."];

/** Six people you could win this half-year, some of them out of your own world. */
function drawLeute(state: GameState, p: number): StudioPerson[] {
  const r = mnaRandom(state, `studio|leute|${p}`);
  const out: StudioPerson[] = [];
  const warm = state.contacts.filter((c) => c.met && c.warmth >= 40).sort((a, b) => b.warmth - a.warmth)[0];
  const firma = eigene(state).sort((a, b) => b.metrics.team - a.metrics.team)[0];
  const gescheitert = (state.scout?.stakes ?? []).filter((x) => x.status === "tot").sort((a, b) => (b.ende ?? 0) - (a.ende ?? 0))[0];
  // Two of each kind, so a complete team is always possible.
  const rollen = ["verkauf", "produkt", "fuehrung", "verkauf", "produkt", "fuehrung"] as const;
  const macken = [...MACKEN];
  rollen.forEach((rolle, i) => {
    let short = "";
    for (let k = 0; k < 8 && (!short || out.some((x) => x.short === short)); k++) short = FIRST[Math.floor(r() * FIRST.length) % FIRST.length]!;
    const name = `${short} ${LAST[Math.floor(r() * LAST.length) % LAST.length]!}`;
    const wert = (haupt: boolean, plus = 0) => Math.min(95, Math.round((haupt ? 58 + r() * 32 : 22 + r() * 38) + plus));
    const aus = i === 1 && firma ? "firma" : i === 3 && warm ? "kontakt" : i === 5 && gescheitert ? "gescheitert" : "";
    const plus = aus === "kontakt" ? 6 : 0;
    const w = { verkauf: wert(rolle === "verkauf", plus), produkt: wert(rolle === "produkt", aus === "firma" ? 4 : 0), fuehrung: wert(rolle === "fuehrung", aus === "gescheitert" ? 8 : 0) };
    out.push({
      id: `p${p}-${i}`,
      name,
      short,
      ...w,
      macke: macken.splice(Math.floor(r() * macken.length) % macken.length, 1)[0]!,
      will: Math.round(4 + Math.max(w.verkauf, w.produkt, w.fuehrung) / 12 + r() * 3),
      woher:
        aus === "firma"
          ? `Arbeitet bei ${firma!.name} und kennt deine Welt von innen.`
          : aus === "kontakt"
            ? `Empfehlung von ${personOf(state, warm!).name}.`
            : aus === "gescheitert"
              ? `Hat ${gescheitert!.name} gegründet und aufgegeben. Weiß, was schiefgehen kann.`
              : HERKUNFT[(Math.floor(r() * HERKUNFT.length) + i) % HERKUNFT.length]!,
      ...(aus === "firma" ? { ausFirma: firma!.id } : {}),
    });
  });
  return out;
}

/** The studio for writing; problems and people are drawn anew every six months. */
function studioOf(state: GameState): StudioState {
  const p = period(state.month);
  if (!state.studio || state.studio.period !== p || !state.studio.leute) state.studio = studioRead(state);
  return state.studio!;
}

/** Read-only view of the studio, with this half-year's problems and people. */
export function studioRead(state: GameState): StudioState {
  const p = period(state.month);
  const st = state.studio;
  if (st && st.period === p && st.leute) {
    // A company sold meanwhile brings no problem and nobody any more.
    const weg = (id?: string) => id !== undefined && state.startups.find((s) => s.id === id)?.status !== "active";
    if (!st.pool.some((i) => weg(i.problem?.firma)) && !st.leute.some((l) => weg(l.ausFirma))) return st;
    return { ...st, pool: st.pool.filter((i) => !weg(i.problem?.firma)), leute: st.leute.map((l) => (weg(l.ausFirma) ? { ...l, ausFirma: undefined, woher: HERKUNFT[1]! } : l)) };
  }
  return { pool: drawPool(state, p), leute: drawLeute(state, p), period: p, founded: st?.founded ?? 0 };
}

/** Studio companies still in the building phase: they take days every month. */
export function building(state: GameState): Startup[] {
  return state.startups.filter((s) => s.status === "active" && s.studio && s.studio.built === undefined);
}

/** Run by a founding team inside the studio. Companies from before there were teams keep their board. */
export const imAufbau = (s: Startup) => Boolean(s.studio?.team) && s.studio!.built === undefined;

export function studioCompanies(state: GameState): Startup[] {
  return state.startups.filter((s) => s.studio && s.status !== "offered" && s.status !== "declined");
}

/** Next step whose money is still out (index), or -1 when all of it went in. */
export function nextTranche(s: Startup): number {
  return s.studio ? s.studio.tranches.findIndex((t) => t.released === undefined) : -1;
}

export interface Milestone {
  label: string;
  done: boolean;
  /** Progress 0..1 and its text. */
  progress: number;
  text: string;
}

export function milestone(s: Startup, index: number): Milestone {
  const m = s.metrics;
  const u = s.studio?.umfang ?? 1;
  const ziel = (umsatz: number, produkt?: number) => {
    const p = Math.max(m.revenue / (umsatz * u), produkt ? m.axes.product / produkt : 0);
    return { done: p >= 1, progress: Math.min(1, p) };
  };
  switch (index) {
    case 1:
      return {
        label: "Prototyp",
        ...ziel(STUDIO_MILESTONE.prototypeRevenue, STUDIO_MILESTONE.prototypeProduct),
        text: `Produkt ${Math.round(m.axes.product)} von ${STUDIO_MILESTONE.prototypeProduct}, oder ${eur(m.revenue)} von ${eur(STUDIO_MILESTONE.prototypeRevenue * u)} Umsatz im Monat`,
      };
    case 2:
      return { label: "Erste Kunden", ...ziel(STUDIO_MILESTONE.customers), text: `${eur(m.revenue)} von ${eur(STUDIO_MILESTONE.customers * u)} Umsatz im Monat` };
    case 3:
      return { label: "Trägt sich im Markt", ...ziel(STUDIO_MILESTONE.arr), text: `${eur(m.revenue)} von ${eur(STUDIO_MILESTONE.arr * u)} Umsatz im Monat` };
    default:
      return { label: "Gründung", done: true, progress: 1, text: "Gründungskapital eingezahlt" };
  }
}

export function trancheAmount(s: Startup, index: number): number {
  const t = s.studio?.tranches[index];
  return t && s.studio ? roundTo(s.studio.need * t.share, 1000) : 0;
}

/** Capital you put in for an idea, by your starting share and the size of the start. */
export function studioNeed(idea: StudioIdea, keep: number, umfang = 1): number {
  return roundTo((idea.need * umfang * keep) / 70, 10_000);
}

/** Who pays for this company: the holding it belongs to, or you. */
export const zahlerVon = (state: GameState, s: Startup): string => holdingOf(state, s.id)?.id ?? "p";

/** Money you put into a studio company, from whoever owns it. False when it is not there. */
function zahleEin(state: GameState, s: Startup, amount: number): boolean {
  const von = zahlerVon(state, s);
  if (kasseVon(state, von) < amount) return false;
  zahleAus(state, von, -amount);
  return true;
}

export function lage(state: GameState, s: Startup): Lage {
  const team = s.studio?.team ?? [];
  const pilot = state.startups.find((x) => x.id === s.studio?.pilot?.firma && x.status === "active" && x.stake > 0);
  return {
    state,
    s,
    team,
    werte: teamWerte(team),
    u: s.studio?.umfang ?? 1,
    ...(pilot ? { pilot } : {}),
    glueck: (p, zweck) => mnaRandom(state, `studioweiche|${s.id}|${zweck}`)() < p,
  };
}

/** The open question of a company with its answers, or null. */
export function offeneFrage(state: GameState, s: Startup) {
  const f = s.studio?.frage;
  const w = f && WEICHEN.find((x) => x.id === f.id);
  if (!f || !w) return null;
  const l = lage(state, s);
  if (!w.wenn(l)) return null;
  return { id: w.id, bis: f.bis, titel: w.titel, text: w.text(l), antworten: w.antworten(l) };
}

export type StudioMoveAction = {
  move: string;
  ideaId?: string;
  leute?: string[];
  umfang?: number;
  keep?: number;
  zahlt?: string;
  startupId?: string;
  wahl?: string;
};

/** Why this size of start is not open yet, or null. */
export function umfangSperre(worth: number, umfang: number): string | null {
  const u = STUDIO_UMFANG.find((x) => x.mal === umfang);
  if (!u) return "Diese Größe gibt es nicht.";
  return worth >= u.ab ? null : `ab ${eur(u.ab)} Vermögen`;
}

export function playStudio(ctx: Ctx, action: StudioMoveAction): void {
  const state = ctx.state;
  const aktiv = (): Startup => {
    const s = state.startups.find((x) => x.id === action.startupId);
    if (!s?.studio || s.status !== "active") return ctx.fail("Das ist keine aktive Studio-Firma.");
    return s;
  };
  switch (action.move) {
    case "found":
      return gruenden(ctx, action);
    case "antwort": {
      const s = aktiv();
      const frage = offeneFrage(state, s);
      if (!frage) return ctx.fail("Das Team wartet gerade auf keine Antwort.");
      const a = frage.antworten.find((x) => x.id === action.wahl);
      if (!a) return ctx.fail("Diese Antwort gibt es nicht.");
      if (a.kostet && kasseVon(state, zahlerVon(state, s)) < a.kostet) return ctx.fail(`Dafür fehlt das Geld: Es kostet ${eur(a.kostet)}.`);
      if (a.tage) ctx.spend("studio", `${s.name}: ${frage.titel}`, a.tage);
      if (a.kostet) zahleEin(state, s, a.kostet);
      const w = a.tun();
      wirken(ctx, s, frage.id, `${a.label}. ${w.text}`, w, a.kostet ?? 0);
      return;
    }
    case "hahn": {
      const s = aktiv();
      ctx.replace({ ...s, studio: { ...s.studio!, stopp: !s.studio!.stopp } });
      return;
    }
    case "fundAsk": {
      const s = aktiv();
      if (s.studio!.fundVote) ctx.fail("Der Fonds wurde schon gefragt.");
      const f = investingFund(state);
      if (!f) ctx.fail("Kein eigener Fonds mit freiem Geld.");
      if (familyRead(state).votes.some((v) => v.status === "open" && v.startupId === s.id)) ctx.fail("Der LPAC berät schon darüber.");
      const vote = askLpacForStudio(ctx, s, roundTo(s.studio!.need * 0.3, 10_000));
      if (!vote) return ctx.fail("Kein eigener Fonds mit freiem Geld.");
      ctx.replace({ ...s, studio: { ...s.studio!, fundVote: vote.id } });
      return;
    }
    default:
      ctx.fail("Diesen Schritt gibt es nicht.");
  }
}

function gruenden(ctx: Ctx, action: StudioMoveAction): void {
  const state = ctx.state;
  const why = studioBlocker(state);
  if (why) ctx.fail(why);
  if (building(state).length >= STUDIO_MAX) ctx.fail(`Mehr als ${STUDIO_MAX} Studio-Firmen gleichzeitig im Aufbau schaffst du nicht.`);
  const studio = studioOf(state);
  const idea = studio.pool.find((i) => i.id === action.ideaId);
  if (!idea) return ctx.fail("Dieses Problem liegt nicht mehr auf dem Tisch.");
  const ids = [...new Set(action.leute ?? [])];
  const team = ids.flatMap((id) => studio.leute!.filter((l) => l.id === id));
  if (team.length !== ids.length || team.length < STUDIO_TEAM.min || team.length > STUDIO_TEAM.max) return ctx.fail(`Ein Gründerteam hat ${STUDIO_TEAM.min} oder ${STUDIO_TEAM.max} Leute.`);
  const keep = action.keep ?? 70;
  if (!(STUDIO_KEEP as readonly number[]).includes(keep)) ctx.fail("Wähle 60, 70 oder 80 % Startanteil.");
  const umfang = action.umfang ?? 1;
  const zu = umfangSperre(ctx.worth(), umfang);
  if (zu) ctx.fail(`So groß gründest du ${zu}.`);
  const zahlt = action.zahlt ?? "p";
  const h = holdingsOf(state).some((x) => x.id === zahlt) ? holdingList(state).find((x) => x.id === zahlt) : undefined;
  if (zahlt !== "p" && !h) ctx.fail("Diese Holding gibt es nicht.");
  const need = studioNeed(idea, keep, umfang);
  const seed = roundTo(need * STUDIO_TRANCHES[0].share, 1000);
  if (kasseVon(state, zahlt) < seed) ctx.fail(`Für das Gründungskapital fehlen ${eur(seed - kasseVon(state, zahlt))}.`);
  ctx.spend("studio", `Gründung ${idea.name}`, STUDIO_FOUND_DAYS);
  zahleAus(state, zahlt, -seed);
  const s = foundCompany(ctx, idea, team, keep, umfang, need, seed);
  if (h) {
    h.companies.push(s.id);
    addEinlage(state, h, 0);
  }
  const pilot = state.startups.find((x) => x.id === idea.problem?.firma);
  // The first customer pays for the trial, and whoever leaves is missed.
  if (pilot && idea.problem) ctx.replace(applyDelta(pilot, { opex: roundTo(idea.problem.kostet * 0.25, 100) }));
  for (const p of team) {
    const alt = state.startups.find((x) => x.id === p.ausFirma);
    if (alt) ctx.replace(applyDelta(alt, { morale: -4, team: -1 }));
  }
  studio.founded += 1;
  studio.pool = studio.pool.filter((i) => i.id !== idea.id);
  studio.leute = studio.leute!.filter((l) => !ids.includes(l.id));
  ctx.lesson("venture_studio");
  const w = teamWerte(team);
  const teamPct = 100 - keep - STUDIO_ESOP;
  const chef = chefVon(team);
  ctx.mail({
    kind: "founder",
    from: `${chef.name}, ${s.name}`,
    subject: `${s.name} ist gegründet`,
    body: `Wir legen los: ${team.map((p) => p.name).join(", ")}. ${s.name} startet mit ${eur(seed)}. Du hältst ${keep} %, wir zusammen ${teamPct} %, ${STUDIO_ESOP} % sind für das Team reserviert.${teamPct < w.will ? ` Ehrlich gesagt hatten wir ${w.will} % erwartet.` : ""}${idea.problem ? ` ${idea.problem.name} ist unser erster Kunde.` : ""} Das nächste Geld kommt, sobald der Prototyp steht.`,
    startupId: s.id,
  });
}

const chefVon = (team: StudioPerson[]) => [...team].sort((a, b) => b.fuehrung - a.fuehrung)[0]!;

/** What a quirk changes from the first day. */
const MACKE_START: Record<Macke, { product?: number; edge?: number; morale?: number; trust?: number; growth?: number; umsatz?: number; kosten?: number }> = {
  perfekt: { product: 8, growth: -0.005 },
  laut: { umsatz: 1.25 },
  sparsam: { kosten: 0.86, growth: -0.004 },
  stur: { edge: 8, trust: -6 },
  rastlos: { growth: 0.008 },
  loyal: { morale: 8, trust: 4 },
  vernetzt: { umsatz: 1.2 },
  einzeln: { kosten: 0.92, morale: -3 },
};

function foundCompany(ctx: Ctx, idea: StudioIdea, team: StudioPerson[], keep: number, umfang: number, need: number, seed: number): Startup {
  const state = ctx.state;
  const id = ctx.id("studio");
  const r = mnaRandom(state, `studio|found|${id}`);
  const base = generateDeal(r, "preseed", id, state.month, new Set(state.startups.map((s) => s.name)));
  const w = teamWerte(team);
  const teamPct = 100 - keep - STUDIO_ESOP;
  const unhappy = Math.max(0, w.will - teamPct);
  const knapp = teamPct < STUDIO_TEAM_MIN;
  const m = team.map((p) => MACKE_START[p.macke]);
  const plus = (k: "product" | "edge" | "morale" | "trust" | "growth") => m.reduce((n, x) => n + (x[k] ?? 0), 0);
  const mal = (k: "umsatz" | "kosten") => m.reduce((n, x) => n * (x[k] ?? 1), 1);
  const grenze = (v: number) => Math.round(Math.max(15, Math.min(95, v)));
  const b = base.metrics.axes;
  const kennt = team.some((p) => p.ausFirma !== undefined && p.ausFirma === idea.problem?.firma);
  const axes = {
    ...b,
    product: grenze(b.product + (w.produkt - 60) / 2.5 + plus("product") + (kennt ? 6 : 0)),
    market: grenze(b.market * 0.4 + idea.market * 0.45 + w.verkauf * 0.15),
    management: grenze(b.management * 0.5 + w.fuehrung * 0.5),
    edge: grenze(b.edge + (idea.risk === "high" ? -10 : idea.risk === "low" ? 6 : 0) + plus("edge")),
    finance: Math.max(b.finance, 55),
  };
  const revenue = roundTo((3_000 + r() * 3_000) * umfang * mal("umsatz") + (idea.problem ? Math.min(idea.problem.kostet * 0.25, 4_000 * umfang) : 0), 100);
  const growth = Math.round((0.05 + idea.market / 2000 + (w.verkauf - 60) / 3000 + (idea.risk === "high" ? 0.012 : idea.risk === "low" ? -0.006 : 0) + plus("growth")) * 1000) / 1000;
  const burn = roundTo((seed / 7) * mal("kosten"), 500);
  const chef = chefVon(team);
  const zweite = [...team].filter((p) => p !== chef).sort((a, c) => c.produkt - a.produkt)[0];
  const def: StartupDefinition = {
    ...base,
    name: idea.name,
    tagline: idea.tagline,
    sector: idea.sector,
    stake: keep,
    capTable: [
      ...team.map((p) => ({ id: `g-${p.id}`, name: p.name, kind: "founder" as const, pct: (teamPct * p.will) / w.will })),
      { id: "esop", name: "Mitarbeiterpool", kind: "esop", pct: STUDIO_ESOP },
    ],
    board: base.board.map((x) =>
      x.seat === "ceo"
        ? { ...x, name: chef.name, short: chef.short, title: "Geschäftsführung" }
        : x.seat === "vc"
          ? { ...x, title: "Partner:in im Venture Studio" }
          : x.seat === "cto" && zweite
            ? { ...x, name: zweite.name, short: zweite.short, title: "Produktleitung" }
            : x,
    ),
    metrics: {
      ...base.metrics,
      cash: seed,
      revenue,
      growth,
      opex: roundTo(revenue * base.metrics.grossMargin + burn, 100),
      team: Math.round((team.length + 1) * Math.sqrt(umfang)),
      morale: Math.max(25, Math.min(95, 72 - unhappy - (knapp ? 10 : 0) - w.reibung.length * 5 + plus("morale"))),
      trust: Math.max(30, Math.min(95, 64 - unhappy * 0.6 - (knapp ? 8 : 0) + plus("trust"))),
      axes,
      topCustomer: idea.problem ? 0.45 : 0.25,
      debt: 0,
    },
    mail: { from: `${chef.name}, ${idea.name}`, subject: `${idea.name} ist gegründet`, body: idea.pitch },
    diligence: [],
    arrives: state.month,
    stage: "preseed",
  };
  state.deals.push(def);
  const s: Startup = {
    ...offerStartup(def, state.month),
    status: "active",
    stake: keep,
    joined: state.month,
    playerCost: seed,
    stage: "Studio",
    flags: ["studio"],
    studio: {
      idea: idea.id,
      founded: state.month,
      need,
      umfang,
      team,
      ...(idea.problem ? { pilot: { firma: idea.problem.firma, kostet: idea.problem.kostet } } : {}),
      tranches: STUDIO_TRANCHES.map((t, i) => ({ label: t.label, share: t.share, ...(i === 0 ? { released: state.month, amount: seed } : {}) })),
      verlauf: [],
      folgen: [],
    },
    history: [{ month: state.month, revenue, cash: seed, valuation: valuation(def.metrics), stake: keep }],
  };
  delete s.offer;
  state.startups.push(s);
  return s;
}

/** Applies an answer to the company, its team and the first customer. */
function wirken(ctx: Ctx, s: Startup, frage: string, text: string, w: Wirkung, kosten: number): void {
  const { state } = ctx;
  const st = s.studio!;
  let next = w.delta ? applyDelta(s, w.delta) : { ...s };
  let team = st.team ?? [];
  if (w.geht) {
    const id = `g-${w.geht}`;
    const frei = next.capTable.find((h) => h.id === id)?.pct ?? 0;
    // Shares not yet earned fall back to the pool for the staff.
    next = { ...next, capTable: next.capTable.filter((h) => h.id !== id).map((h) => (h.id === "esop" ? { ...h, pct: h.pct + frei } : h)) };
    team = team.filter((p) => p.id !== w.geht);
    const chef = chefVon(team);
    next.board = next.board.map((b) => (b.seat === "ceo" ? { ...b, name: chef.name, short: chef.short } : b));
  }
  if (w.anteil) {
    const pct = Math.min(w.anteil.pct, Math.max(0, next.stake - 26));
    next = { ...next, stake: next.stake - pct, capTable: next.capTable.map((h) => (h.id === `g-${w.anteil!.an}` ? { ...h, pct: h.pct + pct } : h)) };
  }
  const folgen = [...(st.folgen ?? []), ...(w.folge ? [{ month: state.month + w.folge.in, text: w.folge.text, delta: w.folge.delta }] : [])];
  const studio = { ...st, team, folgen, verlauf: [...(st.verlauf ?? []), { id: frage, month: state.month, text }] };
  delete studio.frage;
  next = { ...next, playerCost: (next.playerCost ?? 0) + kosten, studio };
  if (w.schluss) {
    const rest = Math.round((Math.max(0, s.metrics.cash) * s.stake) / 100);
    zahleAus(state, zahlerVon(state, s), rest);
    next = { ...next, status: "dead", metrics: { ...next.metrics, cash: 0 } };
  }
  ctx.replace(next);
  const pilot = w.pilot && state.startups.find((x) => x.id === st.pilot?.firma && x.status === "active");
  if (pilot) ctx.replace(applyDelta(pilot, w.pilot!));
}

/** After the month turned: money at the next step, consequences, questions, and companies that stand on their own. */
export function studioMonth(ctx: Ctx, notes: string[]): void {
  const state = ctx.state;
  if (state.studio) studioOf(state);
  for (const { id } of building(state)) {
    teamArbeitet(ctx, id);
    folgenZeigen(ctx, id, notes);
    geldFliesst(ctx, id, notes);
    frageStellen(ctx, id, notes);
    const s = state.startups.find((x) => x.id === id)!;
    if (s.status !== "active" || s.studio!.built !== undefined || state.month - s.studio!.founded < STUDIO_BUILD_MONTHS) continue;
    ctx.replace({ ...s, studio: { ...s.studio!, built: state.month, frage: undefined } });
    notes.push(`${s.name} verlässt das Studio nach zwei Jahren und steht ab jetzt auf eigenen Beinen.`);
  }
}

/** Every month the founders shape the company: what they are good at grows, what nobody can do suffers. */
function teamArbeitet(ctx: Ctx, id: string): void {
  const s = ctx.state.startups.find((x) => x.id === id)!;
  const team = s.studio!.team;
  if (!team?.length) return;
  const w = teamWerte(team);
  const zug = (wert: number, teiler: number) => Math.max(-1.2, Math.min(1.2, (wert - 62) / teiler));
  ctx.replace(
    applyDelta(s, {
      growth: zug(w.verkauf, 25) * 0.0028,
      morale: zug(w.fuehrung, 25) - (team.some((p) => p.macke === "loyal") ? 0 : w.reibung.length),
      axes: { product: zug(w.produkt, 25), market: zug(w.verkauf, 30), management: zug(w.fuehrung, 30) },
    }),
  );
}

function folgenZeigen(ctx: Ctx, id: string, notes: string[]): void {
  const s = ctx.state.startups.find((x) => x.id === id)!;
  const faellig = (s.studio!.folgen ?? []).filter((f) => f.month <= ctx.state.month);
  if (faellig.length === 0) return;
  let next = s;
  for (const f of faellig) {
    next = applyDelta(next, f.delta);
    notes.push(`${s.name}: ${f.text}`);
  }
  ctx.replace({
    ...next,
    studio: { ...next.studio!, folgen: next.studio!.folgen!.filter((f) => !faellig.includes(f)), verlauf: [...(next.studio!.verlauf ?? []), ...faellig.map((f) => ({ id: "folge", month: f.month, text: f.text }))] },
  });
}

function geldFliesst(ctx: Ctx, id: string, notes: string[]): void {
  const { state } = ctx;
  const s = state.startups.find((x) => x.id === id)!;
  const st = s.studio!;
  const i = nextTranche(s);
  if (i < 1 || st.stopp) return;
  const ms = milestone(s, i);
  if (!ms.done) return;
  const amount = trancheAmount(s, i);
  if (!zahleEin(state, s, amount)) {
    if (st.wartet === undefined) {
      const wo = zahlerVon(state, s) === "p" ? "auf deinem Konto" : `in der ${holdingOf(state, id)!.name}`;
      notes.push(`${s.name} hat „${ms.label}“ erreicht, aber ${wo} fehlen die nächsten ${eur(amount)}. Das Team wartet.`);
      ctx.replace({ ...s, studio: { ...st, wartet: state.month } });
    }
    return;
  }
  const next = applyDelta(s, { cash: amount, opex: Math.round(amount / 16 / 100) * 100, growth: 0.004, axes: { product: 3, market: 2 }, morale: 3, trust: 2 });
  const tranches: StudioTranche[] = st.tranches.map((t, k) => (k === i ? { ...t, released: state.month, amount } : t));
  const fertig = tranches.every((t) => t.released !== undefined);
  // The first version works: the company with the problem saves money from now on.
  const pilot = i === 1 && st.pilot ? state.startups.find((x) => x.id === st.pilot!.firma && x.status === "active") : undefined;
  const spart = pilot ? roundTo(st.pilot!.kostet * 0.7, 100) : 0;
  const studio = { ...st, tranches, ...(fertig ? { built: state.month } : {}), ...(pilot ? { pilot: { ...st.pilot!, spart } } : {}) };
  delete studio.wartet;
  if (fertig) delete studio.frage;
  ctx.replace({ ...next, playerCost: (next.playerCost ?? 0) + amount, studio });
  ctx.lesson("stage_gate");
  notes.push(`${s.name} hat „${ms.label}“ erreicht. Die nächsten ${eur(amount)} sind geflossen.`);
  if (pilot) {
    ctx.replace(applyDelta(pilot, { opex: -Math.min(spart, pilot.metrics.opex * 0.2), morale: 2 }));
    ctx.mail({
      kind: "founder",
      from: s.name,
      subject: `${pilot.name} spart ${eur(spart)} im Monat`,
      body: `Unsere Lösung läuft bei ${pilot.name}. Das Problem hat dort ${eur(st.pilot!.kostet)} im Monat gekostet, jetzt spart die Firma ${eur(spart)} davon. Mit dieser Zahl gehen wir zu den nächsten Kunden.`,
      startupId: s.id,
    });
  }
  if (fertig)
    ctx.mail({
      kind: "founder",
      from: s.name,
      subject: `${s.name} steht auf eigenen Beinen`,
      body: `Der Aufbau im Studio ist abgeschlossen. Ab jetzt ist ${s.name} eine Beteiligung wie jede andere, mit Beirat und Finanzierungsrunden.`,
      startupId: s.id,
    });
}

function frageStellen(ctx: Ctx, id: string, notes: string[]): void {
  const { state } = ctx;
  let s = state.startups.find((x) => x.id === id)!;
  if (s.studio!.built !== undefined || !s.studio!.team?.length) return;
  const offen = s.studio!.frage;
  if (offen) {
    const frage = offeneFrage(state, s);
    if (frage && state.month <= offen.bis) return;
    if (frage) {
      // No answer from you: the team does what it thinks is right.
      const a = frage.antworten[0]!;
      const w = a.tun();
      wirken(ctx, s, frage.id, `Ohne dich entschieden: ${a.label}. ${w.text}`, w, 0);
      notes.push(`${s.name}: Zu „${frage.titel}“ kam keine Antwort von dir. Das Team hat entschieden: ${a.label}.`);
      s = state.startups.find((x) => x.id === id)!;
    } else {
      s = { ...s, studio: { ...s.studio!, frage: undefined } };
      ctx.replace(s);
    }
  }
  // Money first: when it runs out, nothing else matters.
  const zuletztKnapp = (s.studio!.verlauf ?? []).findLast((v) => v.id === KNAPP)?.month ?? -9;
  if (runwayMonths(s.metrics) < 2.5 && state.month - zuletztKnapp >= 3) return stelle(ctx, s, WEICHEN.find((w) => w.id === KNAPP)!);
  const alter = state.month - s.studio!.founded;
  if (alter < 3 || (alter - 3) % STUDIO_FRAGE_MONATE !== 0) return;
  const l = lage(state, s);
  const war = new Set((s.studio!.verlauf ?? []).map((v) => v.id));
  const passend = WEICHEN.filter((w) => w.id !== KNAPP && !war.has(w.id) && w.wenn(l));
  if (passend.length === 0) return;
  const w = passend[Math.floor(mnaRandom(state, `studiofrage|${id}|${state.month}`)() * passend.length) % passend.length]!;
  stelle(ctx, s, w);
}

function stelle(ctx: Ctx, s: Startup, w: Weiche): void {
  ctx.replace({ ...s, studio: { ...s.studio!, frage: { id: w.id, bis: ctx.state.month + 1 } } });
  ctx.mail({ kind: "founder", action: "studio", from: s.name, subject: `${s.name}: ${w.titel}`, body: `${w.text(lage(ctx.state, s))} Wir brauchen deine Entscheidung. Meldest du dich nicht, entscheiden wir selbst.`, startupId: s.id });
}

/** Fixed dates at the start of the month: studio work and LPAC meetings take their days first. */
export function fixedDays(state: GameState): void {
  const book = (label: string, days: number, kind: "studio" | "lpac" = "studio") => {
    const free = monthDays(state) - state.daysUsed;
    const take = Math.min(days, Math.max(0, free - 1));
    if (take <= 0) return;
    state.calendar.push({ day: state.daysUsed + 1, days: take, kind, label });
    state.daysUsed += take;
  };
  for (const s of building(state)) book(`Venture Studio: ${s.name}`, STUDIO_DAYS);
  if (state.month % 3 === 0 && (state.fund || state.funds) && fundsOf(state).some((f) => f.closed === undefined && termsOf(f).lpacSeat))
    book("LPAC-Sitzung (Investorenbeirat)", LPAC_SEAT_DAYS, "lpac");
}
