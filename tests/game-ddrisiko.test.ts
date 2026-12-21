import { describe, expect, it } from "vitest";
import { annualEbitda } from "../lib/game/ebitda";
import { applyAction, ctxOf, newGame } from "../lib/game/engine";
import { claimFor, findingDelta, scheduleSurprises, targetDeal, wiPremium } from "../lib/game/lbo";
import { COVER } from "../lib/game/mna-config";
import { fraudChance, generateFindings, openRisk } from "../lib/game/mna-core";
import { acquisitionView } from "../lib/game/mna-views";
import { ownerValue } from "../lib/game/takeover";
import { parseAction } from "../lib/game/validate";
import type { Finding, GameAction, GameState } from "../lib/game/types";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;

/** A repeatable sequence of numbers in [0, 1). */
function seq(seed: number): () => number {
  let a = (seed * 7919 + 12345) % 2147483647;
  const next = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  for (let i = 0; i < 5; i++) next();
  return next;
}

function withTarget(seed = 7, findings?: Finding[]) {
  const state: GameState = { ...newGame(seed), reputation: 80, cash: 5_000_000, month: 12 };
  const s = targetDeal(ctxOf(state), () => 0.5, { ev: 3_000_000, source: "market" });
  if (findings) s.findings = findings;
  return { state, id: s.id };
}

const fraud = (ebitda = 50_000): Finding => ({
  kind: "fraud",
  module: "financial",
  title: "Bilanz manipuliert",
  text: "Test",
  priceCut: 0.4,
  opex: ebitda * 0.4,
});

const input = (ev: number) => ({ ev, ebitda: ev / 6 / 12, topCustomer: 0.2, revenue: ev / 6 / 12 / 0.15, grossMargin: 0.4 });

describe("Due Diligence: Risiko skaliert mit dem Preis", () => {
  it("costs a missed problem a share of the price, ten times as much for a ten times bigger deal", () => {
    let checked = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const small = generateFindings(seq(seed), input(2_000_000));
      const big = generateFindings(seq(seed), input(20_000_000));
      small.forEach((f, i) => {
        if (f.surprise === undefined) return;
        checked++;
        expect(big[i]!.surprise! / f.surprise).toBeCloseTo(10, 1);
        // Unprepared it costs more than priced in, and between 4 and 15 % of the price.
        expect(f.surprise).toBeLessThan(f.cash!);
        expect(-f.surprise / 2_000_000).toBeGreaterThanOrEqual(0.04);
        expect(-f.surprise / 2_000_000).toBeLessThanOrEqual(0.16);
        expect(findingDelta(f, true).cash).toBe(f.surprise);
        expect(findingDelta(f, false).cash).toBe(0);
      });
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("shows the open risk before the purchase without telling whether something hides there", () => {
    expect(openRisk(10_000_000, []).share).toBeCloseTo(0.55);
    expect(openRisk(10_000_000, ["financial", "legal"]).amount).toBe(2_500_000);
    expect(openRisk(10_000_000, ["financial", "legal", "tax", "commercial"]).share).toBe(0);
    const clean = withTarget(7, []);
    const dirty = withTarget(7, [fraud()]);
    expect(acquisitionView(clean.state, clean.id)!.risk.amount).toBe(acquisitionView(dirty.state, dirty.id)!.risk.amount);
  });
});

describe("Bilanzbetrug", () => {
  it("is rare and likelier with a striking margin or an owner in a hurry", () => {
    expect(fraudChance(0.12, false)).toBeLessThan(fraudChance(0.2, false));
    expect(fraudChance(0.12, false)).toBeLessThan(fraudChance(0.12, true));
    let hits = 0;
    for (let seed = 1; seed <= 400; seed++) if (generateFindings(seq(seed), { ...input(5_000_000), fraud: fraudChance(0.12, false) }).some((f) => f.kind === "fraud")) hits++;
    expect(hits / 400).toBeGreaterThan(0.02);
    expect(hits / 400).toBeLessThan(0.1);
    // Mandates and club deals pass no chance: never a fraud there.
    for (let seed = 1; seed <= 100; seed++) expect(generateFindings(seq(seed), input(5_000_000)).some((f) => f.kind === "fraud")).toBe(false);
  });

  it("is found only by the financial review", () => {
    const { state, id } = withTarget(7, [fraud()]);
    let next = act(state, { type: "examine", targetId: id, modules: ["legal", "tax", "commercial"] });
    expect(next.startups.find((s) => s.id === id)!.findings![0]!.found).toBeFalsy();
    next = act(next, { type: "examine", targetId: id, modules: ["financial"] });
    expect(next.startups.find((s) => s.id === id)!.findings![0]!.found).toBe(true);
    expect(next.lessons).toContain("quality_of_earnings");
  });

  it("surfaces after closing: EBITDA restated at once, a letter, the seller pays back with a guarantee", () => {
    const { state, id } = withTarget(7, [fraud()]);
    let next = act(state, { type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, cover: "warranty" });
    const effect = next.effects.find((e) => e.startupId === id && e.itemId.startsWith("finding-"))!;
    expect(effect.mail?.subject).toMatch(/Bilanzbetrug/);
    expect(effect.delta.flag).toBe("korrektur");
    const price = next.startups.find((s) => s.id === id)!.lbo!.entryEv;
    expect(effect.delta.cash).toBe(Math.round((Math.min(price * COVER.cap, 0.4 * price * COVER.refund)) / 1000) * 1000);
    for (let i = 0; i < 7 && next.effects.some((e) => e.itemId === effect.itemId); i++) next = act(next, { type: "closeMonth" });
    const s = next.startups.find((x) => x.id === id)!;
    expect(next.mails.some((m) => m.subject.includes("Bilanzbetrug"))).toBe(true);
    expect(s.flags).not.toContain("korrektur");
    if (s.status === "active") expect(Math.abs(s.metrics.ebitdaLtm! - annualEbitda(s.metrics))).toBeLessThan(Math.abs(annualEbitda(s.metrics)) * 0.2 + 1000);
  });
});

describe("Garantien und W&I", () => {
  it("pays back a share of the damage up to a cap; without cover only a fraud is worth suing", () => {
    const lawsuit: Finding = { kind: "lawsuit", module: "legal", title: "Klage", text: "", priceCut: 0.03, cash: -300_000, surprise: -900_000 };
    const r = () => 0.99;
    expect(claimFor(lawsuit, 10_000_000, "warranty", 3_000_000, r).refund).toBe(540_000);
    expect(claimFor(lawsuit, 10_000_000, "wi", 100_000, r).refund).toBe(100_000);
    expect(claimFor(lawsuit, 10_000_000, undefined, 3_000_000, r).refund).toBe(0);
    expect(claimFor(fraud(), 10_000_000, undefined, 3_000_000, () => 0).refund).toBe(Math.round(4_000_000 * COVER.suit.share));
    expect(claimFor(fraud(), 10_000_000, undefined, 3_000_000, () => 0.99).refund).toBe(0);
  });

  it("caps all refunds of a deal together", () => {
    const { state, id } = withTarget(7, []);
    const s = state.startups.find((x) => x.id === id)!;
    const big: Finding = { kind: "taxAudit", module: "tax", title: "Steuer", text: "", priceCut: 0.05, cash: -100_000, surprise: -2_000_000 };
    scheduleSurprises(ctxOf(state), s, [big, { ...big, kind: "lawsuit" }], "t", { price: 2_000_000, cover: "wi" });
    const refunds = state.effects.filter((e) => e.itemId.startsWith(`finding-${id}-t`)).map((e) => (e.delta.cash ?? 0) + 2_000_000);
    expect(refunds.reduce((a, b) => a + b, 0)).toBe(2_000_000 * COVER.cap);
  });

  it("a W&I insurance costs its premium at closing", () => {
    const a = withTarget(7, []);
    const b = withTarget(7, []);
    const plain = act(a.state, { type: "acquire", targetId: a.id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0 });
    const wi = act(b.state, { type: "acquire", targetId: b.id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, cover: "wi" });
    const price = wi.startups.find((s) => s.id === b.id)!.lbo!.entryEv;
    expect(plain.cash - wi.cash).toBe(wiPremium(price));
    expect(wiPremium(price)).toBeCloseTo(price * 0.0125, -3);
    expect(wi.startups.find((s) => s.id === b.id)!.lbo!.cover).toBe("wi");
  });

  it("a guarantee costs the owner: he values the same price lower and sulks", () => {
    const t = { price: 3_000_000, vendor: 0.1, earnout: 0, pledge: false };
    expect(ownerValue(t, 3_000_000) - ownerValue({ ...t, warranty: true }, 3_000_000)).toBeCloseTo(3_000_000 * COVER.warranty.price);
    const { state, id } = withTarget(7, []);
    const plain = act(state, { type: "takeover", startupId: id, move: "offer", price: 2_900_000, vendor: 0.1, earnout: 0 });
    const asked = act(withTarget(7, []).state, { type: "takeover", startupId: id, move: "offer", price: 2_900_000, vendor: 0.1, earnout: 0, warranty: true });
    const t1 = plain.startups.find((s) => s.id === id)!.takeover!;
    const t2 = asked.startups.find((s) => s.id === id)!.takeover!;
    expect(t2.mood).toBeLessThan(t1.mood);
    if (t1.rounds[0]!.counter && t2.rounds[0]!.counter) expect(t2.rounds[0]!.counter.price).toBeGreaterThanOrEqual(t1.rounds[0]!.counter.price);
  });
});

describe("Prüfung durchs Team und alte Spielstände", () => {
  it("an operating partner takes the review: no own days, one per partner and month", () => {
    const { state, id } = withTarget(7, []);
    state.team = [{ id: "t1", name: "Marlene Voss", profile: "voss", hired: 1 } as unknown as NonNullable<GameState["team"]>[number]];
    const days = state.daysUsed;
    const next = act(state, { type: "examine", targetId: id, modules: ["financial", "legal", "tax", "commercial"] });
    expect(next.daysUsed).toBe(days);
    expect(acquisitionView(next, id)!.risk.share).toBe(0);
    expect(acquisitionView(next, id)!.teamDd).toBeUndefined();
  });

  it("loads older games: findings without surprise, terms without guarantee, actions without cover", () => {
    const old: Finding = { kind: "lawsuit", module: "legal", title: "Klage", text: "", priceCut: 0.03, cash: -90_000 };
    expect(findingDelta(old, true).cash).toBe(-90_000);
    const { state, id } = withTarget(7, [old]);
    expect(acquisitionView(state, id)!.risk.open).toHaveLength(4);
    expect(parseAction({ type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0 })).not.toHaveProperty("cover");
    expect(parseAction({ type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, cover: "wi" })).toHaveProperty("cover", "wi");
    expect(parseAction({ type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, cover: "gold" })).not.toHaveProperty("cover");
    const next = act(state, { type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0 });
    expect(next.startups.find((s) => s.id === id)!.lbo!.cover).toBeUndefined();
  });
});
