import { describe, expect, it } from "vitest";
import { IPO_STEPS, ipoBlocker, ipoOutlook, nextStep } from "../lib/game/boersengang";
import { controlPct } from "../lib/game/captable";
import { applyAction, newGame } from "../lib/game/engine";
import { coInvestAmount, coInvestOfferRead, fundId, targetSize } from "../lib/game/funds";
import { helpChance, helpers, pilotRevenue } from "../lib/game/konzernhilfe";
import { zukaufSperre } from "../lib/game/platform";
import type { FundState, GameAction, GameState, Startup } from "../lib/game/types";
import { addDeal, company, ownedGame } from "./helpers/owned";

const act = (s: GameState, a: GameAction): GameState => applyAction({ ...s, daysUsed: 0 }, a).state;
const mit = (s: GameState, id: string, f: (x: Startup) => Startup): GameState => ({ ...s, startups: s.startups.map((x) => (x.id === id ? f(x) : x)) });
const monat = (s: GameState) => act(s, { type: "closeMonth" });

/** A big family business the player owns outright. */
function riese(seed = 4) {
  const g = ownedGame(6, seed, 9_000_000);
  const s = mit({ ...g.state, reputation: 90 }, g.id, (x) => ({
    ...x,
    lbo: undefined,
    metrics: { ...x.metrics, revenue: 12_000_000, grossMargin: 0.4, opex: 3_000_000, cash: 20_000_000, debt: 0, topCustomer: 0.08, growth: 0.006, axes: { ...x.metrics.axes, finance: 85, management: 85 } },
  }));
  return { s, id: g.id };
}

describe("Börsengang in fünf Etappen", () => {
  it("steht auch großen Mittelständlern offen, kleinen nicht", () => {
    const { s, id } = riese();
    expect(ipoBlocker(s, company(s, id))).toBeNull();
    const klein = mit(s, id, (x) => ({ ...x, metrics: { ...x.metrics, revenue: 300_000, opex: 80_000 } }));
    expect(ipoBlocker(klein, company(klein, id))).toContain("Firmenwert");
  });

  it("eine Geschichte, die nicht zu den Zahlen passt, senkt Chance und Preis", () => {
    const { s, id } = riese();
    const x = company(s, id);
    const gang = (story: string) => ({ ...x, gang: { started: 1, ab: 1, wahl: { story } } });
    const passt = ipoOutlook(s, gang("ertrag"));
    const falsch = ipoOutlook(s, gang("wachstum"));
    expect(passt.chance).toBeGreaterThan(falsch.chance);
    expect(passt.price).toBeGreaterThan(falsch.price);
  });

  it("führt über die Bank und fünf Entscheidungen zu einem Angebot oder einer begründeten Absage", () => {
    let angebote = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = riese(seed);
      let s = act(r.s, { type: "boersengang", startupId: r.id, move: "start" });
      const wahl = { bank: "berenberg", pruefer: "gross", fuehrung: "team", story: "ertrag", umfang: "ganz", preis: "vorsichtig" } as const;
      for (const step of IPO_STEPS) {
        expect(nextStep(company(s, r.id).gang!)).toBe(step);
        s = act(s, { type: "boersengang", startupId: r.id, move: "wahl", wahl: wahl[step] });
        // Die Bank ist am selben Tag gewählt, jede andere Etappe braucht zwei Monate.
        if (step === "bank") continue;
        expect(() => act(s, { type: "boersengang", startupId: r.id, move: "wahl", wahl: "markt" })).toThrow();
        s = monat(monat(s));
      }
      const offer = s.exits.find((e) => e.startupId === r.id && e.ipo);
      if (offer) angebote++;
      else expect(s.mails.some((m) => m.subject.includes("Börsengang abgesagt"))).toBe(true);
    }
    expect(angebote).toBeGreaterThanOrEqual(4);
  });
});

describe("Hilfe aus eigenen Firmen", () => {
  it("der Pilotkunde zahlt, und nach drei Monaten steht der Auftrag in den Zahlen oder der Test ist gescheitert", () => {
    const r = riese();
    const start = r.s.startups.find((x) => x.status === "offered" && !x.flags.includes("mittelstand"))!;
    let s = act({ ...r.s, cash: 9_000_000 }, { type: "invest", startupId: start.id });
    const von = helpers(s, company(s, start.id)).find((x) => x.id === r.id)!;
    expect(von).toBeDefined();
    expect(pilotRevenue(company(s, start.id), von)).toBeLessThanOrEqual(company(s, start.id).metrics.revenue * 0.3 + 100);
    expect(helpChance({ ...company(s, start.id), sector: von.sector }, von, "kunde")).toBeGreaterThan(helpChance({ ...company(s, start.id), sector: "anders" }, von, "kunde"));
    const kasse = company(s, r.id).metrics.cash;
    s = act(s, { type: "konzernhilfe", startupId: start.id, art: "kunde", von: r.id });
    expect(company(s, r.id).metrics.cash).toBeLessThan(kasse);
    expect(() => act(s, { type: "konzernhilfe", startupId: start.id, art: "leute", von: r.id })).toThrow();
    s = monat(monat(monat(s)));
    expect(company(s, start.id).hilfe).toBeUndefined();
    expect(s.mails.some((m) => /Aus dem Test wird ein Auftrag|Test gescheitert/.test(m.subject))).toBe(true);
    expect(() => act(s, { type: "konzernhilfe", startupId: start.id, art: "kunde", von: r.id })).toThrow(/Jahr/);
  });
});

describe("Der Fonds kauft selbst", () => {
  const fonds = (size: number): FundState => ({ id: "fonds2", no: 2, name: "Dein Fonds II", size, cash: size, invested: 0, returned: 0, raised: 1, fees: 0, pref: 0, carryPaid: 0, wf: true, ends: 121 });
  it("zahlt bis 90 % des Eigenkapitals, und du führst die Firma trotzdem", () => {
    const g = ownedGame(6, 4, 9_000_000);
    let s: GameState = { ...g.state, cash: 9_000_000, reputation: 90, familyOffice: 1, funds: { ...(g.state.funds ?? { later: [], votes: [], trust: 60 }), later: [fonds(40_000_000)] } as never };
    const deal = addDeal(s, 9_000_000).id;
    const offer = coInvestOfferRead(s, { stake: company(s, deal).offer!.stake })!;
    expect(coInvestAmount(offer, 5_000_000, true)).toBe(4_500_000);
    expect(coInvestAmount(offer, 5_000_000, true)).toBeGreaterThan(coInvestAmount(offer, 5_000_000));
    s = act(s, { type: "acquire", targetId: deal, bid: "ask", bank: 0.4, vendor: 0, earnout: 0, fundLead: true });
    const x = company(s, deal);
    expect(x.stake).toBeLessThan(50);
    expect(x.capTable.find((h) => h.id === fundId(fonds(1)))!.pct).toBeGreaterThan(50);
    expect(controlPct(x)).toBeGreaterThan(90);
    expect(zukaufSperre(s, x) ?? "").not.toContain("Mehrheit");
  });
  it("nach Fonds III geht es weiter, mit größeren Zielen", () => {
    const s = { ...newGame(4), reputation: 95, funds: { later: [2, 3].map((no) => ({ ...fonds(200_000_000), id: `fonds${no}`, no })), votes: [], trust: 60 } } as never as GameState;
    expect(targetSize(s, 4)).toBeGreaterThan(200_000_000);
  });
});
