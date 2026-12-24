import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { bekanntRead, istSaison, nachbarAbend, nachbarSperre, VERTRAUT } from "../lib/game/nachbarn";
import { NACHBARN, SAISON } from "../lib/game/nachbarn-texte";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { HAEUSER, type HausId } from "../lib/game/wohnen";
import { abendView } from "../lib/home-view";

const act = (s: GameState, a: object) => applyAction(s, a as GameAction).state;
const abend = (s: GameState, id: string, choice: number) => act(s, { type: "home", move: "nachbar", id, choice });
const weiter = (s: GameState) => act(s, { type: "closeMonth" });

function wohnt(haus: HausId, seed = 5): GameState {
  const s = newGame(seed);
  Object.assign(s, { cash: 3_000_000, reputation: 60 });
  s.lifestyle = { lux: [], ...s.lifestyle, wohnen: { owned: [{ id: haus, bought: s.month, paid: 1 }], lives: haus, moebel: [], steht: {} } };
  return s;
}

/** Spielt beide Abende, sobald es geht. */
function beide(s: GameState, id: string, a: number, b: number): GameState {
  let x = abend(s, id, a);
  for (let i = 0; i < 6 && nachbarSperre(x, id); i++) x = weiter(x);
  return abend(x, id, b);
}

describe("Nachbarn", () => {
  it("jedes Haus hat zwei Leute und eine Saison, Preise stehen vorher da", () => {
    for (const h of HAEUSER) {
      expect(NACHBARN.filter((n) => n.haus === h.id)).toHaveLength(2);
      expect(SAISON[h.id].monate.length).toBeGreaterThan(2);
    }
    for (const n of NACHBARN)
      for (const x of n.abende) {
        expect(new Set(x.wahl.map((w) => w.label)).size).toBe(3);
        for (const w of x.wahl) {
          if ((w.geld ?? 0) < 0) expect(w.text, `${n.id}: ${w.label}`).toContain(`${(-w.geld!).toLocaleString("de-DE")} €`);
          if (w.form) expect(w.text, `${n.id}: ${w.label}`).toContain(`${-w.form} Form`);
        }
      }
  });

  it("nur wer dort wohnt, trifft sie, und nur einmal im Monat", () => {
    const s = wohnt("modern");
    expect(nachbarSperre(s, "bellandi")).toMatch(/wohnen/);
    expect(() => abend(s, "bellandi", 0)).toThrow();
    const t = abend(s, "ibarra", 1);
    expect(t.cash).toBe(s.cash - 400);
    expect(t.home!.used).toBe(1);
    expect(nachbarSperre(t, "ibarra")).not.toBeNull();
    expect(t.daysUsed).toBe(s.daysUsed);
  });

  it("am zweiten Abend wissen sie noch, was du am ersten getan hast", () => {
    for (const n of NACHBARN)
      for (const i of [0, 1, 2]) {
        const s = abend(wohnt(n.haus), n.id, i);
        expect(nachbarAbend(s, n.id)!.einstieg).toBe(n.abende[1].auftakt![i]);
      }
  });

  it("Folgen kommen Monate später per Post", () => {
    let s = abend(wohnt("modern"), "lindqvist", 1);
    const naehe = bekanntRead(s, "lindqvist")!.naehe;
    for (let i = 0; i < 3; i++) s = weiter(s);
    expect(bekanntRead(s, "lindqvist")!.naehe).toBe(naehe + 12);
    expect(bekanntRead(s, "lindqvist")!.folgen).toHaveLength(0);
    expect(s.mails.some((m) => m.from.includes("Lindqvist"))).toBe(true);
  });

  it("wer dir vertraut, tut einmal im Jahr etwas für dich, aber nur in der Saison", () => {
    for (const n of NACHBARN) {
      const beste = n.abende.map((x) => x.wahl.map((w, i) => ({ i, n: w.naehe })).sort((a, b) => b.n - a.n)[0]!.i);
      let s = beide(wohnt(n.haus), n.id, beste[0]!, beste[1]!);
      expect(bekanntRead(s, n.id)!.naehe, n.id).toBeGreaterThanOrEqual(VERTRAUT);
      const gaben: number[] = [];
      for (let i = 0; i < 26; i++) {
        s.cash = Math.max(s.cash, 2_000_000);
        const vorher = bekanntRead(s, n.id)!.gabe;
        s = weiter(s);
        const jetzt = bekanntRead(s, n.id)!.gabe;
        if (jetzt !== undefined && jetzt !== vorher) gaben.push(jetzt);
      }
      expect(gaben.length, n.id).toBeGreaterThanOrEqual(2);
      expect(gaben.every((m) => istSaison(n.haus, m)), n.id).toBe(true);
      expect(gaben[1]! - gaben[0]!, n.id).toBeGreaterThanOrEqual(12);
      expect(Number.isFinite(netWorth(s))).toBe(true);
    }
  }, 60_000);

  it("wer sie verärgert, bekommt nichts", () => {
    let s = beide(wohnt("toskana"), "bellandi", 2, 2);
    expect(bekanntRead(s, "bellandi")!.naehe).toBeLessThan(VERTRAUT);
    for (let i = 0; i < 14; i++) s = weiter(s);
    expect(bekanntRead(s, "bellandi")!.gabe).toBeUndefined();
  });

  it("die Ansicht zeigt sie nur im eigenen Haus, die Prüfung lässt nur drei Wege zu", () => {
    expect(abendView(newGame(5)).nachbarn).toBeUndefined();
    const v = abendView(wohnt("land")).nachbarn!;
    expect(v.leute.map((l) => l.id)).toEqual(["wittgen", "terbrueck"]);
    expect(v.leute[0]!.abend!.wahl).toHaveLength(3);
    expect(parseAction({ type: "home", move: "nachbar", id: "wittgen", choice: 2 })).not.toBeNull();
    expect(parseAction({ type: "home", move: "nachbar", id: "wittgen", choice: 3 })).toBeNull();
  });
});
