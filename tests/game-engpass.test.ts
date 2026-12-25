import { describe, expect, it } from "vitest";
import { applyAction } from "../lib/game/engine";
import { ENGPASS, engpassMonat, engpassView, guete, gueltig, type EngpassStand } from "../lib/game/engpass";
import { ENGPAESSE } from "../lib/game/engpass-texte";
import { MODELLE, modellId, modellPlus, REIFE } from "../lib/game/modell";
import { hyperMonat, imHype } from "../lib/game/hyper";
import { stepMonth } from "../lib/game/sim";
import type { GameState, Startup } from "../lib/game/types";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";

const firma = (s: GameState): Startup => s.startups.find((x) => x.id === "pendelwerk")!;
const mit = (e: EngpassStand): GameState => {
  const s = mitFirma({ revenue: 500_000, growth: 0.08, cash: 20_000_000 }, { stage: 2, paper: 60_000_000 }, { trend: "", since: 5 });
  firma(s).engpass = e;
  return s;
};
const antworten = (id: string): number[][] => {
  const d = ENGPAESSE.find((x) => x.id === id)!;
  if (d.art === "verteilen") return Array.from({ length: 11 }, (_, a) => Array.from({ length: 11 - a }, (_, b) => [a, b, 10 - a - b])).flat();
  return Array.from({ length: d.art === "zahl" ? d.zeilen.length : d.art === "preis" ? 5 : 3 }, (_, i) => [i]);
};

describe("Engpässe", () => {
  it("jede Aufgabe hat eine gute und eine schlechte Antwort, und die Anzeige verrät keine Lösung", () => {
    expect(new Set(ENGPAESSE.map((e) => e.id)).size).toBe(ENGPAESSE.length);
    for (const d of ENGPAESSE) {
      const s = mit({ id: d.id, seit: 20, bis: 21 });
      const g = antworten(d.id).map((a) => guete(s, firma(s), firma(s).engpass!, a));
      expect(Math.max(...g), d.id).toBeGreaterThanOrEqual(0.99);
      expect(Math.min(...g), d.id).toBeLessThan(0.4);
      const v = engpassView(s, firma(s))!;
      expect(JSON.stringify(v)).not.toMatch(/\{firma\}|"falsch":|"warum":/);
    }
  });

  it("die richtige Antwort liegt nicht immer an derselben Stelle", () => {
    const plaetze = new Set(
      Array.from({ length: 12 }, (_, seit) => {
        const s = mit({ id: "technikchef", seit, bis: 21 });
        return [0, 1, 2].find((i) => guete(s, firma(s), firma(s).engpass!, [i]) === 1);
      }),
    );
    expect(plaetze.size).toBe(3);
  });

  it("gut gelöst wächst die Firma, schlecht gelöst verliert sie Umsatz und Tempo", () => {
    for (const d of ENGPAESSE) {
      const s = mit({ id: d.id, seit: 20, bis: 21 });
      firma(s).push = [{ id: "hyper", month: 5, left: 40, growth: 0.1 }];
      const l = antworten(d.id).map((a) => ({ a, g: guete(s, firma(s), firma(s).engpass!, a) })).sort((x, y) => y.g - x.g);
      const gut = firma(applyAction(s, { type: "engpass", startupId: "pendelwerk", antwort: l[0]!.a }).state);
      const schlecht = firma(applyAction(s, { type: "engpass", startupId: "pendelwerk", antwort: l.at(-1)!.a }).state);
      expect(gut.metrics.revenue).toBeGreaterThan(500_000);
      expect(schlecht.metrics.revenue).toBeLessThan(500_000);
      expect(gut.push![0]!.growth).toBeGreaterThan(schlecht.push![0]!.growth);
      expect(gut.engpass).toBeUndefined();
    }
  });

  it("verlangt genau zehn Leute und nimmt nur, was es gibt", () => {
    const d = ENGPAESSE[0]!;
    expect(gueltig(d, [5, 3, 2])).toBe(true);
    expect(gueltig(d, [5, 3, 1])).toBe(false);
    expect(validAction({ type: "engpass", startupId: "x", antwort: [11] })).toBe(false);
    expect(() => applyAction(mitFirma({}, { stage: 1, paper: 1 }), { type: "engpass", startupId: "pendelwerk", antwort: [1] })).toThrow(/nichts zu lösen/);
  });

  it("wechselt die Art der Aufgabe, und ohne Antwort geht es ohne dich weiter", () => {
    const s = mitFirma({ revenue: 500_000, growth: 0.08, cash: 90_000_000 }, { stage: 2, paper: 60_000_000 }, { trend: "", since: 5 });
    const arten: string[] = [];
    for (let i = 0; i < 80; i++) {
      s.month += 1;
      const vorher = firma(s).engpass?.id;
      engpassMonat(ctxFuer(s), []);
      const e = firma(s).engpass;
      if (e && e.id !== vorher) arten.push(ENGPAESSE.find((x) => x.id === e.id)!.art);
      Object.assign(firma(s).metrics, { growth: 0.08, revenue: 500_000 });
    }
    expect(arten.length).toBeGreaterThan(8);
    for (let i = 1; i < arten.length; i++) expect(arten[i]).not.toBe(arten[i - 1]);
    expect(new Set(arten).size).toBe(5);
    expect(s.engpaesse!.length).toBeLessThanOrEqual(ENGPASS.merkt);
  });
});

describe("Geschäftsmodelle", () => {
  it("KI wächst schneller als Abo, Betriebe haben keinen Höhenflug, neue Technik braucht Zeit", () => {
    expect(MODELLE.ki.schub).toBeGreaterThan(MODELLE.abo.schub * 2);
    expect(MODELLE.betrieb.funke).toBe(0);
    const s = { ...firma(mitFirma({}, { stage: 0, paper: 1 })), sector: "Energie" };
    expect(modellId(s)).toBe("technik");
    expect(modellPlus({ ...s, history: [] })).toBeLessThan(0);
    expect(modellPlus({ ...s, history: Array.from({ length: REIFE }, () => s.history[0]!) })).toBeGreaterThan(0);
    expect(modellId({ ...s, metrics: { ...s.metrics, valuedOn: "ebitda" } })).toBe("betrieb");
  });

  it("eine KI-Firma im Höhenflug vervielfacht sich in einem Jahr, und mehr als zwei Firmen dürfen gleichzeitig", () => {
    let s = firma(mitFirma({ revenue: 200_000, growth: 0.05, cash: 1e9 }, { stage: 2, paper: 60_000_000 }, { trend: "", since: 5 }));
    s = { ...s, sector: "Software für Firmen", raum: 30, push: [{ id: "hyper", month: 1, left: 60, growth: MODELLE.ki.schub }] };
    for (let i = 0; i < 12; i++) s = stepMonth(s, () => 0.5).startup;
    expect(s.metrics.revenue).toBeGreaterThan(200_000 * 4);

    const spiel = mitFirma({ revenue: 200_000, growth: 0.06, cash: 1e8 }, { stage: 2, paper: 60_000_000 });
    const muster = firma(spiel);
    muster.metrics.axes.product = 90;
    spiel.startups = Array.from({ length: 12 }, (_, i) => ({ ...structuredClone(muster), id: `f${i}`, name: `Firma ${i}`, sector: "Finanzen" }));
    for (let i = 0; i < 90; i++) {
      spiel.month += 1;
      hyperMonat(ctxFuer(spiel), []);
      if (spiel.startups.filter(imHype).length > 2) return;
    }
    throw new Error("nie mehr als zwei");
  });
});
