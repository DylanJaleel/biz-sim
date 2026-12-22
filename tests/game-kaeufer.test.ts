import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, newGame } from "../lib/game/engine";
import { addonBuyers, buyersOf } from "../lib/game/holdco";
import { targetDeal } from "../lib/game/lbo";
import { mnaRandom } from "../lib/game/lbo";
import { holdingOf } from "../lib/game/tax";
import { parseAction } from "../lib/game/validate";
import type { GameAction, GameState } from "../lib/game/types";

const act = (s: GameState, a: GameAction) => applyAction(s, a).state;
const buy = (id: string, payer?: string): GameAction => ({ type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, noFund: true, ...(payer ? { payer } : {}) });

/** A family business on offer; the money sits in the holding, not on the private account. */
function offered(cash: number, held: number, buyer = false) {
  const state = { ...newGame(11), reputation: 90, cash } as GameState;
  state.holdings = [{ id: "h1", name: "Rhein Holding", since: 0, cash: held, capital: 25_000, einlage: 0, profit: held, companies: [], ...(buyer ? { buyer: true } : {}) }];
  const s = targetDeal(ctxOf(state), mnaRandom(state, "t"), { ev: 12_000_000, source: "market" });
  return { state, id: s.id };
}

describe("a holding buys a succession deal", () => {
  it("pays from its own account and owns the shares, your account stays untouched", () => {
    const { state, id } = offered(10_000, 40_000_000);
    const next = act(state, buy(id, "h1"));
    expect(next.cash).toBe(10_000);
    expect(next.holdings![0]!.cash).toBeLessThan(40_000_000);
    expect(holdingOf(next, id)?.id).toBe("h1");
    expect(next.holdings![0]!.einlage).toBe(0);
    expect(addonBuyers(next, id).start).toBe("h1");
  });

  it("takes only the gap from you, as a contribution", () => {
    const { state, id } = offered(20_000_000, 1_000_000);
    const next = act(state, buy(id, "h1"));
    expect(next.holdings![0]!.cash).toBe(0);
    expect(next.holdings![0]!.einlage).toBe(20_000_000 - next.cash);
  });

  it("you can still buy privately although a holding is the usual buyer", () => {
    const { state, id } = offered(20_000_000, 40_000_000, true);
    expect(buyersOf(state).start).toBe("h1");
    const next = act(state, buy(id, "p"));
    expect(next.holdings![0]!.cash).toBe(40_000_000);
    expect(holdingOf(next, id)).toBeUndefined();
  });

  it("the review is paid by the chosen holding, an unknown one is refused", () => {
    const { state, id } = offered(0, 5_000_000);
    const next = act(state, { type: "examine", targetId: id, modules: ["financial"], payer: "h1" });
    expect(next.cash).toBe(0);
    expect(next.holdings![0]!.cash).toBeLessThan(5_000_000);
    expect(() => act(state, buy(id, "h9"))).toThrow(/Holding/);
    expect(parseAction({ ...buy(id), payer: 7 })).toBeNull();
    expect(parseAction(buy(id, "h1"))).toHaveProperty("payer", "h1");
  });
});

describe("a holding pays for more shares", () => {
  function held(private_: boolean) {
    const { state, id } = offered(10_000, 40_000_000);
    const s0 = private_ ? act({ ...state, cash: 20_000_000 }, buy(id, "p")) : act(state, buy(id, "h1"));
    s0.daysUsed = 0;
    s0.cash = 5_000;
    const s = s0.startups.find((x) => x.id === id)!;
    s.stake = 80;
    s.capTable = [{ id: "x1", name: "Altgesellschafter", kind: "founder", pct: 20 }];
    s0.shareOffers.push({ id: "so1", startupId: id, sellerId: "x1", sellerName: "Altgesellschafter", pct: 10, price: 900_000, month: s0.month, status: "open" } as never);
    return { state: s0, id };
  }
  const shares = (s: GameState, id: string) => s.startups.find((x) => x.id === id)!.stake;

  it("its own company: the holding pays without being asked", () => {
    const { state, id } = held(false);
    const next = act(state, { type: "buyShares", offerId: "so1" });
    expect(next.cash).toBe(5_000);
    expect(next.holdings![0]!.cash).toBe(state.holdings![0]!.cash - 900_000);
    expect(shares(next, id)).toBeCloseTo(90);
  });

  it("a private company: the stake moves under the holding, which pays", () => {
    const { state, id } = held(true);
    expect(() => act(state, { type: "buyShares", offerId: "so1", payer: "p" })).toThrow(/reicht/);
    const next = act(state, { type: "buyShares", offerId: "so1", payer: "h1" });
    expect(next.cash).toBe(5_000);
    expect(next.holdings![0]!.cash).toBe(40_000_000 - 900_000);
    expect(holdingOf(next, id)?.contributed?.[id]?.month).toBe(state.month);
    expect(shares(next, id)).toBeCloseTo(90);
    expect(holdingOf(state, id)).toBeUndefined();
  });
});
