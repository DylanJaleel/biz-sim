import { assistenzDef } from "./assistenz";
import type { Figur } from "./fall-regeln";
import { gesichtVon } from "./gesichter";
import { currentMandates, fitLevel, istFrau, learn, leadOf, OP, OP_TYPE_LABEL, OP_TYPES, profileOf, strengthOf, trustOf, type OpType } from "./team";
import type { GameState, Gig, TeamMember } from "./types";

// Wer mit zu einem Termin kommt. Wer sich dort auskennt, weist dich unterwegs ein und sieht vor Ort mehr.
// Jede Person hat im Monat nur für eine Reise Zeit.

export interface Mitkommen {
  id: string;
  name: string;
  figur: Figur;
  /** Warum gerade diese Person, in einem Satz. */
  warum: string;
  /** Kennt sich mit diesem Termin aus: Du kommst vorbereitet an, egal wie du reist. */
  passt: boolean;
  /** Nur Unterlagen, vor Ort bleibt die Person im Hintergrund. */
  still?: boolean;
  /** Schon mit dir unterwegs gewesen. */
  sperre?: string;
}

const PRESSE = "presse";
const ASSISTENZ = "assistenz";
/** Auftritte vor Publikum oder Mikrofon. */
const AUFTRITT: ReadonlySet<string> = new Set(["podcast", "talk", "keynote", "lecture", "pitch"]);
/** Welche Erfahrung ein Termin verlangt. */
const GEFRAGT: Record<string, OpType> = { mentor: "startup", workshop: "mittelstand", interim: "mittelstand", turnaround: "mittelstand", esg: "mittelstand", bank: "mittelstand", board: "mittelstand", dd: "mittelstand", mna: "plattform", corporate: "plattform" };

const firmaZu = (state: GameState, gig: Gig) => (gig.standort ? state.startups.find((s) => s.name === gig.client && s.status === "active") : undefined);

function warumOp(state: GameState, gig: Gig, m: TeamMember): Pick<Mitkommen, "warum" | "passt"> {
  const firma = firmaZu(state, gig);
  if (firma && leadOf(state, firma)?.member.id === m.id) return { warum: `Betreut ${firma.name} und kennt dort alle`, passt: true };
  const art = GEFRAGT[gig.kind];
  if (art && fitLevel(strengthOf(m, art)) === "good") return { warum: `Kennt sich aus: ${OP_TYPE_LABEL[art]}`, passt: true };
  const p = profileOf(m);
  const stark = OP_TYPES.reduce((a, b) => (p.strengths[b] > p.strengths[a] ? b : a));
  return { warum: firma && currentMandates(m).length === 0 ? `Hätte Zeit, kennt ${firma.name} aber nicht` : `Eigene Stärke: ${OP_TYPE_LABEL[stark]}`, passt: false };
}

/** Alle, die mitkommen könnten: erst, wer zum Termin passt und Zeit hat. */
export function mitkommen(state: GameState, gig: Gig): Mitkommen[] {
  const war = (id: string) => state.gigs.find((g) => g.id !== gig.id && g.month === state.month && (g.trip?.mit === id || g.trip?.dazu?.includes(id)));
  const alle: Mitkommen[] = (state.team ?? []).map((m) => ({ id: m.id, name: m.name, figur: gesichtVon(state, m.name, istFrau(profileOf(m))), ...warumOp(state, gig, m) }));
  const chefin = state.press?.chief;
  if (chefin && AUFTRITT.has(gig.kind)) alle.push({ id: PRESSE, name: chefin.name, figur: gesichtVon(state, chefin.name, true), warum: "Kennt das Publikum und die Reporter dort", passt: true });
  const a = state.assistenz && assistenzDef(state.assistenz.id);
  if (a) alle.push({ id: ASSISTENZ, name: a.name, figur: gesichtVon(state, a.name, a.female), warum: "Geht mit dir unterwegs die Unterlagen durch", passt: true, still: true });
  const rang = (x: Mitkommen) => (x.sperre ? 4 : 0) + (x.passt ? 0 : 2) + (x.still ? 1 : 0);
  return alle
    .map((x) => {
      const g = war(x.id);
      return g ? { ...x, sperre: `War diesen Monat schon mit dir bei ${g.client}` } : x;
    })
    .sort((x, y) => rang(x) - rang(y));
}

/** Nach dem Termin: Wer dabei war, lernt etwas und steht danach etwas näher oder ferner. */
export function warDabei(state: GameState, gig: Gig, id: string, gut: boolean): void {
  const m = state.team.find((t) => t.id === id);
  if (m) {
    learn(m, GEFRAGT[gig.kind] ?? "mittelstand", 2 * OP.learn);
    m.trust = Math.min(100, Math.max(0, trustOf(m) + (gut ? 2 : -1)));
  } else if (id === ASSISTENZ && state.assistenz) state.assistenz.vertrauen = Math.min(100, state.assistenz.vertrauen + 1);
}
