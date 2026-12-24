import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { contactRead } from "../lib/game/network";
import { anliegenWahl, OFFEN, ROUTEN, TOERN, toernKosten, toernSperre, vertraegtSichNicht, type ToernAction } from "../lib/game/toern";
import type { GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (s: GameState, a: object) => applyAction(s, a as never).state;
const zug = (s: GameState, a: Omit<ToernAction, "type"> | object) => act(s, { type: "toern", ...a });

function kapitaen(seed: number, yacht: "motor" | "super" = "super", monat = 6): GameState {
  const s = newGame(seed);
  Object.assign(s, { cash: 5_000_000, reputation: 75, month: monat });
  s.lifestyle = { lux: [], ...s.lifestyle, yacht: { id: yacht, bought: 1 } };
  for (const c of s.contacts) Object.assign(c, { met: true, warmth: 50 });
  return s;
}
const leute = (s: GameState, n: number, ab = 0) => s.contacts.slice(ab, ab + n).map((c) => c.id);
const los = (s: GameState, n = 5, ab = 0) => zug(s, { move: "los", route: "mallorca", gaeste: leute(s, n, ab) });
const fahrt = (s: GameState) => s.toern!.fahrt!;

/** Spielt klug: Anliegen finden, das passende Paar verbinden, Streit schlichten. */
function klug(start: GameState): GameState {
  let s = start;
  for (let i = 0; i < 40 && s.toern?.fahrt; i++) {
    const t = fahrt(s);
    if (t.presse === "da") s = zug(s, { move: "presse", wahl: 1 });
    else {
      const offen = t.gaeste.find((g) => g.offen && !g.fertig && anliegenWahl(s, g).length > 0);
      const gibt = t.gaeste.find((g) => g.art === "gibt" && g.offen && !g.fertig);
      const sucht = t.gaeste.find((g) => g.art === "sucht" && g.offen && !g.fertig);
      if (offen) s = zug(s, { move: "anliegen", id: offen.id, wahl: 1 });
      else if (t.moment >= TOERN.momente) s = zug(s, { move: "ende" });
      else if (t.streit) s = zug(s, { move: "schlichten", wahl: 0 });
      else if (gibt && sucht) s = zug(s, { move: "zusammen", a: gibt.id, b: sucht.id });
      else {
        const g = t.gaeste.filter((x) => !x.offen).sort((a, b) => b.laune - a.laune)[0];
        s = g ? zug(s, { move: "reden", id: g.id }) : t.gemeinsam.includes("tauchen") ? zug(s, { move: "ende" }) : zug(s, { move: "alle", was: "tauchen" });
      }
    }
  }
  return s;
}

describe("Wochenende an Bord", () => {
  it("braucht Yacht, Saison, passende Gäste und zwei Tage", () => {
    expect(toernSperre(newGame(3))).toMatch(/Yacht/);
    expect(toernSperre(kapitaen(3, "super", 12))).toMatch(/Winterlager/);
    const s = kapitaen(3, "motor");
    expect(() => los(s, 4)).toThrow(/drei Gäste/);
    expect(() => los(s, 2)).toThrow();
    const t = los(s, 3);
    expect(t.daysUsed).toBe(s.daysUsed + 2);
    expect(t.cash).toBe(s.cash - toernKosten(s, ROUTEN[0]!));
    expect(toernSperre(t)).toMatch(/See/);
  });

  it("immer ist ein Paar an Bord, das zusammenpasst, und niemand hat zweimal dasselbe Anliegen", () => {
    for (let seed = 1; seed <= 12; seed++)
      for (const n of [3, 4, 5]) {
        const arten = fahrt(los(kapitaen(seed), n, seed % 4)).gaeste.map((g) => g.art);
        expect(arten).toContain("gibt");
        expect(arten).toContain("sucht");
        expect(new Set(arten).size).toBe(n);
      }
  });

  it("erst wer bei Laune ist, verrät sein Anliegen", () => {
    const s = los(kapitaen(5));
    const kalt = structuredClone(s);
    fahrt(kalt).gaeste[0]!.laune = OFFEN - 1;
    const id = fahrt(kalt).gaeste[0]!.id;
    const a = zug(kalt, { move: "reden", id });
    expect(fahrt(a).gaeste[0]!.offen).toBe(false);
    expect(fahrt(a).gaeste[0]!.laune).toBeGreaterThan(OFFEN);
    expect(fahrt(zug(a, { move: "reden", id })).gaeste[0]!.offen).toBe(true);
  });

  it("vermitteln bringt nur etwas, wenn du beide Anliegen kennst", () => {
    const s = los(kapitaen(5));
    const [a, b] = ["gibt", "sucht"].map((x) => fahrt(s).gaeste.find((g) => g.art === x)!.id);
    const blind = zug(s, { move: "zusammen", a, b });
    expect(blind.cash).toBe(s.cash);
    const w = structuredClone(s);
    for (const g of fahrt(w).gaeste) g.offen = true;
    const klar = zug(w, { move: "zusammen", a, b });
    expect(klar.cash).toBeGreaterThan(w.cash + 50_000);
    expect(contactRead(klar, a!).warmth).toBe(contactRead(w, a!).warmth);
    expect(() => zug(klar, { move: "zusammen", a, b: a })).toThrow();
  });

  it("wer sich nicht verträgt, streitet am zweiten Tag, und Schweigen kostet alle Laune", () => {
    const s = kapitaen(5);
    const paar = s.contacts.flatMap((x, i) => s.contacts.slice(i + 1).map((y) => [x.id, y.id])).find(([x, y]) => vertraegtSichNicht(s, x!, y!))!;
    const dritte = s.contacts.find((c) => !paar.includes(c.id) && !paar.some((p) => vertraegtSichNicht(s, p, c.id)))!.id;
    let t = zug(s, { move: "los", route: "mallorca", gaeste: [...paar, dritte] });
    t = zug(zug(t, { move: "alle", was: "tauchen" }), { move: "alle", was: "dinner" });
    expect(fahrt(t).streit).toBeDefined();
    const vorher = fahrt(t).gaeste.reduce((n, g) => n + g.laune, 0);
    const still = zug(t, { move: "alle", was: "landgang" });
    expect(fahrt(still).gaeste.reduce((n, g) => n + g.laune, 0)).toBeLessThan(vorher + 3 * 14);
    expect(fahrt(zug(t, { move: "schlichten", wahl: 0 })).streit).toBeUndefined();
  });

  it("nach sechs Momenten ist Schluss, im Hafen zeigt sich, was es gebracht hat", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = klug(los(kapitaen(seed), 5, seed % 5));
      expect(s.toern!.fahrt).toBeUndefined();
      expect(s.toern!.bericht!.gaeste).toHaveLength(5);
      expect(s.toern!.bericht!.zeilen.length).toBeGreaterThan(5);
      expect(Number.isFinite(netWorth(s))).toBe(true);
      expect(toernSperre(s)).toMatch(/3 Monaten/);
    }
  });

  it("wer den Monat mit Gästen an Bord beendet, legt an, und in drei Monaten geht es wieder", () => {
    let s = act(los(kapitaen(5)), { type: "closeMonth" });
    expect(s.toern!.fahrt).toBeUndefined();
    s = act(act(s, { type: "closeMonth" }), { type: "closeMonth" });
    expect(toernSperre(s)).toBeNull();
  });

  it("die Prüfung lässt nur erlaubte Züge durch", () => {
    const p = (a: object) => parseAction({ type: "toern", ...a });
    expect(p({ move: "los", route: "monaco", gaeste: ["bank", "wp", "anwalt"] })).not.toBeNull();
    for (const a of [{ move: "los", route: "mars", gaeste: ["bank"] }, { move: "los", route: "monaco", gaeste: "bank" }, { move: "anliegen", id: "bank", wahl: 3 }, { move: "alle", was: "golf" }, { move: "x" }]) expect(p(a)).toBeNull();
  });
});
