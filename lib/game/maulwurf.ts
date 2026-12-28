import { controlPct } from "./captable";
import type { Figur } from "./fall-regeln";
import { figurFuer } from "./faelle";
import { reisekosten } from "./fluss";
import { gesichtVon } from "./gesichter";
import { leaveTrace } from "./grauzone";
import { KOLONNEN, kolonneName, type KolonnenGroesse } from "./kolonne";
import { kolonneWar } from "./kolonne-einsatz";
import { mnaRandom } from "./lbo";
import { FIRMENLEUTE, HALTUNG, LECKS, ROLLEN, TARNGRUND, WESEN, ZUG, type LeckFall, type Zug } from "./maulwurf-texte";
import { eur, roundTo, type Ctx } from "./mna-core";
import { rivalDef, rivalsOf } from "./rivals";
import { bekannter } from "./ruhm";
import { kasseVon, zahleAus } from "./scout";
import { applyDelta } from "./sim";
import { szeneZahler } from "./szene";
import { fireOp, istFrau, leadOf, profileOf, rolleVon, trustOf, type Stil } from "./team";
import { kolonneKosten, kolonneSperre } from "./travel";
import type { GameState, Startup, TeamMember } from "./types";
import { companyValue } from "./venture";

// Der Maulwurf: Eine Zahl steht in der Zeitung, die nur eine Handvoll Leute kannte. Du suchst die Person,
// fährst zu ihr, führst das Gespräch und entscheidest, was aus ihr wird. Danach fragt die Presse.
// Wer es war, steht von Anfang an fest; alle Hinweise sind wahr und passen zusammen.

export const LECK = {
  erste: 14,
  abstand: [12, 18] as [number, number],
  wert: 10_000_000,
  start: { vertrauen: -5, stimmung: -3, kurs: 0.03 },
  /** IT-Untersuchung und ein Tag Gespräche im Haus. */
  protokoll: 24_000,
  zuege: 4,
  versuche: 2,
  druck: { allein: 16, chef: 8, 3: 38, 5: 46 } as Record<Auftritt, number>,
  /** Mit der Falle weiß die Person, dass es vorbei ist: Der Bereich, in dem sie redet, wird breiter. */
  falle: 10,
  verdacht: { falsch: -22, sorry: -6, gehtAb: 30 },
  abfindung: 6,
  doppel: 12,
  nach: [3, 12] as const,
} as const;

export type Auftritt = "allein" | "chef" | KolonnenGroesse;
export type Antwort = "gestanden" | "leugnet" | "anwalt" | "unschuldig";
export type Urteil = "bleibt" | "beheben" | "abfindung" | "raus" | "umdrehen" | "drohen" | "beobachten";
export type Presse = "person" | "verantwortung" | "schweigen" | "behaupten" | "nennen";

export interface LeckStand {
  id: string;
  firma: string;
  rivale: string;
  seit: number;
  bis: number;
  /** Wer infrage kommt: Kennungen aus dem Team oder `firma0`, `firma1`. */
  leute: string[];
  taeter: string;
  phase: "spur" | "gespraech" | "urteil" | "presse" | "fertig";
  protokoll?: true;
  gruende?: true;
  /** Monat, in dem die Falle gestellt wurde; einen Monat später steht fest, wer es war. */
  falle?: number;
  raus: string[];
  versuche: number;
  wer?: string;
  auftritt?: Auftritt;
  druck?: number;
  zuege?: Zug[];
  antwort?: Antwort;
  urteil?: Urteil;
  presse?: Presse;
  bilanz?: string[];
}
export interface LeckNach {
  month: number;
  art: "bitter" | "gut" | "luege" | "klage" | "wieder" | "zahltZuViel" | "vertuscht";
  fall: string;
  firma: string;
  name: string;
  rivale: string;
}
export interface MaulwurfState {
  naechste: number;
  war: string[];
  offen?: LeckStand;
  nach: LeckNach[];
  /** Der Rivale bekommt von deinem Mann falsche Zahlen: Im nächsten Bietgefecht sitzt er am Limit. */
  doppel?: { rivale: string; bis: number; name: string };
  log: { month: number; titel: string; text: string; gut: boolean }[];
}
export type MaulwurfAction =
  | { type: "maulwurf"; move: "protokoll"; payer?: string }
  | { type: "maulwurf"; move: "gruende" | "falle" | "fragen" | "sorry" | "schliessen" }
  | { type: "maulwurf"; move: "hin"; wer: string; auftritt: Auftritt }
  | { type: "maulwurf"; move: "zug"; zug: Zug }
  | { type: "maulwurf"; move: "urteil"; urteil: Urteil; payer?: string }
  | { type: "maulwurf"; move: "presse"; presse: Presse };

const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const zwischen = (r: () => number, [a, b]: readonly [number, number]) => a + Math.floor(r() * (b - a + 1));
const leck = (id: string): LeckFall => LECKS.find((l) => l.id === id)!;
const fuelle = (t: string, s: Pick<Startup, "name" | "metrics">, rivale: string) =>
  t.replaceAll("{firma}", s.name).replaceAll("{rivale}", rivalDef(rivale)?.name ?? "Ein Konkurrent").replaceAll("{team}", String(Math.round(s.metrics.team)));

export function maulwurfRead(state: GameState): MaulwurfState {
  if (state.maulwurf) return state.maulwurf;
  const r = mnaRandom(state, "maulwurf|start");
  return { naechste: Math.max(LECK.erste, state.month + 1) + Math.floor(r() * 3), war: [], nach: [], log: [] };
}

// ---------------------------------------------------------------------------
// Die Leute
// ---------------------------------------------------------------------------

export interface Person {
  id: string;
  name: string;
  rolle: string;
  figur: Figur;
  stil: Stil;
  gehalt: number;
  /** Direkter Vorgesetzter; ohne einen bist du es selbst. */
  chef?: { name: string; figur: Figur };
}
const STILE: Stil[] = ["zahlen", "wachser", "sanierer", "mensch"];

/** Aus dem Spielstand abgeleitet, damit Name und Gesicht über den ganzen Fall gleich bleiben. */
export function personVon(state: GameState, o: Pick<LeckStand, "id" | "firma" | "seit">, id: string): Person {
  const m = state.team.find((t) => t.id === id);
  const s = state.startups.find((x) => x.id === o.firma);
  if (m) {
    const leitung = state.team.find((t) => t.chair && t.id !== m.id);
    return { id, name: m.name, rolle: rolleVon(m), figur: gesicht(state, m), stil: profileOf(m).stil, gehalt: m.salary, ...(leitung ? { chef: { name: leitung.name, figur: gesicht(state, leitung) } } : {}) };
  }
  const nr = id === "firma1" ? 1 : 0;
  const r = mnaRandom(state, `leckperson|${o.firma}|${o.id}`);
  const erste = Math.floor(r() * FIRMENLEUTE.length);
  const p = FIRMENLEUTE[(erste + nr * (1 + Math.floor(r() * (FIRMENLEUTE.length - 1)))) % FIRMENLEUTE.length]!;
  const andere = nr === 1 ? personVon(state, o, "firma0").figur : undefined;
  const op = s && leadOf(state, s)?.member;
  return {
    id,
    name: p.name,
    rolle: `${ROLLEN[nr]} bei ${s?.name ?? "der Firma"}`,
    figur: figurFuer(p.name, p.female, andere ? [andere] : []),
    stil: STILE[Math.floor(mnaRandom(state, `leckstil|${o.id}|${o.seit}|${nr}`)() * 4)]!,
    gehalt: 9_500,
    ...(op ? { chef: { name: op.name, figur: gesicht(state, op) } } : {}),
  };
}
const gesicht = (state: GameState, m: TeamMember) => gesichtVon(state, m.name, istFrau(profileOf(m)));

/** Zwei Namen aus der Untersuchung: die Person und jemand, der nur zufällig dabei war. */
export function imProtokoll(state: GameState, o: LeckStand): string[] {
  const andere = o.leute.filter((x) => x !== o.taeter);
  const zweite = andere[Math.floor(mnaRandom(state, `leckprotokoll|${o.id}|${o.seit}`)() * andere.length)]!;
  return o.leute.filter((x) => x === o.taeter || x === zweite);
}
/** Was über jeden bekannt wird. Die wahre Person hat den wahren Grund, eine zweite nur einen, der so klingt. */
export function gruendeVon(state: GameState, o: LeckStand): Record<string, string> {
  const s = state.startups.find((x) => x.id === o.firma);
  if (!s) return {};
  const r = mnaRandom(state, `leckgrund|${o.id}|${o.seit}`);
  const protokoll = imProtokoll(state, o);
  // Wer im Protokoll steht, ohne etwas getan zu haben, hat keinen Grund: Beide Spuren zusammen führen zum Ziel.
  const andere = o.leute.filter((x) => x !== o.taeter && !protokoll.includes(x));
  const zweite = andere[Math.floor(r() * andere.length)];
  return { [o.taeter]: leck(o.id).grund, ...(zweite ? { [zweite]: fuelle(TARNGRUND[Math.floor(r() * TARNGRUND.length)]!, s, o.rivale) } : {}) };
}
export const falleFertig = (state: Pick<GameState, "month">, o: Pick<LeckStand, "falle">) => o.falle !== undefined && state.month > o.falle;

function firmaVon(state: GameState, o: Pick<LeckStand, "firma">): Startup | undefined {
  return state.startups.find((s) => s.id === o.firma && s.status === "active");
}

// ---------------------------------------------------------------------------
// Spielen
// ---------------------------------------------------------------------------

export function fenster(p: Pick<Person, "stil">, mitFalle: boolean): [number, number] {
  const [a, b] = WESEN[p.stil].fenster;
  return mitFalle ? [a - LECK.falle, b + LECK.falle] : [a, b];
}
/** Welche Beweise gegen diese Person auf dem Tisch liegen könnten. */
function beweise(state: GameState, o: LeckStand, wer: string): Zug[] {
  const out: Zug[] = [];
  if (o.gruende && gruendeVon(state, o)[wer]) out.push("grund");
  if (o.protokoll && imProtokoll(state, o).includes(wer)) out.push("protokoll");
  if (falleFertig(state, o) && wer === o.taeter) out.push("falle");
  return out;
}
export function moeglicheZuege(state: GameState, o: LeckStand): Zug[] {
  const p = personVon(state, o, o.wer!);
  const gespielt = o.zuege ?? [];
  if (gespielt.length >= LECK.zuege) return [];
  return (["ruhig", "schweigen", "klartext", ...(p.chef ? ["chef" as const] : []), ...beweise(state, o, p.id)] as Zug[]).filter((z) => !gespielt.includes(z));
}

export function playMaulwurf(ctx: Ctx, a: MaulwurfAction): void {
  const { state } = ctx;
  const z = structuredClone(maulwurfRead(state));
  state.maulwurf = z;
  const o = z.offen;
  const s = o && firmaVon(state, o);
  if (!o || !s) return ctx.fail("Gerade gibt es nichts aufzuklären.");
  const phase = (p: LeckStand["phase"]) => {
    if (o.phase !== p) ctx.fail("Das ist gerade nicht dran.");
  };
  switch (a.move) {
    case "protokoll": {
      phase("spur");
      if (o.protokoll) return ctx.fail("Die IT hat schon alles angesehen.");
      zahle(ctx, a.payer ?? "p", LECK.protokoll);
      o.protokoll = true;
      return;
    }
    case "gruende":
      phase("spur");
      if (o.gruende) return ctx.fail("Mit allen wurde schon geredet.");
      ctx.spend("platform", `${s.name}: Gespräche im Haus`, 1);
      o.gruende = true;
      return;
    case "falle":
      phase("spur");
      if (leck(o.id).art === "fehler") return ctx.fail("Hier gibt niemand etwas weiter. Eine Falle hilft nicht.");
      if (o.falle !== undefined) return ctx.fail("Die Falle steht schon.");
      o.falle = state.month;
      o.bis = state.month + 1;
      return;
    case "hin": {
      phase("spur");
      if (!o.leute.includes(a.wer) || o.raus.includes(a.wer)) return ctx.fail("Diese Person kommt nicht mehr infrage.");
      const p = personVon(state, o, a.wer);
      if (a.auftritt === "chef" && !p.chef) return ctx.fail(`${p.name} berichtet direkt an dich.`);
      if (typeof a.auftritt === "number") {
        const zu = kolonneSperre(state, a.auftritt);
        if (zu) return ctx.fail(`${zu}.`);
        const kosten = kolonneKosten(state, a.auftritt);
        if (state.cash < kosten) return ctx.fail("Für die Kolonne reicht dein Privatkonto nicht.");
        ctx.spend("platform", `Mit Kolonne zu ${p.name}`, 1);
        state.cash -= kosten;
        reisekosten(state, kosten);
        kolonneWar(ctx, a.auftritt, `bei ${s.name}`);
        // Im Familienbetrieb erschrickt die ganze Belegschaft.
        if (s.metrics.valuedOn === "ebitda") ctx.replace(applyDelta(s, { morale: -a.auftritt }));
      } else if (a.auftritt === "allein") ctx.spend("platform", `Fahrt zu ${p.name}`, 1);
      Object.assign(o, { phase: "gespraech", wer: a.wer, auftritt: a.auftritt, druck: LECK.druck[a.auftritt], zuege: [], antwort: undefined });
      return;
    }
    case "zug": {
      phase("gespraech");
      if (!moeglicheZuege(state, o).includes(a.zug)) return ctx.fail("Das geht jetzt nicht.");
      const p = personVon(state, o, o.wer!);
      o.zuege = [...o.zuege!, a.zug];
      o.druck = klemm(o.druck! + ZUG[a.zug].druck[p.stil], 0, 100);
      return;
    }
    case "sorry": {
      phase("gespraech");
      verstimmt(state, o.wer!, LECK.verdacht.sorry);
      weiterSuchen(ctx, z, o, o.wer === o.taeter ? undefined : o.wer);
      return;
    }
    case "fragen":
      phase("gespraech");
      if (o.zuege!.length === 0) return ctx.fail("So früh sagt dir niemand etwas.");
      return stelleDieFrage(ctx, z, o, s);
    case "urteil":
      phase("urteil");
      return faelleUrteil(ctx, z, o, s, a.urteil, a.payer ?? "p");
    case "presse":
      phase("presse");
      return stelleDich(ctx, z, o, s, a.presse);
    case "schliessen":
      phase("fertig");
      z.offen = undefined;
  }
}

function zahle(ctx: Ctx, payer: string, betrag: number): void {
  if (!szeneZahler(ctx.state).some((x) => x.id === payer && !x.id.startsWith("fonds"))) ctx.fail("Von diesem Konto geht das nicht.");
  if (kasseVon(ctx.state, payer) < betrag) ctx.fail("Dafür reicht das Konto nicht.");
  zahleAus(ctx.state, payer, -betrag);
}
function verstimmt(state: GameState, id: string, um: number): void {
  const m = state.team.find((t) => t.id === id);
  if (m) m.trust = klemm(trustOf(m) + um, 0, 100);
}
const teamVertrauen = (state: GameState, um: number, ausser?: string) => state.team.filter((m) => m.id !== ausser).forEach((m) => verstimmt(state, m.id, um));

function weiterSuchen(ctx: Ctx, z: MaulwurfState, o: LeckStand, raus?: string): void {
  if (raus) o.raus = [...o.raus, raus];
  o.versuche += 1;
  o.wer = o.auftritt = o.druck = o.zuege = undefined;
  o.phase = o.versuche >= LECK.versuche ? "presse" : "spur";
}

function stelleDieFrage(ctx: Ctx, z: MaulwurfState, o: LeckStand, s: Startup): void {
  const { state } = ctx;
  const p = personVon(state, o, o.wer!);
  const kolonne = typeof o.auftritt === "number";
  if (o.wer !== o.taeter) {
    o.antwort = "unschuldig";
    verstimmt(state, p.id, LECK.verdacht.falsch - (kolonne ? 6 : 0));
    ctx.replace(applyDelta(s, { morale: -4 }));
    const m = state.team.find((t) => t.id === p.id);
    if (m && trustOf(m) < LECK.verdacht.gehtAb) {
      fireOp(ctx, m.id);
      ctx.mail({ kind: "news", from: m.name, subject: "Ich gehe", body: "Du stehst in meiner Tür und fragst mich, ob ich dich verkauft habe. Nach allem, was ich für dich gemacht habe. Such dir jemand anderen." });
      o.antwort = undefined;
      z.log.unshift({ month: state.month, titel: `${m.name} hat gekündigt`, text: "Zu Unrecht verdächtigt.", gut: false });
    }
    weiterSuchen(ctx, z, o, p.id);
    return;
  }
  const [von, bis] = fenster(p, o.zuege!.includes("falle"));
  const belegt = o.zuege!.some((x) => ZUG[x].beweis);
  o.antwort = o.druck! > bis ? "anwalt" : belegt && o.druck! >= von ? "gestanden" : "leugnet";
  if (o.antwort === "anwalt" && kolonne) ctx.reputation(-2);
  if (o.antwort === "gestanden") bekannter(ctx, 1, `Leck bei ${s.name} selbst aufgeklärt`);
  o.phase = "urteil";
}

/** Wer dahintersteckt, sagt die Person nur, wenn du allein kamst oder ihr nichts mehr bleibt. */
export const hintermannBekannt = (o: LeckStand) => leck(o.id).art === "maulwurf" && o.antwort === "gestanden" && (o.auftritt === "allein" || Boolean(o.zuege?.includes("falle")));

export function abfindungVon(p: Person): number {
  return roundTo(Math.max(60_000, p.gehalt * LECK.abfindung), 1_000);
}
const reparaturVon = (l: LeckFall, s: Startup) => roundTo(s.metrics.revenue * (l.reparatur ?? 0), 1_000);

/** Was du mit der Person machen kannst, mit Preis und Folge. */
export function urteile(state: GameState, o: LeckStand, s: Startup): { id: Urteil; label: string; text: string; betrag: number; zahlt: "konto" | "firma"; sperre: string | null; grau?: true }[] {
  const l = leck(o.id);
  const p = personVon(state, o, o.wer!);
  const rivale = rivalDef(o.rivale)?.name ?? "der Konkurrenz";
  const abfindung = abfindungVon(p);
  const frei = (x: Omit<ReturnType<typeof urteile>[number], "betrag" | "zahlt" | "sperre"> & Partial<ReturnType<typeof urteile>[number]>) => ({ betrag: 0, zahlt: "konto" as const, sperre: null, ...x });
  const gehen = [
    frei({ id: "abfindung", label: "Trennen, mit Schweigevertrag", text: "Sechs Gehälter, dafür kommt später nichts nach.", betrag: abfindung }),
    frei({ id: "raus", label: "Fristlos raus", text: o.antwort === "gestanden" ? "Kostet nichts. In drei Monaten redet die Person wahrscheinlich mit der Zeitung." : "Kostet nichts. Ohne Geständnis klagt die Person und bekommt meistens recht." }),
  ];
  if (o.antwort !== "gestanden") return [...gehen, frei({ id: "beobachten", label: "Laufen lassen und beobachten", text: l.art === "hinweis" ? "Alle bleiben. Was die Person gemeldet hat, bleibt aber auch, wie es ist." : "Alle bleiben. In ein paar Monaten passiert es wieder, dann hast du den Beweis." })];
  return [
    ...(l.art === "hinweis"
      ? [frei({ id: "beheben", label: "Das Problem beheben", text: "Die Firma zahlt und bringt es in Ordnung, die Person bleibt. Das Vertrauen kommt zurück.", betrag: reparaturVon(l, s), zahlt: "firma", sperre: s.metrics.cash < reparaturVon(l, s) ? `In der Kasse von ${s.name} fehlen ${eur(reparaturVon(l, s) - s.metrics.cash)}.` : null })]
      : [frei({ id: "bleibt", label: "Öffentlich entschuldigen, dann bleiben", text: "Die Person stellt sich selbst vor die Presse. Dein Team sieht, dass Ehrlichkeit zählt." })]),
    ...(l.art === "maulwurf" ? [frei({ id: "umdrehen", label: "Umdrehen", text: `Die Person liefert weiter, aber falsche Zahlen. Im nächsten Bietgefecht verrechnet sich ${rivale}.`, sperre: hintermannBekannt(o) ? null : "Dafür musst du wissen, wer dahintersteckt. Das sagt sie dir nur, wenn du allein kommst oder sie in die Falle gegangen ist." })] : []),
    ...gehen,
    frei({ id: "drohen", label: "Drohen und in der Branche unmöglich machen", text: "Niemand spricht je darüber. Fliegt es auf, zahlst du ein hohes Bußgeld und bist für Aufsichtsräte gesperrt.", grau: true }),
  ];
}

function faelleUrteil(ctx: Ctx, z: MaulwurfState, o: LeckStand, s: Startup, u: Urteil, payer: string): void {
  const { state } = ctx;
  const w = urteile(state, o, s).find((x) => x.id === u);
  if (!w) return ctx.fail("Das geht hier nicht.");
  if (w.sperre) return ctx.fail(w.sperre);
  const p = personVon(state, o, o.wer!);
  if (w.betrag > 0 && w.zahlt === "konto") zahle(ctx, payer, w.betrag);
  const nach = (art: LeckNach["art"], in_: number) => z.nach.push({ month: state.month + in_, art, fall: o.id, firma: o.firma, name: p.name, rivale: o.rivale });
  const geht = () => {
    if (state.team.some((m) => m.id === p.id)) fireOp(ctx, p.id);
    else ctx.replace(applyDelta(s, { morale: -3 }));
  };
  o.urteil = u;
  o.phase = "presse";
  if (u === "bleibt") {
    verstimmt(state, p.id, 6);
    teamVertrauen(state, 3, p.id);
    nach("gut", LECK.nach[1]);
  } else if (u === "beheben") {
    ctx.replace(applyDelta(s, { cash: -w.betrag, trust: 10, morale: 9, axes: { management: 5 } }));
    verstimmt(state, p.id, 10);
    nach("gut", LECK.nach[1]);
  } else if (u === "umdrehen") {
    z.doppel = { rivale: o.rivale, bis: state.month + LECK.doppel, name: p.name };
    nach("zahltZuViel", LECK.nach[0] + 1);
  } else if (u === "abfindung") {
    geht();
    if (leck(o.id).art === "hinweis") nach("vertuscht", 8);
  } else if (u === "raus") {
    geht();
    teamVertrauen(state, leck(o.id).art === "maulwurf" && o.antwort === "gestanden" ? 1 : -4);
    nach(o.antwort === "gestanden" ? "bitter" : "klage", LECK.nach[0]);
  } else if (u === "drohen") {
    geht();
    teamVertrauen(state, -6);
    leaveTrace(ctx, "druck", `Drohung gegen ${p.name}`, Math.max(200_000, companyValue(s) * 0.01), 35, { witness: true });
  } else {
    nach(leck(o.id).art === "hinweis" ? "vertuscht" : "wieder", 5);
  }
}

/** Was du den Mikrofonen sagen kannst. */
export function presseWege(o: LeckStand): { id: Presse; label: string; text: string }[] {
  const gestanden = o.antwort === "gestanden" && o.urteil !== undefined;
  const offen: { id: Presse; label: string; text: string }[] = [
    { id: "verantwortung", label: "Verantwortung übernehmen", text: "„Das ist in meinem Haus passiert, also ist es meine Sache.“ Dein Team und die Firma danken es dir." },
    { id: "schweigen", label: "Nichts sagen", text: "„Kein Kommentar.“ Kostet etwas Ruf, sonst nichts." },
    { id: "behaupten", label: "Alles abstreiten", text: "„Bei uns gab es kein Leck.“ Das hilft heute. Kommt die Wahrheit heraus, wird es teuer." },
  ];
  if (gestanden && (o.urteil === "bleibt" || o.urteil === "beheben")) return [{ id: "person", label: "Die Person selbst reden lassen", text: "Sie steht neben dir am Mikrofon. Die Fragen gehen an sie, nicht an dich." }, ...offen.slice(0, 2)];
  // Wer schweigen, weiterspielen oder Angst haben soll, wird nicht genannt.
  if (o.wer && !["abfindung", "umdrehen", "drohen"].includes(o.urteil ?? "")) return [...offen, { id: "nennen", label: "Den Namen nennen", text: gestanden ? "Die Presse hat ihre Person. Dein Team merkt sich, dass du Namen nennst." : "Ohne Geständnis ist das ein Risiko: Dann verklagt dich die Person." }];
  return offen;
}

/** Ruf wächst weiter oben langsamer. Gemeldet wird, was wirklich ankommt. */
function rufUm(ctx: Ctx, um: number): number {
  const vorher = ctx.state.reputation;
  if (um) ctx.reputation(um);
  return ctx.state.reputation - vorher;
}
const rufText = (v: number) => (v > 0 ? ` ${v} Ruf mehr.` : v < 0 ? ` ${-v} Ruf weniger.` : "");

function stelleDich(ctx: Ctx, z: MaulwurfState, o: LeckStand, s: Startup, w: Presse): void {
  const { state } = ctx;
  if (!presseWege(o).some((x) => x.id === w)) return ctx.fail("Das geht hier nicht.");
  const gestanden = o.antwort === "gestanden" && o.urteil !== undefined;
  const name = o.wer ? personVon(state, o, o.wer).name : (state.team.find((m) => m.id === o.taeter)?.name ?? "Jemand");
  const nach = (art: LeckNach["art"], in_: number) => z.nach.push({ month: state.month + in_, art, fall: o.id, firma: o.firma, name, rivale: o.rivale });
  const b: string[] = [];
  const wirkt = (plus: number, trust: number, team: number) => {
    const ruf = rufUm(ctx, plus);
    ctx.replace(applyDelta(state.startups.find((x) => x.id === s.id)!, { trust, morale: Math.round(trust / 2) }));
    if (team) teamVertrauen(state, team);
    b.push(`Ruf ${ruf > 0 ? `+${ruf}` : ruf < 0 ? `−${-ruf}` : "unverändert"}`, `Vertrauen bei ${s.name} ${trust >= 0 ? `+${trust}` : `−${-trust}`}`);
    if (team && state.team.length > 0) b.push(`Vertrauen im Team ${team > 0 ? `+${team}` : `−${-team}`}`);
  };
  if (w === "person") {
    wirkt(2, 6, 2);
    bekannter(ctx, 2, `Offen mit dem Fehler bei ${s.name} umgegangen`);
  } else if (w === "verantwortung") wirkt(gestanden ? 1 : 0, 4, 3);
  else if (w === "schweigen") wirkt(-1, -2, 0);
  else if (w === "behaupten") {
    wirkt(1, 1, -2);
    // Mit Schweigevertrag, Doppelspiel oder Drohung hält die Geschichte.
    if (!["abfindung", "umdrehen", "drohen"].includes(o.urteil ?? "")) nach("luege", 4);
  } else {
    wirkt(gestanden ? 1 : 0, 2, -5);
    if (!gestanden) nach("klage", 3);
  }
  // Wer nie gefunden wurde, sitzt noch da.
  if (!o.urteil) {
    z.naechste = Math.min(z.naechste, state.month + 6);
    b.push("Die undichte Stelle gibt es noch.");
  }
  o.presse = w;
  o.bilanz = b;
  o.phase = "fertig";
  z.log.unshift({ month: state.month, titel: fuelle(leck(o.id).zeile, s, o.rivale), text: o.urteil ? `${name}: ${URTEIL_KURZ[o.urteil]}.` : "Nicht aufgeklärt.", gut: gestanden });
  z.log = z.log.slice(0, 8);
  ctx.lesson("krise");
}
const URTEIL_KURZ: Record<Urteil, string> = {
  bleibt: "hat sich öffentlich entschuldigt und bleibt",
  beheben: "hatte recht, das Problem ist behoben",
  abfindung: "ging mit Schweigevertrag",
  raus: "flog fristlos raus",
  umdrehen: "liefert jetzt falsche Zahlen",
  drohen: "schweigt aus Angst",
  beobachten: "blieb, ohne Geständnis",
};

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

export function maulwurfMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const z = structuredClone(maulwurfRead(state));
  state.maulwurf = z;
  if (z.doppel && state.month > z.doppel.bis) z.doppel = undefined;
  const faellig = z.nach.filter((n) => state.month >= n.month);
  z.nach = z.nach.filter((n) => state.month < n.month);
  for (const n of faellig) nachspiel(ctx, z, n, notes);
  const o = z.offen;
  if (o) {
    const s = firmaVon(state, o);
    const weg = !s || (!o.taeter.startsWith("firma") && !state.team.some((m) => m.id === o.taeter) && o.phase === "spur");
    if (weg || o.phase === "fertig") z.offen = undefined;
    else if (falleFertig(state, o) && state.month <= o.bis && o.phase === "spur") {
      const p = personVon(state, o, o.taeter);
      ctx.mail({ kind: "news", from: "Pressespiegel", subject: `Die Falle hat zugeschnappt: ${p.name}`, body: `Jede Person hatte von dir eine andere Zahl bekommen. In der Zeitung steht heute die von ${p.name}. Jetzt hast du den Beweis. Die Pressekonferenz ist noch diesen Monat.`, startupId: s!.id, action: "maulwurf" });
    } else if (state.month > o.bis) ohneDich(ctx, z, o, s!, notes);
  }
  if (!z.offen && !state.krise?.offen && state.month >= z.naechste) neuesLeck(ctx, z, notes);
}

function ohneDich(ctx: Ctx, z: MaulwurfState, o: LeckStand, s: Startup, notes: string[]): void {
  ctx.reputation(-3);
  ctx.replace(applyDelta(s, { trust: -6, morale: -4 }));
  const text = o.urteil ? "Du warst nicht bei der Pressekonferenz. Die Zeitungen haben sich die Antworten selbst gegeben." : "Niemand hat herausgefunden, wer es war, und zur Pressekonferenz kam niemand.";
  notes.push(`${s.name}: ${text} 3 Ruf weniger.`);
  ctx.mail({ kind: "news", from: "Wirtschaftsblatt", subject: `${s.name}: Leerer Stuhl bei der Pressekonferenz`, body: `${text} Das kostet 3 Ruf und Vertrauen bei ${s.name}.`, startupId: s.id });
  if (!o.urteil) z.naechste = Math.min(z.naechste, ctx.state.month + 6);
  z.log.unshift({ month: ctx.state.month, titel: fuelle(leck(o.id).zeile, s, o.rivale), text: "Ohne dich ausgegangen.", gut: false });
  z.offen = undefined;
}

function neuesLeck(ctx: Ctx, z: MaulwurfState, notes: string[]): void {
  const { state } = ctx;
  const r = mnaRandom(state, `leck|${state.month}`);
  z.naechste = state.month + zwischen(r, LECK.abstand);
  const firmen = state.startups.filter((s) => s.status === "active" && !s.corporate && controlPct(s) > 50 && companyValue(s) >= LECK.wert && !s.flags.includes("round_open")).sort((a, b) => companyValue(b) - companyValue(a));
  if (firmen.length === 0) {
    z.naechste = state.month + 3;
    return;
  }
  const s = firmen[Math.min(firmen.length - 1, Math.floor(r() * r() * firmen.length))]!;
  const neu = LECKS.filter((l) => !z.war.includes(l.id));
  const topf = neu.length > 0 ? neu : LECKS.filter((l) => l.id !== z.war.at(-1));
  const letzte = z.war.at(-1);
  // Nicht zweimal hintereinander dieselbe Art.
  const anders = topf.filter((l) => !letzte || l.art !== leck(letzte).art);
  const l = (anders.length > 0 ? anders : topf)[Math.floor(r() * (anders.length || topf.length))]!;
  z.war = [...z.war.filter((x) => x !== l.id), l.id];
  // Aus deinem Team kommen die infrage, die die Firma kennen: wer sie betreut und wer dir am wenigsten vertraut.
  const lead = leadOf(state, s)?.member;
  const unzufrieden = [...state.team].filter((m) => m.role === "operating" && !m.chair && m.id !== lead?.id).sort((a, b) => trustOf(a) - trustOf(b));
  const team = [lead, unzufrieden[0]].filter((m): m is TeamMember => m !== undefined && !m.chair);
  const leute = [...team.map((m) => m.id), "firma0", "firma1"];
  // Wer dir vertraut, verkauft dich nicht. Ein Fehler oder eine Meldung kann von jedem kommen.
  const treu = (id: string) => trustOf(team.find((m) => m.id === id) ?? ({ trust: 40 } as TeamMember)) >= 65;
  const infrage = l.art === "maulwurf" ? leute.filter((id) => !treu(id)) : leute;
  const taeter = infrage[Math.floor(r() * infrage.length)]!;
  const rivale = rivalsOf(state)[Math.floor(r() * 3)]!.id;
  const o: LeckStand = { id: l.id, firma: s.id, rivale, seit: state.month, bis: state.month, leute: [...leute].sort((a, b) => mnaRandom(state, `leckreihe|${a}|${state.month}`)() - mnaRandom(state, `leckreihe|${b}|${state.month}`)()), taeter, phase: "spur", raus: [], versuche: 0 };
  z.offen = o;
  const next = applyDelta(s, { trust: LECK.start.vertrauen, morale: LECK.start.stimmung });
  ctx.replace(s.notiert ? { ...next, notiert: { ...s.notiert, kurs: roundTo(s.notiert.kurs * (1 - LECK.start.kurs), 10_000), aufschlag: s.notiert.aufschlag * (1 - LECK.start.kurs) } } : next);
  const zeile = fuelle(l.zeile, s, rivale);
  const lage = fuelle(l.lage, s, rivale);
  state.news.unshift({ month: state.month, title: zeile, text: lage, startupIds: [s.id] });
  notes.push(`${zeile}. Die Presse will noch diesen Monat Antworten.`);
  ctx.mail({ kind: "news", from: "Pressespiegel", subject: zeile, body: `${lage} ${leute.length === 4 ? "Vier" : leute.length === 3 ? "Drei" : "Zwei"} Leute kommen infrage. In 48 Stunden ist Pressekonferenz: Findest du vorher heraus, wer es war, stehst du dort nicht allein.`, startupId: s.id, action: "maulwurf" });
}

function nachspiel(ctx: Ctx, z: MaulwurfState, n: LeckNach, notes: string[]): void {
  const { state } = ctx;
  const s = state.startups.find((x) => x.id === n.firma && x.status === "active");
  const l = leck(n.fall);
  const rivale = rivalDef(n.rivale)?.name ?? "Ein Konkurrent";
  const melde = (von: string, betreff: string, text: string) => {
    notes.push(text);
    ctx.mail({ kind: "news", from: von, subject: betreff, body: text, ...(s ? { startupId: s.id } : {}) });
  };
  if (n.art === "zahltZuViel") {
    const plus = rufText(rufUm(ctx, 2));
    return melde("Wirtschaftsblatt", `${rivale} hat sich verrechnet`, `${rivale} zahlt ein Drittel zu viel für eine Firma, die du nie kaufen wolltest. Die Zahlen dafür kamen von ${n.name}. Im nächsten Bietgefecht gegen dich fehlt ihnen das Geld.${plus}`);
  }
  if (!s) return;
  if (n.art === "gut") {
    ctx.replace(applyDelta(s, { revenuePct: 0.03, trust: 4, morale: 3 }));
    return melde(n.name, "Ein Jahr danach", `${n.name} ${fuelle(l.gut, s, n.rivale)} ${s.name} macht 3 % mehr Umsatz.`);
  }
  if (n.art === "bitter") {
    ctx.reputation(-3);
    ctx.replace(applyDelta(s, { trust: -5 }));
    return melde("Wirtschaftsblatt", `${n.name} packt aus`, `${n.name} ${fuelle(l.bitter, s, n.rivale)} 3 Ruf weniger. Mit einem Schweigevertrag wäre das nicht passiert.`);
  }
  if (n.art === "klage") {
    const kosten = Math.min(180_000, Math.max(0, state.cash));
    state.cash -= kosten;
    ctx.reputation(-2);
    return melde("Arbeitsgericht", `Urteil im Fall ${n.name}`, `Einen Beweis gab es nie, das Gericht gibt ${n.name} recht. Du zahlst ${eur(kosten)} aus deinem Privatkonto und verlierst 2 Ruf.`);
  }
  if (n.art === "luege") {
    ctx.reputation(-5);
    ctx.replace(applyDelta(s, { trust: -6 }));
    return melde("Wirtschaftsblatt", `${s.name}: Es gab doch ein Leck`, `Vor vier Monaten hast du es abgestritten. Jetzt liegen der Zeitung die Unterlagen vor, und deine Aussage steht direkt daneben. 5 Ruf weniger.`);
  }
  if (n.art === "vertuscht") {
    const kosten = roundTo(Math.min(Math.max(0, s.metrics.cash), s.metrics.revenue * (l.reparatur ?? 0.3) * 1.8), 1_000);
    ctx.reputation(-4);
    ctx.replace(applyDelta(s, { cash: -kosten, trust: -8, revenuePct: -0.03 }));
    return melde("Behörde", `${s.name}: Das alte Problem ist noch da`, `${fuelle(l.kern ?? "", s, n.rivale)} Die Person hat geschwiegen, eine Prüfung hat es trotzdem gefunden. ${s.name} zahlt ${eur(kosten)}, fast das Doppelte von damals. 4 Ruf weniger.`);
  }
  // „wieder“: Beobachten hat sich gelohnt, der nächste Fall bringt den Beweis gleich mit.
  melde("IT-Sicherheit", `Es war wieder ${n.name}`, `${l.art === "maulwurf" ? `Diesmal wurde alles aufgezeichnet: ${n.name} hat erneut Unterlagen von ${s.name} weitergegeben. ${rivale} bekommt Post von deinem Anwalt.` : `${n.name} hat bei ${s.name} wieder einen Fehler vertuscht, diesmal mit Zeugen.`} Die Person geht, ohne Abfindung und ohne Klage.${rufText(rufUm(ctx, 2))}`);
  const m = state.team.find((t) => t.name === n.name);
  if (m) fireOp(ctx, m.id);
}

/** Ein umgedrehter Maulwurf hat dem Rivalen falsche Zahlen gegeben: Er bietet einmal und kann nicht nachlegen. */
export function doppelspiel(state: GameState, rivalId: string): { name: string } | null {
  const d = state.maulwurf?.doppel;
  if (!d || d.rivale !== rivalId || state.month > d.bis) return null;
  state.maulwurf = { ...state.maulwurf!, doppel: undefined };
  return { name: d.name };
}
export const maulwurfAufgaben = (state: GameState): number => (state.maulwurf?.offen && state.maulwurf.offen.phase !== "fertig" ? 1 : 0);

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export function maulwurfView(state: GameState, frei: number) {
  const o = state.maulwurf?.offen;
  const s = o && firmaVon(state, o);
  if (!o || !s) return null;
  const l = leck(o.id);
  const protokoll = o.protokoll ? imProtokoll(state, o) : [];
  const gruende = o.gruende ? gruendeVon(state, o) : {};
  const treffer = falleFertig(state, o) ? o.taeter : null;
  // Wer schon gegangen ist, steht nicht mehr zur Auswahl.
  const leute = o.leute
    .filter((id) => id.startsWith("firma") || state.team.some((m) => m.id === id))
    .map((id) => {
      const p = personVon(state, o, id);
      return {
        ...p,
        wesen: WESEN[p.stil].name,
        hinweis: WESEN[p.stil].hinweis,
        raus: o.raus.includes(id),
        spuren: [
          ...(o.protokoll ? [{ ja: protokoll.includes(id), text: protokoll.includes(id) ? "Steht im Protokoll" : "Nicht im Protokoll" }] : []),
          ...(o.gruende ? [{ ja: Boolean(gruende[id]), text: gruende[id] ? `Grund: ${gruende[id]}` : "Kein Grund bekannt" }] : []),
          ...(treffer ? [{ ja: treffer === id, text: treffer === id ? "Die Zahl in der Zeitung kam von hier" : "Andere Zahl als in der Zeitung" }] : []),
        ],
      };
    });
  const wer = o.wer ? personVon(state, o, o.wer) : undefined;
  const g = o.phase === "gespraech" && wer ? gespraechView(state, o, wer) : undefined;
  return {
    firma: { id: s.id, name: s.name, wert: companyValue(s), familie: s.metrics.valuedOn === "ebitda", zeichen: state.marke?.zeichen === "dj" && state.marke.firmen[s.id] !== undefined },
    art: l.art,
    phase: o.phase,
    zeile: fuelle(l.zeile, s, o.rivale),
    lage: fuelle(l.lage, s, o.rivale),
    rivale: rivalDef(o.rivale)?.name ?? "",
    frei,
    leute,
    protokoll: { da: Boolean(o.protokoll), text: l.protokoll, preis: LECK.protokoll },
    gruende: Boolean(o.gruende),
    falle: l.art === "fehler" ? ("nein" as const) : treffer ? ("zu" as const) : o.falle !== undefined ? ("steht" as const) : ("frei" as const),
    versuch: o.versuche,
    falsch: o.antwort === "unschuldig" ? personVon(state, o, o.raus.at(-1)!).name : null,
    kolonnen: KOLONNEN.map((n) => ({ n, name: kolonneName(n), kosten: kolonneKosten(state, n), sperre: kolonneSperre(state, n) ?? (kolonneKosten(state, n) > state.cash ? "Dafür reicht dein Privatkonto nicht" : null) })),
    zahler: szeneZahler(state).filter((x) => !x.id.startsWith("fonds")),
    wer,
    auftritt: o.auftritt,
    gespraech: g,
    antwort: o.antwort,
    sagt: o.antwort === "gestanden" ? fuelle(l.gesteht, s, o.rivale) : o.antwort === "anwalt" ? "„Ab jetzt redest du mit meinem Anwalt.“ Die Tür geht zu." : o.antwort === "leugnet" ? "„Ich war das nicht. Und wenn du etwas hättest, lägst du es auf den Tisch.“" : null,
    kern: o.antwort === "gestanden" && l.kern ? fuelle(l.kern, s, o.rivale) : null,
    urteile: o.phase === "urteil" ? urteile(state, o, s) : [],
    urteil: o.urteil,
    presse: o.phase === "presse" ? presseWege(o) : [],
    presseWahl: o.presse,
    bilanz: o.bilanz ?? [],
  };
}
export type MaulwurfView = NonNullable<ReturnType<typeof maulwurfView>>;

function gespraechView(state: GameState, o: LeckStand, p: Person) {
  const [von, bis] = fenster(p, Boolean(o.zuege!.includes("falle")));
  const lage = o.wer !== o.taeter ? "unschuldig" : o.druck! > bis ? "zu" : o.druck! >= von ? "offen" : "kalt";
  const texte = HALTUNG[lage];
  const haltung = o.zuege!.length === 0 ? `${p.name} öffnet die Tür${typeof o.auftritt === "number" ? " und sieht zuerst die Wagen, dann dich" : o.auftritt === "allein" ? " und ist überrascht, dass du selbst kommst" : ""}.` : texte[(o.zuege!.length - 1) % texte.length]!;
  return {
    druck: o.druck!,
    haltung,
    laune: (lage === "zu" ? -1 : 0) as -1 | 0,
    zuege: moeglicheZuege(state, o).map((id) => ({ id, label: ZUG[id].label, text: ZUG[id].text, beweis: Boolean(ZUG[id].beweis) })),
    gespielt: o.zuege!.map((id) => ZUG[id].label),
    rest: LECK.zuege - o.zuege!.length,
    belegt: o.zuege!.some((x) => ZUG[x].beweis),
  };
}
