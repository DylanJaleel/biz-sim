import { eurShort } from "@/components/game/format";
import { altValue } from "./game/alternatives";
import { cockpitRows } from "./game/cockpit";
import { monthLabel } from "./game/config";
import { consortiumValue } from "./game/consortium";
import { daysLeft, netWorth, portfolioValue } from "./game/engine";
import { depotValue } from "./game/holdco";
import { lifestyleValue } from "./game/lifestyle";
import { kellerWert } from "./game/home-life";
import { ASSETS, alleFirmen, holdingsValue, listedPrice, REGIME_LABEL, stakesValue } from "./game/market";
import { monthDays } from "./game/office";
import { scoutWert } from "./game/scout";
import { holdingsOf } from "./game/tax";
import { garageValue } from "./game/travel";
import type { GameState } from "./game/types";
import { estatePage } from "./game/wealth-views";
import { kiView, type AntwortKarte } from "./ki-view";
import { einAus, schreibtischView } from "./schreibtisch";

// Was auf den Monitoren im Arbeitszimmer steht: echte Werte aus dem Spielstand, als einfache Daten für den Browser.

export type Ton = "pos" | "neg" | undefined;
interface Wert {
  name: string;
  wert: string;
  ton?: Ton;
}

export interface Kurszeile {
  id: string;
  name: string;
  art: string;
  kurs: string;
  monat: Wert;
  jahr: Wert;
  /** Was du davon hast, in Euro. */
  bestand: string;
  kurve: number[];
}

export interface MonitorView {
  monat: string;
  tage: { frei: number; gesamt: number };
  vermoegen: {
    wert: string;
    delta: Wert[];
    kurve: number[];
    monate: string[];
    fluss: { ein: number; aus: number }[];
    /** Woraus das Vermögen besteht; `anteil` in Prozent der Summe. */
    teile: { name: string; wert: string; anteil: number }[];
    lasten: string | null;
    /** Ein- und Auszahlungen des letzten Monats, größte zuerst. */
    bewegungen: Wert[];
  };
  markt: { lage: string; schlagzeile: string; monate: string[]; zeilen: Kurszeile[] };
  firmen: {
    summe: Wert[];
    zeilen: { id: string; titel: string; art: string; licht: "green" | "yellow" | "red"; satz: string; umsatz: string; wachstum: Wert; marge: Wert; kasse: string; anteil: string; wert: string; trend: number[]; href: string }[];
  };
  termine: { id: string; titel: string; zeile: string; href: string; dringend: boolean }[];
  post: { id: string; titel: string; von: string; text: string; monat: string; neu: boolean }[];
  immobilien: { id: string; titel: string; zeile: string; wert: string; href: string }[];
  /** Deine eigene KI, sobald es sie gibt. */
  ki: { name: string; frei: boolean; bilanz: string; antworten: AntwortKarte[] } | null;
}

const euro = (v: number) => `${eurShort(v)} €`;
const prozent = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const ton = (v: number): Ton => (v > 0.0005 ? "pos" : v < -0.0005 ? "neg" : undefined);
const kurz = (month: number) => monthLabel(month).slice(0, 3);
const wechsel = (name: string, jetzt: number, vor: number | undefined): Wert => (vor ? { name, wert: prozent(jetzt / vor - 1), ton: ton(jetzt / vor - 1) } : { name, wert: "–" });

const POSTEN: Record<string, string> = {
  consulting: "Beratung",
  boardFees: "Beiratsvergütung",
  payouts: "Verkäufe und Ausschüttungen",
  living: "Lebenshaltung",
  interest: "Zinsen",
  rent: "Büromiete",
  salaries: "Gehälter Team",
  fundFee: "Fondsgebühr",
  dividends: "Dividenden",
  loans: "Kreditraten",
  lockups: "Freie Aktien",
  vehicles: "Fuhrpark",
  mandates: "Mandate",
  search: "Suchkapital",
  estate: "Immobilien",
  foundation: "Stiftung",
  taxes: "Steuern",
  lifestyle: "Lebensstil",
  anlagen: "Anlagen",
  gray: "Grauzone",
};

function teile(state: GameState, worth: number) {
  const holdings = holdingsOf(state);
  const roh = [
    { name: "Firmen", v: portfolioValue(state) + consortiumValue(state) + scoutWert(state) },
    { name: "Immobilien", v: estatePage(state).totals.equity },
    { name: "Depot", v: holdingsValue(state.market) + stakesValue(state.market, "p") },
    { name: "Holdings", v: holdings.reduce((s, h) => s + h.cash + depotValue(state, h), 0) },
    { name: "Anlagen", v: altValue(state) },
    { name: "Konto", v: state.cash },
    { name: "Privates", v: garageValue(state) + lifestyleValue(state) + kellerWert(state) },
  ].filter((t) => t.v > 0.5);
  const summe = roh.reduce((s, t) => s + t.v, 0);
  const rest = worth - summe;
  return { teile: roh.sort((a, b) => b.v - a.v).map((t) => ({ name: t.name, wert: euro(t.v), anteil: (t.v / summe) * 100 })), lasten: rest < -500 ? euro(rest) : null };
}

export function monitorView(state: GameState): MonitorView {
  const ki = state.ki ? kiView(state).ki! : null;
  const m = state.market;
  const v = schreibtischView(state);
  const worth = netWorth(state);
  const past = [...state.reports].reverse().filter((r) => r.worth !== undefined);
  const wertVor = (n: number) => past.find((r) => r.month === state.month - n)?.worth;
  const verlauf = m.history.slice(-24);
  const zeile = (id: string, name: string, art: string, kurs: number, kurve: number[], wert: number): Kurszeile => ({
    id,
    name,
    art,
    kurs: kurs.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    monat: wechsel("1 M", kurs, kurve.at(-2)),
    jahr: wechsel("12 M", kurs, kurve.length > 12 ? kurve.at(-13) : kurve.length > 2 ? kurve[0] : undefined),
    bestand: wert > 0 ? euro(wert) : "–",
    kurve,
  });
  const reihen = cockpitRows(state).sort((a, b) => b.needs - a.needs || b.value - a.value);
  const umsatz = reihen.reduce((s, r) => s + r.facts.revenue, 0);
  const income = state.reports[0]?.income;
  return {
    monat: monthLabel(state.month),
    tage: { frei: daysLeft(state), gesamt: monthDays(state) },
    vermoegen: {
      wert: euro(worth),
      delta: [wechsel("1 Monat", worth, wertVor(1)), wechsel("6 Monate", worth, wertVor(6)), wechsel("12 Monate", worth, wertVor(12))],
      kurve: [...past.slice(-23).map((r) => r.worth!), worth],
      monate: [...past.slice(-23).map((r) => kurz(r.month)), kurz(state.month)],
      fluss: past.slice(-24).map((r) => (r.income ? einAus(r.income) : { ein: 0, aus: 0 })),
      ...teile(state, worth),
      bewegungen: Object.entries(income ?? {})
        .filter((e): e is [string, number] => typeof e[1] === "number" && Math.abs(e[1]) >= 1)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
        .slice(0, 6)
        .map(([k, w]) => ({ name: POSTEN[k] ?? k, wert: euro(w), ton: w > 0 ? "pos" : "neg" })),
    },
    markt: {
      lage: REGIME_LABEL[m.regime],
      schlagzeile: m.headline,
      monate: verlauf.map((h) => kurz(h.month)),
      // Was dir gehört, zuerst; dann der übrige Markt.
      zeilen: [
        ...ASSETS.filter((a) => a.vol > 0).map((a) => zeile(a.id, a.name, a.kind, m.prices[a.id], verlauf.map((h) => h.prices[a.id]), m.holdings[a.id] * m.prices[a.id])),
        ...alleFirmen(m).map((l) => zeile(l.id, l.name, l.sector, listedPrice(m, l.id), verlauf.map((h) => h.listed?.[l.id] ?? l.price0), (m.stakes?.[l.id]?.shares ?? 0) * listedPrice(m, l.id))),
      ].sort((a, b) => Number(b.bestand !== "–") - Number(a.bestand !== "–")),
    },
    firmen: {
      summe: [
        { name: "Firmen", wert: String(reihen.length) },
        { name: "Umsatz im Monat", wert: euro(umsatz) },
        { name: "Dein Wert", wert: euro(reihen.reduce((s, r) => s + r.value, 0)) },
        { name: "Brauchen dich", wert: String(reihen.filter((r) => r.light !== "green").length), ton: reihen.some((r) => r.light === "red") ? "neg" : undefined },
      ],
      zeilen: reihen.slice(0, 11).map((r) => ({
        id: r.id,
        titel: r.name,
        art: r.tag,
        licht: r.light,
        satz: r.actions[0] ?? r.satz,
        umsatz: euro(r.facts.revenue),
        wachstum: { name: "Wachstum im Jahr", wert: prozent((1 + r.facts.growth) ** 12 - 1), ton: ton(r.facts.growth) },
        marge: { name: "Marge", wert: prozent(r.facts.margin), ton: r.facts.margin < 0 ? "neg" : undefined },
        kasse: r.facts.runway === null ? euro(r.facts.cash) : `${Math.max(0, Math.round(r.facts.runway))} Mon.`,
        anteil: `${Math.round(r.stake)} %`,
        wert: r.value > 0 ? euro(r.value) : "–",
        trend: r.trend,
        href: `/firma/${r.id}${r.step ? `#${r.step.hash}` : ""}`,
      })),
    },
    termine: [
      ...v.momente.map((x) => ({ id: x.id, titel: x.title, zeile: x.label, href: x.href, dringend: true })),
      ...v.termine.map((t) => ({ id: t.id, titel: t.titel, zeile: t.wo, href: t.href, dringend: false })),
    ].slice(0, 7),
    post: [...state.mails]
      .sort((a, b) => Number(a.read) - Number(b.read) || b.month - a.month)
      .slice(0, 9)
      .map((x) => ({ id: x.id, titel: x.subject, von: x.from, text: x.body.slice(0, 700), monat: kurz(x.month), neu: !x.read })),
    immobilien: [...estatePage(state).owned]
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
      .map((p) => ({ id: p.id, titel: p.name, zeile: p.cityName, wert: euro(p.value), href: "/immobilien" })),
    ki: ki && { name: ki.name, frei: ki.frei, bilanz: ki.urteile ? `${ki.treffer} von ${ki.urteile} geklärten Antworten richtig` : "Noch keine Antwort geklärt", antworten: ki.akten.slice(0, 3) },
  };
}
