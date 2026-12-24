import { describe, expect, it } from "vitest";
import { FAMILY_OFFICE_REPUTATION, BUYOUT_REPUTATION } from "@/lib/game/config";
import { applyAction, reputationGain, upgradeState } from "@/lib/game/engine";
import { drawGigs, GIGS } from "@/lib/game/gigs";
import { rang, rufZeile } from "@/lib/game/ruf";
import { vehicleBlocker, VEHICLES } from "@/lib/game/travel";
import { close, ownedGame } from "./helpers/owned";

const spiel = () => {
  const s = ownedGame(6, 4, 9_000_000).state;
  s.reputation = 80;
  return close(s);
};

describe("Ruf und Rang", () => {
  it("hält offen, was einmal erreicht war, auch wenn der Ruf fällt", () => {
    const s = spiel();
    const oben = rang(s);
    s.reputation = 30;
    const danach = close(s);
    expect(danach.reputation).toBeLessThan(40);
    expect(rang(danach)).toBe(oben);
    const limo = VEHICLES.find((v) => v.reputation > 30 && v.reputation <= oben && !v.needs)!;
    expect(vehicleBlocker(danach, limo, 1e9) ?? "").not.toMatch(/Ruf/);
    danach.daysUsed = 0;
    danach.cash = 9_000_000;
    expect(() => applyAction(danach, { type: "familyOffice" } as never)).not.toThrow(/Ruf/);
  });

  it("merkt sich den Bestwert schon beim Spielzug, nicht erst am Monatsende", () => {
    const s = ownedGame(3, 4, 1_000_000).state;
    s.reputation = 64;
    expect(applyAction(s, { type: "seenTrophies" } as never).state.rang).toBe(64);
  });

  it("gibt alten Ständen den Rang aus ihrem Verlauf zurück", () => {
    const s = spiel();
    delete s.rang;
    s.reputation = 41;
    s.familyOffice = 3;
    s.reports[0]!.reputation = 66;
    expect(upgradeState(s).rang).toBe(FAMILY_OFFICE_REPUTATION);
    delete s.familyOffice;
    expect(upgradeState(s).rang).toBeGreaterThanOrEqual(66);
  });

  it("zahlt nach dem Ruf von heute und bietet nach dem Rang an", () => {
    const wuerfel = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647;
    let n = 0;
    const id = () => `g${n++}`;
    const hoch = drawGigs(20, 80, wuerfel(), id, 0);
    const tief = drawGigs(20, 40, wuerfel(), id, 0, 80);
    expect(tief.map((g) => g.title)).toEqual(hoch.map((g) => g.title));
    expect(tief[0]!.fee).toBeLessThan(hoch[0]!.fee);
    expect(GIGS.some((g) => g.minReputation > 40)).toBe(true);
  });

  it("bietet Vermögenden wenige große Aufträge statt vieler kleiner", () => {
    const wuerfel = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647;
    const zieh = (vermoegen: number) => Array.from({ length: 40 }, (_, i) => drawGigs(40, 85, wuerfel(i + 3), () => "g", 2, 85, vermoegen));
    const jung = zieh(500_000);
    const reich = zieh(200_000_000);
    expect(Math.max(...jung.map((g) => g.length))).toBeGreaterThanOrEqual(4);
    expect(Math.max(...reich.map((g) => g.length))).toBe(1);
    expect(Math.min(...reich.flat().map((g) => g.fee))).toBeGreaterThanOrEqual(20_000);
    expect(reich.flat().some((g) => ["pitch", "podcast", "mentor"].includes(g.kind))).toBe(false);
  });

  it("erholt sich schneller, als ein neuer Name wächst", () => {
    const neu = spiel();
    neu.reputation = 62;
    neu.rang = 62;
    neu.reputationRest = 0;
    delete neu.reputationMonth;
    const bekannt = structuredClone(neu);
    bekannt.rang = 80;
    expect(reputationGain(bekannt, 5)).toBeGreaterThan(reputationGain(neu, 5));
  });

  it("nennt in Listen den heutigen Ruf nur, solange die Schranke steht", () => {
    expect(rufZeile({ reputation: 40, rang: 70 }, BUYOUT_REPUTATION)).toContain("erreicht");
    expect(rufZeile({ reputation: 40, rang: 50 }, BUYOUT_REPUTATION)).toContain("du: 40");
  });
});
