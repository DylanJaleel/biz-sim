import { ANTEIL, anteilPreis } from "../anteil-preis";
import { ohneSitz } from "./beirat";
import { controlPct, HOLDER_LABEL } from "./captable";
import { monthLabel } from "./config";
import { mnaRandom } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { zahleAus } from "./scout";
import { holdingsOf } from "./tax";
import type { GameState, Holder, Startup } from "./types";
import { companyValue } from "./venture";

// Anteile von Mitgesellschaftern kaufen: Du sprichst eine Person an, die gerade
// einen Grund hat. Je Firma geht alle drei Monate ein Kauf, damit sich alle sortieren.

export const KAUF = { pauseFirma: 3, pausePerson: 6, fenster: 4, abfindenAb: 95, mitnehmenAb: 75, nachschlagMonate: 24, klage: 0.6 } as const;

export interface Rate {
  id: string;
  startupId: string;
  firma: string;
  name: string;
  betrag: number;
  due: number;
  von: string;
}

export interface AnteilStand {
  /** Monat des letzten Kaufs in dieser Firma. */
  zuletzt?: number;
  /** Bis wann jemand nach einem Teilverkauf nichts mehr abgibt. */
  ruhe?: Record<string, number>;
  /** Wer beim Weiterverkauf am Gewinn beteiligt bleibt. */
  nachschlag?: { name: string; pct: number; preis: number; bis: number }[];
  /** Klage gegen eine knappe Abfindung. */
  klage?: { due: number; betrag: number; von: string };
}

type Bedingung = "frei" | "ganz" | "sofort" | "nachschlag";
interface Grund {
  text: string;
  faktor: number;
  bedingung: Bedingung;
}

const G = (text: string, faktor: number, bedingung: Bedingung = "frei"): Grund => ({ text, faktor, bedingung });
const GRUENDE: Record<"fonds" | "angel" | "gruendung" | "familie", Grund[]> = {
  fonds: [
    G("Unser Fonds läuft aus. Bis dahin müssen wir alles verkauft haben.", 0.93, "ganz"),
    G("Wir brauchen das Geld für eine andere Firma, die gerade schneller wächst.", 0.98),
    G("Bei uns ist eine neue Partnerin da. Sie räumt das Portfolio auf.", 0.96, "ganz"),
    G("Ein anderer Fonds hat gefragt. Wir verkaufen an den, der zuerst zahlt.", 1.05, "sofort"),
    G("Unsere eigenen Geldgeber wollen dieses Jahr eine Auszahlung sehen.", 0.97),
  ],
  angel: [
    G("Ich baue ein Haus, und die Bank will mehr Eigenkapital sehen.", 0.96),
    G("Ich lasse mich scheiden. Das Geld muss bis Monatsende da sein.", 0.9, "sofort"),
    G("Ich will in eine neue Gründung einsteigen und brauche etwas Spielgeld.", 1),
    G("Ich habe genug verdient. Aber wenn du bald teurer verkaufst, will ich etwas davon.", 1, "nachschlag"),
    G("Meine Tochter zieht zum Studium nach Boston. Rate mal, was das kostet.", 0.98),
  ],
  gruendung: [
    G("Ich ziehe mit meiner Familie nach Lissabon und will einen sauberen Schnitt.", 1.04, "ganz"),
    G("Alles, was ich habe, steckt in dieser Firma. Ein Teil davon soll sicher sein.", 1.08),
    G("Wir streiten seit Monaten über die Richtung. Ich mag nicht mehr.", 0.95, "ganz"),
    G("Ich verkaufe gern an dich. Aber wenn du die Firma bald weiterreichst, will ich beteiligt sein.", 1.02, "nachschlag"),
    G("Ich habe eine neue Idee und brauche Geld für die ersten zwölf Monate.", 1.03),
  ],
  familie: [
    G("Meine Kinder wollen die Firma nicht. Dann lieber ganz an dich als halb an Fremde.", 1, "ganz"),
    G("Die Erbschaftsteuer ist fällig, und das Finanzamt wartet nicht.", 0.92, "sofort"),
    G("Ich werde siebzig. Es wird Zeit, dass jemand anderes nachts wach liegt.", 1, "nachschlag"),
    G("Ich habe mir ein Segelboot angesehen. Meine Frau weiß es noch nicht.", 1.05),
    G("Mein Bruder will ausgezahlt werden, und ich habe das Geld nicht flüssig.", 0.96),
  ],
};
const BEDINGUNG: Record<Bedingung, string> = {
  frei: "Menge und Zahlung sind offen",
  ganz: "Verkauft nur das ganze Paket",
  sofort: "Will das ganze Geld sofort",
  nachschlag: `Verkaufst du die Firma binnen ${KAUF.nachschlagMonate} Monaten teurer, bekommt die Person die Hälfte des Mehrpreises`,
};

const art = (s: Startup, h: Holder): keyof typeof GRUENDE =>
  h.kind === "vc" || h.kind === "investor" ? "fonds" : h.kind === "founder" || h.kind === "cofounder" ? (s.flags.includes("mittelstand") ? "familie" : "gruendung") : "angel";

const fenster = (state: GameState, s: Startup, h: Holder) => {
  let n = 0;
  for (const c of s.id + h.id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const versatz = n % KAUF.fenster;
  const nr = Math.floor((state.month + versatz) / KAUF.fenster);
  return { nr, start: nr * KAUF.fenster - versatz, bis: (nr + 1) * KAUF.fenster - versatz - 1 };
};

/** Warum diese Person gerade verkaufen würde, oder null. */
export function grundVon(state: GameState, s: Startup, h: Holder): (Grund & { bis: number }) | null {
  if (ohneSitz(h) || h.pct < 0.05) return null;
  const f = fenster(state, s, h);
  const a = art(s, h);
  const r = mnaRandom(state, `anteilgrund|${s.id}|${h.id}|${f.nr}`);
  const wurf = r();
  if (a === "fonds" && s.crisisMonths > 0) return { ...G("Die Firma steckt in der Krise. Wir gehen, bevor es schlimmer wird.", 0.82, "ganz"), bis: f.bis };
  const chance = a === "gruendung" ? 0.3 : a === "fonds" ? 0.42 : 0.45;
  if (wurf > chance) return null;
  const liste = GRUENDE[a];
  return { ...liste[Math.floor(r() * liste.length) % liste.length]!, bis: f.bis };
}

/** Warum in dieser Firma gerade gar kein Kauf geht. */
export function kaufSperre(state: GameState, s: Startup): string | null {
  if (s.status !== "active" || s.corporate) return "Hier kannst du keine Anteile kaufen.";
  if (s.notiert) return "Die Aktien werden an der Börse gehandelt.";
  if (s.flags.includes("round_open")) return "Erst die laufende Finanzierungsrunde abschließen, dann verkaufen die anderen.";
  if (state.exits.some((e) => e.startupId === s.id && e.status === "open")) return "Solange ein Käufer für die ganze Firma da ist, verkauft niemand einzeln.";
  const frei = (s.anteile?.zuletzt ?? -99) + KAUF.pauseFirma;
  if (state.month < frei) return `Der letzte Kauf ist frisch. Vor ${monthLabel(frei)} will niemand schon wieder verhandeln.`;
  return null;
}

export interface VerkaeuferView {
  id: string;
  name: string;
  art: string;
  pct: number;
  grund?: string;
  bedingung?: string;
  nurGanz?: boolean;
  nurSofort?: boolean;
  faktor?: number;
  bis?: string;
  /** Warum gerade nicht. */
  nein?: string;
}

export interface AnteilView {
  sperre: string | null;
  wert: number;
  wachstum: number;
  meiner: number;
  leute: VerkaeuferView[];
  abfinden: { pct: number; knapp: number; fair: number; gutachten: number } | null;
  raten: { name: string; betrag: number; wann: string }[];
  nachschlag: { name: string; bis: string }[];
  klage?: string;
}

export function anteilView(state: GameState, s: Startup): AnteilView {
  const leute = s.capTable
    .filter((h) => !ohneSitz(h) && h.pct >= 0.05)
    .sort((a, b) => b.pct - a.pct)
    .map((h): VerkaeuferView => {
      const base = { id: h.id, name: h.name, art: HOLDER_LABEL[h.kind], pct: h.pct };
      const ruhe = s.anteile?.ruhe?.[h.id] ?? 0;
      if (state.month < ruhe) return { ...base, nein: `Hat gerade erst verkauft und wartet bis ${monthLabel(ruhe)}` };
      const g = grundVon(state, s, h);
      if (!g) return { ...base, nein: "Hat gerade keinen Grund zu verkaufen" };
      return { ...base, grund: g.text, bedingung: BEDINGUNG[g.bedingung], nurGanz: g.bedingung === "ganz", nurSofort: g.bedingung === "sofort", faktor: g.faktor, bis: monthLabel(g.bis) };
    });
  return {
    sperre: kaufSperre(state, s),
    wert: companyValue(s),
    wachstum: s.metrics.growth,
    meiner: s.stake,
    leute,
    abfinden: abfindbar(s) ? abfindung(s) : null,
    raten: (state.raten ?? []).filter((r) => r.startupId === s.id).map((r) => ({ name: r.name, betrag: r.betrag, wann: monthLabel(r.due) })),
    nachschlag: (s.anteile?.nachschlag ?? []).filter((n) => n.bis >= state.month).map((n) => ({ name: n.name, bis: monthLabel(n.bis) })),
    ...(s.anteile?.klage ? { klage: `Frühere Gesellschafter klagen gegen die Abfindung. Das Gericht entscheidet im ${monthLabel(s.anteile.klage.due)}.` } : {}),
  };
}

const zahler = (state: GameState, s: Startup, payer?: string) => (payer && payer !== "p" ? payer : (holdingsOf(state).find((h) => h.companies.includes(s.id))?.id ?? "p"));

/** Holt Geld, das fällig ist: erst vom Zahler, dann von der vollsten Holding, dann privat. */
export function hole(state: GameState, von: string, betrag: number): void {
  let rest = betrag;
  const list = [...holdingsOf(state)].sort((a, b) => Number(b.id === von) - Number(a.id === von) || b.cash - a.cash);
  const nimm = (id: string, da: number) => {
    const n = Math.min(rest, Math.max(0, da));
    if (n <= 0) return;
    zahleAus(state, id, -n);
    rest -= n;
  };
  if (von === "p") nimm("p", state.cash);
  for (const h of list) nimm(h.id, h.cash);
  if (rest > 0) zahleAus(state, "p", -rest);
}

export function playAnteil(ctx: Ctx, s: Startup, holderId: string, wunsch: number, raten: boolean, payer?: string): void {
  const { state } = ctx;
  const sperre = kaufSperre(state, s);
  if (sperre) return ctx.fail(sperre);
  const h = s.capTable.find((x) => x.id === holderId);
  const g = h && state.month >= (s.anteile?.ruhe?.[h.id] ?? 0) ? grundVon(state, s, h) : null;
  if (!h || !g) return ctx.fail("Diese Person will gerade nicht verkaufen.");
  const pct = wunsch >= h.pct - 0.05 ? h.pct : wunsch;
  if (pct < Math.min(0.5, h.pct)) return ctx.fail("Unter 0,5 % lohnt sich der Notar nicht.");
  const ganz = pct === h.pct;
  if (g.bedingung === "ganz" && !ganz) return ctx.fail(`${h.name} verkauft nur das ganze Paket.`);
  if (g.bedingung === "sofort" && raten) return ctx.fail(`${h.name} will das ganze Geld sofort.`);
  const { preis, jetzt } = anteilPreis({ wert: companyValue(s), hat: h.pct, pct, faktor: g.faktor, meiner: s.stake, raten, wachstum: s.metrics.growth });
  if (state.cash < jetzt) return ctx.fail(`Dafür fehlen ${eur(jetzt - state.cash)}.`);
  ctx.spend("buyShares", `Anteilskauf ${s.name}: ${h.name}`, 1);
  state.cash -= jetzt;
  const von = zahler(state, s, payer);
  if (raten) {
    const teil = Math.round((preis - jetzt) / (ANTEIL.ratenZahl - 1));
    for (let i = 1; i < ANTEIL.ratenZahl; i++) (state.raten ??= []).push({ id: ctx.id("rt"), startupId: s.id, firma: s.name, name: h.name, betrag: teil, due: state.month + 12 * i, von });
  }
  // Vorrechte aus früheren Runden gehen mit den Anteilen über.
  const vorrecht = (h.pref ?? 0) * (pct / h.pct);
  const a = s.anteile ?? {};
  ctx.replace({
    ...s,
    stake: s.stake + pct,
    playerCost: (s.playerCost ?? 0) + preis,
    playerPref: (s.playerPref ?? 0) + vorrecht,
    capTable: ganz ? s.capTable.filter((x) => x !== h) : s.capTable.map((x) => (x === h ? { ...x, pct: x.pct - pct, ...(x.pref ? { pref: x.pref - vorrecht } : {}) } : x)),
    ...(ganz ? { board: s.board.map((b) => (b.zusage && b.title === h.name ? { ...b, zusage: undefined } : b)) } : {}),
    anteile: {
      ...a,
      zuletzt: state.month,
      ruhe: ganz ? a.ruhe : { ...a.ruhe, [h.id]: state.month + KAUF.pausePerson },
      nachschlag: g.bedingung === "nachschlag" ? [...(a.nachschlag ?? []), { name: h.name, pct, preis, bis: state.month + KAUF.nachschlagMonate }] : a.nachschlag,
    },
  });
  ctx.lesson("secondary");
  const neu = s.stake + pct;
  const schwelle = ([[95, "Den kleinen Rest kannst du jetzt gegen eine Abfindung herauskaufen."], [75, "Bei einem Verkauf nimmst du die anderen jetzt mit."]] as const).find(([ab]) => s.stake < ab && neu >= ab)?.[1];
  const chef = s.board.find((b) => b.seat === "ceo");
  const ohne = ganz && chef?.name === h.name && !s.vorstand;
  ctx.mail({
    kind: "shares",
    from: h.name,
    subject: `${s.name}: ${pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % gehören jetzt dir`,
    body: `${raten ? `Die erste Rate ist da, die nächsten zwei kommen in einem und in zwei Jahren.` : "Das Geld ist da, danke."} ${ganz ? "Damit bin ich raus." : `Ich halte noch ${(h.pct - pct).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.`}${schwelle ? ` ${schwelle}` : ""}${ohne ? " Die Firma leite ich vorerst weiter, jetzt als Angestellter. Ob das auf Dauer reicht, sehen wir." : ""}`,
    startupId: s.id,
  });
  if (ohne)
    state.effects.push({
      delay: 8, text: "", delta: {}, startupId: s.id, due: state.month + 8, itemId: `ohneanteil-${state.month}`,
      risk: { chance: 0.6, good: { axes: { management: 2 } }, bad: { axes: { management: -9 }, morale: -6 }, goodText: `${chef!.name} arbeitet auch ohne eigene Anteile weiter wie bisher.`, badText: `${chef!.name} hat keine Anteile mehr und kürzt auf eine halbe Stelle. Die Führung wird spürbar schwächer.` },
    });
}

/** Ab 95 % kannst du die übrigen Gesellschafter gegen Geld ausschließen. */
export const abfindbar = (s: Startup): boolean => !s.corporate && !s.notiert && s.status === "active" && controlPct(s) >= KAUF.abfindenAb && rest(s) > 0.005;
const rest = (s: Startup) => s.capTable.filter((h) => h.kind !== "fund" && h.kind !== "syndicate").reduce((n, h) => n + h.pct, 0);

export function abfindung(s: Startup): { pct: number; knapp: number; fair: number; gutachten: number } {
  const wert = companyValue(s);
  const pct = rest(s);
  const basis = (wert * pct) / 100;
  return { pct, knapp: roundTo(basis * 0.95, 1000), fair: roundTo(basis * 1.12, 1000), gutachten: roundTo(Math.min(250_000, Math.max(20_000, wert * 0.002)), 1000) };
}

export function playAbfinden(ctx: Ctx, s: Startup, wie: "knapp" | "fair", payer?: string): void {
  const { state } = ctx;
  if (!abfindbar(s)) return ctx.fail(`Dafür brauchst du ${KAUF.abfindenAb} % der Anteile.`);
  if (state.exits.some((e) => e.startupId === s.id && e.status === "open")) return ctx.fail("Erst über das Kaufangebot entscheiden.");
  const a = abfindung(s);
  const kosten = a[wie] + a.gutachten;
  if (state.cash < kosten) return ctx.fail(`Dafür fehlen ${eur(kosten - state.cash)}.`);
  ctx.spend("buyShares", `Abfindung ${s.name}`, 2);
  state.cash -= kosten;
  const r = mnaRandom(state, `abfindung|${s.id}|${state.month}`);
  const klage = wie === "knapp" && r() < KAUF.klage;
  ctx.replace({
    ...s,
    stake: s.stake + a.pct,
    playerCost: (s.playerCost ?? 0) + kosten,
    capTable: s.capTable.filter((h) => h.kind === "fund" || h.kind === "syndicate"),
    board: s.board.map((b) => ({ ...b, zusage: undefined })),
    anteile: { ...s.anteile, zuletzt: state.month, ruhe: undefined, ...(klage ? { klage: { due: state.month + 8 + Math.floor(r() * 6), betrag: roundTo(a.knapp * (0.18 + r() * 0.2), 1000), von: zahler(state, s, payer) } } : {}) },
  });
  ctx.mail({
    kind: "shares",
    from: "Notariat Dr. Albrecht",
    subject: `${s.name}: Die übrigen Gesellschafter sind abgefunden`,
    body: `Der Beschluss ist eingetragen, ${eur(a[wie])} sind ausgezahlt. ${klage ? "Zwei der früheren Gesellschafter halten den Preis für zu niedrig und haben Klage angekündigt." : wie === "fair" ? "Der Preis lag über dem Gutachten. Niemand klagt." : "Es gab Murren, aber keine Klage."}`,
    startupId: s.id,
  });
}

/** Hälfte des Mehrpreises für alle, die beim Verkauf an dich eine Beteiligung am Weiterverkauf wollten. */
export function nachschlagKosten(state: GameState, s: Startup, meinErloes: number): { name: string; betrag: number }[] {
  const jePct = meinErloes / Math.max(0.01, s.stake);
  return (s.anteile?.nachschlag ?? [])
    .filter((n) => n.bis >= state.month)
    .map((n) => ({ name: n.name, betrag: Math.max(0, Math.round((jePct * n.pct - n.preis) / 2)) }))
    .filter((n) => n.betrag > 0);
}

/** Was du aus Ratenkäufen noch schuldest. */
export const ratenSchuld = (state: GameState): number => (state.raten ?? []).reduce((n, r) => n + r.betrag, 0);

export function anteileMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const r of (state.raten ?? []).filter((x) => x.due <= state.month)) {
    hole(state, r.von, r.betrag);
    notes.push(`${r.firma}: Rate an ${r.name} für die gekauften Anteile, ${eur(r.betrag)}.`);
  }
  if (state.raten) state.raten = state.raten.filter((x) => x.due > state.month);
  for (const s of state.startups.filter((x) => x.anteile?.klage && x.anteile.klage.due <= state.month)) {
    const k = s.anteile!.klage!;
    hole(state, k.von, k.betrag);
    ctx.replace({ ...s, anteile: { ...s.anteile, klage: undefined } });
    notes.push(`${s.name}: Das Gericht hebt die Abfindung an, ${eur(k.betrag)} mehr.`);
    ctx.mail({ kind: "shares", from: "Landgericht", subject: `${s.name}: Urteil zur Abfindung`, body: `Der gezahlte Preis lag unter dem angemessenen Wert. Die früheren Gesellschafter bekommen ${eur(k.betrag)} mehr, Zinsen eingerechnet.`, startupId: s.id });
  }
  // Höchstens eine Person im Monat meldet sich von selbst.
  for (const s of state.startups.filter((x) => x.status === "active" && kaufSperre(state, x) === null && x.stake >= 10)) {
    const h = s.capTable.find((x) => x.pct >= 3 && fenster(state, s, x).start === state.month && state.month >= (s.anteile?.ruhe?.[x.id] ?? 0) && grundVon(state, s, x));
    if (!h) continue;
    const g = grundVon(state, s, h)!;
    ctx.mail({ kind: "shares", from: h.name, subject: `${s.name}: Ich würde verkaufen`, body: `„${g.text}“ Es geht um ${h.pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %. ${BEDINGUNG[g.bedingung]}. Das gilt bis ${monthLabel(g.bis)}, du findest es bei der Firma unter „Gesellschafter“.`, startupId: s.id });
    break;
  }
}
