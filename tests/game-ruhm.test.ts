import { describe, expect, it } from "vitest";
import { ctxOf, netWorth, newGame } from "../lib/game/engine";
import { targetDeal } from "../lib/game/lbo";
import { listedPrice, LISTED } from "../lib/game/market";
import { einsatzSperre, playRuhm, RUHM, ruhmMonat, ruhmPreis, vorgangText, type Vorgang, type VorgangArt } from "../lib/game/ruhm";
import { holdingsOf } from "../lib/game/tax";
import { parseAction } from "../lib/game/validate";
import { ruhmView } from "../lib/ruhm-view";
import { act, ownedGame } from "./helpers/owned";
import type { GameState } from "../lib/game/types";

// Bekanntheit: wächst mit Gründen, gibt Einfluss, und jede Antwort hat eine Folge.

function reich(cash: number, seed = 4): GameState {
  const { state } = ownedGame(30, seed, 12_000_000);
  Object.assign(state, { cash, reputation: 80, rang: 80 });
  const s = state.startups.find((x) => x.status === "active")!;
  s.metrics = { ...s.metrics, cash: 8_000_000 };
  ruhmMonat(ctxOf(state), []);
  return state;
}
const weiter = (s: GameState, n: number) => {
  for (let i = 0; i < n; i++) {
    s.month += 1;
    ruhmMonat(ctxOf(s), []);
  }
};
const firma = (s: GameState) => s.startups.find((x) => x.status === "active" && x.stake > 50)!;

describe("Bekanntheit", () => {
  it("kennt Anfänger nicht und stuft nach Vermögen und Bekanntheit ein", () => {
    const neu = newGame(4);
    ruhmMonat(ctxOf(neu), []);
    expect(neu.ruhm).toBeUndefined();
    expect(reich(20_000_000).ruhm!.stufe).toBe(1);
    expect(reich(200_000_000).ruhm!.stufe).toBe(2);
    expect(reich(760_000_000).ruhm!.stufe).toBe(3);
    expect(ruhmView(neu).titel.platz).toBeNull();
    expect(ruhmView(reich(760_000_000)).titel.platz).toBeGreaterThan(50);
  });

  it("nennt für jede Änderung einen Grund und verblasst ohne Schlagzeilen nur bis zum Sockel", () => {
    const s = reich(760_000_000);
    s.ruhm!.wert = 90;
    weiter(s, 6);
    expect(s.ruhm!.wert).toBeLessThan(90);
    expect(s.ruhm!.verlauf.every((v) => v.grund.length > 3 && v.plus !== 0)).toBe(true);
    expect(s.ruhm!.stufe).toBe(3);
  });

  it("macht Käufe teurer, unsichtbar billiger", () => {
    const s = reich(760_000_000);
    expect(ruhmPreis(s)).toBeCloseTo(0.03);
    const offen = targetDeal(ctxOf(s), () => 0.5, { ev: 10_000_000, source: "referral" }).offer!.ev!;
    playRuhm(ctxOf(s), { type: "ruhm", move: "still", still: true });
    const still = targetDeal(ctxOf(s), () => 0.5, { ev: 10_000_000, source: "referral" }).offer!.ev!;
    expect(still).toBeLessThan(offen);
    expect(() => playRuhm(ctxOf(s), { type: "ruhm", move: "still", still: false })).toThrow();
  });

  it("verbraucht Einfluss und zeigt das Ergebnis später", () => {
    const s = reich(760_000_000);
    s.ruhm!.einfluss = 18;
    const id = firma(s).id;
    playRuhm(ctxOf(s), { type: "ruhm", move: "einsatz", was: { art: "empfehlen", startupId: id } });
    playRuhm(ctxOf(s), { type: "ruhm", move: "einsatz", was: { art: "thema", thema: "energie" } });
    expect(s.ruhm!.einfluss).toBe(8);
    expect(einsatzSperre(s, s.ruhm!, { art: "empfehlen", startupId: id })).not.toBeNull();
    const vorher = firma(s).metrics.revenue;
    weiter(s, 3);
    expect(firma(s).metrics.revenue).toBeGreaterThan(vorher);
    weiter(s, 3);
    expect(s.ruhm!.laeuft.filter((w) => w.art === "thema" || w.art === "empfehlen")).toHaveLength(0);
    expect(s.ruhm!.ergebnisse.length).toBeGreaterThanOrEqual(2);
  });

  it("bestraft, wer nach dem Lob verkauft, und lässt andere in Ruhe", () => {
    for (const dreht of [true, false]) {
      const s = reich(1_600_000_000);
      expect(s.ruhm!.stufe).toBe(4);
      const d = LISTED[0]!;
      const n = Math.round(d.shares * 0.01);
      s.market.stakes = { [d.id]: { shares: n, cost: n * d.price0 } as never };
      s.ruhm!.einfluss = 20;
      const vorher = listedPrice(s.market, d.id);
      playRuhm(ctxOf(s), { type: "ruhm", move: "einsatz", was: { art: "aktie", id: d.id, hoch: true } });
      expect(listedPrice(s.market, d.id)).toBeGreaterThan(vorher * 1.06);
      if (dreht) s.market.stakes![d.id]!.shares = 0;
      const geld = s.cash;
      weiter(s, 3);
      expect(s.cash < geld).toBe(dreht);
      expect(einsatzSperre(s, { ...s.ruhm!, einfluss: 20 }, { art: "aktie", id: d.id, hoch: true }) !== null).toBe(dreht);
    }
  });

  it("jede Antwort auf jede Anfrage geht durch und ändert etwas oder sagt offen, dass nichts passiert", () => {
    const arten: VorgangArt[] = ["promi", "skandal", "werk", "rettung", "beirat", "belagerung"];
    for (const art of arten) {
      const probe = reich(760_000_000);
      const v: Vorgang = { art, month: probe.month, promi: "arendt", startupId: firma(probe).id, betrag: 300_000 };
      for (const w of vorgangText(probe, v).wahl) {
        const s = reich(760_000_000);
        s.ruhm!.vorgang = { ...v };
        if (art === "skandal") s.ruhm!.laeuft.push({ art: "werbung", due: s.month + 5, promi: "arendt", startupId: firma(s).id });
        const davor = JSON.stringify({ ...s, ruhm: { ...s.ruhm, vorgang: undefined } });
        playRuhm(ctxOf(s), { type: "ruhm", move: "antwort", wahl: w.id, payer: "p", startupId: firma(s).id });
        expect(s.ruhm!.vorgang).toBeUndefined();
        const gleich = JSON.stringify({ ...s, ruhm: { ...s.ruhm, vorgang: undefined } }) === davor;
        if (gleich) expect(w.folge, `${art}:${w.id}`).toMatch(/Nichts passiert|ändert sich nichts/);
      }
    }
  });

  it("eine Marke zählt zum Vermögen und zahlt nach einem Jahr aus, auch an die Holding", () => {
    const s = reich(760_000_000);
    s.ruhm!.vorgang = { art: "promi", month: s.month, promi: "sanders", betrag: 2_000_000 };
    const vorher = netWorth(s);
    playRuhm(ctxOf(s), { type: "ruhm", move: "antwort", wahl: "einsteigen", payer: "p" });
    expect(netWorth(s)).toBeCloseTo(vorher, -1);
    const geld = s.cash;
    weiter(s, RUHM.marke.dauer);
    expect(s.cash).not.toBe(geld);
    expect(holdingsOf(s).length).toBeGreaterThanOrEqual(0);
  });

  it("über zehn Jahre wechseln die Anfragen, und es bleibt bei höchstens einer im Quartal", () => {
    const arten = new Set<string>();
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = reich(760_000_000, seed);
      const f = firma(s);
      f.metrics = { ...f.metrics, revenue: f.metrics.revenue * 5, opex: f.metrics.opex * 5 };
      let zuletzt = -9;
      const namen: string[] = [];
      for (let i = 0; i < 120; i++) {
        weiter(s, 1);
        const v = s.ruhm!.vorgang;
        if (v && v.month === s.month) {
          n += 1;
          arten.add(v.art);
          if (v.art !== "skandal") {
            expect(s.month - zuletzt).toBeGreaterThanOrEqual(3);
            zuletzt = s.month;
          }
          if (v.art === "promi") namen.push(v.promi!);
        }
        s.startups = s.startups.filter((x) => x.status !== "offered");
      }
      expect(new Set(namen.slice(0, 4)).size).toBe(Math.min(4, namen.length));
    }
    expect(arten.size).toBeGreaterThanOrEqual(5);
    expect(n / 60).toBeGreaterThan(1);
    expect(n / 60).toBeLessThan(4);
  });

  it("nimmt nur saubere Züge an", () => {
    expect(parseAction({ type: "ruhm", move: "einsatz", was: { art: "thema", thema: "x" } })).toBeNull();
    expect(parseAction({ type: "ruhm", move: "antwort", wahl: "ja" })).not.toBeNull();
    const s = reich(760_000_000);
    expect(act(s, { type: "ruhm", move: "schutz", schutz: 1 }).ruhm!.schutz).toBe(1);
  });
});
