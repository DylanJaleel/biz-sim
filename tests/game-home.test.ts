import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { ABENDE, abendeFrei, dinnerFrage, flaschenWert, gastSperre, homeRead, kellerWert, kennenSich, WINES } from "../lib/game/home-life";
import { contactRead, personOf } from "../lib/game/network";
import { monthDays } from "../lib/game/office";
import { MOEBEL } from "../lib/game/wohnen";
import { SCHIRME, vorSchirm } from "../lib/heim";
import { monitorView } from "../lib/monitor-view";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const play = (s: GameState, a: object) => applyAction(s, { type: "home", ...a } as GameAction).state;
const close = (s: GameState) => applyAction(s, { type: "closeMonth" }).state;
function start(seed = 5): GameState {
  const s = newGame(seed);
  Object.assign(s, { cash: 2_000_000, reputation: 60 });
  return s;
}
const gaeste = (s: GameState) => s.contacts.filter((c) => gastSperre(s, c.id) === null).map((c) => c.id);
const spiele = (s: GameState, wahl: (frage: string) => number) => {
  let x = s;
  for (let i = 0; i < 5 && dinnerFrage(x); i++) x = play(x, { move: "answer", choice: wahl(dinnerFrage(x)!.frage) });
  return x;
};

describe("Abende zuhause", () => {
  it("wer nichts tut, spielt genau wie vorher", () => {
    const s = close(start());
    expect(s.home).toBeUndefined();
    expect(abendeFrei(s)).toBe(ABENDE);
  });

  it("vier Abende im Monat, danach ist Schluss, im neuen Monat sind sie zurück", () => {
    let s = start();
    for (let i = 0; i < ABENDE; i++) s = play(s, { move: "solo", what: "sport" });
    expect(abendeFrei(s)).toBe(0);
    expect(() => play(s, { move: "solo", what: "sport" })).toThrow(/Abend/);
    expect(s.daysUsed).toBe(start().daysUsed);
    expect(abendeFrei(close(s))).toBe(ABENDE);
  });

  it("wer fit ist, hat im nächsten Monat einen Arbeitstag mehr, wer erschöpft ist, einen weniger", () => {
    const tage = monthDays(start());
    let fit = start();
    for (let i = 0; i < ABENDE; i++) fit = play(fit, { move: "solo", what: "sport" });
    expect(monthDays(fit)).toBe(tage);
    fit = close(fit);
    expect(monthDays(fit)).toBe(tage + 1);
    const matt = start();
    matt.home = { ...homeRead(matt), used: ABENDE, form: 30 };
    expect(monthDays(close(matt))).toBe(tage - 1);
  });

  it("eine Akte am Abend ersetzt das CFO-Gespräch, ohne Arbeitstag", () => {
    const s = start();
    const item = { id: "i-test", startupId: s.startups[0]!.id, templateId: "x", month: s.month, status: "open", asked: [], pretalks: [], cfo: false } as never;
    s.items.push(item);
    const tage = s.daysUsed;
    const t = play(s, { move: "akte", itemId: "i-test" });
    expect(t.items.find((i) => i.id === "i-test")!.cfo).toBe(true);
    expect(t.daysUsed).toBe(tage);
    expect(() => play(t, { move: "akte", itemId: "i-test" })).toThrow(/schon/);
  });

  it("ein Anruf wärmt den Draht, einmal im Monat je Kontakt", () => {
    const s = start();
    const id = gaeste(s)[0]!;
    const t = play(s, { move: "anruf", contactId: id });
    expect(contactRead(t, id).warmth).toBe(contactRead(s, id).warmth + 5);
    expect(() => play(t, { move: "anruf", contactId: id })).toThrow(/Schon/);
  });
});

describe("Abendessen mit Gästen", () => {
  it("kostet zwei Abende, mit Köchin einen, und niemand kommt drei Monate hintereinander", () => {
    const s = start();
    const g = gaeste(s).slice(0, 2);
    const d = play(s, { move: "dinner", guests: g, menu: "fein" });
    expect(abendeFrei(d)).toBe(2);
    expect(s.cash - d.cash).toBe(1_800);
    expect(() => play(d, { move: "dinner", guests: g, menu: "fein" })).toThrow(/Tisch/);
    const koch = play(play(s, { move: "staff", id: "koch" }), { move: "dinner", guests: g, menu: "fein" });
    expect(abendeFrei(koch)).toBe(3);
    expect(koch.cash).toBe(s.cash);
    const fertig = spiele(d, () => 0);
    expect(homeRead(fertig).last?.guests).toHaveLength(2);
    expect(gastSperre(fertig, g[0]!)).toMatch(/gerade erst/);
    expect(() => play(fertig, { move: "dinner", guests: [g[0]], menu: "einfach" })).toThrow(/gerade erst/);
  });

  it("wer seine Gäste kennt, hat den besseren Abend", () => {
    let gut = 0;
    let schlecht = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = start(seed);
      const g = gaeste(s).slice(0, 2);
      const d = play(s, { move: "dinner", guests: g, menu: "fein" });
      const themen = d.home!.dinner!.topics;
      const traits = g.map((x) => personOf(d, contactRead(d, x)).trait);
      const trifft = themen.findIndex((t) => traits.includes(t));
      const daneben = themen.findIndex((t) => !traits.includes(t));
      const summe = (x: GameState) => homeRead(x).last!.guests.reduce((n, y) => n + y.mood, 0);
      gut += summe(spiele(d, (f) => (f.includes("sprichst") ? trifft : 0)));
      schlecht += summe(spiele(d, (f) => (f.includes("sprichst") ? daneben : 2 % dinnerFrage(d)!.wahl.length)));
    }
    expect(gut).toBeGreaterThan(schlecht * 1.1);
  });

  it("zwei zufriedene Gäste kennen sich danach", () => {
    const s = start();
    const g = gaeste(s).filter((x, _, alle) => x === alle[0] || !kennenSich(s, x, alle[0]!)).slice(0, 2);
    const d = play(s, { move: "dinner", guests: g, menu: "sterne" });
    d.home!.dinner!.moods = [95, 95];
    expect(kennenSich(spiele(d, () => 0), g[0]!, g[1]!)).toBe(true);
  });

  it("sitzen am Monatsende noch Gäste am Tisch, geht der Abend von selbst zu Ende", () => {
    const s = start();
    const t = close(play(s, { move: "dinner", guests: gaeste(s).slice(0, 1), menu: "einfach" }));
    expect(t.home?.dinner).toBeUndefined();
    expect(t.home?.dinners).toBe(1);
  });
});

describe("Weinkeller und Personal", () => {
  it("Wein reift, gewinnt an Wert und zählt zum Vermögen", () => {
    const s = start();
    const t = play(s, { move: "wein", id: "margaux" });
    expect(s.cash - t.cash).toBe(850 * 6);
    expect(netWorth(t)).toBeCloseTo(netWorth(s) - 850 * 6 * 0.12, 0);
    const w = WINES.find((x) => x.id === "margaux")!;
    expect(flaschenWert(w, 120)).toBeGreaterThan(w.preis * 1.9);
    const weg = play({ ...t, month: 120 }, { move: "weinWeg", index: 0 });
    expect(weg.cash - t.cash).toBeGreaterThan(850 * 6);
    expect(kellerWert(weg)).toBe(0);
  });

  it("der Keller im Penthouse ist irgendwann voll", () => {
    let s = start();
    for (let i = 0; i < 10; i++) s = play(s, { move: "wein", id: "riesling" });
    expect(() => play(s, { move: "wein", id: "riesling" })).toThrow(/voll/);
  });

  it("unreifer Wein hilft weniger als reifer", () => {
    const s = play(start(), { move: "wein", id: "margaux" });
    const g = gaeste(s).slice(0, 1);
    const jung = play(s, { move: "dinner", guests: g, menu: "einfach", wine: "margaux" });
    const alt = { ...s, month: 60 };
    const reif = play(alt, { move: "dinner", guests: g, menu: "einfach", wine: "margaux" });
    expect(reif.home!.dinner!.moods[0]!).toBeGreaterThan(jung.home!.dinner!.moods[0]!);
    expect(jung.home!.cellar[0]!.bottles).toBe(5);
  });

  it("Personal kostet jeden Monat und steht im Monatsbericht", () => {
    const s = play(start(), { move: "staff", id: "haushalt" });
    expect(close(s).reports[0]!.income!.lifestyle).toBe(-3_100);
    expect(homeRead(play(s, { move: "staff", id: "haushalt" })).staff).toEqual([]);
  });

  it("prüft jede Eingabe", () => {
    expect(parseAction({ type: "home", move: "dinner", guests: ["steuer"], menu: "fein", wine: "margaux" })).toMatchObject({ wine: "margaux" });
    expect(parseAction({ type: "home", move: "dinner", guests: [], menu: "fein" })).toBeNull();
    expect(parseAction({ type: "home", move: "dinner", guests: ["steuer"], menu: "toString" })).toBeNull();
    expect(parseAction({ type: "home", move: "staff", id: "butler" })).toBeNull();
    expect(parseAction({ type: "home", move: "weinWeg", index: -1 })).toBeNull();
  });
});

describe("Monitore im Arbeitszimmer", () => {
  it("jeder Arbeitsplatz hat Bildschirme, und jeder Schirm hat etwas zu zeigen", () => {
    const ids = MOEBEL.filter((m) => m.platz === "arbeit").map((m) => m.id);
    expect(Object.keys(SCHIRME)).toEqual(ids);
    expect(ids.map((id) => SCHIRME[id]!.length)).toEqual([2]);
    for (const s of Object.values(SCHIRME).flat()) expect(s.blaetter.length).toBeGreaterThan(0);
  });

  it("herangeholt passt der Bildschirm in die Breite, quer wie hochkant", () => {
    for (const s of Object.values(SCHIRME).flat())
      for (const seite of [2.1, 1.44, 0.7]) {
        const b = vorSchirm(s, seite);
        const halb = (Math.atan(Math.tan((b.fov * Math.PI) / 360) * seite) * 180) / Math.PI;
        expect(halb * 2).toBeGreaterThan(Math.max(...s.ecken.map((e) => e[0])) - Math.min(...s.ecken.map((e) => e[0])));
        expect(b.fov).toBeLessThan(76);
      }
  });

  it("zeigt nur Werte aus dem Spielstand", () => {
    const s = close(start());
    const v = monitorView(s);
    expect(v.vermoegen.kurve.at(-1)).toBe(netWorth(s));
    expect(v.vermoegen.monate).toHaveLength(v.vermoegen.kurve.length);
    expect(v.vermoegen.teile.reduce((n, t) => n + t.anteil, 0)).toBeCloseTo(100);
    expect(v.post.filter((p) => p.neu).length).toBe(Math.min(9, s.mails.filter((m) => !m.read).length));
    expect(v.markt.zeilen.length).toBeGreaterThan(6);
    for (const z of v.markt.zeilen) expect(z.kurve).toHaveLength(v.markt.monate.length);
    expect(v.immobilien).toEqual([]);
  });
});
