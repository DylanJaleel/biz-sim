import { describe, expect, it } from "vitest";
import { routeRead } from "@/lib/game/route-regeln";
import { gehaltsliste } from "../lib/game/assistenz";
import { applyAction, daysLeft, newGame, netWorth, upgradeState } from "../lib/game/engine";
import { quartale, rundeView } from "../lib/game/runde";
import { firmenThemen } from "../lib/game/runde-themen";
import { capacityOf, fitNow, loadOf, OP_PROFILES, strengthOf, teamDays, trustOf } from "../lib/game/team";
import { travelOptions } from "../lib/game/travel";
import type { GameAction, GameState, Startup } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;

/** Ein Family Office mit vielen Firmen, alle aus derselben Vorlage. */
function haus(firmen = 4, seed = 7): GameState {
  let s = act({ ...newGame(seed), cash: 30_000_000, reputation: 85, office: 3 }, { type: "invest", startupId: "pendelwerk" });
  s = act(s, { type: "foundFamilyOffice" });
  const v = s.startups.find((x) => x.id === "pendelwerk")!;
  v.metrics.cash = 5_000_000;
  for (let i = 1; i < firmen; i++) s.startups.push({ ...structuredClone(v), id: `f${i}`, name: `Firma ${i}` });
  return s;
}

const monate = (s: GameState, n: number) => {
  for (let i = 0; i < n; i++) s = act(s, { type: "closeMonth" });
  return s;
};

function mitTeam(firmen = 4): GameState {
  let s = act(haus(firmen), { type: "hire", role: "operating", profile: "reiter" });
  for (const id of ["pendelwerk", "f1"]) s = act(s, { type: "assign", memberId: s.team[0]!.id, startupId: id });
  return s;
}

describe("Team ohne Obergrenze", () => {
  it("stellt mehr als vier Leute ein und zeigt, wenn jemand zu viel trägt", () => {
    let s = haus(8);
    for (const p of ["voss", "reiter", "kaya", "brandt", "dreyer", "osei"]) s = act({ ...s, daysUsed: 0 }, { type: "hire", role: "operating", profile: p });
    expect(s.team).toHaveLength(6);
    const m = s.team[1]!.id;
    const eins = () => s.team[1]!;
    const firma = () => s.startups.find((x) => x.id === "pendelwerk")!;
    for (const id of ["pendelwerk", "f1", "f2"]) s = act(s, { type: "assign", memberId: m, startupId: id });
    expect(fitNow(s, eins(), firma())).toBe("good");
    for (const id of ["f3", "f4", "f5"]) s = act(s, { type: "assign", memberId: m, startupId: id });
    expect(loadOf(s, eins())).toBe(6);
    expect(fitNow(s, eins(), firma())).not.toBe("good");
    // Große Firmen zählen doppelt.
    firma().metrics.revenue = 4_000_000;
    expect(loadOf(s, eins())).toBe(7);
  });

  it("wirbt erst ab dem nötigen Ruf bei den großen Häusern ab und lernt dazu", () => {
    let s = haus(2);
    expect(() => act({ ...s, reputation: 30, rang: 30 }, { type: "hire", role: "operating", profile: "thal" })).toThrow(/Ruf 60/);
    s = act(s, { type: "hire", role: "operating", profile: "thal" });
    s = act(s, { type: "assign", memberId: s.team[0]!.id, startupId: "pendelwerk" });
    const vorher = strengthOf(s.team[0]!, "startup");
    s = monate(s, 6);
    expect(strengthOf(s.team[0]!, "startup")).toBeGreaterThan(vorher);
    expect(new Set(OP_PROFILES.map((p) => p.id)).size).toBe(OP_PROFILES.length);
  });
});

describe("Gesichter", () => {
  it("bleiben von der Einstellung an gleich und sind im Team verschieden", () => {
    let s = haus(2);
    for (const profile of ["voss", "reiter", "kaya"]) s = act(s, { type: "hire", role: "operating", profile });
    const vorher = s.team.map((m) => m.gesicht);
    expect(new Set(vorher).size).toBe(3);
    s = monate(s, 2);
    s = act(s, { type: "assistenz", move: "einstellen", id: "winkelmann" });
    expect(s.team.map((m) => m.gesicht)).toEqual(vorher);
    expect(vorher).not.toContain(s.assistenz!.gesicht);
  });
});

describe("Quartalsrunde", () => {
  it("steht nach dem Quartal an, zeigt die Zahlen aus den Büchern und rechnet das Ziel in der nächsten ab", () => {
    let s = monate(mitTeam(), 3);
    const o = s.runde!.offen!;
    expect(s.month).toBe(4);
    expect(o.vortraege).toHaveLength(1);
    const v = o.vortraege[0]!;
    expect(v.fragen.length).toBeGreaterThan(0);
    const f = s.startups.find((x) => x.id === v.startupId)!;
    const q = quartale(f).at(-1)!;
    expect(q.umsatz).toBeCloseTo(f.history.slice(-3).reduce((n, p) => n + p.revenue, 0), 5);
    expect(q.ergebnis).toBeDefined();
    const frei = daysLeft(s);
    expect(() => act(s, { type: "runde", move: "antworten", wer: v.wer, wahl: v.wahl[0]!.id, ziel: 1 })).toThrow(/begonnen/);
    s = act(s, { type: "runde", move: "beginnen" });
    expect(daysLeft(s)).toBe(frei - 1);
    expect(() => act(s, { type: "runde", move: "ende" })).toThrow(/wartet/);
    expect(() => act(s, { type: "runde", move: "antworten", wer: v.wer, wahl: v.wahl[0]!.id })).toThrow(/Ziel/);
    s = act(s, { type: "runde", move: "antworten", wer: v.wer, wahl: v.wahl[0]!.id, ziel: 1 });
    s = act(s, { type: "runde", move: "ende" });
    expect(s.runde!.offen).toBeUndefined();
    expect(s.runde!.ziele).toHaveLength(1);
    s = monate(s, 3);
    const danach = s.runde!.offen!.vortraege[0]!;
    expect(danach.rueckblick?.text).toContain(v.wahl[0]!.text);
    expect(danach.rueckblick?.text).toMatch(/Ziel .*Heute/);
    // Dasselbe Thema kommt nicht gleich noch einmal.
    expect(`${danach.thema}|${danach.startupId}`).not.toBe(`${v.thema}|${v.startupId}`);
  });

  it("jede Antwort jedes Themas lässt sich geben und ändert etwas", () => {
    const basis = monate(mitTeam(), 3);
    const m = basis.team[0]!;
    const lagen: ((s: Startup) => void)[] = [
      () => {},
      (s) => (s.metrics.topCustomer = 0.5),
      (s) => ((s.metrics.cash = 60_000), (s.metrics.opex = s.metrics.revenue)),
      (s) => s.history.forEach((p, i) => (p.revenue = 100_000 - i * 9_000)),
      (s) => s.history.forEach((p, i) => (p.revenue = 100_000 * 1.2 ** i)),
      (s) => (s.metrics.morale = 25),
      (s) => ((s.metrics.revenue = 900_000), (s.stake = 80)),
      (s) => s.history.forEach((p, i) => (p.profit = 90_000 - i * 14_000)),
    ];
    const gesehen = new Set<string>();
    for (const lage of lagen) {
      const s = structuredClone(basis);
      const f = s.startups.find((x) => x.id === "pendelwerk")!;
      f.history = [...f.history, ...structuredClone(f.history)].map((p, i) => ({ ...p, month: i + 1 }));
      lage(f);
      for (const t of firmenThemen(s, f, m)) {
        gesehen.add(t.id);
        expect(t.wahl.length, t.id).toBeGreaterThanOrEqual(2);
        for (const w of t.wahl) {
          for (const text of [t.titel, t.sagt, w.text, w.preis, w.sofort, w.dann, w.merkt, ...t.fragen.flatMap((q) => [q.frage, q.antwort])]) expect(text, `${t.id}/${w.id}`).not.toMatch(/undefined|NaN|Infinity|\{/);
          expect(Boolean(w.jetzt || w.spaeter || w.extra || w.vertrauen), `${t.id}/${w.id}`).toBe(true);
        }
      }
    }
    for (const id of ["klumpen", "kasse", "rueckgang", "tempo", "stimmung", "ausland", "marge", "ruhig"]) expect([...gesehen]).toContain(id);
  });

  it("wer nie kommt, verliert erst Vertrauen und dann die Leute", () => {
    let s = mitTeam();
    const start = trustOf(s.team[0]!);
    s = monate(s, 4);
    expect(trustOf(s.team[0]!)).toBeLessThan(start);
    for (let i = 0; i < 36 && s.team.length > 0; i++) s = monate(s, 1);
    expect(s.team).toHaveLength(0);
    expect(s.mails.some((m) => m.subject === "Ich höre auf")).toBe(true);
  });

  it("verrät Verschwiegenes erst auf Nachfrage", () => {
    let s = monate(mitTeam(), 3);
    s.runde!.offen!.vortraege[0]!.verschwiegen = "Firma 1: Das Geld reicht nur noch 3 Monate.";
    expect(JSON.stringify(rundeView(s))).not.toContain("nur noch 3 Monate");
    s = act(s, { type: "runde", move: "beginnen" });
    const v = s.runde!.offen!.vortraege[0]!;
    s = act(s, { type: "runde", move: "fragen", wer: v.wer, frage: v.fragen.length });
    expect(JSON.stringify(rundeView(s))).toContain("nur noch 3 Monate");
    expect(parseAction({ type: "runde", move: "antworten", wer: "t1", wahl: "ganz", ziel: 3 })).toBeNull();
    expect(parseAction({ type: "runde", move: "antworten", wer: "t1", wahl: "ganz", ziel: 2 })).toMatchObject({ ziel: 2 });
  });
});

/** Sechs erfahrene Leute mit je einer Firma, alle seit drei Jahren da. */
function altesTeam(): GameState {
  let s = haus(8);
  const profile = ["voss", "reiter", "kaya", "brandt", "dreyer", "osei"];
  for (const p of profile) s = act({ ...s, daysUsed: 0 }, { type: "hire", role: "operating", profile: p });
  s.team.forEach((m, i) => Object.assign(m, { hired: s.month - 40, trust: 85, mandates: [{ id: i === 0 ? "pendelwerk" : `f${i}`, since: s.month - 30, base: 0, mark: 0 }] }));
  return s;
}
const WUNSCH = ["leitung", "abwerbung", "last"];

describe("Wünsche und Führungsstellen", () => {
  it("höchstens eine Person fragt für sich, und dieselbe Stelle kommt erst nach einem Jahr wieder", () => {
    let s = altesTeam();
    let holding = 0;
    for (let i = 0; i < 8; i++) {
      s = act({ ...s, daysUsed: 0 }, { type: "runde", move: "einberufen" });
      const w = s.runde!.offen!.vortraege.filter((v) => WUNSCH.includes(v.thema));
      expect(w.length).toBeLessThanOrEqual(1);
      if (i < 4 && w[0]?.titel.includes("die Holding")) holding += 1;
      const themen = s.runde!.offen!.vortraege.filter((v) => v.startupId).map((v) => v.thema);
      if (i === 0) expect(new Set(themen).size).toBeGreaterThan(1);
      delete s.runde!.offen;
      delete s.runde!.letzte;
      s.month += 3;
    }
    expect(holding).toBe(1);
  });

  it("jede Stelle gibt es einmal, und sie wirkt", () => {
    let s = altesTeam();
    const [a, b, c] = s.team.map((m) => m.id);
    const tage = teamDays(s);
    s = act(s, { type: "stelle", memberId: a!, stelle: "holding" });
    expect(teamDays(s)).toBe(tage + 1);
    s = act(s, { type: "stelle", memberId: b!, stelle: "holding" });
    expect(s.team.filter((m) => m.chair).map((m) => m.id)).toEqual([b]);
    expect(trustOf(s.team[0]!)).toBeLessThan(85);
    const vorher = s.team.find((m) => m.id === c)!;
    const gehalt = vorher.salary;
    const last = capacityOf(vorher);
    s = act(s, { type: "stelle", memberId: c!, stelle: "startup" });
    const kopf = s.team.find((m) => m.id === c)!;
    expect(kopf.salary).toBeGreaterThan(gehalt);
    expect(capacityOf(kopf)).toBe(last + 2);
    // Kleines im Bereich entscheidet die Leitung, bevor du am Tisch sitzt.
    const ohne = act({ ...altesTeam() }, { type: "runde", move: "einberufen" }).runde!.offen!;
    s = act(s, { type: "runde", move: "einberufen" });
    expect(s.runde!.offen!.vortraege.length).toBeLessThan(ohne.vortraege.length);
    expect(s.runde!.offen!.notizen.join(" ")).toContain("Ich habe entschieden");
    s = act(s, { type: "stelle", memberId: c!, stelle: null });
    expect(s.team.find((m) => m.id === c)!.bereich).toBeUndefined();
    expect(() => act(s, { type: "stelle", memberId: "gibtsnicht", stelle: "holding" })).toThrow();
    expect(parseAction({ type: "stelle", memberId: "t1", stelle: "chef" })).toBeNull();
    expect(parseAction({ type: "stelle", memberId: "t1", stelle: null })).not.toBeNull();
  });

  it("räumt eine laufende Runde auf, in der alle dasselbe wollen", () => {
    const s = act(altesTeam(), { type: "runde", move: "einberufen" });
    const wunsch = s.runde!.offen!.vortraege.find((v) => v.thema === "leitung")!;
    s.runde!.offen!.vortraege = s.team.slice(0, 4).map((m) => ({ ...structuredClone(wunsch), wer: m.id, name: m.name, wahl: [{ ...wunsch.wahl[0]!, extra: { art: "leitung", faktor: 1.3 } }, ...wunsch.wahl.slice(1)] }));
    const next = upgradeState(s);
    expect(next.runde!.offen!.vortraege.filter((v) => v.thema === "leitung")).toHaveLength(1);
    expect(next.runde!.offen!.vortraege).toHaveLength(4);
    // Hatte schon jemand die Leitung bekommen, fragt niemand mehr danach. Mehrere Leitungen werden zu einer.
    s.team[0]!.chair = true;
    s.team[1]!.chair = true;
    const zwei = upgradeState(s);
    expect(zwei.team.filter((m) => m.chair)).toHaveLength(1);
    expect(zwei.team.filter((m) => m.bereich)).toHaveLength(1);
    expect(zwei.runde!.offen!.vortraege.some((v) => v.thema === "leitung")).toBe(false);
  });
});

describe("Assistenz und Gehaltsliste", () => {
  it("bringt Arbeitstage, steht auf der Gehaltsliste und legt nahe Termine auf eine Reise", () => {
    let s = haus(1);
    const tage = daysLeft(s);
    s = act(s, { type: "assistenz", move: "einstellen", id: "sommer" });
    expect(daysLeft(s)).toBe(tage - 1 + 2);
    const liste = gehaltsliste(s, netWorth(s));
    expect(liste.map((z) => z.name)).toContain("Margarethe Sommer");
    const gig = (id: string, city: string) => ({ id, month: s.month, kind: "workshop" as const, client: "Test", title: "Termin", text: "", days: 1, fee: 1_000, status: "offered" as const, city });
    s.gigs = [gig("a", "hamburg"), gig("b", "berlin")];
    const vorher = travelOptions(s, s.gigs[1]!).find((o) => o.id === "bahn2")!.days;
    s = act(s, { type: "gig", gigId: "a" });
    const nachher = travelOptions(s, s.gigs.find((g) => g.id === "b")!).find((o) => o.id === "bahn2")!;
    expect(nachher.days).toBe(vorher - 1);
    expect(routeRead(s).hier!.ort).toBe("Hamburg");
  });

  it("ein zugesagtes Abendessen findet wirklich statt", () => {
    let s = haus(1);
    s = act(s, { type: "assistenz", move: "einstellen", id: "winkelmann" });
    const c = s.contacts[0] ?? { id: "steuer", warmth: 0, met: false };
    if (!s.contacts.includes(c)) s.contacts.push(c);
    Object.assign(c, { met: true, warmth: 45 });
    s = act(s, { type: "runde", move: "einberufen" });
    const v = s.runde!.offen!.vortraege.find((x) => x.wer === "assistenz")!;
    expect(v.thema).toBe("essen");
    s = act(act(s, { type: "runde", move: "beginnen" }), { type: "runde", move: "antworten", wer: "assistenz", wahl: "fein" });
    expect(s.home?.dinner?.guests).toHaveLength(1);
    expect(s.runde!.log.some((l) => l.key === `essen-${s.home!.dinner!.guests[0]}|assistenz`)).toBe(true);
  });

  it("lädt alte Spielstände unverändert", () => {
    const s = monate(mitTeam(), 2);
    const alt = { ...s, startups: s.startups.map((x) => ({ ...x, history: x.history.map((p) => ({ ...p, profit: undefined })) })) } as GameState;
    delete alt.runde;
    const next = monate(upgradeState(alt), 1);
    expect(next.runde?.offen?.vortraege).toHaveLength(1);
    expect(quartale(next.startups.find((x) => x.id === "pendelwerk")!).at(-1)!.ergebnis).toBeUndefined();
  });
});
