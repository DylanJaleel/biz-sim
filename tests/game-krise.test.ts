import { describe, expect, it } from "vitest";
import { KRISE, krisenPreis, krisenRegime, kriseMonat, kriseView, moeglich, tiefView } from "../lib/game/krise";
import { KRISEN } from "../lib/game/krise-texte";
import type { GameState, Startup } from "../lib/game/types";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";
import { act } from "./helpers/owned";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;

function spiel(fall: string, seit = 20): GameState {
  const s = mitFirma({ revenue: 2e6, cash: 5e6, topCustomer: 0.2, team: 120 }, { stage: 3, paper: 60e6 });
  firma(s).stake = 60;
  s.month = seit;
  s.krise = { naechste: 99, war: [], gross: 200, offen: { id: fall, firma: ID, seit, bis: seit, runde: 0, wege: [] } };
  return s;
}
/** Fragt die Person, die etwas weiß, und nimmt den Weg, der zu ihrer Antwort passt. */
function runde(s: GameState, wie: "gut" | "schlecht" | "sicher"): GameState {
  const o = s.krise!.offen!;
  const r = KRISEN.find((k) => k.id === o.id)!.runden[o.runde]!;
  const i = r.fragen.findIndex((f) => f.klar) as 0 | 1;
  s = act(s, { type: "krise", move: "fragen", frage: i });
  const antwort = kriseView(s, 3)!.fragen[i]!.antwort!;
  const lage = antwort === r.fragen[i]!.klar![0].replaceAll("{firma}", firma(s).name) ? "ja" : "nein";
  const will = wie === "sicher" ? "sicher" : wie === "gut" ? lage : lage === "ja" ? "nein" : "ja";
  return act(s, { type: "krise", move: "entscheiden", weg: r.wege.findIndex((w) => w.richtig === will) as 0 });
}
const ganz = (fall: string, wie: "gut" | "schlecht" | "sicher", seit = 20) => {
  let s = act(spiel(fall, seit), { type: "krise", move: "beginnen" });
  for (let i = 0; i < 3; i++) s = runde(s, wie);
  return s;
};

describe("Krisenfälle", () => {
  it("in jeder Runde weiß genau eine Person Bescheid, und es gibt drei verschiedene Wege", () => {
    for (const k of KRISEN)
      for (const r of k.runden) {
        expect(r.fragen.filter((f) => f.klar)).toHaveLength(1);
        expect(r.fragen.every((f) => f.klar || f.egal)).toBe(true);
        expect(r.wege.map((w) => w.richtig).sort()).toEqual(["ja", "nein", "sicher"]);
        for (const w of r.wege) expect(w.richtig === "sicher" || w.schlecht.length > 0).toBe(true);
      }
    expect(new Set(KRISEN.map((k) => k.id)).size).toBe(KRISEN.length);
  });

  it("jede Krise lässt sich spielen, und fragen lohnt sich", () => {
    for (const k of KRISEN) {
      const [gut, sicher, schlecht] = (["gut", "sicher", "schlecht"] as const).map((w) => ganz(k.id, w).krise!.offen!.ergebnis!);
      expect(gut!.umsatz).toBeCloseTo(0);
      expect(sicher!.umsatz).toBeLessThan(0);
      expect(schlecht!.umsatz).toBeLessThan(sicher!.umsatz);
      expect(gut!.ruf).toBeGreaterThan(0);
      expect(schlecht!.ruf).toBeLessThan(0);
    }
  });

  it("die Rechnung kommt aus der Firmenkasse und drückt sie nie unter null", () => {
    const s = spiel("rueckruf");
    firma(s).metrics.cash = 50_000;
    let x = act(s, { type: "krise", move: "beginnen" });
    for (let i = 0; i < 3; i++) x = runde(x, "sicher");
    expect(firma(x).metrics.cash).toBe(0);
  });

  it("die Lage ist nicht immer dieselbe", () => {
    const lagen = new Set([20, 21, 22, 23, 24, 25, 26, 27].map((m) => kriseView(act(act(spiel("hack", m), { type: "krise", move: "beginnen" }), { type: "krise", move: "fragen", frage: 0 }), 3)!.fragen[0]!.antwort));
    expect(lagen.size).toBe(2);
  });

  it("nur eine Frage je Runde, und nichts vor dem Beginn", () => {
    const s = spiel("hack");
    expect(() => act(s, { type: "krise", move: "fragen", frage: 0 })).toThrow();
    const x = act(act(s, { type: "krise", move: "beginnen" }), { type: "krise", move: "fragen", frage: 0 });
    expect(() => act(x, { type: "krise", move: "fragen", frage: 1 })).toThrow();
  });
});

describe("Ablauf über die Monate", () => {
  it("kommst du nicht, entscheidet die Firma allein und schlechter als du", () => {
    const s = spiel("hack");
    s.month++;
    const vorher = firma(s).metrics.revenue;
    kriseMonat(ctxFuer(s), []);
    expect(s.krise!.offen).toBeUndefined();
    expect(firma(s).metrics.revenue).toBeLessThan(vorher);
    expect(s.mails.some((m) => m.subject.includes("ohne dich"))).toBe(true);
  });

  it("drei Monate später kommt etwas nach, im Guten wie im Schlechten", () => {
    for (const wie of ["gut", "schlecht"] as const) {
      const s = act(ganz("brand", wie), { type: "krise", move: "schliessen" });
      const m = { ...firma(s).metrics };
      s.month += KRISE.spaeter;
      kriseMonat(ctxFuer(s), []);
      expect(s.krise!.spaeter).toBeUndefined();
      if (wie === "gut") expect(firma(s).metrics.revenue).toBeGreaterThan(m.revenue);
      else expect(firma(s).metrics.cash).toBeLessThan(m.cash);
    }
  });

  it("etwa alle zwei Jahre kommt eine Sitzung, und sie wiederholt sich lange nicht", () => {
    const s = spiel("hack");
    s.krise = { naechste: 20, war: [], gross: 9999 };
    const ids: string[] = [];
    for (; s.month < 200; s.month++) {
      kriseMonat(ctxFuer(s), []);
      if (s.krise!.offen && s.krise!.offen.seit === s.month) ids.push(s.krise!.offen.id);
      Object.assign(firma(s).metrics, { revenue: 2e6, cash: 5e6 });
    }
    expect(ids.length).toBeGreaterThanOrEqual(6);
    expect(ids.length).toBeLessThanOrEqual(10);
    const passend = KRISEN.filter((k) => moeglich(firma(s), k)).length;
    expect(new Set(ids.slice(0, passend)).size).toBe(Math.min(ids.length, passend));
  });

  it("die große Krise macht Firmen billig und geht nach einem halben Jahr vorbei", () => {
    const s = spiel("hack");
    s.krise = { naechste: 999, war: [], gross: 20 };
    const vorher = firma(s).metrics.revenue;
    kriseMonat(ctxFuer(s), []);
    expect(firma(s).metrics.revenue).toBeLessThan(vorher);
    expect(krisenRegime(s)).toBe("crash");
    expect(krisenPreis(s)).toBeLessThan(0.7);
    expect(tiefView(s)!.optionen).toHaveLength(3);
    expect(tiefView(s)!.guenstig.length).toBeGreaterThanOrEqual(2);
    for (const plan of ["schuetzen", "halten", "angreifen"] as const) {
      const x = act(structuredClone(s), { type: "krise", move: "plan", plan });
      expect(tiefView(x)!.plan).toBeTruthy();
      expect(() => act(x, { type: "krise", move: "plan", plan })).toThrow();
    }
    s.month += KRISE.gross.dauer - 1;
    expect(krisenRegime(s)).toBe("weak");
    s.month++;
    kriseMonat(ctxFuer(s), []);
    expect(krisenRegime(s)).toBeNull();
    expect(krisenPreis(s)).toBe(1);
    expect(s.krise!.gross - s.month).toBeGreaterThanOrEqual(90);
  });

  it("nur gültige Züge kommen durch", () => {
    expect(validAction({ type: "krise", move: "entscheiden", weg: 2 })).toBe(true);
    expect(validAction({ type: "krise", move: "entscheiden", weg: 3 })).toBe(false);
    expect(validAction({ type: "krise", move: "plan", plan: "weglaufen" })).toBe(false);
  });
});
