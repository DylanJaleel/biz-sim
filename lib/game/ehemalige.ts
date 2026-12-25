import type { Figur } from "./fall-regeln";
import { eur, roundTo, type Ctx } from "./mna-core";
import { mnaRandom } from "./lbo";
import { bezahleFrueh, FONDS } from "./scout";
import { szeneKasse, szeneZahler } from "./szene";
import { talentAusTeam, talentDef } from "./talente";
import { fireOp, istFrau, OP, profileOf } from "./team";
import type { GameState, TeamMember } from "./types";

// Deine Leute werden groß: Wer lange bei dir war, will irgendwann selbst gründen. Du steigst ein, hältst die
// Person oder pochst auf den Vertrag. Wer geht, taucht auf der Liste „Im Blick“ wieder auf.

export const EHEMALIGE = {
  dabei: 30,
  abstand: [20, 30] as [number, number],
  frist: 2,
  anteil: 20,
  mehr: 0.25,
  ruhe: 36,
  /** Wer im Streit geht, gründet manchmal trotzdem. */
  still: 0.5,
  stillAb: 18,
} as const;

interface Bekannt {
  id: string;
  name: string;
  female: boolean;
  figur: Figur;
  seit: number;
  guete: number;
}
export interface EhemaligeState {
  naechste: number;
  offen?: { id: string; bis: number };
  gefragt: Record<string, number>;
  team: Bekannt[];
}
export type EhemaligAction = { type: "ehemalig"; wahl: 0 | 1 | 2; payer?: string };

const leute = (state: GameState): TeamMember[] => state.team.filter((m) => m.role === "operating" && m.profile);
const guete = (m: TeamMember): number => {
  const p = profileOf(m);
  const best = Math.max(...Object.values(p.strengths ?? { x: 60 }).map(Number)) + (m.talent ?? 0);
  return Math.min(0.95, Math.max(0.2, best / 100 + 0.05));
};
const bekannt = (m: TeamMember): Bekannt => ({ id: m.id, name: m.name, female: istFrau(profileOf(m)), figur: (m.gesicht ?? "m3") as Figur, seit: m.hired, guete: guete(m) });

export const ehemaligeRead = (state: GameState): EhemaligeState => state.ehemalige ?? { naechste: state.month + 3 + Math.floor(mnaRandom(state, "ehemalige")() * 8), gefragt: {}, team: leute(state).map(bekannt) };

function gruendet(ctx: Ctx, b: Bekannt, text: string) {
  const t = talentAusTeam(ctx.state, { name: b.name, female: b.female, figur: b.figur, guete: b.guete }, text);
  return { t, d: talentDef(ctx.state, t) };
}

export const ticketE = (wert: number) => roundTo((wert * EHEMALIGE.anteil) / 100, 10_000);
/** Was die neue Firma bei der Gründung wert ist: je besser die Person, desto mehr. */
const startWert = (b: Bekannt) => roundTo(1_200_000 + b.guete * 2_800_000, 100_000);

export function playEhemalig(ctx: Ctx, a: EhemaligAction): void {
  const { state } = ctx;
  const z = structuredClone(ehemaligeRead(state));
  const m = z.offen && state.team.find((x) => x.id === z.offen!.id);
  if (!z.offen || !m) return ctx.fail("Gerade will niemand gründen.");
  const b = bekannt(m);
  if (a.wahl === 0) {
    const betrag = ticketE(startWert(b));
    const payer = a.payer ?? "p";
    if (szeneKasse(state, payer) < betrag) return ctx.fail(`Dort fehlen ${eur(betrag - szeneKasse(state, payer))}.`);
    const von = bezahleFrueh(state, payer, betrag);
    if (!von) return ctx.fail("Das Geld ist dort nicht da.");
    const { t, d } = gruendet(ctx, b, `Hat bei dir gearbeitet und gründet jetzt. Du bist mit ${EHEMALIGE.anteil} % dabei.`);
    t.wert = startWert(b);
    t.geld = state.month;
    state.talente!.anteile.push({ id: ctx.id("ta"), talent: t.id, von, pct: EHEMALIGE.anteil, kosten: betrag, seit: state.month });
    fireOp(ctx, m.id);
    ctx.mail({ kind: "founder", from: b.name, subject: `${d.firma} gibt es jetzt wirklich`, body: `Danke. Nicht nur für das Geld. ${d.firma}: ${d.was}. Du findest mich ab sofort unter „Im Blick“. Meine Firmen bei dir habe ich ordentlich übergeben, sie brauchen jemand Neues.`, action: "talent" });
    ctx.lesson("ehemalige");
  } else if (a.wahl === 1) {
    state.team = state.team.map((x) => (x.id === m.id ? { ...x, salary: roundTo(x.salary * (1 + EHEMALIGE.mehr), 100), trust: Math.min(100, (x.trust ?? OP.trustStart) + 12) } : x));
    ctx.mail({ kind: "system", from: b.name, subject: "Gut, ich bleibe", body: "Die Idee läuft mir nicht weg. Drei Jahre bin ich noch dabei, dann reden wir wieder." });
  } else {
    state.team = state.team.map((x) => (x.id === m.id ? { ...x, trust: Math.max(0, (x.trust ?? OP.trustStart) - 25) } : x));
    ctx.reputation(-2);
    ctx.mail({ kind: "system", from: b.name, subject: "Verstanden", body: "Es steht so im Vertrag, ja. Ich hätte nur gedacht, dass wir darüber reden." });
  }
  z.gefragt[m.id] = state.month;
  z.offen = undefined;
  z.team = leute(state).map(bekannt);
  state.ehemalige = z;
}

export function ehemaligeMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const z = structuredClone(ehemaligeRead(state));
  state.ehemalige = z;
  const r = mnaRandom(state, `ehemalige|${state.month}`);
  // Wer im Streit gegangen ist oder keine Antwort bekam, gründet ohne dich.
  const weg = z.team.filter((b) => !state.team.some((m) => m.id === b.id));
  for (const b of weg)
    if (state.month - b.seit >= EHEMALIGE.stillAb && r() < EHEMALIGE.still) {
      const { d } = gruendet(ctx, b, "War früher in deinem Team und gründet jetzt ohne dich.");
      notes.push(`${b.name} war früher bei dir und hat ${d.firma} gegründet. Du findest die Firma unter „Im Blick“.`);
    }
  if (z.offen && (state.month > z.offen.bis || !state.team.some((m) => m.id === z.offen!.id))) {
    const m = state.team.find((x) => x.id === z.offen!.id);
    if (m) {
      const { d } = gruendet(ctx, bekannt(m), "War bei dir, hat auf eine Antwort gewartet und gründet jetzt ohne dich.");
      fireOp(ctx, m.id);
      notes.push(`${m.name} hat keine Antwort bekommen, kündigt und gründet ${d.firma}.`);
    }
    z.offen = undefined;
  }
  z.team = leute(state).map(bekannt);
  if (z.offen || state.month < z.naechste) return;
  // Wer gerade ein ganzes Programm für dich führt, geht nicht mittendrin: sonst bliebe es stehen.
  const gebunden = new Set([state.scout?.an ? state.scout.wer : "", state.suchauftrag?.wer ?? ""]);
  const kandidaten = leute(state).filter((m) => !m.chair && !gebunden.has(m.id) && state.month - m.hired >= EHEMALIGE.dabei && (m.trust ?? OP.trustStart) >= 45 && (z.gefragt[m.id] === undefined || state.month - z.gefragt[m.id]! >= EHEMALIGE.ruhe));
  if (kandidaten.length === 0) {
    z.naechste = state.month + 3;
    return;
  }
  const m = kandidaten[Math.floor(r() * kandidaten.length)]!;
  z.offen = { id: m.id, bis: state.month + EHEMALIGE.frist };
  z.naechste = state.month + EHEMALIGE.abstand[0] + Math.floor(r() * (EHEMALIGE.abstand[1] - EHEMALIGE.abstand[0] + 1));
  notes.push(`${m.name} will selbst gründen und fragt, ob du dabei bist.`);
  ctx.mail({ kind: "system", from: m.name, subject: "Ich will es selbst versuchen", body: `Ich bin seit ${jahre(state.month - m.hired)} bei dir und habe alles gelernt, was man an deinem Tisch lernen kann. Jetzt habe ich eine eigene Idee, und sie lässt mich nicht schlafen. Bevor ich es jemand anderem sage: Bist du dabei?`, action: "ehemalig" });
}
const jahre = (monate: number) => (monate < 36 ? "über zwei Jahren" : `${Math.floor(monate / 12)} Jahren`);

export const ehemaligeAufgaben = (state: GameState): number => (state.ehemalige?.offen && state.team.some((m) => m.id === state.ehemalige!.offen!.id) ? 1 : 0);
export function ehemaligView(state: GameState) {
  const o = state.ehemalige?.offen;
  const m = o && state.team.find((x) => x.id === o.id);
  if (!o || !m) return null;
  const b = bekannt(m);
  const betrag = ticketE(startWert(b));
  return {
    name: b.name,
    figur: b.figur,
    dabei: jahre(state.month - m.hired),
    bis: o.bis,
    zahler: szeneZahler(state).map((x) => ({ ...x, reicht: x.cash >= betrag })),
    fonds: FONDS,
    wahl: [
      { label: "Geh, und ich bin dabei", text: `Du bekommst ${EHEMALIGE.anteil} % für ${eur(betrag)}. Dein Team verliert eine gute Kraft, ihre Firmen brauchen jemand Neues.`, betrag },
      { label: "Bleib, du bekommst mehr", text: `25 % mehr Gehalt, also ${eur(roundTo(m.salary * (1 + EHEMALIGE.mehr), 100))} im Monat. Drei Jahre Ruhe, das Vertrauen steigt.`, betrag: 0 },
      { label: "Der Vertrag verbietet das", text: "Die Person bleibt, aber enttäuscht. Es spricht sich herum: 2 Punkte Ruf weniger.", betrag: 0 },
    ],
  };
}
export type EhemaligView = NonNullable<ReturnType<typeof ehemaligView>>;
