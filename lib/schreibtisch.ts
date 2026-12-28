import { auftrittVorGast, BEGLEITUNG, gastAnBord, kabineVon, sitzeVon, weitereWagen } from "./game/begleitwagen";
import { KOLONNEN, kolonneId, type KolonnenGroesse } from "./game/kolonne";
import { anlassVon, istVergeben, istWeg, passungFolge, passungVon } from "./game/wagen-regeln";
import { monthLabel } from "./game/config";
import { clubRead } from "./game/consortium";
import { daysLeft, netWorth } from "./game/engine";
import { todayView } from "./game/moments-views";
import { contactRead, personOf } from "./game/network";
import { calendarEvents } from "./game/network-views";
import { halte, istFern, istNah } from "./game/route";
import { routeRead } from "./game/route-regeln";
import { anreise, cityOf, gigHalt, garageOf, garageUpkeep, kolonneKosten, kolonneSperre, LEIH, rideOf, steuerVon, travelOptions, wegZumNotar, type TravelOption } from "./game/travel";
import type { GameState, IncomeLines } from "./game/types";
import { formatCurrency } from "./format";
import { besterWeg } from "./reise";

// Was auf dem Schreibtisch liegt: Zahlen für den Laptop, die Zeitung, das
// Handy, die Terminmappe und die Schlüssel. Reine Ansicht auf den Spielstand.

/** Einnahmen und Ausgaben (negativ) eines Monatsberichts, wie im Monatsüberblick. */
export function einAus(income: IncomeLines): { ein: number; aus: number } {
  const werte = Object.values(income).filter((v): v is number => typeof v === "number");
  return { ein: werte.reduce((s, v) => s + Math.max(0, v), 0), aus: werte.reduce((s, v) => s + Math.min(0, v), 0) };
}

export interface Termin {
  id: string;
  titel: string;
  wo: string;
  href: string;
}

/** Was diesen Monat vor Ort ansteht: offene Aufträge mit Reisekosten, Unterschriften, Einladungen. */
export function termine(state: GameState): Termin[] {
  const zumNotar = wegZumNotar(state);
  const notar = zumNotar.nah ? "Beim Notar" : `Beim Notar in ${zumNotar.ziel} · ${zumNotar.km.toLocaleString("de-DE")} km, ${zumNotar.name}`;
  const gigs = state.gigs
    .filter((g) => g.month === state.month && g.status === "offered")
    .map((g): Termin => {
      const wege = travelOptions(state, g).filter((o) => !o.locked);
      const billigster = Math.min(...wege.map((o) => o.cost));
      const fahrt = anreise(state, cityOf(g), gigHalt(g.id));
      return {
        id: g.id,
        titel: g.title,
        wo: `${g.client}, ${cityOf(g).name} · ${g.days === 1 ? "1 Tag" : `${g.days} Tage`} · ${fahrt.km.toLocaleString("de-DE")} km, Reise ab ${formatCurrency(billigster)}${fahrt.mode === "train" || fahrt.cost === billigster ? "" : `, ${fahrt.name} ${formatCurrency(fahrt.cost)}`}`,
        href: `/auftrag/${g.id}`,
      };
    });
  const konsortien = clubRead(state)
    .deals.filter((d) => d.status === "signing")
    .map((d): Termin => ({ id: d.id, titel: `Signing ${d.name}`, wo: notar, href: `/konsortium/${d.id}` }));
  const uebernahmen = state.startups
    .filter((s) => s.status === "offered" && s.takeover?.status === "agreed")
    .map((s): Termin => ({ id: s.id, titel: `Signing ${s.name}`, wo: notar, href: `/uebernahme/${s.id}` }));
  const einladungen = calendarEvents(state)
    .filter((e) => e.thisMonth)
    .map((e): Termin => ({
      id: e.id,
      titel: e.name,
      wo: `${e.city} · ${e.status === "invited" ? "Einladung offen" : e.status === "attended" ? "besucht" : `zugesagt, ${formatCurrency(e.money)}`}`,
      href: "/netzwerk#termine",
    }));
  const runde: Termin[] = state.runde?.offen
    ? [{ id: "runde", titel: "Quartalsrunde", wo: `Im Sitzungssaal · ${state.runde.offen.begonnen ? "läuft" : "1 Tag"} · ${state.runde.offen.vortraege.length === 1 ? "eine Person berichtet" : `${state.runde.offen.vortraege.length} Leute berichten`}`, href: "/quartalsrunde" }]
    : [];
  const o = state.krise?.offen;
  const firma = o && !o.ergebnis ? state.startups.find((s) => s.id === o.firma) : undefined;
  const krise: Termin[] = firma
    ? [{ id: "krise", titel: `Krise bei ${firma.name}`, wo: `Im Krisenraum · ${o!.da ? "läuft" : "1 Tag"} · alle warten auf dich`, href: "/krise" }]
    : state.krise?.tief && !state.krise.tief.plan
      ? [{ id: "krise", titel: "Plan für die große Krise", wo: "Wie kommen deine Firmen durch das halbe Jahr?", href: "/krise" }]
      : [];
  const m = state.maulwurf?.offen;
  const leck: Termin[] = m && m.phase !== "fertig" ? [{ id: "leck", titel: `Undichte Stelle bei ${state.startups.find((s) => s.id === m.firma)?.name ?? "deiner Firma"}`, wo: m.phase === "presse" ? "Vor den Mikrofonen · alle warten auf dich" : "Wer war es? · Pressekonferenz diesen Monat", href: "/maulwurf" }] : [];
  const essen: Termin[] = state.home?.dinner
    ? [{ id: "essen", titel: `Abendessen mit ${state.home.dinner.guests.map((g) => personOf(state, contactRead(state, g)).name).join(" und ")}`, wo: "Zuhause am Esstisch, heute Abend", href: "/schreibtisch" }]
    : [];
  // Liegen mehrere Termine weiter weg, lohnt sich eine gemeinsame Reise.
  const geplant = routeRead(state);
  const offen = geplant.plan.filter((h) => !geplant.fahrten.some((f) => f.id === h.id));
  const weit = halte(state).filter((h) => h.dringend || h.art === "auftrag").filter((h) => !istNah(state, h.ort) && !istFern(h.ort));
  const reise: Termin[] =
    offen.length > 0
      ? [{ id: "route", titel: "Deine Reise", wo: `Noch offen: ${[...new Set(offen.map((h) => h.ort))].join(", ")}`, href: "/kalender" }]
      : new Set(weit.map((h) => h.ort)).size > 1
        ? [{ id: "route", titel: "Reise planen", wo: `${weit.length} Termine liegen weiter weg, von Ort zu Ort sparst du Weg und Tage`, href: "/kalender" }]
        : [];
  return [...leck, ...krise, ...runde, ...essen, ...reise, ...konsortien, ...uebernahmen, ...gigs, ...einladungen];
}

/** Ein Weg zum Auftrag, so wie ihn die Garage anbietet. */
export interface FahrtWeg {
  id: string;
  name: string;
  mode: TravelOption["mode"];
  dauer: string;
  kosten: number;
  /** Reisetage, die der Weg zusätzlich kostet. */
  reisetage: number;
  /** Was der Wagen beim Termin bewirkt. */
  folge?: string;
  /** Er steht woanders und wird gebracht; im Preis enthalten. */
  bringen?: number;
  /** Mit dem Jet: der Flug ohne den Wagen, der am Ziel wartet. */
  nurFlug?: number;
  /** Beim Fliegen: So viele deiner Leute haben in der Kabine Platz. */
  kabine?: number;
  /** Warum es gerade nicht geht. */
  sperre: string | null;
}

export interface Fahrt {
  id: string;
  titel: string;
  kunde: string;
  stadt: string;
  /** Weit genug für einen Flug. */
  fern: boolean;
  /** Anderer Kontinent: Ohne Flugzeug kommst du nicht hin. */
  nurFlug: boolean;
  wege: FahrtWeg[];
  /** Mit drei oder fünf Wagen vorfahren: auf der Straße oder, wenn du fliegst, an beiden Flughäfen. */
  kolonnen: { n: KolonnenGroesse; strasse: number; amFlughafen: number; folge?: string; sperre: string | null }[];
  /** Deine Wagen am Wohnort, die mit zum Flugzeug fahren können, und wie viele Leute jeder mitnimmt. */
  weitere: { id: string; name: string; sitze: number }[];
  /** Mit dem Jet fliegt jemand vom Kunden mit: was drei und mehr Wagen bei ihm auslösen. */
  gast: -1 | 0 | 1 | null;
}

const JET = { id: "jet", mode: "jet" } as const;

/** Offene Aufträge dieses Monats mit allen Wegen dorthin. */
export function fahrten(state: GameState): Fahrt[] {
  const frei = daysLeft(state);
  return state.gigs
    .filter((g) => g.month === state.month && g.status === "offered")
    .map((g) => ({
      kolonnen: KOLONNEN.map((n) => {
        const halt = gigHalt(g.id);
        const strasse = travelOptions(state, g).find((o) => o.id === kolonneId(n));
        return { n, strasse: strasse?.cost ?? 0, amFlughafen: kolonneKosten(state, n), folge: passungFolge(halt, passungVon(kolonneId(n), anlassVon(state, halt))) || undefined, sperre: kolonneSperre(state, n) ?? null };
      }),
      weitere: weitereWagen(state, "").map((v) => ({ id: v.id, name: v.name, sitze: sitzeVon(v.id) })),
      gast: gastAnBord(state, g, JET) ? auftrittVorGast(state, g, JET, BEGLEITUNG.auftritt) : null,
      id: g.id,
      titel: g.title,
      kunde: g.client,
      stadt: cityOf(g).name,
      fern: cityOf(g).distance !== "local",
      nurFlug: cityOf(g).fern === true,
      wege: travelOptions(state, g).map((o) => ({
        id: o.id,
        name: o.name,
        mode: o.mode,
        dauer: o.duration,
        kosten: o.cost,
        reisetage: o.days,
        folge: o.folge || undefined,
        bringen: o.bringen,
        kabine: o.mode === "jet" || o.mode === "heli" ? kabineVon(o) : undefined,
        nurFlug: o.leih ? o.cost - LEIH[steuerVon(state)].kosten : undefined,
        sperre: o.locked ?? (Math.max(1, g.days + o.days - (g.days >= 3 ? 1 : 0)) > frei ? "Dafür fehlen dir diesen Monat Tage." : o.cost > state.cash ? "Dafür reicht dein Konto nicht." : null),
      })),
    }));
}

export function schreibtischView(state: GameState) {
  const income = state.reports[0]?.income;
  const fuhrpark = garageOf(state);
  return {
    monat: monthLabel(state.month),
    frei: daysLeft(state),
    vermoegen: netWorth(state),
    konto: state.cash,
    letzter: income ? einAus(income) : null,
    zeitung: state.news[0] ?? null,
    schlagzeile: state.news[0]?.title ?? state.market.headline,
    momente: todayView(state).moments,
    termine: termine(state),
    weg: fuhrpark.length > 0 ? besterWeg(fuhrpark.filter((v) => !istVergeben(state, v.id) && !istWeg(state, v.id)), rideOf(state)).name : "Bahncard",
    unterhalt: garageUpkeep(state),
  };
}
