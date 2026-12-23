import { describe, expect, it } from "vitest";
import { leadShare, playerAmount, stakeAfter, syndicateAmount } from "@/lib/game/captable";

describe("Runde anführen", () => {
  const r = { amount: 5_600_000, preMoney: 21_000_000 };

  it("bringt immer mehr Anteil als pro rata, auch wenn dir schon die Hälfte gehört", () => {
    for (const stake of [1, 10, 24, 40, 50.2, 60, 75, 90]) {
      expect(playerAmount(r, stake, "lead")).toBeGreaterThan(playerAmount(r, stake, "prorata"));
      expect(stakeAfter(r, stake, "lead")).toBeGreaterThan(stake);
      expect(playerAmount(r, stake, "lead")).toBeLessThanOrEqual(r.amount);
    }
  });

  it("bleibt für kleine Anteile bei der halben Runde", () => {
    expect(leadShare(10)).toBe(0.5);
    expect(playerAmount(r, 10, "lead")).toBe(2_800_000);
  });

  it("mit Syndikat zahlst du pro rata, der Rest des Anführens kommt von den anderen", () => {
    expect(playerAmount(r, 50.2, "syndicate") + syndicateAmount(r, 50.2)).toBe(playerAmount(r, 50.2, "lead"));
    expect(syndicateAmount(r, 50.2)).toBeGreaterThan(1_000_000);
  });
});
