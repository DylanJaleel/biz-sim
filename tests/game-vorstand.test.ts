import { describe, expect, it } from "vitest";
import { ctxOf, newGame, planAgenda } from "../lib/game/engine";
import { arbeitView, arbeitVon, auftragZiel, playVorstandZug, prognose, VORHABEN } from "../lib/game/vorstand-arbeit";
import { vorstandMonat } from "../lib/game/vorstand";
import { cockpitRow } from "../lib/game/cockpit";
import { act } from "./helpers/owned";
import type { GameState, Startup } from "../lib/game/types";

// Der Vorstand nimmt Arbeit ab, hat ein Ziel und braucht dich für das Große.

function gross(seed = 4): { s: GameState; id: string } {
  const s: GameState = { ...newGame(seed), month: 30 };
  const x = s.startups[0]!;
  Object.assign(x, { status: "active", stake: 80, capTable: [], joined: 1, flags: [], push: [], sector: "Software", raum: 40 });
  x.metrics = { ...x.metrics, revenue: 3_000_000, growth: 0.015, grossMargin: 0.6, opex: 1_300_000, cash: 20_000_000, team: 180, topCustomer: 0.25 };
  s.startups = [x];
  s.items = [];
  return { s: act(s, { type: "vorstand", startupId: x.id, art: "ertrag" }), id: x.id };
}
const firma = (s: GameState, id: string): Startup => s.startups.find((x) => x.id === id)!;
const monate = (s: GameState, n: number) => {
  for (let i = 0; i < n; i++) {
    s.month += 1;
    vorstandMonat(ctxOf(s), []);
  }
};

describe("Vorstand", () => {
  it("nimmt dir die Vorlagen ab", () => {
    const { s, id } = gross();
    for (let i = 0; i < 12; i++) {
      s.month += 1;
      planAgenda(s);
    }
    expect(s.items.filter((i) => i.startupId === id)).toHaveLength(0);
  });

  it("legt nach zwei Monaten etwas Großes vor, mit Anlass aus den Zahlen, und jede Antwort hat Folgen", () => {
    const { s, id } = gross();
    monate(s, 2);
    const v = arbeitView(s, firma(s, id)).vorhaben!;
    expect(v.grund).toMatch(/\d/);
    expect(cockpitRow(s, firma(s, id)).step?.label).toBe("Vorhaben entscheiden");
    const kasse = firma(s, id).metrics.cash;
    const kosten = arbeitVon(s, firma(s, id)).vorhaben!.kosten;
    const ja = act(s, { type: "vorstandZug", startupId: id, move: "vorhaben", wahl: "ja" });
    const nein = act(s, { type: "vorstandZug", startupId: id, move: "vorhaben", wahl: "nein" });
    expect(firma(ja, id).metrics.cash).toBeCloseTo(kasse - kosten, 0);
    expect(arbeitVon(ja, firma(ja, id)).vertrauen).toBeGreaterThan(arbeitVon(nein, firma(nein, id)).vertrauen);
    const mails = ja.mails.length;
    monate(ja, 6);
    expect(ja.mails.slice(0, ja.mails.length - mails).some((m) => m.subject.includes("Ergebnis"))).toBe(true);
    expect(arbeitVon(ja, firma(ja, id)).laeuft).toHaveLength(0);
  });

  it("misst das Jahresziel am echten Umsatz und zahlt den Bonus nur bei Erfolg", () => {
    for (const [faktor, ok] of [[1.6, true], [1.0, false]] as const) {
      const { s, id } = gross();
      const x = act(s, { type: "vorstandZug", startupId: id, move: "auftrag", stufe: "anspruchsvoll" });
      // Die Ziele liegen um die echte Prognose herum, nicht um das heutige Wachstum.
      expect(prognose(firma(s, id))).toBeGreaterThan(auftragZiel(firma(s, id), "ruhig"));
      expect(prognose(firma(s, id))).toBeLessThan(auftragZiel(firma(s, id), "anspruchsvoll"));
      expect(auftragZiel(firma(s, id), "hart")).toBeGreaterThan(auftragZiel(firma(s, id), "ruhig"));
      monate(x, 11);
      firma(x, id).metrics.revenue = 3_000_000 * faktor;
      monate(x, 1);
      const a = arbeitVon(x, firma(x, id));
      expect(a.auftrag).toBeUndefined();
      expect(a.jahre[0]!.ok).toBe(ok);
    }
  });

  it("wer immer Nein hört, geht, und die Vorlagen kommen zurück", () => {
    const { s, id } = gross();
    let weg = -1;
    for (let i = 0; i < 48 && weg < 0; i++) {
      monate(s, 1);
      const x = firma(s, id);
      if (!x.vorstand) weg = i;
      else if (x.vorstand.arbeit?.vorhaben) playVorstandZug(ctxOf(s), x, { type: "vorstandZug", startupId: id, move: "vorhaben", wahl: "nein" });
    }
    expect(weg).toBeGreaterThan(12);
    expect(firma(s, id).push?.some((p) => p.id === "auftrag")).toBeFalsy();
  });

  it("über viele Partien wechseln die Vorhaben und lohnen sich im Schnitt, aber nicht immer", () => {
    const arten = new Set<string>();
    let gut = 0;
    let alle = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const { s, id } = gross(seed);
      for (let i = 0; i < 30; i++) {
        monate(s, 1);
        const v = firma(s, id).vorstand?.arbeit?.vorhaben;
        if (!v) continue;
        arten.add(v.art);
        playVorstandZug(ctxOf(s), firma(s, id), { type: "vorstandZug", startupId: id, move: "vorhaben", wahl: firma(s, id).metrics.cash >= v.kosten ? "ja" : "nein" });
        const l = firma(s, id).vorstand!.arbeit!.laeuft.at(-1);
        if (l) {
          alle += 1;
          if (l.ok) gut += 1;
        }
      }
      expect(firma(s, id).metrics.cash).toBeGreaterThanOrEqual(0);
    }
    expect(arten.size).toBeGreaterThanOrEqual(3);
    expect(Object.keys(VORHABEN)).toHaveLength(5);
    expect(gut / alle).toBeGreaterThan(0.45);
    expect(gut / alle).toBeLessThan(0.85);
  });
});
