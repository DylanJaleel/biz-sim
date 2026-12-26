import { describe, expect, it } from "vitest";
import { applyAction } from "@/lib/game/engine";
import { drehbuch, einsaetze, ergebnis, istBerichtszeit, kursAn, NACHT, nachtFirmen, nachtSperre, naechsteBerichtszeit, type NachtAction, type Position } from "@/lib/game/nachtboerse";
import { NACHT_FIRMEN } from "@/lib/game/nachtboerse-texte";
import { depotErgebnis } from "@/lib/game/depotbank";
import { listedPrice } from "@/lib/game/market";
import type { GameState } from "@/lib/game/types";
import { parseAction } from "@/lib/game/validate";
import { nachtView } from "@/lib/nacht-view";
import { ownedGame } from "./helpers/owned";

const T = NACHT.takte - 1;

function spiel(seed = 4, geld = 200_000_000): GameState {
  const s = ownedGame(6, seed, 9_000_000).state;
  while (!istBerichtszeit(s.month)) s.month += 1;
  s.cash = geld;
  return s;
}
const tu = (s: GameState, a: Omit<NachtAction, "type"> & Record<string, unknown>) => applyAction(s, { type: "nacht", ...a } as NachtAction).state;

describe("Nachtbörse", () => {
  it("runs eight months a year with three firms, others in the second month", () => {
    const s = spiel();
    const monate = Array.from({ length: 12 }, (_, i) => i + 1).filter(istBerichtszeit);
    expect(monate).toHaveLength(8);
    expect(istBerichtszeit(naechsteBerichtszeit(s.month))).toBe(true);
    const a = nachtFirmen(s).map((f) => f.id);
    expect(new Set(a).size).toBe(3);
  });

  it("pays private profit after tax and moves Europe the next morning", () => {
    for (const richtung of [1, -1] as const) {
      let s = spiel();
      const f = nachtFirmen(s)[0]!;
      const vor = Object.fromEntries(f.europa.map((id) => [id, listedPrice(s.market, id)]));
      s = tu(s, { move: "start", firma: f.id });
      const geld = s.cash;
      s = tu(s, { move: "rein", takt: T, richtung, einsatz: 2, hebel: 4, owner: "p" });
      expect(s.cash).toBe(geld);
      for (let i = 0; i < 3; i++) s = tu(s, { move: "weiter" });
      s = tu(s, { move: "ende" });
      const n = s.nachtboerse!.nacht!;
      expect(n.schritt).toBe(4);
      const g = n.handel[0]!.gewinn;
      expect(g).toBeGreaterThanOrEqual(-n.handel[0]!.einsatz);
      if (g > 0) {
        expect(s.cash - geld).toBeLessThan(g);
        expect(s.cash - geld).toBeGreaterThan(g * 0.7);
      } else expect(s.cash - geld).toBe(g);
      const ende = kursAn(drehbuch(s.seed, n.month, f), 3, T);
      for (const id of f.europa) expect(Math.sign(listedPrice(s.market, id) - vor[id]!)).toBe(Math.sign(ende - 1));
      expect(() => tu(s, { move: "start", firma: f.id })).toThrow();
    }
  });

  it("costs one evening, nothing if you skip it, and never more than the stake", () => {
    const s = spiel();
    const f = nachtFirmen(s)[1]!;
    expect(tu(s, { move: "start", firma: f.id }).home!.used).toBe(1);
    for (let seed = 1; seed < 300; seed++) {
      const d = drehbuch(seed, 5, NACHT_FIRMEN[seed % NACHT_FIRMEN.length]!);
      const p: Position = { owner: "p", einsatz: 1e6, hebel: 10, richtung: seed % 2 ? 1 : -1, ab: [0, T] };
      expect(ergebnis(d, p, [3, T]).gewinn).toBeGreaterThanOrEqual(-1e6);
    }
  });

  it("asks for collateral", () => {
    const s = spiel(4, 0);
    const f = nachtFirmen(s)[0]!;
    const a = tu(s, { move: "start", firma: f.id });
    expect(() => tu(a, { move: "rein", takt: T, richtung: 1, einsatz: 2, hebel: 10, owner: "p" })).toThrow(/Sicherheit/);
  });

  it("books a holding's result there and lends what a loss leaves uncovered", () => {
    const s = spiel(4, 5_000_000);
    s.holdings = [{ id: "h1", name: "Testholding", cash: 8_000_000, profit: 0, paidIn: 8_000_000 } as never];
    depotErgebnis(s, "h1", 1_000_000);
    expect(s.holdings![0]!.cash).toBe(9_000_000);
    expect(s.holdings![0]!.profit).toBeGreaterThan(650_000);
    expect(s.holdings![0]!.profit).toBeLessThan(1_000_000);
    expect(s.cash).toBe(5_000_000);
    depotErgebnis(s, "p", -7_000_000);
    expect(s.cash).toBe(0);
    expect(s.market.kredit!.p!.balance).toBe(2_000_000);
  });

  it("settles an open position when the month ends", () => {
    let s = spiel();
    s = tu(s, { move: "start", firma: nachtFirmen(s)[0]!.id });
    s = tu(s, { move: "rein", takt: T, richtung: 1, einsatz: 0, hebel: 1, owner: "p" });
    const nach = applyAction(s, { type: "closeMonth" }).state;
    expect(nach.nachtboerse!.nacht!.schritt).toBe(4);
    expect(nach.nachtboerse!.naechte).toBe(1);
    expect(nachtView(nach).nacht).toBeUndefined();
  });

  it("scales the stakes with wealth", () => {
    expect(einsaetze(3e9)[2]).toBeGreaterThan(80e6);
    expect(einsaetze(3e9)[2]).toBeLessThan(100e6);
    expect(einsaetze(20e6)[0]).toBeGreaterThan(50e3);
    const arm = spiel(4, 0);
    expect(nachtSperre(arm, 1e6)).toMatch(/Vermögen/);
  });

  it("rewards reading the hints without being a money machine", () => {
    let blind = 0;
    let klug = 0;
    let n = 0;
    for (let seed = 1; seed <= 1500; seed++) {
      const d = drehbuch(seed * 7919, 4, NACHT_FIRMEN[seed % NACHT_FIRMEN.length]!);
      const p = (richtung: 1 | -1): Position => ({ owner: "p", einsatz: 1e6, hebel: 4, richtung, ab: [0, T] });
      blind += ergebnis(d, p(1), [3, T]).gewinn;
      klug += ergebnis(d, p(d.hinweise.reduce((a, h) => a + h.ton, 0) > 0 ? 1 : -1), [3, T]).gewinn;
      n += 1e6;
    }
    expect(blind / n).toBeLessThan(0.01);
    expect(klug / n).toBeGreaterThan(0.01);
    expect(klug / n).toBeLessThan(0.12);
  });

  it("keeps later chapters out of the page and rejects broken input", () => {
    let s = spiel();
    s = tu(s, { move: "start", firma: nachtFirmen(s)[0]!.id });
    const v = nachtView(s).nacht!;
    expect(v.vorher).toHaveLength(0);
    expect(v.jetzt).toHaveLength(NACHT.takte);
    expect(v.meldungen).toHaveLength(0);
    expect(parseAction({ type: "nacht", move: "rein", takt: 3, richtung: 2, einsatz: 1, hebel: 4, owner: "p" })).toBeNull();
    expect(parseAction({ type: "nacht", move: "raus", takt: -1 })).toBeNull();
    expect(parseAction({ type: "nacht", move: "rein", takt: 3, richtung: -1, einsatz: 1, hebel: 10, owner: "p" })).toBeTruthy();
  });
});
