import { describe, expect, it } from "vitest";
import { applyAction, closeMonth, ctxOf, newGame } from "../lib/game/engine";
import { mnaOf } from "../lib/game/mna-core";
import { coInvestAmount, committeeView, fundMetrics, fundsRead, targetFactor, targetSize } from "../lib/game/funds";
import { targetDeal } from "../lib/game/lbo";
import { acquisitionView } from "../lib/game/mna-views";
import { monthOutlook } from "../lib/game/month-view";
import { parseAction } from "../lib/game/validate";
import { FUND_BUYOUT_KEEP, FUND_TARGET_LIMITS } from "../lib/game/venture-config";
import type { ExitOffer, GameAction, GameState } from "../lib/game/types";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const TERMS = { bid: "ask", bank: 0.6, vendor: 0, earnout: 0 } as const;

/** A player with Fund I (15 Mio. €, in its investment period) and one family business on offer. */
function withFundAndTarget(seed = 7) {
  const state: GameState = { ...newGame(seed), reputation: 90, cash: 20_000_000, month: 40, office: 3, familyOffice: 1 };
  state.fund = { name: "Dein Fonds I", size: 15_000_000, cash: 15_000_000, invested: 0, returned: 0, raised: 30 };
  const s = targetDeal(ctxOf(state), () => 0.5, { ev: 3_000_000, source: "market" });
  return { state, id: s.id };
}

describe("Fonds investiert bei Übernahmen mit", () => {
  it("steigt bei einer Nachfolge-Übernahme zum selben Preis ein, die Mehrheit bleibt beim Spieler", () => {
    const { state, id } = withFundAndTarget();
    const view = acquisitionView(state, id)!;
    expect(view.fund).not.toBeNull();
    const cashBefore = state.cash;
    const next = act(state, { type: "acquire", targetId: id, ...TERMS });
    const s = next.startups.find((x) => x.id === id)!;
    const holder = s.capTable.find((h) => h.kind === "fund")!;
    expect(holder).toBeDefined();
    expect(holder.id).toBe("fonds");
    expect(holder.cost).toBeGreaterThan(0);
    // Same price per share: player and fund paid in proportion to their stakes.
    const paid = cashBefore - next.cash;
    expect(paid / s.stake).toBeCloseTo(holder.cost! / holder.pct, -2);
    expect(s.stake).toBeGreaterThanOrEqual(FUND_BUYOUT_KEEP - 0.01);
    expect(s.stake + holder.pct).toBeCloseTo(view.stake, 5);
    // The page showed the same amount the purchase used.
    expect(holder.cost).toBe(coInvestAmount(view.fund, paid + holder.cost!));
    expect(s.lbo!.equity).toBe(paid);
    const fund = fundsRead(next)[0]!;
    expect(fund.invested).toBe(holder.cost);
    expect(fund.cash).toBe(15_000_000 - holder.cost!);
    expect(next.lessons).toContain("co_invest");
    // The investment committee view knows about it.
    expect(committeeView(next).month.map((d) => d.startupId)).toContain(id);
  });

  it("zahlt genau den Betrag, den du wählst, aber nie mehr als erlaubt", () => {
    const { state, id } = withFundAndTarget();
    const cost = (fundAmount: number) => act(state, { type: "acquire", targetId: id, ...TERMS, fundAmount }).startups.find((x) => x.id === id)!.capTable.find((h) => h.kind === "fund")?.cost ?? 0;
    expect(cost(120_000)).toBe(120_000);
    expect(cost(0)).toBe(0);
    expect(cost(90_000_000)).toBeLessThanOrEqual(6_000_000);
    expect(cost(90_000_000)).toBeGreaterThan(120_000);
    expect(parseAction({ type: "acquire", targetId: "d1", bid: "ask", bank: 0.4, vendor: 0, earnout: 0, fundAmount: 5000 })).toMatchObject({ fundAmount: 5000 });
  });

  it("lässt sich für einen Deal abwählen", () => {
    const { state, id } = withFundAndTarget();
    const next = act(state, { type: "acquire", targetId: id, ...TERMS, noFund: true });
    const s = next.startups.find((x) => x.id === id)!;
    expect(s.capTable.some((h) => h.kind === "fund")).toBe(false);
    expect(next.fund!.cash).toBe(15_000_000);
    expect(s.stake).toBe(acquisitionView(state, id)!.stake);
    expect(parseAction({ type: "acquire", targetId: "d1", bid: "ask", bank: 0.4, vendor: 0, earnout: 0, noFund: true })).toMatchObject({ noFund: true });
    expect(parseAction({ type: "acquire", targetId: "d1", bid: "ask", bank: 0.4, vendor: 0, earnout: 0, noFund: "ja" })).not.toHaveProperty("noFund");
  });

  it("ohne Fonds oder nach der Investitionsphase bleibt alles wie bisher", () => {
    const { state, id } = withFundAndTarget();
    expect(acquisitionView({ ...state, fund: undefined }, id)!.fund).toBeNull();
    const late = { ...state, fund: { ...state.fund!, raised: state.month - 61 } };
    expect(acquisitionView(late, id)!.fund).toBeNull();
  });

  it("verteilt den Verkaufserlös des Fonds-Anteils über den Wasserfall", () => {
    const { state, id } = withFundAndTarget();
    let next = act(state, { type: "acquire", targetId: id, ...TERMS });
    const s = next.startups.find((x) => x.id === id)!;
    const holder = s.capTable.find((h) => h.kind === "fund")!;
    // A buyer pays a lot more than the fund put in: investors get capital and hurdle back, the player carry.
    const price = 20_000_000;
    next.exits.push({ id: "xfund", startupId: id, month: next.month, buyer: "Testkäufer", price, status: "open" } as ExitOffer);
    const cashBefore = next.cash;
    next = act({ ...next, daysUsed: 0 }, { type: "exit", exitId: "xfund", choice: "accept" });
    const offer = next.exits.find((e) => e.id === "xfund")!;
    expect(offer.status).toBe("accepted");
    const fundPayout = offer.payouts!.find((p) => p.kind === "fund")!.amount;
    // Der Käufer schaut vorher in die Bücher: Es zählt der Preis, auf den ihr euch danach geeinigt habt.
    expect(offer.price).toBeLessThanOrEqual(price);
    expect(fundPayout).toBeCloseTo((offer.price * holder.pct) / 100, -2);
    const fund = fundsRead(next)[0]!;
    expect(fund.returned).toBeCloseTo(fundPayout, -2);
    const m = fundMetrics(next, fund);
    expect(m.carryPaid).toBeGreaterThan(0);
    // The investors keep the bigger part; the player got carry on top of the own stake.
    expect(fund.returned - m.carryPaid).toBeGreaterThan(m.carryPaid * 3);
    expect(next.cash).toBeGreaterThan(cashBefore);
  });

  it("zeigt die Investition im Monatsüberblick", () => {
    const { state, id } = withFundAndTarget();
    let next = act(state, { type: "acquire", targetId: id, ...TERMS });
    next = act(next, { type: "closeMonth" });
    const fund = monthOutlook(next).fund!;
    expect(fund).toBeDefined();
    expect(fund.deals.some((d) => d.kind === "Übernahme")).toBe(true);
  });
});

describe("Zukäufe der Plattform", () => {
  it("ein Fonds an der Plattform zahlt seinen Anteil am neuen Eigenkapital", () => {
    const { state: s0, id } = withFundAndTarget(21);
    let state = act(s0, { type: "acquire", targetId: id, bid: "ask", bank: 0.3, vendor: 0, earnout: 0 });
    const ratio = (x: GameState) => {
      const p = x.startups.find((y) => y.id === id)!;
      return p.capTable.find((h) => h.kind === "fund")!.pct / p.stake;
    };
    const before = ratio(state);
    state = act({ ...state, daysUsed: 0 }, { type: "zielsuche", startupId: id, art: "wettbewerber", groesse: "klein" });
    for (let i = 0; i < 12 && !mnaOf(state).addons.some((a) => a.status === "open"); i++) {
      state = structuredClone(state);
      closeMonth(state);
      state.cash = Math.max(state.cash, 20_000_000);
    }
    const addon = mnaOf(state).addons.find((a) => a.status === "open")!;
    expect(addon).toBeDefined();
    const view = acquisitionView(state, addon.id)!;
    expect(view.fund?.fundId).toBe("fonds");
    const fundCash = state.fund!.cash;
    const cash = state.cash;
    state = act({ ...state, daysUsed: 0 }, { type: "acquire", targetId: addon.id, bid: "ask", bank: 0.5, vendor: 0.1, earnout: 0, integration: "careful" });
    const bought = mnaOf(state).addons.find((a) => a.id === addon.id)!;
    expect(bought.status).toBe("bought");
    const fromFund = fundCash - state.fund!.cash;
    expect(fromFund).toBeGreaterThan(0);
    // Same price: player and fund keep their proportions.
    expect(ratio(state)).toBeCloseTo(before, 2);
    expect(cash - state.cash + fromFund).toBeGreaterThan(fromFund);
    expect(state.fund!.log!.at(-1)!.kind).toBe("addon");
  });
});

describe("Folgefonds werden größer", () => {
  it("Fonds II ist etwa das Zwei- bis Dreifache von Fonds I, je nach Ergebnis und Ruf", () => {
    const { state } = withFundAndTarget();
    state.fund = { ...state.fund!, cash: 3_000_000, invested: 12_000_000 };
    // Fair: the investors have their money back (TVPI 1, DPI 1), average reputation.
    const fair = { ...state, reputation: 85, fund: { ...state.fund!, returned: 12_250_000 } };
    expect(targetFactor(fair)).toBeGreaterThanOrEqual(2);
    expect(targetFactor(fair)).toBeLessThanOrEqual(2.5);
    expect(targetSize(fair, 2)).toBeGreaterThanOrEqual(30_000_000);
    // Good results: much more money back and a strong reputation.
    const good = { ...state, reputation: 100, fund: { ...state.fund!, returned: 30_000_000 } };
    expect(targetFactor(good)).toBeGreaterThan(targetFactor(fair));
    expect(targetFactor(good)).toBeLessThanOrEqual(3);
    expect(targetSize(good, 2)).toBe(45_000_000);
    expect(targetSize(good, 2)).toBeLessThanOrEqual(FUND_TARGET_LIMITS[2]![1]);
    // A weak record (money gone): the step shrinks, but not below 1.5x.
    const weak = { ...state, reputation: 85 };
    expect(targetFactor(weak)).toBe(1.5);
    // Fund III from a big Fund II: up to three times, within the bounds.
    const big = { ...good, funds: { later: [{ ...good.fund!, id: "fonds2", no: 2, name: "Dein Fonds II", size: 56_000_000 }], votes: [], trust: 60, done: [] } };
    expect(targetSize(big, 3)).toBeLessThanOrEqual(FUND_TARGET_LIMITS[3]![1]);
    expect(targetSize(big, 3)).toBeGreaterThan(100_000_000);
  });

  it("Fonds III kann mit Hard Cap bis etwa 250 Mio. € gehen", () => {
    expect(FUND_TARGET_LIMITS[3]![1] * 1.25).toBe(250_000_000);
  });
});
