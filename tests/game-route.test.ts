import { describe, expect, it } from "vitest";
import { applyAction, closeMonth, daysLeft, newGame } from "@/lib/game/engine";
import { befundVon, drawOffers } from "@/lib/game/estate";
import { shareholderVote } from "@/lib/game/captable";
import { halte, videoHonorar } from "@/lib/game/route";
import { rundreise } from "@/lib/game/route-regeln";
import { cityOf, gigHalt, heimwege, LEIH, reisePauschale, steuerVon, travelOptions, vehicleOf } from "@/lib/game/travel";
import { weiterView } from "@/lib/weiter-view";
import { routeView } from "@/lib/route-view";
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

  it("zahlt jede Strecke einzeln, von dort, wo du gerade bist, und am Ende den Heimweg", () => {
    const s = spiel(gig("a", "hamburg"), gig("b", "berlin"));
    const einzeln = [zug(s, "a"), zug(s, "b")];
    expect(einzeln.map((w) => w.days)).toEqual([1, 1]);
    let t = applyAction(s, { type: "gig", gigId: "a", travel: "bahn2" }).state;
    expect(t.route!.hier).toMatchObject({ ort: "Hamburg", weg: "bahn2" });
    expect(s.cash - t.cash).toBe(einzeln[0]!.cost);
    const weiter = zug(t, "b");
    expect(weiter.cost).toBeLessThan(einzeln[1]!.cost);
    t = applyAction(t, { type: "gig", gigId: "b", travel: "bahn2" }).state;
    expect(t.daysUsed).toBe(2 + 2 + 1);
    expect(t.route!.fahrten.map((f) => [f.ort, f.tage])).toEqual([["Hamburg", 1], ["Berlin", 0]]);
    const heim = heimwege(t)[0]!;
    expect(heim.id).toBe("bahn2");
    const vorher = t.cash;
    t = applyAction(t, { type: "route", move: "heim" }).state;
    expect(vorher - t.cash).toBe(heim.cost);
    expect(t.route!.hier).toBeUndefined();
    expect(t.route!.tour).toBe(2);
    // Von Ort zu Ort kostet weniger, als zweimal hin und zurück zu fahren.
    expect(s.cash - t.cash).toBeLessThan(2 * (einzeln[0]!.cost + einzeln[1]!.cost));
    expect(() => applyAction(t, { type: "route", move: "heim" })).toThrow(/schon zuhause/);
  });

  it("bringt dich am Monatsende von selbst nach Hause und nennt den Preis", () => {
    const t = structuredClone(applyAction(spiel(gig("a", "hamburg")), { type: "gig", gigId: "a", travel: "bahn2" }).state);
    const preis = heimwege(t)[0]!.cost;
    const r = closeMonth(t);
    expect(r.notes.join()).toContain(`Von Hamburg nach Hause: Zug, 2. Klasse, ${preis} €`);
    expect(t.route).toBeUndefined();
  });

  it("fliegt mit dem Jet weiter, der dort steht; wer umsteigt, zahlt seinen Leerflug", () => {
    const s = { ...spiel(gig("a", "muenchen"), gig("b", "dubai"), gig("c", "berlin")), garage: ["g700", "m4", "fahrer"], reputation: 95, cash: 5_000_000 };
    let t = applyAction(s, { type: "gig", gigId: "a", travel: "g700" }).state;
    const wege = travelOptions(t, t.gigs.find((g) => g.id === "c")!);
    expect(wege.some((w) => w.id === "m4" || w.id === "fahrer")).toBe(false);
    expect(wege.find((w) => w.id === "g700")!.bringen).toBeUndefined();
    expect(wege.find((w) => w.id === "bahn2")!.bringen).toBeGreaterThan(5_000);
    // Von München nach Dubai, von dort nach Hause: zwei Flüge, zusammen so viel wie ein Hin- und Rückflug.
    t = applyAction(t, { type: "gig", gigId: "b", travel: "g700" }).state;
    expect(t.route!.hier!.ort).toBe("Dubai");
    const nach = heimwege(t)[0]!;
    expect(nach.id).toBe("g700");
    expect(nach.days).toBe(0);
    const km = 5_000;
    expect(nach.cost).toBeGreaterThan((vehicleOf("g700")!.fern! * km) / 2 - 3_000);
  });

  it("legt beim Aufbruch fest, wer fährt: Der Wagen am Flughafen passt dazu und bleibt für die ganze Reise", () => {
    const s = { ...spiel(gig("a", "muenchen"), gig("b", "berlin")), garage: ["g700", "m4"], reputation: 95, cash: 5_000_000 };
    const jet = (x: GameState, id: string) => travelOptions(x, x.gigs.find((g) => g.id === id)!).find((w) => w.id === "g700")!;
    expect(jet(s, "a").leih).toBe(LEIH.fahrer.wagen);
    const selbst = applyAction(s, { type: "chooseRide", vehicleId: "m4", driven: false }).state;
    expect(jet(selbst, "a").leih).toBe(LEIH.selbst.wagen);
    expect(jet(s, "a").cost - jet(selbst, "a").cost).toBe(LEIH.fahrer.kosten - LEIH.selbst.kosten);
    let t = applyAction(selbst, { type: "gig", gigId: "a", travel: "g700" }).state;
    t = { ...t, ride: { id: "m4", driven: true } };
    expect(steuerVon(t)).toBe("selbst");
    expect(jet(t, "b").leih).toBe(LEIH.selbst.wagen);
  });

  it("zwei Termine am selben Ort: Der Jet bleibt stehen, der Wagen ist schon da", () => {
    const s = { ...spiel(gig("a", "muenchen"), gig("b", "muenchen")), garage: ["g700"], reputation: 95, cash: 5_000_000 };
    let t = applyAction(s, { type: "gig", gigId: "a", travel: "g700" }).state;
    const w = travelOptions(t, t.gigs.find((g) => g.id === "b")!).find((x) => x.id === "leih")!;
    expect(w).toMatchObject({ cost: 0, days: 0 });
    t = applyAction(t, { type: "gig", gigId: "b", travel: "leih" }).state;
    expect(t.route!.hier).toMatchObject({ ort: "München", weg: "g700" });
  });

  it("zeigt nach dem Termin die nächsten Ziele und den Heimweg mit Preis", () => {
    const s = spiel(gig("a", "hamburg"), gig("b", "berlin"), gig("k", "koeln"));
    expect(weiterView(s)).toBeNull();
    const v = weiterView(applyAction(s, { type: "gig", gigId: "a", travel: "bahn2" }).state)!;
    expect(v.ort).toBe("Hamburg");
    expect(v.ziele.map((z) => z.ort)).toEqual(["Berlin"]);
    expect(v.ziele[0]!.wege[0]!.kosten).toBeGreaterThan(0);
    expect(v.heim.wege[0]!.id).toBe("bahn2");
  });

  it("der Kalender rechnet genau das vor, was die Reise dann kostet", () => {
    let t = plane(spiel(gig("a", "hamburg"), gig("b", "berlin")), "a", "b");
    const plan = routeView(t).reise!;
    const vorher = t.cash;
    for (const ort of plan.orte) {
      const g = t.gigs.find((x) => cityOf(x).name === ort)!;
      t = applyAction(t, { type: "gig", gigId: g.id, travel: "bahn2" }).state;
    }
    t = applyAction(t, { type: "route", move: "heim" }).state;
    expect(vorher - t.cash).toBe(plan.kosten);
    expect(plan.kosten).toBeLessThan(plan.allein.kosten);
  });

  it("ab 5 Mio. € zahlt der Kunde die Reise mit, ab 25 Mio. € den Preis eines Jets", () => {
    const s = spiel(gig("a", "muenchen"), gig("k", "koeln"), gig("t", "tokio"));
    const p = (id: string, v: number) => reisePauschale(s, s.gigs.find((g) => g.id === id)!, v);
    expect(p("a", 1_000_000)).toBe(0);
    expect(p("k", 1e9)).toBe(0);
    expect(p("a", 10_000_000)).toBe(500);
    expect(p("a", 1e8)).toBeGreaterThan(8_000);
    expect(p("t", 1e8)).toBeGreaterThan(80_000);
    const mit = { ...s, gigs: s.gigs.map((g) => (g.id === "a" ? { ...g, pauschale: 11_000 } : g)) };
    const lohn = (weg: "video" | "bahn2") => { const t = structuredClone(applyAction(mit, { type: "gig", gigId: "a", travel: weg }).state); return closeMonth(t).income!.consulting - t.gigs.find((g) => g.id === "a")!.fee; };
    expect([lohn("video"), lohn("bahn2")]).toEqual([0, 11_000]);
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
    const r = closeMonth(los);
    expect(r.notes.join()).toMatch(/ausgelassen: Berlin/);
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
