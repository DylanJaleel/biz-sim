import { describe, expect, it } from "vitest";
import { SITZUNG_VOLL } from "@/lib/game/aufraeumen";
import { mogulBot, runBot, withHoldings } from "@/lib/game/bots";
import { boardQuality } from "@/lib/game/venture";
import { meetingView } from "@/lib/game/views";
import type { GameState } from "@/lib/game/types";

/** Der Spielstand wird bei jedem Zug geladen und gespeichert: Er darf mit den Jahren nicht ausufern. */
describe("Größe des Spielstands", () => {
  it("bleibt nach sechs Jahren schlank, alte Sitzungen lassen sich weiter öffnen", { timeout: 120_000 }, () => {
    let ende: GameState | undefined;
    runBot(withHoldings(mogulBot()), 7, 72, { nach: (s) => void (ende = s) });
    const s = ende!;
    const alte = s.items.filter((i) => i.decision && i.decision.month <= s.month - SITZUNG_VOLL - 1);
    expect(alte.length).toBeGreaterThan(20);
    for (const i of alte) {
      expect(i.decision!.tisch ?? i.decision!.ballots ?? i.decision!.covenantValues).toBeUndefined();
      expect(i.decision!.judgment).toBeDefined();
      expect(() => meetingView(s, i.id)).not.toThrow();
    }
    for (const f of s.startups) expect(boardQuality(s, f)).toBeGreaterThanOrEqual(0);
    expect(JSON.stringify(s).length).toBeLessThan(900_000);
  });
});
