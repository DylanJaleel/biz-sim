import { describe, expect, it } from "vitest";
import { newGame, upgradeState } from "@/lib/game/engine";
import { HAUS } from "@/lib/haus";

describe("Dein Haus als Investor", () => {
  it("ältere Spielstände: Fonds, Syndikat und Marke tragen den Namen des Hauses, alles andere bleibt", () => {
    const s = newGame(7);
    s.fund = { name: "Dein Fonds I", size: 1, cash: 1, invested: 0, returned: 0, raised: 1 };
    s.marke = { name: "Jaleel", zeichen: "dj", farbe: "petrol" } as never;
    s.startups = [{ ...s.startups[0]!, capTable: [{ id: "syndikat", name: "Dein Syndikat", kind: "syndicate", pct: 5 }, { id: "f", name: "Dein Fonds I", kind: "fund", pct: 5 }, { id: "g", name: "Mira Lang", kind: "founder", pct: 90 }] }] as never;
    const n = upgradeState(s);
    expect(n.fund!.name).toBe(`${HAUS} Fonds I`);
    expect(n.marke!.name).toBe(HAUS);
    expect(n.startups[0]!.capTable.map((h) => h.name)).toEqual([`${HAUS} Syndikat`, `${HAUS} Fonds I`, "Mira Lang"]);
    expect(upgradeState(n)).toEqual(n);
  });
});
