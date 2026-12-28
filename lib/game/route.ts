import { hatRaum } from "./wohnen";
import { clubRead } from "./consortium";
import { ACQUIRE_DAYS } from "./mna-config";
import { ACTION_DAYS } from "./config";
import { DILIGENCE_DAYS } from "./diligence";
import { besichtigt, estateCity } from "./estate";
import { fahrtZu, heimreise } from "./fahrt";
import { eventCost, eventDef } from "./network-events";
import type { Ctx } from "./mna-core";
import { networkRead } from "./network";
import { monthDays } from "./office";
import { refName, resultsOpen, resultsOrt } from "./results";
import { reisekosten } from "./fluss";
import { ROUTE, routeRead, rundreise } from "./route-regeln";
import { RUNDE } from "./runde";
import { CITIES, cityOf, gigHalt, stadtNach, vonZuhause } from "./travel";
import type { GameState, Gig } from "./types";

// Die Termine des Monats mit ihrem Ort, und was du daraus machst: welche auf eine gemeinsame
// Reise kommen, welche per Video gehen und was ein Besuch bringt.

export type HaltArt = "auftrag" | "notar" | "event" | "gv" | "verkauf" | "zahlen" | "runde" | "dd" | "objekt";
export interface Halt {
  id: string;
  art: HaltArt;
  titel: string;
  wer: string;
  ort: string;
  /** Tage für den Termin selbst, ohne Anreise. */
  tage: number;
  href: string;
  /** Was du bekommst, wenn du hinfährst. */
  bringt: string;
  /** Wie es ohne Anreise geht, oder null: Dann musst du hin. */
  ohne: string | null;
  /** Muss diesen Monat passieren, sonst verfällt etwas. */
  dringend: boolean;
}

/** Diese Aufträge gehen auch am Bildschirm. */
const VIDEO: ReadonlySet<string> = new Set(["workshop", "dd", "bank", "talk", "expert", "mentor", "lecture", "podcast", "esg", "mna", "pitch"]);
export const videoGeht = (g: Gig) => VIDEO.has(g.kind) && !g.standort && !g.lux && !cityOf(g).fern;
export const videoHonorar = (g: Gig) => Math.round((g.fee * ROUTE.videoHonorar) / 50) * 50;

export const HALT = {
  notar: (id: string) => `notar|${id}`,
  event: (id: string) => `event|${id}`,
  gv: (id: string) => `gv|${id}`,
  verkauf: (id: string) => `verkauf|${id}`,
  zahlen: (id: string) => `zahlen|${id}`,
  runde: "runde",
  dd: (id: string) => `dd|${id}`,
  objekt: (id: string) => `objekt|${id}`,
} as const;

/** Alle offenen Termine dieses Monats, die einen Ort haben. */
export function halte(state: GameState): Halt[] {
  const out: Halt[] = [];
  const aktiv = (id: string) => state.startups.find((s) => s.id === id && s.status === "active");
  for (const e of networkRead(state).events) {
    const def = eventDef(e.def);
    if (!def || e.month !== state.month || (e.status !== "invited" && e.status !== "accepted")) continue;
    out.push({
      id: HALT.event(e.id),
      art: "event",
      titel: def.name,
      wer: e.status === "accepted" ? "Zugesagt" : "Einladung offen",
      ort: eventCost(state, def, false).travel.city.name,
      tage: def.days,
      href: "/netzwerk#termine",
      bringt: "Du triffst Bekannte und lernst neue Leute kennen.",
      ohne: null,
      dringend: e.status === "accepted",
    });
  }
  const notar = { art: "notar" as const, ort: CITIES.koeln!.name, bringt: "Du vergleichst die Urkunde mit dem, was vereinbart war.", ohne: null, dringend: true };
  for (const d of clubRead(state).deals)
    if (d.status === "signing") out.push({ ...notar, id: HALT.notar(d.id), titel: `Signing ${d.name}`, wer: "Beim Notar", tage: 1, href: `/konsortium/${d.id}` });
  for (const s of state.startups)
    if (s.status === "offered" && s.takeover?.status === "agreed")
      out.push({ ...notar, id: HALT.notar(s.id), titel: `Signing ${s.name}`, wer: "Beim Notar", tage: ACQUIRE_DAYS, href: `/uebernahme/${s.id}` });
  const tag = resultsOpen(state);
  if (tag?.kind === "quartal" && tag.status === "evening")
    out.push({
      id: HALT.zahlen(tag.id),
      art: "zahlen",
      titel: `Zahlentag ${refName(state, tag.ref)}`,
      wer: "Pressesaal",
      ort: resultsOrt(state, tag),
      tage: 0,
      href: "/zahlentag",
      bringt: "Du stehst selbst am Pult und beantwortest die Fragen.",
      ohne: "Dein CFO übernimmt.",
      dringend: true,
    });
  if (state.runde?.offen && !state.runde.offen.begonnen)
    out.push({
      id: HALT.runde,
      art: "runde",
      titel: "Quartalsrunde",
      wer: "Dein Sitzungssaal",
      ort: CITIES.koeln!.name,
      tage: RUNDE.tage,
      href: "/quartalsrunde",
      bringt: `Du kommst zu deinem Team: Vertrauen +${RUNDE.besuch} bei allen.`,
      ohne: hatRaum(state, "saal") ? `Dein Team kommt in deinen Sitzungssaal: Vertrauen +${RUNDE.besuch}, du zahlst die Flüge.` : "Dein Team fliegt zu dir.",
      dringend: true,
    });
  for (const r of state.rounds) {
    const s = r.status === "open" ? aktiv(r.startupId) : undefined;
    if (!s) continue;
    out.push({
      id: HALT.gv(r.id),
      art: "gv",
      titel: `${r.label} ${s.name}`,
      wer: "Gesellschafterversammlung",
      ort: s.names.city,
      tage: ACTION_DAYS.round,
      href: `/gv/${r.id}`,
      bringt: r.down && s.stake <= 50 ? "Vor der Sitzung stimmst du einen Zweifler um. Die Gründung vertraut dir mehr." : "Die Gründung vertraut dir danach mehr.",
      ohne: "Per Video abstimmen",
      dringend: true,
    });
  }
  for (const x of state.exits) {
    const s = x.status === "open" ? aktiv(x.startupId) : undefined;
    if (!s) continue;
    out.push({
      id: HALT.verkauf(x.id),
      art: "verkauf",
      titel: `Verkauf ${s.name}`,
      wer: `Kaufangebot von ${x.buyer}`,
      ort: s.names.city,
      tage: ACTION_DAYS.exit,
      href: `/verkauf/${x.id}`,
      bringt: s.stake > 50 ? "Beim Nachverhandeln gibt der Käufer eher nach." : "Beim Nachverhandeln gibt der Käufer eher nach, und du stimmst einen Zweifler um.",
      ohne: "Per Video abstimmen",
      dringend: true,
    });
  }
  for (const g of state.gigs) {
    if (g.month !== state.month || g.status !== "offered") continue;
    out.push({
      id: gigHalt(g.id),
      art: "auftrag",
      titel: g.title,
      wer: g.client,
      ort: cityOf(g).name,
      tage: g.days,
      href: `/auftrag/${g.id}`,
      bringt: g.standort || g.lux ? "Was du vor Ort entscheidest, ändert den Verlauf." : `Volles Honorar von ${g.fee.toLocaleString("de-DE")} €${g.pauschale ? ` und ${g.pauschale.toLocaleString("de-DE")} € für die Reise` : ""}, dazu Ruf und Kontakte.`,
      ohne: videoGeht(g) ? "Per Video für 75 % Honorar" : null,
      dringend: !!g.standort || !!g.lux,
    });
  }
  for (const s of state.startups) {
    if (s.status !== "offered" || !s.offer || s.offer.ddDone || (s.diligence && !s.diligence.done) || s.takeover?.status === "agreed") continue;
    if (s.diligence?.done) continue;
    out.push({
      id: HALT.dd(s.id),
      art: "dd",
      titel: `Prüfung ${s.name}`,
      wer: "Due Diligence",
      ort: s.names.city,
      tage: DILIGENCE_DAYS.start,
      href: `/pruefung/${s.id}`,
      bringt: "Du gehst selbst durch den Betrieb. Eine Lücke in der Prüfung fällt dir dort auf.",
      ohne: "Aus dem Datenraum prüfen",
      dringend: false,
    });
  }
  for (const o of state.wealth?.estate?.offers ?? []) {
    if (o.expires < state.month || besichtigt(state, o.id)) continue;
    out.push({
      id: HALT.objekt(o.id),
      art: "objekt",
      titel: `Besichtigung ${o.name}`,
      wer: "Immobilie",
      ort: estateCity(o.city).name,
      tage: 1,
      href: "/immobilien",
      bringt: "Du siehst Mängel vor dem Kauf und drückst damit den Preis.",
      ohne: "Ungesehen kaufen",
      dringend: false,
    });
  }
  return out;
}

export const istNah = (state: GameState, ort: string) => vonZuhause(state, stadtNach(ort)).distance === "local";
export const istFern = (ort: string) => stadtNach(ort).fern === true;
/** So viele Orte passen auf eine Reise. */
export const routeMax = (state: GameState) => (state.assistenz ? ROUTE.assistenz : ROUTE.allein);

/** Kann der Termin auf eine gemeinsame Reise? */
const reisbar = (state: GameState, h: Halt) => !istNah(state, h.ort) && !istFern(h.ort);

export type RouteAction = { type: "route"; move: "plan"; ids: string[] } | { type: "route"; move: "vorschlag" } | { type: "route"; move: "womit"; id: string; weg: string } | { type: "route"; move: "heim"; weg?: string };

export function playRoute(ctx: Ctx, a: RouteAction): void {
  const { state } = ctx;
  if (a.move === "womit") {
    const vorher = routeRead(state);
    state.route = { ...vorher, womit: { ...vorher.womit, [a.id]: a.weg } };
    return;
  }
  if (a.move === "heim") {
    heimreise(ctx, a.weg);
    return;
  }
  const alle = halte(state).filter((h) => reisbar(state, h));
  const r = routeRead(state);
  const unterwegs = r.fahrten.filter((f) => f.tour === r.tour);
  let ids: string[];
  if (a.move === "vorschlag") {
    if (!state.assistenz) return ctx.fail("Eine Route schlägt dir deine Assistenz vor. Du hast noch keine.");
    ids = vorschlag(state, alle);
    if (ids.length < 2) return ctx.fail("Diesen Monat liegen keine zwei Termine so, dass sich eine gemeinsame Reise lohnt.");
  } else {
    ids = [...new Set(a.ids)];
    if (ids.some((id) => !alle.some((h) => h.id === id))) return ctx.fail("Diesen Termin gibt es nicht mehr.");
  }
  const orte = new Set([...unterwegs.map((h) => h.ort), ...ids.map((id) => alle.find((h) => h.id === id)!.ort)]);
  if (orte.size > routeMax(state)) return ctx.fail(state.assistenz ? `Mehr als ${ROUTE.assistenz} Orte schafft niemand in einem Monat.` : "Allein bekommst du zwei Orte auf eine Reise. Mit einer Assistenz gehen bis zu sechs.");
  state.route = { ...r, plan: ids.map((id) => ({ id, ort: alle.find((h) => h.id === id)!.ort })) };
}

/** Was die Assistenz auf eine Reise legen würde: erst das Dringende, dann, was wenig Umweg macht, solange die Tage reichen. */
function vorschlag(state: GameState, alle: Halt[]): string[] {
  const frei = monthDays(state) - state.daysUsed;
  const wahl: Halt[] = [];
  let tage = 1;
  const kandidaten = alle.filter((h) => h.art !== "objekt" && h.art !== "event").concat(alle.filter((h) => h.art === "event" && h.dringend));
  const passt = (h: Halt) => tage + h.tage <= frei && new Set([...wahl, h].map((x) => x.ort)).size <= ROUTE.assistenz;
  const nimm = (h: Halt) => {
    wahl.push(h);
    tage += h.tage;
  };
  for (const h of kandidaten.filter((x) => x.dringend)) if (passt(h)) nimm(h);
  const rest = kandidaten.filter((x) => !x.dringend);
  while (rest.length > 0) {
    const jetzt = rundreise(state, wahl.map((h) => h.ort)).km;
    const umweg = (h: Halt) => rundreise(state, [...wahl.map((x) => x.ort), h.ort]).km - jetzt;
    rest.sort((x, y) => umweg(x) - umweg(y));
    const h = rest.shift()!;
    if (passt(h) && (wahl.length === 0 || umweg(h) <= 700)) nimm(h);
  }
  return wahl.map((h) => h.id);
}

/** Abgesagt wird das Hotel, nicht der Jet. */
const STORNO_HOECHSTENS = 3_000;

/** Monatsende: Wer unterwegs war und einen Halt auslässt, zahlt Hotel und Fahrt dafür zur Hälfte. */
export function routeMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const r = routeRead(state);
  if (r.hier) {
    let summe = 0;
    const orte: string[] = [];
    for (const h of r.plan.filter((x) => !r.fahrten.some((f) => f.id === x.id))) {
      summe += Math.round(Math.min(fahrtZu(state, h.id, h.ort).cost, STORNO_HOECHSTENS) * ROUTE.storno);
      orte.push(h.ort);
    }
    if (summe > 0) {
      state.cash -= summe;
      reisekosten(state, summe);
      notes.push(`Auf deiner Reise ausgelassen: ${orte.join(", ")}. Hotel und Fahrt waren gebucht, das kostet ${summe.toLocaleString("de-DE")} €.`);
    }
  }
  const heim = heimreise(ctx, undefined, true);
  if (heim) notes.push(`Von ${heim.ort} nach Hause: ${heim.name}, ${heim.cost.toLocaleString("de-DE")} €.`);
  delete state.route;
}
