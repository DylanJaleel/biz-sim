import { payConsumption } from "./consumption";
import type { Ctx } from "./mna-core";
import { contactOf, contactRead, addBal, isContact, networkOf, netRandom, personOf, tieKey, BASE_TIES, TRAIT_LABEL, type Trait } from "./network";
import { nachbarAbend, nachbarOf, nachbarSperre, spieleNachbar } from "./nachbarn";
import { templateOf } from "./content";
import { runwayMonths } from "./sim";
import { fill } from "./templates";
import type { BoardItem, GameState, IncomeLines } from "./types";
import { hatRaum } from "./wohnen";

// Zuhause leben: Neben den Arbeitstagen hat jeder Monat vier Abende. Du verteilst sie auf
// Gäste, Familie, Sport, Akten und Anrufe. Wer sich nie ausruht, hat im nächsten Monat
// einen Tag weniger, wer fit ist, einen mehr. Ohne eine einzige Aktion ändert sich nichts.

export const ABENDE = 4;
export type StaffId = "koch" | "haushalt" | "trainer";
export type MenuId = "einfach" | "fein" | "sterne";
export type WineId = "riesling" | "champagner" | "sassicaia" | "margaux" | "romanee";
export type SoloId = "sport" | "familie";

export interface StaffDef {
  id: StaffId;
  name: string;
  text: string;
  lohn: number;
}

export const STAFF: StaffDef[] = [
  { id: "koch", name: "Köchin", text: "Ein Abend mit Gästen kostet dich nur noch einen Abend statt zwei, und das feine Menü ist im Lohn enthalten.", lohn: 5_200 },
  { id: "haushalt", name: "Haushälterin", text: "Alles ist erledigt, wenn du heimkommst. Deine Form sinkt im Monat nur halb so stark.", lohn: 3_100 },
  { id: "trainer", name: "Personal Trainer", text: "Kommt morgens um sechs. Ein Abend Sport bringt deutlich mehr.", lohn: 2_400 },
];

export interface WineDef {
  id: WineId;
  name: string;
  von: string;
  /** Preis je Flasche, frisch vom Händler. */
  preis: number;
  /** Trinkreif nach so vielen Monaten im Keller. */
  reif: number;
  /** Wertzuwachs im Jahr. */
  wachstum: number;
  /** Was die Flasche am Tisch bringt. */
  punkte: number;
  passt: Trait[];
}

export const WINES: WineDef[] = [
  { id: "riesling", name: "Scharzhofberger Kabinett", von: "Egon Müller, Saar", preis: 190, reif: 6, wachstum: 0.04, punkte: 3, passt: ["sport", "familie"] },
  { id: "champagner", name: "Dom Pérignon Vintage", von: "Moët & Chandon, Champagne", preis: 260, reif: 0, wachstum: 0.03, punkte: 4, passt: ["gesellig", "golf"] },
  { id: "sassicaia", name: "Sassicaia", von: "Tenuta San Guido, Bolgheri", preis: 330, reif: 24, wachstum: 0.06, punkte: 6, passt: ["familie", "gesellig"] },
  { id: "margaux", name: "Château Margaux", von: "Premier Grand Cru, Bordeaux", preis: 850, reif: 36, wachstum: 0.07, punkte: 8, passt: ["golf", "kultur"] },
  { id: "romanee", name: "Romanée-Conti Grand Cru", von: "Domaine de la Romanée-Conti, Burgund", preis: 19_000, reif: 60, wachstum: 0.1, punkte: 12, passt: ["kultur", "zahlen"] },
];
export const KISTE = 6;
export const KELLER_VERKAUF = 0.88;
const KELLER = { penthouse: 60, haus: 240, saal: 600 };
/** Was die besonderen Räume deines eigenen Hauses an einem Abend ausmachen. */
const EXTRA = { speise: 8, gaeste: 1.5, sport: 8, form: 3 };

export const MENUS: Record<MenuId, { name: string; text: string; preis: number; punkte: number }> = {
  einfach: { name: "Selbst gekocht", text: "Pasta, gutes Olivenöl, viel Zeit zum Reden.", preis: 150, punkte: 0 },
  fein: { name: "Vier Gänge", text: "Steinbutt, Kalbsrücken, ein Dessert, über das man spricht.", preis: 1_800, punkte: 7 },
  sterne: { name: "Sternekoch zu Gast", text: "Ein Zwei-Sterne-Koch steht einen Abend lang in deiner Küche.", preis: 9_500, punkte: 14 },
};

export type HeikelId = "firma" | "streit" | "bitte" | "tipp";

export interface Dinner {
  month: number;
  guests: string[];
  menu: MenuId;
  wine?: WineId;
  /** Stimmung je Gast, 0 bis 100. */
  moods: number[];
  /** 0 Sitzordnung, 1 Thema, 2 der heikle Moment. */
  step: 0 | 1 | 2;
  topics: Trait[];
  heikel: HeikelId;
  /** Was bisher geschah, für den Tisch. */
  said: string[];
  /** Wer neben dir sitzt (Stelle in guests). */
  neben?: number;
}

export interface DinnerResult {
  month: number;
  head: string;
  guests: { id: string; name: string; mood: number; warmth: number }[];
  lines: string[];
}

export interface HomeState {
  month: number;
  used: number;
  /** 0 bis 100: wie ausgeruht und fit du bist. */
  form: number;
  /** Arbeitstag mehr oder weniger in diesem Monat, am Monatsende festgelegt. */
  bonus: -1 | 0 | 1;
  staff: StaffId[];
  cellar: { wine: WineId; bought: number; bottles: number; paid: number }[];
  /** Wann jemand zuletzt bei dir gegessen hat. */
  hosted: Record<string, number>;
  /** Wen du diesen Monat schon angerufen hast. */
  called: string[];
  dinner?: Dinner;
  last?: DinnerResult;
  /** Monat des letzten Abends, über den man sprach. */
  talk?: number;
  dinners: number;
}

export type HomeAction =
  | { type: "home"; move: "dinner"; guests: string[]; menu: MenuId; wine?: WineId }
  | { type: "home"; move: "answer"; choice: number }
  | { type: "home"; move: "solo"; what: SoloId }
  | { type: "home"; move: "akte"; itemId: string }
  | { type: "home"; move: "anruf"; contactId: string }
  | { type: "home"; move: "staff"; id: StaffId }
  | { type: "home"; move: "wein"; id: WineId }
  | { type: "home"; move: "weinWeg"; index: number }
  | { type: "home"; move: "nachbar"; id: string; choice: number };

const FORM_START = 55;
export const FORM_FIT = 75;
export const FORM_MUEDE = 25;
export const GAST_PAUSE = 3;
export const GAST_WAERME = 15;
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

const leer = (month: number): HomeState => ({ month, used: 0, form: FORM_START, bonus: 0, staff: [], cellar: [], hosted: {}, called: [], dinners: 0 });

export const homeRead = (state: Pick<GameState, "home" | "month">): HomeState => state.home ?? leer(state.month);

function homeOf(state: GameState): HomeState {
  return (state.home ??= leer(state.month));
}

export const abendeFrei = (state: GameState) => ABENDE - homeRead(state).used;
/** Arbeitstage mehr oder weniger durch deine Form. */
export const formDays = (state: Pick<GameState, "home">) => state.home?.bonus ?? 0;
export const dinnerAbende = (h: HomeState) => (h.staff.includes("koch") ? 1 : 2);
export const menuPreis = (h: HomeState, m: MenuId) => (m === "fein" && h.staff.includes("koch") ? 0 : MENUS[m].preis);
export const wineOf = (id: string) => WINES.find((w) => w.id === id);

export const kellerPlatz = (state: GameState) => (state.lifestyle?.wohnen?.owned.some((h) => h.eigen?.raeume.includes("speise")) ? KELLER.saal : state.lifestyle?.wohnen?.owned.length ? KELLER.haus : KELLER.penthouse);
export const flaschen = (h: HomeState) => h.cellar.reduce((n, c) => n + c.bottles, 0);
/** Was eine Flasche heute wert ist. */
export const flaschenWert = (w: WineDef, monate: number) => Math.round(w.preis * (1 + w.wachstum) ** (Math.max(0, monate) / 12));
export const istReif = (w: WineDef, monate: number) => monate >= w.reif;

/** Der Keller zum Verkaufspreis, zählt zum Vermögen. */
export function kellerWert(state: GameState): number {
  return Math.round(homeRead(state).cellar.reduce((sum, c) => sum + flaschenWert(wineOf(c.wine)!, state.month - c.bought) * c.bottles * KELLER_VERKAUF, 0));
}

export const personalKosten = (state: GameState) => STAFF.filter((p) => homeRead(state).staff.includes(p.id)).reduce((sum, p) => sum + p.lohn, 0);

/** Kennen sich zwei Gäste schon? */
export function kennenSich(state: GameState, a: string, b: string): boolean {
  return BASE_TIES.some(([x, y]) => tieKey(x, y) === tieKey(a, b)) || (state.network?.ties ?? []).includes(tieKey(a, b));
}

const traitOf = (state: GameState, id: string) => personOf(state, contactRead(state, id)).trait;
const nameOf = (state: GameState, id: string) => personOf(state, contactRead(state, id)).name;

/** Diese beiden Themen vertragen sich schlecht. */
export const GEGENTEIL: Record<Trait, Trait> = { kultur: "sport", sport: "kultur", zahlen: "gesellig", gesellig: "zahlen", golf: "familie", familie: "golf" };

export const THEMEN: Record<Trait, string> = {
  golf: "Dein Handicap und der Platz in St. Andrews",
  kultur: "Die neue Inszenierung an der Oper",
  familie: "Kinder, Schule und wer die Firma einmal übernimmt",
  sport: "Der Marathon im Herbst",
  zahlen: "Zinsen, Bewertungen und was der Markt übersieht",
  gesellig: "Die beste Bar der Stadt und wer dort gesehen wurde",
};

/** Wer gerade eingeladen werden kann, und warum sonst nicht. */
export function gastSperre(state: GameState, id: string): string | null {
  const c = contactRead(state, id);
  if (!c.met) return "Kennst du noch nicht";
  if (c.warmth < GAST_WAERME) return "Kennt dich noch zu wenig";
  const last = homeRead(state).hosted[id];
  if (last !== undefined && state.month - last < GAST_PAUSE) return "War gerade erst da";
  return null;
}

export function anrufSperre(state: GameState, id: string): string | null {
  const c = contactRead(state, id);
  if (!c.met) return "Kennst du noch nicht";
  return homeRead(state).called.includes(id) ? "Schon angerufen" : null;
}

/** Vorlagen, die du abends durcharbeiten kannst. */
export const offeneAkten = (state: GameState): BoardItem[] => state.items.filter((i) => i.status === "open" && !i.cfo);

export const aktenTitel = (state: GameState, i: BoardItem) => fill(templateOf(i.templateId).title, state.startups.find((s) => s.id === i.startupId)!);

export function abende(ctx: Ctx, n: number): HomeState {
  const h = homeOf(ctx.state);
  if (h.used + n > ABENDE) ctx.fail(n === 1 ? "Diesen Monat hast du keinen Abend mehr frei." : `Dafür brauchst du ${n} freie Abende.`);
  h.used += n;
  return h;
}

function pay(ctx: Ctx, amount: number, label: string): void {
  if (amount <= 0) return;
  if (ctx.state.cash < amount) ctx.fail("Dafür reicht dein Konto nicht.");
  payConsumption(ctx, "p", amount, "event", label, `home-${label}-${ctx.state.month}`);
}

// ---------------------------------------------------------------------------
// Ein Abend mit Gästen
// ---------------------------------------------------------------------------

function heikelFuer(state: GameState, guests: string[], r: () => number): HeikelId {
  const pool: HeikelId[] = ["bitte"];
  if (guests.length > 1) pool.push("streit");
  if (sorgenfirma(state)) pool.push("firma", "firma");
  if (offeneAkten(state).length > 0 && guests.some((g) => contactRead(state, g).warmth >= 50)) pool.push("tipp", "tipp");
  return pool[Math.floor(r() * pool.length) % pool.length]!;
}

/** Die Firma mit der kürzesten Kasse, wenn man sich um sie sorgen muss. */
export function sorgenfirma(state: GameState) {
  return state.startups
    .filter((s) => s.status === "active" && s.stake > 0)
    .map((s) => ({ s, luft: runwayMonths(s.metrics) }))
    .filter((x) => x.luft < 8)
    .sort((a, b) => a.luft - b.luft)[0]?.s;
}

function startDinner(ctx: Ctx, a: Extract<HomeAction, { move: "dinner" }>): void {
  const { state } = ctx;
  const h = homeOf(state);
  if (h.dinner) ctx.fail("Deine Gäste sitzen schon am Tisch.");
  const guests = [...new Set(a.guests)].filter(isContact);
  if (guests.length < 1 || guests.length > 3) ctx.fail("Lade ein bis drei Gäste ein.");
  for (const g of guests) {
    const why = gastSperre(state, g);
    if (why) ctx.fail(`${nameOf(state, g)}: ${why}.`);
  }
  const w = a.wine ? wineOf(a.wine) : undefined;
  const lager = w && h.cellar.filter((c) => c.wine === w.id && c.bottles > 0).sort((x, y) => x.bought - y.bought)[0];
  if (w && !lager) ctx.fail("Davon liegt keine Flasche mehr im Keller.");
  abende(ctx, dinnerAbende(h));
  pay(ctx, menuPreis(h, a.menu), "Abendessen zuhause");
  let wein = -3;
  let satz = "Im Glas ist Hauswein. Niemand sagt etwas, aber alle merken es.";
  if (w && lager) {
    const reif = istReif(w, state.month - lager.bought);
    wein = reif ? w.punkte : Math.round(w.punkte / 3) - 4;
    satz = reif ? `${w.name} im Glas. Der Tisch wird für einen Moment still.` : `${w.name} ist noch viel zu jung und schmeckt verschlossen.`;
    lager.bottles -= 1;
    h.cellar = h.cellar.filter((c) => c.bottles > 0);
  }
  const r = netRandom(state.seed, `dinner|${state.month}|${guests.join()}`);
  const traits = guests.map((g) => traitOf(state, g));
  const topics = [...new Set(traits)].slice(0, 2);
  const rest = (Object.keys(THEMEN) as Trait[]).filter((t) => !traits.includes(t));
  while (topics.length < 3) topics.push(rest.splice(Math.floor(r() * rest.length) % rest.length, 1)[0]!);
  h.dinner = {
    month: state.month,
    guests,
    menu: a.menu,
    ...(w ? { wine: w.id } : {}),
    moods: guests.map((g, i) => clamp(42 + contactRead(state, g).warmth / 10 + MENUS[a.menu].punkte + (hatRaum(state, "speise") ? EXTRA.speise : 0) + wein + (w?.passt.includes(traits[i]!) ? 7 : 0))),
    // Bei einem einzigen Gast gibt es keine Sitzordnung.
    step: guests.length > 1 ? 0 : 1,
    topics: topics.sort(() => r() - 0.5),
    heikel: heikelFuer(state, guests, r),
    said: [satz],
  };
}

export interface DinnerFrage {
  frage: string;
  wahl: { label: string; text: string }[];
}

/** Was gerade am Tisch passiert und was du tun kannst. */
export function dinnerFrage(state: GameState): DinnerFrage | null {
  const d = state.home?.dinner;
  if (!d) return null;
  const namen = d.guests.map((g) => nameOf(state, g));
  if (d.step === 0) return { frage: "Alle stehen noch. Wer sitzt neben dir?", wahl: d.guests.map((g, i) => ({ label: namen[i]!, text: `${personOf(state, contactRead(state, g)).role}, ${TRAIT_LABEL[traitOf(state, g)]}` })) };
  if (d.step === 1) return { frage: "Der erste Gang ist da, und es wird kurz still. Worüber sprichst du?", wahl: d.topics.map((t) => ({ label: THEMEN[t], text: "" })) };
  const [a, b] = namen;
  switch (d.heikel) {
    case "firma":
      return {
        frage: `${a} legt die Gabel hin: „Man hört, ${sorgenfirma(state)?.name ?? "eine deiner Firmen"} geht das Geld aus. Stimmt das?“`,
        wahl: [
          { label: "Ehrlich antworten", text: "Vertrauen gegen das Risiko, dass es morgen jemand weitererzählt" },
          { label: "Schönreden", text: "Klappt nur, wenn niemand am Tisch die Zahlen kennt" },
          { label: "Das Thema wechseln", text: "Sicher, aber alle merken es" },
        ],
      };
    case "streit":
      return {
        frage: `${a} und ${b} geraten über die Erbschaftsteuer aneinander. Es wird laut.`,
        wahl: [
          { label: `${a} recht geben`, text: "Einer freut sich, einer nicht" },
          { label: "Vermitteln", text: "Gelingt leichter, wenn du ausgeruht bist" },
          { label: "Zum Kaffee auf die Terrasse bitten", text: "Unterbricht den Streit, löst ihn aber nicht" },
        ],
      };
    case "bitte":
      return {
        frage: `${a} nimmt dich zur Seite: „Meine Nichte sucht ein Praktikum. Hättest du etwas in einer deiner Firmen?“`,
        wahl: [
          { label: "Sofort zusagen", text: "Ein Gefallen, an den man sich erinnert. Kostet dich 2.500 €" },
          { label: "Offen absagen", text: "Ehrlich, aber nicht jeder verträgt das" },
          { label: "„Ich höre mich um“", text: "Hält alles offen" },
        ],
      };
    case "tipp":
      return {
        frage: `Beim Dessert sagt ${a} leise: „Über eine deiner Vorlagen im Beirat weiß ich etwas. Willst du es hören?“`,
        wahl: [
          { label: "Zuhören", text: "Du kennst danach die Empfehlung zu einer offenen Vorlage, schuldest aber etwas" },
          { label: "Höflich ablehnen", text: "Zeigt Rückgrat" },
          { label: "Laut nachfragen", text: "Vor allen anderen: heikel" },
        ],
      };
  }
}

function answer(ctx: Ctx, choice: number): void {
  const { state } = ctx;
  const h = homeOf(state);
  const d = h.dinner;
  if (!d) ctx.fail("Es sitzt gerade niemand am Tisch.");
  const frage = dinnerFrage(state)!;
  if (!frage.wahl[choice]) ctx.fail("Das geht hier nicht.");
  const traits = d.guests.map((g) => traitOf(state, g));
  const mood = (i: number, by: number) => {
    d.moods[i] = clamp(d.moods[i]! + by);
  };
  const alle = (by: number) => d.guests.forEach((_, i) => mood(i, by));
  const name = (i: number) => nameOf(state, d.guests[i]!);
  if (d.step === 0) {
    d.neben = choice;
    mood(choice, 10);
    const andere = d.guests.map((_, i) => i).filter((i) => i !== choice);
    if (andere.length === 2) {
      const [x, y] = andere as [number, number];
      if (kennenSich(state, d.guests[x]!, d.guests[y]!)) {
        mood(x, 8);
        mood(y, 8);
        d.said.push(`${name(x)} und ${name(y)} kennen sich und reden sofort drauflos.`);
      } else if (traits[x] === traits[y]) {
        mood(x, 10);
        mood(y, 10);
        d.said.push(`${name(x)} und ${name(y)} entdecken dieselbe Leidenschaft.`);
      } else {
        mood(x, -6);
        mood(y, -6);
        d.said.push(`Zwischen ${name(x)} und ${name(y)} bleibt es zäh, sie haben sich wenig zu sagen.`);
      }
    } else d.said.push(`${name(choice)} sitzt neben dir und taut schnell auf.`);
    d.step = 1;
    return;
  }
  if (d.step === 1) {
    const t = d.topics[choice]!;
    traits.forEach((x, i) => mood(i, x === t ? 16 : x === GEGENTEIL[t] ? -9 : 1));
    const freut = d.guests.filter((_, i) => traits[i] === t).map((g) => nameOf(state, g));
    const nervt = d.guests.filter((_, i) => traits[i] === GEGENTEIL[t]).map((g) => nameOf(state, g));
    d.said.push([freut.length ? `${freut.join(" und ")} blüht auf.` : "Alle hören höflich zu.", nervt.length ? `${nervt.join(" und ")} schaut auf die Uhr.` : ""].filter(Boolean).join(" "));
    d.step = 2;
    return;
  }
  const r = netRandom(state.seed, `heikel|${state.month}|${d.guests.join()}`)();
  switch (d.heikel) {
    case "firma":
      if (choice === 0) {
        alle(7);
        mood(0, 8);
        const plaudert = r < 0.25;
        d.said.push(plaudert ? "Deine Offenheit kommt an. Am nächsten Tag weiß es trotzdem die halbe Stadt." : "Deine Offenheit kommt an. Es bleibt am Tisch.");
        if (plaudert) ctx.reputation(-1);
      } else if (choice === 1) {
        const kennt = traits.includes("zahlen") || r < 0.35;
        alle(kennt ? -14 : 5);
        d.said.push(kennt ? "Jemand am Tisch kennt die Zahlen. Es wird sehr still." : "Sie glauben dir.");
      } else {
        alle(-4);
        d.said.push("Du sprichst über das Dessert. Alle haben es gemerkt.");
      }
      break;
    case "streit":
      if (choice === 0) {
        mood(0, 14);
        mood(1, -15);
        d.said.push(`${name(0)} strahlt, ${name(1)} sagt den Rest des Abends wenig.`);
      } else if (choice === 1) {
        const klappt = r < 0.35 + h.form / 200 + (kennenSich(state, d.guests[0]!, d.guests[1]!) ? 0.15 : 0);
        alle(klappt ? 11 : -5);
        d.said.push(klappt ? "Du findest den Satz, über den beide lachen müssen." : "Du findest die richtigen Worte nicht. Beide sind verstimmt.");
      } else {
        alle(2);
        d.said.push("Draußen ist die Luft kühl, und das Thema ist vom Tisch.");
      }
      break;
    case "bitte":
      if (choice === 0) {
        pay(ctx, 2_500, "Praktikum für einen Gast");
        mood(0, 18);
        addBal(contactOf(state, d.guests[0]!)!, 1);
        d.said.push(`${name(0)} drückt dir lange die Hand.`);
      } else if (choice === 1) {
        mood(0, traits[0] === "zahlen" || traits[0] === "sport" ? 6 : -9);
        d.said.push(traits[0] === "zahlen" || traits[0] === "sport" ? `${name(0)} schätzt klare Worte.` : `${name(0)} nickt knapp und wechselt das Thema.`);
      } else {
        mood(0, 3);
        d.said.push(`${name(0)} weiß, was dieser Satz meistens heißt.`);
      }
      break;
    case "tipp": {
      const akte = offeneAkten(state)[0];
      if (choice === 0 && akte) {
        akte.cfo = true;
        addBal(contactOf(state, d.guests[0]!)!, -1);
        mood(0, 8);
        d.said.push(`Du kennst jetzt die Empfehlung zu „${aktenTitel(state, akte)}“.`);
      } else if (choice === 1) {
        alle(6);
        d.said.push("Das spricht sich herum: Bei dir bleibt der Beirat im Beirat.");
      } else {
        mood(0, -16);
        d.said.push(`${name(0)} wird rot und sagt nichts mehr.`);
      }
    }
  }
  finish(ctx, h, d);
}

function finish(ctx: Ctx, h: HomeState, d: Dinner): void {
  const { state } = ctx;
  const guests = d.guests.map((id, i) => {
    const c = contactOf(state, id)!;
    const mood = Math.round(d.moods[i]!);
    const kern = clamp((mood - 48) / 3, -8, 15);
    const warmth = Math.round(kern > 0 && hatRaum(state, "gaeste") ? kern * EXTRA.gaeste : kern);
    c.warmth = clamp(c.warmth + warmth);
    if (mood >= 80) addBal(c, 1);
    h.hosted[id] = state.month;
    return { id, name: nameOf(state, id), mood, warmth };
  });
  const lines = [...d.said];
  const [a, b] = guests;
  if (a && b && a.mood >= 60 && b.mood >= 60 && !kennenSich(state, a.id, b.id)) {
    const net = networkOf(state);
    net.ties = [...net.ties, tieKey(a.id, b.id)].slice(-30);
    lines.push(`${a.name} und ${b.name} haben Nummern getauscht. Ab jetzt kennen sie sich durch dich.`);
  }
  const schnitt = guests.reduce((sum, g) => sum + g.mood, 0) / guests.length;
  if (schnitt >= 75 && guests.length > 1 && (h.talk === undefined || state.month - h.talk >= 3)) {
    h.talk = state.month;
    ctx.reputation(1);
    lines.push("Über diesen Abend wird man reden. Ruf +1.");
  }
  h.last = { month: state.month, head: schnitt >= 75 ? "Ein Abend, über den man spricht" : schnitt >= 58 ? "Ein schöner Abend" : schnitt >= 42 ? "Ein netter Abend, mehr nicht" : "Das war kein guter Abend", guests, lines };
  h.dinners += 1;
  delete h.dinner;
}

// ---------------------------------------------------------------------------
// Alles andere
// ---------------------------------------------------------------------------

export function playHome(ctx: Ctx, a: HomeAction): void {
  const { state } = ctx;
  switch (a.move) {
    case "dinner":
      return startDinner(ctx, a);
    case "answer":
      return answer(ctx, a.choice);
    case "solo": {
      const h = abende(ctx, 1);
      if (a.what === "sport") h.form = clamp(h.form + (h.staff.includes("trainer") ? 22 : 14) + (hatRaum(state, "spa") ? EXTRA.sport : 0));
      else {
        h.form = clamp(h.form + 6);
        const familie = state.wealth?.dynasty;
        if (familie) familie.cohesion = clamp(familie.cohesion + 2);
      }
      return;
    }
    case "akte": {
      const item = offeneAkten(state).find((i) => i.id === a.itemId);
      if (!item) ctx.fail("Diese Vorlage hast du schon durchgearbeitet.");
      const h = abende(ctx, 1);
      h.form = clamp(h.form - 4);
      item.cfo = true;
      return;
    }
    case "anruf": {
      const why = isContact(a.contactId) ? anrufSperre(state, a.contactId) : "Kennst du noch nicht";
      if (why) ctx.fail(`${why}.`);
      const h = abende(ctx, 1);
      h.called.push(a.contactId);
      const c = contactOf(state, a.contactId)!;
      c.warmth = clamp(c.warmth + 5);
      return;
    }
    case "staff": {
      const h = homeOf(state);
      const da = h.staff.includes(a.id);
      const lohn = STAFF.find((p) => p.id === a.id)!.lohn;
      if (!da && state.cash < lohn) ctx.fail("Dafür reicht dein Konto nicht.");
      h.staff = da ? h.staff.filter((x) => x !== a.id) : [...h.staff, a.id];
      return;
    }
    case "wein": {
      const w = wineOf(a.id)!;
      const h = homeOf(state);
      if (flaschen(h) + KISTE > kellerPlatz(state)) ctx.fail("Dein Keller ist voll. In einem eigenen Haus ist mehr Platz.");
      pay(ctx, w.preis * KISTE, `Weinkiste ${w.name}`);
      h.cellar.push({ wine: w.id, bought: state.month, bottles: KISTE, paid: w.preis });
      return;
    }
    case "weinWeg": {
      const h = homeOf(state);
      const c = h.cellar[a.index];
      if (!c) ctx.fail("Diese Kiste gibt es nicht mehr.");
      state.cash += Math.round(flaschenWert(wineOf(c.wine)!, state.month - c.bought) * c.bottles * KELLER_VERKAUF);
      h.cellar.splice(a.index, 1);
      return;
    }
    case "nachbar": {
      const why = nachbarSperre(state, a.id);
      if (why) ctx.fail(`${why}.`);
      const wahl = nachbarAbend(state, a.id)?.wahl[a.choice];
      if (!wahl) ctx.fail("Das geht hier nicht.");
      if ((wahl.geld ?? 0) < 0) pay(ctx, -wahl.geld!, `Abend mit ${nachbarOf(a.id)!.name}`);
      else state.cash += wahl.geld ?? 0;
      const h = abende(ctx, 1);
      h.form = clamp(h.form + (wahl.form ?? 0));
      spieleNachbar(ctx, a.id, a.choice);
    }
  }
}

/** Monatsende: Wer ruht, erholt sich. Aus der Form wird der Tag mehr oder weniger im nächsten Monat. */
export function homeMonth(ctx: Ctx, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  const h = state.home;
  if (!h) return;
  if (h.dinner) finish(ctx, h, h.dinner);
  const lohn = personalKosten(state);
  state.cash -= lohn;
  if (lohn > 0) income.lifestyle = (income.lifestyle ?? 0) - lohn;
  h.form = clamp(h.form + (ABENDE - h.used) * 3 - (h.staff.includes("haushalt") ? 5 : 10) + (hatRaum(state, "spa") ? EXTRA.form : 0) - (state.daysUsed >= 20 ? 4 : 0));
  h.bonus = h.form >= FORM_FIT ? 1 : h.form < FORM_MUEDE ? -1 : 0;
  if (h.bonus === 1) notes.push("Du bist ausgeruht und fit: im neuen Monat ein Arbeitstag mehr.");
  if (h.bonus === -1) notes.push("Du bist erschöpft: im neuen Monat ein Arbeitstag weniger. Gönn dir freie Abende oder Sport.");
  h.used = 0;
  h.called = [];
  h.month = state.month + 1;
}
