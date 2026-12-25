import { controlPct } from "./captable";
import { annualEbitda } from "./ebitda";
import { mnaRandom } from "./lbo";
import { sentimentOf } from "./market";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { BANKEN } from "./haeuser-texte";
import { rang } from "./ruf";
import { applyDelta } from "./sim";
import type { Delta, ExitOffer, GameState, IpoPlan, IpoStep, Startup } from "./types";
import { companyValue, ruleOf40 } from "./venture";
import { IPO_CASH_SHARE, IPO_LOCKUP } from "./config";
import { BOERSE } from "./boerse";
import { holdingOf } from "./tax";
import { NOTIERT, geheAnDieBoerse } from "./notiert";
import { verkaufeTeil } from "./teilverkauf";
import { IPO_PREP_REPUTATION } from "./venture-config";

// Der Weg an die Börse in fünf Etappen: Abschlüsse, Führung, Geschichte, Umfang, Preis.
// Jede Etappe ist eine Entscheidung, die zu den Zahlen der Firma passen muss.
// Gilt für Startups wie für große Mittelständler und Firmengruppen.

export const IPO_VALUE = 80_000_000;
export const IPO_TRUST = 55;
const STEP_MONTHS = 2;
const DAYS = 1;

export const IPO_STEPS: IpoStep[] = ["bank", "pruefer", "fuehrung", "story", "umfang", "preis"];
export const STEP_TITLE: Record<IpoStep, string> = {
  bank: "Welche Bank führt euch an die Börse?",
  pruefer: "Wer prüft die Bücher?",
  fuehrung: "Wer steht vorn?",
  story: "Welche Geschichte erzählt ihr?",
  umfang: "Wie viel kommt an die Börse?",
  preis: "Mit welchem Preis geht ihr raus?",
};
export const STEP_TEXT: Record<IpoStep, string> = {
  bank: "Die Bank ruft die Fonds an, macht den Preis und bringt ihr eigenes Fondshaus als ersten großen Aktionär mit. Die Gebühr geht vom Erlös ab.",
  pruefer: "Ohne drei saubere Jahresabschlüsse lässt die Aufsicht niemanden an die Börse.",
  fuehrung: "Investoren kaufen die Leute, die vor ihnen sitzen.",
  story: "Fondsmanager hören zwanzig Geschichten im Monat. Sie glauben nur die, die zu den Zahlen passt.",
  umfang: "Je weniger ihr abgebt, desto mehr hast du weiter zu sagen.",
  preis: "Zu hoch, und die Bücher bleiben leer. Zu niedrig, und du verschenkst Geld.",
};

interface Option {
  id: string;
  label: string;
  text: string;
  /** Paid by the company, share of its value. */
  cost?: number;
  delta?: Delta;
  /** Effect on the chance. */
  chance: number;
  /** Factor on the price. */
  price: number;
  /** Does it fit the company's numbers? What the adviser says about it. */
  fit?: (s: Startup) => { ok: boolean; text: string };
  /** Why this option is closed today. */
  sperre?: (s: Startup) => string | null;
  /** What it takes from the proceeds. */
  gebuehr?: number;
}

const pct = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const margin = (s: Startup) => annualEbitda(s.metrics) / Math.max(1, s.metrics.revenue * 12);

export const IPO_OPTIONS: Record<IpoStep, Option[]> = {
  bank: BANKEN.map((b) => ({
    id: b.id,
    label: b.name,
    text: `${b.stil} ${b.bringt}`,
    chance: b.chance,
    price: b.preis,
    gebuehr: b.gebuehr,
    sperre: (s) => (companyValue(s) < b.ab ? `Nimmt Firmen ab ${mio(b.ab)} an, heute sind es ${mio(companyValue(s))}.` : null),
  })),
  pruefer: [
    { id: "gross", label: "Große Prüfungsgesellschaft", text: "Teuer und unbequem, danach fragt niemand mehr nach.", cost: 0.004, delta: { axes: { finance: 12 }, morale: -2 }, chance: 0.12, price: 1 },
    { id: "klein", label: "Die bisherige Kanzlei", text: "Kostet ein Viertel. Die Aufsicht könnte am Ende Rückfragen haben.", cost: 0.001, delta: { axes: { finance: 4 } }, chance: 0.03, price: 1 },
  ],
  fuehrung: [
    { id: "neu", label: "Finanzchefin mit Börsenerfahrung holen", text: "Sie kennt die Fonds. Die heutige Führung fühlt sich übergangen.", cost: 0.001, delta: { axes: { management: 8 }, trust: -8 }, chance: 0.12, price: 1.02 },
    {
      id: "team",
      label: "Mit dem heutigen Team",
      text: "Das stärkt den Zusammenhalt. Trägt es auch vor hundert Fondsmanagern?",
      delta: { trust: 6, morale: 3 },
      chance: 0.02,
      price: 1,
      fit: (s) => ({ ok: s.metrics.axes.management >= 65, text: `Führung heute ${Math.round(s.metrics.axes.management)} von 100, überzeugend ab 65.` }),
    },
  ],
  story: [
    { id: "wachstum", label: "Wir wachsen schneller als der Markt", text: "Dafür zahlen Fonds am meisten.", chance: 0.05, price: 1.14, fit: (s) => ({ ok: s.metrics.growth >= 0.015 || ruleOf40(s.metrics) >= 40, text: `Wachstum heute ${pct(s.metrics.growth)} im Monat, glaubwürdig ab 1,5 %.` }) },
    { id: "ertrag", label: "Wir verdienen verlässlich Geld", text: "Weniger Glanz, dafür Käufer, die bleiben.", chance: 0.09, price: 1.05, fit: (s) => ({ ok: margin(s) >= 0.12, text: `Marge heute ${pct(margin(s))}, glaubwürdig ab 12 %.` }) },
    { id: "breit", label: "Wir hängen an keinem Kunden", text: "Die vorsichtige Geschichte. Sie überzeugt Versicherer und Pensionskassen.", chance: 0.08, price: 1, fit: (s) => ({ ok: s.metrics.topCustomer <= 0.15, text: `Größter Kunde heute ${pct(s.metrics.topCustomer)}, glaubwürdig bis 15 %.` }) },
  ],
  umfang: [
    { id: "anker", label: "Ein Viertel, nur neue Aktien", text: "Alles Geld fließt in die Firma. Du verkaufst nichts und behältst drei Viertel deines Anteils.", chance: 0.06, price: 1.02 },
    { id: "geteilt", label: "Ein gutes Drittel, halb neu, halb alt", text: "Die Firma bekommt Geld, und alle Eigentümer verkaufen einen Teil mit. Du hast Geld in der Hand und bleibst dabei.", chance: 0.02, price: 1 },
    { id: "ganz", label: "Alles verkaufen", text: "Die Firma verlässt dein Portfolio. Die Hälfte deines Erlöses kommt sofort, der Rest nach der Sperrfrist.", chance: -0.04, price: 0.96 },
  ],
  preis: [
    { id: "vorsichtig", label: "Vorsichtig", text: "Fast sicher ausverkauft, der Kurs springt am ersten Tag. Den Sprung verdienen andere.", chance: 0.15, price: 0.9 },
    { id: "markt", label: "Marktgerecht", text: "Was die Banken heute für richtig halten.", chance: 0, price: 1 },
    { id: "hoch", label: "Ehrgeizig", text: "Nur wenn alles davor gepasst hat. Sonst sagt ihr den Börsengang vor aller Augen ab.", chance: -0.18, price: 1.13 },
  ],
};

const bankGebuehr = (plan?: IpoPlan): number => BANKEN.find((b) => b.id === plan?.wahl.bank)?.gebuehr ?? 0;

export function nextStep(plan: IpoPlan): IpoStep | null {
  // Wer schon vor der Bankenwahl begonnen hat, macht einfach weiter.
  return IPO_STEPS.find((x) => !plan.wahl[x] && !(x === "bank" && plan.wahl.pruefer)) ?? null;
}

const chosen = (plan: IpoPlan): Option[] => IPO_STEPS.flatMap((x) => IPO_OPTIONS[x].filter((o) => o.id === plan.wahl[x]));

/** Why the road to the stock exchange cannot start, or null. */
export function ipoBlocker(state: GameState, s: Startup): string | null {
  if (s.status !== "active" || s.corporate || s.stake <= 0) return "Diese Firma kannst du nicht an die Börse bringen.";
  if (s.notiert) return "Die Firma ist schon an der Börse.";
  if (companyValue(s) < IPO_VALUE) return `Die Banken fangen ab ${mio(IPO_VALUE)} Firmenwert an. Heute sind es ${mio(companyValue(s))}.`;
  if (rang(state) < IPO_PREP_REPUTATION) return `Einen Börsengang bereitest du ab ${IPO_PREP_REPUTATION} Ruf vor.`;
  if (s.verkauf || s.platform?.sale) return "Der Verkauf läuft schon.";
  if (s.venture?.prep || s.flags.includes("round_open")) return "Erst die Finanzierungsrunde abschließen.";
  if (state.exits.some((e) => e.startupId === s.id && (e.status === "open" || e.status === "negotiating"))) return "Es liegt schon ein Angebot vor.";
  if (s.lbo && s.lbo.status !== "ok") return "Solange die Bank die Firma beobachtet, zeichnet niemand Aktien.";
  if (controlPct(s) <= 50 && s.metrics.trust < IPO_TRUST) return `Ohne Mehrheit muss die Gründung mitziehen: Vertrauen ${Math.round(s.metrics.trust)} von nötigen ${IPO_TRUST}.`;
  return null;
}

/** Chance and price today, with everything decided so far. */
export function ipoOutlook(state: GameState, s: Startup): { chance: number; price: number } {
  const picks = s.gang ? chosen(s.gang) : [];
  const m = s.metrics;
  const mood = sentimentOf(state.market.regime);
  let chance = 0.38 + (m.axes.finance - 50) / 300 + (m.axes.management - 50) / 300 + mood * 0.12;
  let price = companyValue(s) * (1.05 + mood * 0.1);
  for (const o of picks) {
    const fits = o.fit?.(s).ok ?? true;
    chance += fits ? o.chance : -0.14;
    price *= fits ? o.price : 0.94;
  }
  return { chance: Math.min(0.95, Math.max(0.05, chance)), price: roundTo(price, 100_000) };
}

export const optionCost = (s: Startup, o: { cost?: number }) => (o.cost ? roundTo(Math.min(9_000_000, companyValue(s) * o.cost), 10_000) : 0);

export function playIpo(ctx: Ctx, s: Startup, move: "start" | "wahl" | "stop" | "teil", wahl?: string): void {
  const { state } = ctx;
  if (move === "teil") {
    // Die Banken wollen die ganze Firma verkaufen, du nur einen Teil davon.
    const offer = state.exits.find((e) => e.startupId === s.id && e.status === "open" && e.ipo);
    if (!offer) ctx.fail("Gerade liegt kein Angebot der Banken vor.");
    if (wahl !== "anker" && wahl !== "geteilt") ctx.fail("Diese Möglichkeit gibt es nicht.");
    ctx.spend("platform", `Börsengang ${s.name}`, DAYS);
    offer!.status = "withdrawn";
    anDieBoerse(ctx, s, { started: state.month, ab: state.month, wahl: { umfang: wahl!, preis: "markt" } }, offer!.price, []);
    return;
  }
  if (move === "start") {
    if (s.gang) ctx.fail("Der Börsengang ist schon in Vorbereitung.");
    const why = ipoBlocker(state, s);
    if (why) ctx.fail(why);
    ctx.spend("platform", `Börsengang vorbereiten: ${s.name}`, DAYS);
    ctx.replace({ ...s, gang: { started: state.month, wahl: {}, ab: state.month } });
    ctx.lesson("lockup");
    return;
  }
  const plan = s.gang;
  if (!plan) ctx.fail("Diese Firma bereitet keinen Börsengang vor.");
  if (move === "stop") {
    ctx.replace({ ...s, gang: undefined, metrics: { ...s.metrics, morale: Math.max(0, s.metrics.morale - 4) } });
    return;
  }
  const step = nextStep(plan!);
  if (!step) ctx.fail("Alles ist entschieden. Jetzt sprechen die Banken mit den Fonds.");
  if (plan!.ab > state.month) ctx.fail("Die letzte Etappe läuft noch.");
  const option = IPO_OPTIONS[step!].find((o) => o.id === wahl);
  if (!option) ctx.fail("Diese Möglichkeit gibt es nicht.");
  const zu = option!.sperre?.(s);
  if (zu) ctx.fail(`${option!.label}: ${zu}`);
  const cost = optionCost(s, option!);
  if (s.metrics.cash < cost) ctx.fail(`Dafür braucht ${s.name} ${eur(cost)} in der Kasse.`);
  ctx.spend("platform", `Börsengang ${s.name}: ${option!.label}`, DAYS);
  const next = applyDelta(s, { ...option!.delta, cash: -cost });
  ctx.replace({ ...next, gang: { ...plan!, wahl: { ...plan!.wahl, [step!]: option!.id }, ab: state.month + (step === "bank" ? 0 : STEP_MONTHS) } });
}

/** Steps that are due announce themselves; after the last one the order books open. */
export function ipoMonth(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const s of state.startups.filter((x) => x.gang)) {
    const plan = s.gang!;
    if (s.status !== "active") {
      ctx.replace({ ...s, gang: undefined });
      continue;
    }
    if (plan.ab !== state.month && !(nextStep(plan) === null && plan.ab < state.month)) continue;
    const step = nextStep(plan);
    if (step) {
      if (plan.started === state.month) continue;
      const done = IPO_STEPS.indexOf(step) - 1;
      ctx.mail({
        kind: "exit",
        from: "Konsortium der Emissionsbanken",
        subject: `${s.name}: ${STEP_TITLE[step]}`,
        body: `Etappe ${done} ist geschafft. ${STEP_TEXT[step]} Die Entscheidung liegt bei dir, auf der Seite der Firma unter „Gesellschafter“.`,
        startupId: s.id,
      });
      continue;
    }
    list(ctx, s, plan, notes);
  }
}

const anDieBoerse = (ctx: Ctx, s: Startup, plan: IpoPlan, price: number, notes: string[]) =>
  geheAnDieBoerse(ctx, s, plan, price, notes, (x, teil) => verkaufeTeil(ctx, x, teil, price / (1 - NOTIERT.umfang.geteilt.neu / 100), "Börse"));

/** Was die beiden Teil-Börsengänge bei diesem Preis bringen: für die Firma, für dich, und was dir bleibt. */
export function teilWege(s: Startup, price: number, gebuehr = 0) {
  return (["anker", "geteilt"] as const).map((id) => {
    const u = NOTIERT.umfang[id];
    const nachher = price / (1 - u.neu / 100);
    const nachNeu = s.stake * (1 - u.neu / 100);
    const teil = u.alt / (100 - u.neu);
    const o = IPO_OPTIONS.umfang.find((x) => x.id === id)!;
    return { id, label: o.label, text: o.text, firma: roundTo((nachher - price) * (1 - gebuehr), 10_000), dir: roundTo((nachNeu * teil * nachher) / 100, 10_000), bleibt: nachNeu * (1 - teil) };
  });
}

function list(ctx: Ctx, s: Startup, plan: IpoPlan, notes: string[]): void {
  const { state } = ctx;
  const r = mnaRandom(state, `boersengang|${s.id}|${state.month}`);
  // The saved audit fee comes back as questions of the supervisor.
  if (plan.wahl.pruefer === "klein" && !plan.verschoben && r() < 0.4) {
    const cost = roundTo(companyValue(s) * 0.003, 10_000);
    ctx.replace({ ...applyDelta(s, { cash: -Math.min(cost, Math.max(0, s.metrics.cash)) }), gang: { ...plan, ab: state.month + STEP_MONTHS, verschoben: true } });
    notes.push(`${s.name}: Die Aufsicht hat Rückfragen zu den Abschlüssen. Der Börsengang verschiebt sich um zwei Monate.`);
    ctx.mail({ kind: "exit", from: "Finanzaufsicht", subject: `${s.name}: Rückfragen zum Prospekt`, body: `Zwei Jahresabschlüsse müssen neu geprüft werden. Das kostet die Firma ${eur(cost)} und zwei Monate. Mit der großen Prüfungsgesellschaft wäre das nicht passiert.`, startupId: s.id });
    return;
  }
  const { chance, price } = ipoOutlook(state, s);
  if (r() >= chance) {
    const wrong = chosen(plan).filter((o) => o.fit && !o.fit(s).ok);
    const reason = wrong.length > 0 ? `Die Fonds haben „${wrong[0]!.label}“ nicht geglaubt. ${wrong[0]!.fit!(s).text}` : plan.wahl.preis === "hoch" ? "Zum geforderten Preis blieb das Orderbuch halb leer." : "Die Börse war in diesen Tagen zu nervös.";
    // Books, people and story stand; only what the investors rejected is open again.
    const wahl = { ...plan.wahl };
    delete wahl.preis;
    if (wrong.length > 0) delete wahl.story;
    ctx.replace({ ...applyDelta(s, { morale: -5 }), gang: { ...plan, wahl, ab: state.month + 3, verschoben: true } });
    notes.push(`${s.name}: Börsengang abgesagt. ${reason}`);
    ctx.mail({ kind: "exit", from: "Konsortium der Emissionsbanken", subject: `${s.name}: Börsengang abgesagt`, body: `${reason} In drei Monaten könnt ihr es wieder versuchen, die Vorarbeit bleibt.`, startupId: s.id });
    return;
  }
  if (plan.wahl.umfang !== "ganz") {
    anDieBoerse(ctx, s, plan, price, notes);
    return;
  }
  const offer: ExitOffer = { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: "Börsengang in Frankfurt", price: roundTo(price * (1 - bankGebuehr(plan)), 10_000), status: "open", ipo: true };
  state.exits.push(offer);
  ctx.replace({ ...s, gang: undefined });
  notes.push(`${s.name} kann an die Börse: ${mio(price)}.`);
  ctx.mail({
    kind: "exit",
    from: "Konsortium der Emissionsbanken",
    subject: `${s.name} ist börsenreif: ${mio(offer.price)}`,
    body: `Das Orderbuch ist voll. Die Fonds zeichnen zu ${mio(price)} für die ganze Firma. Die Hälfte deines Erlöses kommt sofort, für die andere Hälfte gilt eine Sperrfrist (Lock-up). Die Gesellschafterversammlung entscheidet bis Monatsende.`,
    startupId: s.id,
    exitId: offer.id,
  });
}

export interface IpoView {
  blocker: string | null;
  running: boolean;
  value: number;
  chance: number;
  price: number;
  /** Month in which the next step opens, or the listing itself. */
  ab: number;
  wait: boolean;
  /** What the listing would bring you at today's price, before tax. */
  dir: { stake: number; sofort: number; aktien: number; sperre: number; an: string; notiert: boolean };
  /** Nur einen Teil an die Börse bringen. */
  wege: ReturnType<typeof teilWege>;
  steps: { id: IpoStep; title: string; done?: string }[];
  now?: { id: IpoStep; title: string; text: string; options: { id: string; label: string; text: string; cost: number; gebuehr?: number; sperre?: string | null; fit?: { ok: boolean; text: string } }[] };
}

export function ipoView(state: GameState, s: Startup): IpoView {
  const plan = s.gang;
  const step = plan ? nextStep(plan) : null;
  const out = ipoOutlook(state, s);
  return {
    blocker: plan ? null : ipoBlocker(state, s),
    running: Boolean(plan),
    value: companyValue(s),
    ...out,
    ab: plan?.ab ?? state.month,
    wait: Boolean(plan && plan.ab > state.month),
    dir: {
      stake: s.stake,
      sofort: Math.round((out.price * s.stake * IPO_CASH_SHARE) / 100),
      aktien: Math.round((out.price * s.stake * (1 - IPO_CASH_SHARE)) / 100),
      sperre: IPO_LOCKUP,
      an: holdingOf(state, s.id)?.name ?? "dein Privatkonto",
      notiert: out.price >= BOERSE.eigeneAb,
    },
    wege: teilWege(s, out.price, bankGebuehr(plan)),
    steps: IPO_STEPS.map((id) => ({ id, title: STEP_TITLE[id], done: IPO_OPTIONS[id].find((o) => o.id === plan?.wahl[id])?.label })),
    ...(step ? { now: { id: step, title: STEP_TITLE[step], text: STEP_TEXT[step], options: IPO_OPTIONS[step].map((o) => ({ id: o.id, label: o.label, text: o.text, cost: optionCost(s, o), gebuehr: o.gebuehr, sperre: o.sperre?.(s), fit: o.fit?.(s) })) } } : {}),
  };
}
