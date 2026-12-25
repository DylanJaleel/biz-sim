import { describe, expect, it } from "vitest";
import { mogulBot, peBot, runBot, withHoldings, type Bot } from "../lib/game/bots";
import { applyAction } from "../lib/game/engine";
import { kassenbuch, summeBuch } from "../lib/game/kasse";
import type { GameState } from "../lib/game/types";
import { act, addDeal, close, company, ownedGame } from "./helpers/owned";
import { widersprueche, wildeZuege } from "./helpers/pruefung";
import { TEMPLATES } from "../lib/game/content";
import { COST_FLEX } from "../lib/game/mna-config";
import { applyDelta, blendDelta } from "../lib/game/sim";

const reich = (s: GameState): GameState => ({ ...s, cash: 60_000_000, reputation: 88 });

/** Spielt und sammelt jeden Widerspruch mit Monat. */
function pruefe(bot: Bot, seed: number, start?: (s: GameState) => GameState): string[] {
  const funde = new Set<string>();
  const quote = new Map<string, number>();
  const nach = (s: GameState) => {
    widersprueche(s).forEach((x) => funde.add(`M${s.month} ${x}`));
    // Kosten springen nicht von einem Monat auf den anderen davon, außer frisches Rundengeld wird ausgegeben.
    for (const x of s.startups) {
      if (x.status !== "active" || x.metrics.revenue < 150_000) continue;
      const jetzt = x.metrics.opex / x.metrics.revenue;
      const vorher = quote.get(x.id);
      if (vorher && jetzt > vorher * 1.6 && jetzt - vorher > 0.25 && !x.history.at(-1)?.buch?.some((b) => b.betrag > 1_000_000)) funde.add(`M${s.month} Kostensprung: ${x.name} ${vorher.toFixed(2)} auf ${jetzt.toFixed(2)}`);
      quote.set(x.id, jetzt);
    }
  };
  runBot(bot, seed, 42, { ...(start ? { start } : {}), extra: wildeZuege, nach });
  return [...funde];
}

describe("Systemprüfung: kein Monat widerspricht sich", () => {
  it("reicher Käufer mit Holdings", () => expect(pruefe(withHoldings(peBot()), 101, reich)).toEqual([]), 90_000);
  it("Mogul mit viel Geld", () => expect(pruefe(mogulBot(), 103, reich)).toEqual([]), 90_000);
  it("ganz normaler Anfang", () => expect(pruefe(peBot(), 104)).toEqual([]), 90_000);
});

describe("Kassenbuch", () => {
  it("nennt für jede Bewegung einen Grund, und die Summe geht auf", () => {
    const { state, id } = ownedGame(20, 4, 9_000_000);
    company(state, id).metrics.cash = 30_000_000;
    let s = close(state);
    s = close(s);
    const x = company(s, id);
    const b = kassenbuch(x, s.month)!;
    expect(b.ende).toBeCloseTo(x.metrics.cash);
    expect(b.zeilen.map((z) => z.was)).toContain("Laufendes Geschäft");
    expect(b.zeilen.find((z) => z.was === "Ausschüttung an die Gesellschafter")!.betrag).toBeLessThan(0);
    expect(Math.abs(x.history.at(-1)!.cash - x.history.at(-2)!.cash - summeBuch(b.zeilen))).toBeLessThan(10);
  });

  it("zählt beim Zusammenlegen die Kasse der anderen Firma nicht als Einnahme", () => {
    const { state, id } = ownedGame(20, 4, 9_000_000);
    const d = addDeal(state, 4_000_000);
    Object.assign(d, { status: "active", joined: 16, stake: 100, capTable: [] });
    const s = act(state, { type: "fusion", startupId: id, mit: d.id, modus: "dach", leitung: "a" });
    const buch = company(s, id).buch!;
    expect(buch).toHaveLength(1);
    expect(buch[0]!.betrag).toBeLessThan(0);
  });

  it("eine verkaufte Firma verschwindet überall", () => {
    const { state, id } = ownedGame(20, 4, 9_000_000);
    state.shareOffers.push({ id: "x", startupId: id, sellerId: "a", sellerName: "A", pct: 2, price: 1, expires: 40, status: "open" });
    state.runde = { nr: 1, ziele: [{ startupId: id, wer: "t1", kennzahl: "umsatz", soll: 1, stufe: 1, gesetzt: 19, beschluss: "" }], versprochen: [], log: [], linien: { kolumne: 0, werbung: 0 } };
    company(state, id).status = "exited";
    const s = applyAction(state, { type: "readMails", ids: [] } as never).state;
    expect(s.shareOffers.at(-1)!.status).toBe("expired");
    expect(s.runde!.ziele).toEqual([]);
  });
});

describe("Beschlüsse in Familienfirmen", () => {
  // Der Zukauf brachte früher seine Kosten sofort und doppelt, den Umsatz aber erst Monate später: Große Firmen verloren damit ihren ganzen Gewinn.
  it("jeder Beschluss hat einen Weg, der den Gewinn nicht zerstört, bei kleinen wie bei großen Firmen", () => {
    for (const ev of [5_000_000, 150_000_000]) {
      const { state, id } = ownedGame(40, 2, ev);
      const s = company(state, id);
      s.metrics.cash = s.metrics.revenue * 6;
      const vorher = s.metrics.revenue * s.metrics.grossMargin - s.metrics.opex;
      for (const t of TEMPLATES.filter((x) => !x.when || x.when(s, 20))) {
        const wege = (["go", "conditions", "no"] as const).map((k) => {
          const r = t.outcomes[k].resolve(s);
          let x = r.effects.reduce((y, e) => applyDelta(y, e.delta), s);
          if (r.risk) x = applyDelta(x, blendDelta(r.risk.good, r.risk.bad, r.risk.chance));
          const kosten = x.metrics.opex + s.metrics.opex * COST_FLEX * (x.metrics.revenue / s.metrics.revenue - 1);
          return (x.metrics.revenue * x.metrics.grossMargin - kosten) / vorher - 1;
        });
        expect(Math.max(...wege), `${t.id} bei ${ev}`).toBeGreaterThan(-0.06);
        expect(Math.min(...wege), `${t.id} bei ${ev}`).toBeGreaterThan(-0.35);
      }
    }
  });
});
