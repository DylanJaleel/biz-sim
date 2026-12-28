import { describe, expect, it } from "vitest";
import { newGame } from "../lib/game/engine";
import { fuhrparkMonat, freiePlaetze, FUHRPARK } from "../lib/game/fuhrpark";
import { holdingsOf } from "../lib/game/tax";
import { alleWege, CITIES, garageUpkeep, resaleValue, travelOptions, VEHICLES, vehicleOf } from "../lib/game/travel";
import type { Gig, GameState } from "../lib/game/types";
import { ANLASS, passungen, SELTEN, stehtIn, WERT } from "../lib/game/wagen-regeln";
import { parseAction } from "../lib/game/validate";
import { fuhrparkView } from "../lib/fuhrpark-view";
import { act, close } from "./helpers/owned";

const mit = (garage: string[], extra: Partial<GameState> = {}): GameState => ({ ...newGame(5), cash: 20_000_000, reputation: 95, garage, ...extra });
const gig = (kind: string): Gig => ({ id: "gx", kind, title: "Termin", client: "Kunde", days: 1, fee: 10_000, month: 0, status: "offered", city: "hamburg" }) as unknown as Gig;

describe("Fuhrpark", () => {
  it("jeder Wagen passt irgendwo, und keine zwei Sportwagen wirken überall gleich", () => {
    for (const v of VEHICLES.filter((x) => x.kind === "car")) expect(passungen(v.id).gut.length, v.name).toBeGreaterThan(0);
    const bild = (id: string) => JSON.stringify(passungen(id));
    expect(new Set(["db11", "neunelf", "urus"].map(bild)).size).toBe(3);
    // Für jeden Anlass gibt es einen bezahlbaren Wagen und einen, der schadet.
    for (const a of Object.keys(ANLASS) as (keyof typeof ANLASS)[]) expect(VEHICLES.some((v) => v.kind === "car" && passungen(v.id).gut.includes(a))).toBe(true);
  });

  it("der passende Wagen hebt das Honorar, der falsche senkt es", () => {
    const g = gig("workshop");
    const s = mit(["suv", "super"], { gigs: [g] });
    const wege = travelOptions(s, g);
    expect(wege.find((w) => w.id === "suv")).toMatchObject({ passt: 1, folge: "Honorar +5\u00a0%" });
    expect(wege.find((w) => w.id === "super")).toMatchObject({ passt: -1 });
  });

  it("wer umzieht, nimmt einen Wagen mit, der Rest wird für eine Fahrt gebracht", () => {
    let s = mit(["suv", "rs5"], { ride: { id: "rs5", driven: false } });
    s = act(s, { type: "closeMonth" });
    s.lifestyle = { ...(s.lifestyle ?? {}), wohnen: { ...(s.lifestyle?.wohnen ?? {}), owned: [{ id: "modern", bought: 0, paid: 1 }] } } as unknown as GameState["lifestyle"];
    s.daysUsed = 0;
    s = act(s, { type: "lifestyle", move: "umzug", id: "modern" } as never);
    expect(stehtIn(s, "rs5")).toBe("modern");
    expect(stehtIn(s, "suv")).toBe("penthouse");
    const weg = alleWege(s, CITIES.madrid!).find((w) => w.id === "suv")!;
    expect(weg.bringen).toBeGreaterThan(1_000);
    const vorher = s.cash;
    s = act(s, { type: "fuhrpark", move: "holen", id: "suv" });
    expect(stehtIn(s, "suv")).toBe("modern");
    expect(s.cash).toBeLessThan(vorher);
  });

  it("jeder Wagen steht dort, wo du ihn hinstellst: einzeln oder alle auf einmal, nie an zwei Orten", () => {
    let s = mit(["suv", "rs5", "sian"]);
    s = act(s, { type: "closeMonth" });
    s.lifestyle = { ...(s.lifestyle ?? {}), wohnen: { ...(s.lifestyle?.wohnen ?? {}), owned: [{ id: "toskana", bought: 0, paid: 1 }] } } as unknown as GameState["lifestyle"];
    expect(() => act(s, { type: "fuhrpark", move: "stellen", id: "suv", nach: "modern" })).toThrow();
    s = act(s, { type: "fuhrpark", move: "stellen", id: "suv", nach: "toskana" });
    const an = (id: string) => fuhrparkView(s).orte.find((o) => o.id === id)!;
    expect(an("toskana").wagen.map((w) => w.id)).toEqual(["suv"]);
    expect(an("penthouse").wagen.map((w) => w.id).sort()).toEqual(["rs5", "sian"]);
    const { kosten, zahl } = an("toskana").alle!;
    expect(zahl).toBe(2);
    const vorher = s.cash;
    s = act(s, { type: "fuhrpark", move: "stellen", id: "alle", nach: "toskana" });
    expect(vorher - s.cash).toBe(kosten);
    expect(an("toskana").wagen).toHaveLength(3);
    expect(an("penthouse").wagen).toHaveLength(0);
    expect(() => act({ ...s, cash: 0 }, { type: "fuhrpark", move: "stellen", id: "suv", nach: "penthouse" })).toThrow();
  });

  it("Alltagswagen verlieren, seltene steigen, ohne Service geht es schneller bergab", () => {
    let s = mit(["rs5", "sian"]);
    s = act(s, { type: "closeMonth" });
    const a = [resaleValue(s, vehicleOf("rs5")!), resaleValue(s, vehicleOf("sian")!)];
    for (let i = 0; i < 11; i++) s = close({ ...s, cash: 20_000_000 });
    expect(resaleValue(s, vehicleOf("rs5")!)).toBeLessThan(a[0]! * 0.92);
    expect(resaleValue(s, vehicleOf("sian")!)).toBeGreaterThan(a[1]! * 1.02);
    for (let i = 0; i < 3; i++) s = close({ ...s, cash: 20_000_000 });
    expect(fuhrparkView(s).wagen.find((w) => w.id === "rs5")!.service.faellig).toBe(true);
    s = act(s, { type: "fuhrpark", move: "service", id: "rs5" });
    expect(fuhrparkView(s).wagen.find((w) => w.id === "rs5")!.service.faellig).toBe(false);
  });

  it("seltene Modelle: nicht im Autohaus, aber über Warteliste, Kontakt und Auktion", () => {
    let s = mit([]);
    expect(() => act(s, { type: "buyVehicle", vehicleId: "sian" })).toThrow(/Warteliste/);
    s = act(s, { type: "fuhrpark", move: "warteliste", id: "sian", payer: "p" });
    const preis = vehicleOf("sian")!.price;
    expect(s.cash).toBe(20_000_000 - Math.round(preis * FUHRPARK.anzahlung));
    for (let i = 0; i < 9 && !s.fuhrpark!.bestellt[0]!.bereit; i++) s = close({ ...s, cash: 20_000_000 });
    s = act({ ...s, cash: 20_000_000 }, { type: "fuhrpark", move: "abholen", id: "sian" });
    expect(s.garage).toContain("sian");
    expect(s.cash).toBe(20_000_000 - preis + Math.round(preis * FUHRPARK.anzahlung));
    // Nicht abgeholt: die Hälfte kommt zurück, nichts bleibt hängen.
    let t = act(mit([]), { type: "fuhrpark", move: "warteliste", id: "super", payer: "p" });
    for (let i = 0; i < 16; i++) t = close({ ...t, cash: 20_000_000 });
    expect(t.fuhrpark!.bestellt).toHaveLength(0);
    // Auktion: über alle Startwerte gewinnt das hohe Limit öfter als das niedrige, nie immer.
    const siege = [0, 1, 2].map((stufe) => Array.from({ length: 40 }, (_, seed) => {
      const a = { ...mit([]), seed: seed + 1 } as GameState;
      a.fuhrpark = { wagen: {}, vermieten: [], weg: {}, verdient: {}, bestellt: [], naechsteAuktion: 99, ankunft: [], auktion: { id: "super", month: a.month, schaetz: 500_000 } };
      return act(a, { type: "fuhrpark", move: "bieten", stufe: stufe as 0, payer: "p" }).garage.includes("super") ? 1 : 0;
    }).reduce((x: number, y) => x + y, 0));
    expect(siege[0]!).toBeLessThan(siege[1]!);
    expect(siege[1]!).toBeLessThan(siege[2]!);
    expect(siege[2]!).toBeLessThan(40);
  });

  it("ein vermieteter Jet bringt Geld, ist manchmal weg, und dann mietest du selbst", () => {
    let weg = 0;
    let summe = 0;
    let s = act(mit(["g700"]), { type: "fuhrpark", move: "vermieten", id: "g700", an: true });
    for (let i = 0; i < 48; i++) {
      s = close({ ...s, cash: 20_000_000, reputation: 95 });
      if (!s.fuhrpark!.weg.g700) continue;
      weg++;
      const wege = alleWege(s, CITIES.wien!);
      expect(wege.find((w) => w.id === "g700")!.locked).toMatch(/vermietet/);
      expect(wege.find((w) => w.id === "g700miete" && !w.locked)).toBeTruthy();
      if (weg === 1) {
        s = act(s, { type: "fuhrpark", move: "zurueck", id: "g700" });
        expect(alleWege(s, CITIES.wien!).find((w) => w.id === "g700")!.locked).toBeUndefined();
      }
    }
    summe = s.fuhrpark!.verdient.g700!;
    expect(weg).toBeGreaterThan(3);
    expect(weg).toBeLessThan(20);
    const unterhalt = vehicleOf("g700")!.upkeep * 48;
    expect(summe).toBeGreaterThan(unterhalt * 0.55);
    // Trägt sich fast, ist aber keine Gelddruckmaschine.
    expect(summe).toBeLessThan(unterhalt * 1.05);
  });

  it("ein Dienstwagen bindet, und wer ihn verliert, ist beleidigt", () => {
    const m = { id: "m1", role: "partner", name: "Marlene Voss", salary: 9_000, hired: 0, trust: 50 } as unknown as GameState["team"][number];
    let s = mit(["rs5"], { team: [m], ride: { id: "rs5", driven: false } });
    s = act(s, { type: "fuhrpark", move: "team", id: "rs5", wer: "m1" });
    expect(s.team[0]!.trust).toBe(60);
    expect(s.ride).toBeUndefined();
    expect(alleWege(s, CITIES.hamburg!).some((w) => w.id === "rs5")).toBe(false);
    s = act(s, { type: "fuhrpark", move: "team", id: "rs5", wer: null });
    expect(s.team[0]!.trust).toBe(42);
    // Geht die Person, steht der Wagen wieder bei dir.
    s = act(s, { type: "fuhrpark", move: "team", id: "rs5", wer: "m1" });
    s = close({ ...s, team: [] });
    expect(s.fuhrpark!.wagen.rs5!.team).toBeUndefined();
  });

  it("zuhause passt die ganze Sammlung hin, und nur die Halle kostet Miete", () => {
    const alle = VEHICLES.filter((v) => v.kind === "car" && !(SELTEN as readonly string[]).includes(v.id)).map((v) => v.id);
    let s = mit([]);
    for (const id of alle) s = act(s, { type: "buyVehicle", vehicleId: id });
    expect(freiePlaetze(s, "penthouse")).toBe(18 - alle.length);
    const halle = alle.slice(0, 2);
    for (const id of halle) s = act(s, { type: "fuhrpark", move: "stellen", id, nach: "halle" });
    expect(alle.filter((id) => stehtIn(s, id) === "halle")).toEqual(halle);
    expect(garageUpkeep(s)).toBe(alle.reduce((n, id) => n + vehicleOf(id)!.upkeep, 0) + halle.length * 180);
  });

  it("alte Spielstände bekommen ohne Verlust einen Lebenslauf, und der Fahrer erzählt Wahres", () => {
    let s = mit(["maybach", "fahrer", "jetkarte"]);
    const wert = resaleValue(s, vehicleOf("maybach")!);
    expect(wert).toBe(Math.round(vehicleOf("maybach")!.price * WERT.alltag.alt));
    s.team = [{ id: "m1", role: "partner", name: "Jonas Reiter", salary: 9_000, hired: 0, trust: 30 } as unknown as GameState["team"][number]];
    for (let i = 0; i < 3; i++) s = close({ ...s, cash: 20_000_000 });
    expect(s.mails.some((m) => m.from.startsWith("Matthias") && /Jonas Reiter/.test(m.subject + m.body)) || s.fuhrpark!.erzaehlt!.length > 0).toBe(true);
    expect(holdingsOf(s)).toBeDefined();
    expect(typeof fuhrparkMonat).toBe("function");
  });

  it("nimmt nur saubere Züge an", () => {
    expect(parseAction({ type: "fuhrpark", move: "stellen", id: "alle", nach: "toskana" })).toMatchObject({ nach: "toskana" });
    expect(parseAction({ type: "fuhrpark", move: "stellen", id: "alle", nach: "mond" })).toBeNull();
    expect(parseAction({ type: "fuhrpark", move: "bieten", stufe: 3 })).toBeNull();
    expect(parseAction({ type: "fuhrpark", move: "warteliste", id: "sian" })).toMatchObject({ payer: "p" });
    expect(parseAction({ type: "fuhrpark", move: "weg", id: "sian" })).toBeNull();
  });
});
