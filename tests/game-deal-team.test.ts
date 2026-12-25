import { describe, expect, it } from "vitest";
import { coInvestAmount, coInvestOfferRead } from "../lib/game/funds";
import { applyAction, ctxOf } from "../lib/game/engine";
import { bilanzMa, kaeufe, zukaufView } from "../lib/game/ma-view";
import { addonFit } from "../lib/game/holdco";
import { mnaOf } from "../lib/game/mna-core";
import { planMandates } from "../lib/game/mna";
import { planAddons } from "../lib/game/platform";
import { AUFTRAG, auftragMonat, auftragSperre, passtZu } from "../lib/game/suchauftrag";
import type { GameAction, GameState } from "../lib/game/types";
import { addDeal, company, ownedGame } from "./helpers/owned";

const act = (s: GameState, a: GameAction): GameState => applyAction({ ...s, daysUsed: 0 }, a).state;

function mitTeam() {
  const g = ownedGame(20, 4, 9_000_000);
  let s: GameState = { ...g.state, reputation: 90, cash: 40_000_000, familyOffice: 3 };
  s = act(s, { type: "hire", role: "operating", profile: "voss" } as never);
  return { s, id: g.id, wer: s.team![0]!.id };
}

describe("Suchauftrag", () => {
  it("bringt eine geprüfte Firma in Branche und Größe, mit Gründen aus den Zahlen", () => {
    const { s, wer } = mitTeam();
    let x = act(s, { type: "suchauftrag", move: "start", wer, branche: "Bau und Handwerk", groesse: "mittel", tempo: "tief", zahlt: "p" });
    const vorher = x.cash;
    for (let i = 0; i < 30 && !x.startups.some((y) => y.offer?.source === "team"); i++) {
      x = { ...x, month: x.month + 1 };
      auftragMonat(ctxOf(x), []);
    }
    const f = x.startups.find((y) => y.offer?.source === "team")!;
    expect(f.sector).toBe("Bau und Handwerk");
    expect(f.offer!.ev!).toBeGreaterThan(AUFTRAG.groesse.mittel.ev[0] * 0.8);
    expect(f.offer!.ev!).toBeLessThan(AUFTRAG.groesse.mittel.ev[1] * 1.2);
    expect(f.offer!.dd).toEqual(["financial", "legal", "commercial"]);
    expect((f.findings ?? []).filter((y) => y.module !== "tax").every((y) => y.found)).toBe(true);
    expect(vorher - x.cash).toBe(x.suchauftrag!.kosten);
    expect(kaeufe(x).find((y) => y.id === f.id)!.art).toMatch(/Deal-Team/);
    expect(act(x, { type: "suchauftrag", move: "stop" }).suchauftrag).toBeUndefined();
  });

  it("nennt Sperren mit Ausweg und hört auf, wenn die Person geht", () => {
    const { s, wer } = mitTeam();
    expect(auftragSperre({ ...s, team: [] })).toMatch(/Stell zuerst/);
    expect(() => act({ ...s, cash: 100_000 }, { type: "suchauftrag", move: "start", wer, branche: null, groesse: "riesig", tempo: "normal", zahlt: "p" })).toThrow(/eigenes Geld/);
    const x = act(s, { type: "suchauftrag", move: "start", wer, branche: null, groesse: "klein", tempo: "schnell", zahlt: "p" });
    const notes: string[] = [];
    x.team = [];
    auftragMonat(ctxOf(x), notes);
    expect(x.suchauftrag).toBeUndefined();
    expect(notes[0]).toMatch(/ruht/);
  });
});

describe("Zukäufe für jede Firma", () => {
  it("braucht keine Erklärung zur Plattform: suchen, Kandidat, gemeinsamer Wert", () => {
    const { s, id } = mitTeam();
    expect(company(s, id).platform).toBeUndefined();
    expect(zukaufView(s, company(s, id))!.sperre).toBeNull();
    let x = act(s, { type: "zielsuche", startupId: id, art: "wettbewerber", groesse: "mittel" });
    for (let i = 0; i < 3; i++) {
      x = { ...x, month: x.month + 1 };
      planAddons(ctxOf(x));
    }
    const v = zukaufView(x, company(x, id))!;
    expect(v.kandidaten.length).toBeGreaterThan(0);
    expect(v.kandidaten[0]!.danach).toBeGreaterThan(v.kandidaten[0]!.heute);
  });

  it("die bezahlte Suche bringt fast nie Firmen, die schlecht passen", () => {
    let schlecht = 0;
    let alle = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { s, id } = mitTeam();
      let x = act({ ...s, seed }, { type: "zielsuche", startupId: id, art: "lieferant", groesse: "klein" });
      for (let i = 0; i < 2; i++) {
        x = { ...x, month: x.month + 1 };
        planAddons(ctxOf(x));
      }
      for (const a of mnaOf(x).addons.filter((y) => y.art)) {
        alle += 1;
        if (addonFit(x, a).level === "bad") schlecht += 1;
      }
    }
    expect(alle).toBe(24);
    expect(schlecht).toBeLessThanOrEqual(1);
  });

  it("erkennt, welche angebotene Firma zu einer eigenen passt", () => {
    const { s, id } = mitTeam();
    const d = addDeal(s, 4_000_000);
    d.sector = company(s, id).sector;
    expect(passtZu(s, d)[0]).toMatchObject({ id });
    d.sector = "Etwas anderes";
    expect(passtZu(s, d)).toEqual([]);
  });

  it("zählt gekaufte Firmen aus dem Bestand, nicht nur aus dem Protokoll", () => {
    const { s } = mitTeam();
    expect(bilanzMa(s).gekauft).toBe(1);
  });
});

describe("Mandate und Fondsregel", () => {
  it("kleine Mandate erledigt bei viel Vermögen das Team, große kommen zu dir", () => {
    const { s } = mitTeam();
    const notes: string[] = [];
    for (let i = 0; i < 80; i++) {
      s.month += 1;
      planMandates(ctxOf(s), notes);
      for (const m of mnaOf(s).mandates) {
        expect(m.big).toBeDefined();
        m.status = "declined";
      }
    }
    expect(notes.length).toBeGreaterThan(3);
    expect(mnaOf(s).record.mandateFees).toBeGreaterThan(0);
  });

  it("die Regel gilt ohne Wahl, eine Wahl beim Kauf geht vor", () => {
    const o = { fundId: "fonds", name: "F", cap: 10_000_000, share: 0.5, lead: { cap: 20_000_000, share: 0.9 } };
    expect(coInvestAmount(o, 4_000_000)).toBe(2_000_000);
    expect(coInvestAmount({ ...o, regel: 0.3 }, 4_000_000)).toBe(1_200_000);
    expect(coInvestAmount({ ...o, regel: 0 }, 4_000_000)).toBe(0);
    expect(coInvestAmount({ ...o, regel: 0.9 }, 4_000_000)).toBe(3_600_000);
    expect(coInvestAmount({ ...o, regel: 0 }, 4_000_000, true, 1_000_000)).toBe(1_000_000);
    expect(coInvestOfferRead(mitTeam().s, { stake: 100 })).toBeNull();
  });
});
