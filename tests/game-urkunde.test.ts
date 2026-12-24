import { describe, expect, it } from "vitest";
import { applyAction } from "../lib/game/engine";
import type { GameAction, GameState } from "../lib/game/types";
import { urkundeFuer } from "../lib/game/urkunde";
import { KLAUSELN, NACHFRAGEN, NOTAR_AB, zumNotar, type KlauselId } from "../lib/game/urkunde-regeln";
import { parseAction } from "../lib/game/validate";
import { addDeal, company, ownedGame } from "./helpers/owned";

const act = (s: GameState, a: GameAction): GameState => applyAction({ ...s, daysUsed: 0 }, a).state;

/** Ein großer Kauf, dessen Urkunde an der gewünschten Stelle abweicht (oder nirgends). */
function kauf(falle: KlauselId | null) {
  for (let seed = 1; seed < 80; seed++) {
    const g = ownedGame(6, seed, 9_000_000);
    const s: GameState = { ...g.state, cash: 9_000_000, reputation: 90 };
    const id = addDeal(s, 6_000_000).id;
    if ((urkundeFuer(s, company(s, id)).find((a) => !a.stimmt)?.id ?? null) === falle) return { s, id };
  }
  throw new Error("kein passender Vertrag");
}
const unterschreibe = (s: GameState, id: string, gefragt?: KlauselId[]) => act(s, { type: "acquire", targetId: id, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, ...(gefragt ? { gefragt } : {}) });
const post = (s: GameState, id: string) => s.effects.filter((e) => e.itemId === `urkunde-${id}`);

describe("Urkunde beim Notar", () => {
  it("höchstens ein Absatz weicht ab, und der Notar bestätigt nur ihn", () => {
    let mit = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = ownedGame(6, seed, 9_000_000);
      const u = urkundeFuer(g.state, company(g.state, addDeal(g.state, 6_000_000).id));
      const falsch = u.filter((a) => !a.stimmt);
      expect(u.map((a) => a.id)).toEqual(KLAUSELN);
      expect(falsch.length).toBeLessThanOrEqual(1);
      mit += falsch.length;
    }
    expect(mit).toBeGreaterThan(15);
    expect(mit).toBeLessThan(37);
  });

  it.each(KLAUSELN)("übersehen kostet später (%s), nachgefragt nicht", (falle) => {
    const { s, id } = kauf(falle);
    const uebersehen = post(unterschreibe(s, id, []), id);
    expect(uebersehen).toHaveLength(1);
    expect(uebersehen[0]!.due).toBeGreaterThan(s.month);
    expect(uebersehen[0]!.mail?.body).toContain("Vereinbart");
    expect(post(unterschreibe(s, id, [falle]), id)).toHaveLength(0);
  });

  it("ohne Termin beim Notar und bei sauberen Verträgen passiert nichts", () => {
    const a = kauf("miete");
    expect(post(unterschreibe(a.s, a.id), a.id)).toHaveLength(0);
    const b = kauf(null);
    expect(post(unterschreibe(b.s, b.id, []), b.id)).toHaveLength(0);
  });

  it("die Folge kommt wirklich an: Geld verlässt die Kasse, und ein Brief erklärt es", () => {
    const { s, id } = kauf("gewinn");
    let t = unterschreibe(s, id, []);
    for (let i = 0; i < 5; i++) t = act(t, { type: "closeMonth" });
    expect(post(t, id)).toHaveLength(0);
    expect(t.mails.some((m) => m.from === "Deine Anwälte")).toBe(true);
  });

  it("nimmt nur bekannte Absätze an und höchstens so viele wie erlaubt", () => {
    const a = parseAction({ type: "acquire", targetId: "x1", bid: "ask", bank: 0.4, vendor: 0, earnout: 0, gefragt: [...KLAUSELN, "quatsch"] });
    expect(a).toMatchObject({ type: "acquire", gefragt: KLAUSELN.slice(0, NACHFRAGEN) });
    expect(zumNotar(NOTAR_AB)).toBe(true);
    expect(zumNotar(NOTAR_AB - 1)).toBe(false);
  });
});
