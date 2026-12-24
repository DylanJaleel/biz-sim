import { describe, expect, it } from "vitest";
import { applyAction, closeMonth, daysLeft, newGame } from "@/lib/game/engine";
import { befundVon, drawOffers } from "@/lib/game/estate";
import { shareholderVote } from "@/lib/game/captable";
import { fahrtZu } from "@/lib/game/fahrt";
import { halte, videoHonorar } from "@/lib/game/route";
import { etappe, rundreise, ROUTE } from "@/lib/game/route-regeln";
import { gigHalt, travelOptions } from "@/lib/game/travel";
import { close, company, ownedGame } from "./helpers/owned";
import type { GameState, Gig, Round } from "@/lib/game/types";

const gig = (id: string, city: string, extra: Partial<Gig> = {}): Gig =>
  ({ id, month: 1, kind: "workshop", title: `Auftrag ${id}`, client: "Kunde", text: "", days: 2, fee: 4_000, reputation: 1, status: "offered", city, ...extra }) as Gig;

function spiel(...gigs: Gig[]): GameState {
  const s = newGame(77);
  s.cash = 50_000;
  s.gigs = gigs.map((g) => ({ ...g, month: s.month }));
  return s;
}
const zug = (s: GameState, id: string) => travelOptions(s, s.gigs.find((g) => g.id === id)!).find((o) => o.id === "bahn2")!;
const plane = (s: GameState, ...ids: string[]) => applyAction(s, { type: "route", move: "plan", ids: ids.map(gigHalt) }).state;

describe("Monatsroute", () => {
  it("findet die kürzeste Runde, egal in welcher Reihenfolge die Orte stehen", () => {
    const s = spiel();
    const a = rundreise(s, ["München", "Hamburg", "Berlin"]);
    const b = rundreise(s, ["Berlin", "München", "Hamburg"]);
    expect(a.km).toBe(b.km);
    expect(a.km).toBeLessThan(2 * (425 + 575 + 575));
    expect(a.folge[1]).toBe("Berlin");
  });

  it("teilt Weg und Reisetag: zwei Orte zusammen kosten weniger als zwei einzelne Reisen", () => {
    const s = spiel(gig("a", "hamburg"), gig("b", "berlin"));
    const einzeln = [zug(s, "a"), zug(s, "b")];
    expect(einzeln.map((w) => w.days)).toEqual([1, 1]);
    let t = plane(s, "a", "b");
    const vorher = t.cash;
    t = applyAction(t, { type: "gig", gigId: "a", travel: "bahn2" }).state;
    t = applyAction(t, { type: "gig", gigId: "b", travel: "bahn2" }).state;
    expect(t.daysUsed).toBe(2 + 2 + 1);
    expect(vorher - t.cash).toBeLessThan(einzeln[0]!.cost + einzeln[1]!.cost);
    expect(t.route!.fahrten.map((f) => f.tage)).toEqual([1, 0]);
    // Die Runde ist zu Ende: Ein dritter Ort beginnt eine neue Reise.
    expect(t.route!.plan).toEqual([]);
    expect(t.route!.tour).toBe(2);
  });

  it("zählt zusammen genau die Kilometer der Runde und nie mehr als einzeln", () => {
    const s = plane(spiel(gig("a", "hamburg"), gig("b", "berlin")), "a", "b");
    const a = etappe(s, gigHalt("a"), "Hamburg", 425)!;
    const b = etappe(s, gigHalt("b"), "Berlin", 575)!;
    expect(Math.abs(a.km + b.km - rundreise(s, ["Hamburg", "Berlin"]).km / 2)).toBeLessThanOrEqual(10);
    expect(a.km).toBeLessThanOrEqual(425);
    expect(b.km).toBeLessThanOrEqual(575);
  });

  it("lässt allein zwei Orte zu, mit Assistenz mehr", () => {
    const s = spiel(gig("a", "hamburg"), gig("b", "berlin"), gig("c", "muenchen"));
    expect(() => plane(s, "a", "b", "c")).toThrow(/zwei Orte/);
    s.assistenz = { id: "winkelmann", stufe: 0, gehalt: 5_000, seit: 1, bindung: 50 } as unknown as GameState["assistenz"];
    expect(plane(s, "a", "b", "c").route!.plan).toHaveLength(3);
    const v = applyAction(s, { type: "route", move: "vorschlag" }).state;
    expect(v.route!.plan.length).toBeGreaterThanOrEqual(2);
  });

  it("nimmt keine Termine in der Nähe, auf anderen Kontinenten oder erfundene", () => {
    const s = spiel(gig("a", "koeln"), gig("b", "newyork"));
    expect(() => plane(s, "a")).toThrow();
    expect(() => plane(s, "b")).toThrow();
    expect(() => plane(s, "x")).toThrow();
  });

  it("berechnet einen ausgelassenen Halt zur Hälfte, aber nur, wenn du unterwegs warst", () => {
    const base = spiel(gig("a", "hamburg"), gig("b", "berlin"));
    const nie = structuredClone(plane(base, "a", "b"));
    closeMonth(nie);
    expect(nie.reports.at(-1)!.notes.join()).not.toMatch(/ausgelassen/);
    const los = structuredClone(applyAction(plane(base, "a", "b"), { type: "gig", gigId: "a", travel: "bahn2" }).state);
    const kosten = Math.round(fahrtZu(los, gigHalt("b"), "Berlin").cost * ROUTE.storno);
    const r = closeMonth(los);
    expect(r.notes.join()).toContain(`${kosten.toLocaleString("de-DE")} €`);
    expect(los.route).toBeUndefined();
  });
});

describe("Per Video oder vor Ort", () => {
  it("per Video: kein Reisetag, weniger Honorar, kein Ruf", () => {
    const s = spiel(gig("a", "hamburg"), gig("t", "hamburg", { kind: "turnaround" }));
    const t = applyAction(s, { type: "gig", gigId: "a", travel: "video" }).state;
    const g = t.gigs.find((x) => x.id === "a")!;
    expect(t.daysUsed).toBe(2);
    expect(t.cash).toBe(s.cash);
    expect(g.fee).toBe(videoHonorar(s.gigs[0]!));
    expect((g.reputation ?? 0) + g.trip!.reputation).toBe(0);
    expect(() => applyAction(s, { type: "gig", gigId: "t", travel: "video" })).toThrow(/vor Ort/);
  });

  it("vor Ort stimmt ein Zweifler um, ein Fonds nicht", () => {
    const s = newGame(77);
    const firma = { ...s.startups[0]!, stake: 30, capTable: [{ id: "ang", name: "Angel", kind: "angel", pct: 25 }, { id: "vc", name: "Fonds", kind: "vc", pct: 45 }] } as GameState["startups"][number];
    firma.metrics = { ...firma.metrics, cash: 1e7 };
    const runde = { id: "r", down: true, preMoney: 1e6, amount: 1e5 } as Round;
    const video = shareholderVote(runde, firma, "go");
    const dort = shareholderVote(runde, firma, "go", true);
    expect(video.ballots.find((b) => b.id === "ang")!.vote).toBe("no");
    expect(dort.ballots.find((b) => b.id === "ang")!.vote).toBe("go");
    expect(dort.ballots.find((b) => b.id === "vc")!.vote).toBe("no");
    expect([video.approved, dort.approved]).toEqual([false, true]);
  });
});

describe("Besichtigung", () => {
  function mitMangel() {
    for (let i = 0; i < 60; i++) {
      const s = newGame(1000 + i);
      s.cash = 5_000_000;
      s.reputation = 90;
      const offers = drawOffers(s, 1).filter((x) => x.kind !== "penthouse");
      const o = offers.find((x) => befundVon(s, x).art === "mangel");
      if (!o) continue;
      s.wealth = { ...s.wealth, estate: { offers, offersMonth: 1, owned: [], record: { bought: 0, sold: 0 } } } as unknown as GameState["wealth"];
      return { s, o };
    }
    throw new Error("kein Angebot mit Mangel");
  }
  it("findet den Mangel und senkt den Preis; ungesehen kommt später die teurere Rechnung", () => {
    const { s, o } = mitMangel();
    const b = befundVon(s, o);
    const t = applyAction(s, { type: "estate", move: "visit", offerId: o.id }).state;
    const danach = t.wealth!.estate!.offers.find((x) => x.id === o.id)!;
    expect(danach.price).toBe(o.price - b.betrag);
    expect(daysLeft(t)).toBeLessThan(daysLeft(s));
    expect(halte(t).some((h) => h.id === `objekt|${o.id}`)).toBe(false);
    expect(() => applyAction(t, { type: "estate", move: "visit", offerId: o.id })).toThrow(/schon besichtigt/);
    const blind = applyAction(s, { type: "estate", move: "buy", offerId: o.id, ltv: 0, binding: 10, ungesehen: true }).state;
    const p = blind.wealth!.estate!.owned[0]!;
    expect(p.mangel!.betrag).toBeGreaterThan(b.betrag);
    const offen = applyAction(t, { type: "estate", move: "buy", offerId: o.id, ltv: 0, binding: 10, ungesehen: true }).state;
    expect(offen.wealth!.estate!.owned[0]!.mangel).toBeUndefined();
  });
});

describe("Zahlentag und Quartalsrunde", () => {
  it("bringt dich zum Saal am Sitz der Firma und bucht die Reise", () => {
    const g = ownedGame(7);
    company(g.state, g.id).names.city = "Hamburg";
    const s = close(g.state);
    const tag = s.results!.day!;
    expect(halte(s).find((h) => h.art === "zahlen")!.ort).toBe("Hamburg");
    const t = applyAction(s, { type: "results", move: "stage", forecast: tag.consensus, vorOrt: true }).state;
    expect(t.route!.fahrten.map((f) => f.ort)).toEqual(["Hamburg"]);
    expect(t.cash).toBeLessThan(s.cash);
    expect(t.daysUsed).toBe(s.daysUsed + t.route!.fahrten[0]!.tage);
  });
});

describe("Halte", () => {
  it("listet Versammlungen mit dem Ort der Firma", () => {
    const s = spiel(gig("a", "hamburg"));
    expect(halte(s).map((h) => h.id)).toContain("gig|a");
  });
});
