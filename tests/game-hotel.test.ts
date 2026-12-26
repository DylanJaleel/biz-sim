import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ctxOf, netWorth } from "@/lib/game/engine";
import { estateOf, estateRead, extendedCut, marketRate, propertyValue } from "@/lib/game/estate";
import { grossreiseRead } from "@/lib/game/grossreise";
import { bewerber, fallLage, gefuehrt, hotelAufgaben, HOTEL, jahresLauf, mangelOf, monatsLauf, saison, starteBetrieb, warDa, hotelOrt } from "@/lib/game/hotel";
import { hotelGruppe } from "@/lib/game/hotel-gruppe";
import { AUSBAU, DIREKTION, FAELLE, HOTEL_ORTE, MANGEL, NAMEN, SERVICE, type AusbauId } from "@/lib/game/hotel-texte";
import { hausView, hotelBild, hotelsView } from "@/lib/game/hotel-view";
import { mailTask } from "@/lib/game/post-view";
import type { GameState } from "@/lib/game/types";
import { parseAction } from "@/lib/game/validate";
import type { Property } from "@/lib/game/wealth-types";
import { act, close, ownedGame } from "./helpers/owned";

type A = Parameters<typeof act>[1];
function haus(state: GameState, id: string, city = "hamburg", price = 60_000_000): Property {
  const rent = Math.round(price * 0.059);
  return { id, kind: "hotel", name: `Haus ${id}`, city, district: "Mitte", price, costs: price * 0.06, bought: state.month - 14, rent, rent0: rent, condition: 4, condition0: 4, units: 2, area: 22_000, rate0: marketRate(state.month), invested: price * 1.06, anchorShare: 0.92, lease: { tenant: "Nordstern Hotels", grade: "B", share: 0.92, until: state.month + 100 } } as Property;
}
function spiel(orte: string[] = ["hamburg"], seed = 4): GameState {
  const { state } = ownedGame(80, seed);
  state.cash = 400_000_000;
  estateOf(state).owned.push(...orte.map((o, i) => haus(state, `h${i + 1}`, o)));
  return state;
}
const p = (s: GameState, id = "h1") => gefuehrt(s).find((x) => x.id === id)!;
const nimm = (s: GameState, id = "h1") => act(s, { type: "hotel", move: "uebernehmen", id, direktion: bewerber(s, id)[0]! } as A);

describe("Hotels selbst führen", () => {
  it("übernimmt ein verpachtetes Haus gegen Ablöse und rechnet danach mit dem Betrieb", () => {
    const vor = spiel();
    const v = hotelsView(vor).bereit[0]!;
    expect(v.abloese).toBeGreaterThan(0);
    const s = nimm(vor);
    expect(vor.cash - s.cash).toBe(v.abloese + v.uebergang);
    expect(p(s).lease).toBeUndefined();
    const n = close(s);
    expect(p(n).betrieb.verlauf).toHaveLength(1);
    expect(hotelsView(n).haeuser[0]!.belegt).toBeGreaterThan(0.2);
    expect(hausView(n, "h1")!.ausbau).toHaveLength(Object.keys(AUSBAU).length);
  });

  it("lebt von der Saison des Ortes", () => {
    const s = spiel(["palma", "hamburg"]);
    for (const x of estateOf(s).owned) starteBetrieb(s, x, "sato", false);
    const belegt = (id: string, m: number) => monatsLauf(s, p(s, id), m, { ruhe: true }).belegt;
    expect(belegt("h1", 104)).toBeGreaterThan(belegt("h1", 98) + 0.35); // August gegen Februar
    expect(Math.abs(belegt("h2", 104) - belegt("h2", 98))).toBeLessThan(0.35);
    for (const o of Object.values(HOTEL_ORTE)) expect(Array.from({ length: 12 }, (_, i) => saison(o, i + 1)).reduce((a, b) => a + b, 0) / 12).toBeCloseTo(1, 0);
  });

  it("belohnt keinen Preis und keinen Service in jeder Stadt, und der Ausbau ist kein Geschenk", () => {
    const beste = new Set<string>();
    for (const city of Object.keys(HOTEL_ORTE)) {
      const s = spiel([city]);
      const h = starteBetrieb(s, estateOf(s).owned[0]!, "sato", false);
      const v = hausView(s, h.id)!;
      const [k] = Object.entries(v.stufen).sort((a, b) => b[1].ergebnis - a[1].ergebnis)[0]!;
      beste.add(k);
      for (const a of v.ausbau) expect(a.rendite, `${city} ${a.id}`).toBeLessThan(30);
    }
    expect(beste.size).toBeGreaterThan(2);
  });

  it("macht aus Mängeln Hinweise: suchen, finden, beheben", () => {
    let s = nimm(spiel());
    p(s).betrieb.mangel = { id: MANGEL[0]!.id, seit: s.month };
    const wo = mangelOf(MANGEL[0]!.id).wo;
    const falsch = (["zimmer", "empfang", "kueche", "technik"] as const).find((x) => x !== wo)!;
    expect(p(act(s, { type: "hotel", move: "suchen", id: "h1", wo: falsch } as A)).betrieb.mangel!.gefunden).toBeUndefined();
    s = act(s, { type: "hotel", move: "suchen", id: "h1", wo } as A);
    expect(hausView(s, "h1")!.mangel!.kosten).toBeGreaterThan(0);
    expect(hotelAufgaben(s)).toBe(1);
    expect(() => act(s, { type: "hotel", move: "suchen", id: "h1", wo } as A)).toThrow();
    s = act(s, { type: "hotel", move: "beheben", id: "h1" } as A);
    expect(p(s).betrieb.mangel).toBeUndefined();
    // Selbst dort gewesen: Du siehst alles.
    p(s).betrieb.mangel = { id: MANGEL[1]!.id, seit: s.month };
    warDa(s, p(s));
    expect(p(s).betrieb.mangel!.gefunden).toBe(true);
  });

  it("jeder Fall hat drei Wege mit Folgen, und jeder ist spielbar", () => {
    for (const f of FAELLE) {
      expect(f.wahl).toHaveLength(3);
      for (let i = 0; i < 3; i++) {
        const s = nimm(spiel());
        p(s).betrieb.fall = { id: f.id, bis: s.month + 2 };
        const n = act(s, { type: "hotel", move: "fall", id: "h1", wahl: i } as A);
        expect(p(n).betrieb.fall, f.id).toBeUndefined();
        expect(JSON.stringify(p(n).betrieb), `${f.id} ${i}`).not.toBe(JSON.stringify(p(s).betrieb));
      }
    }
    // Für jede Stadt gibt es genug Fälle für mehrere Jahre.
    for (const city of Object.keys(HOTEL_ORTE)) {
      const s = spiel([city]);
      const h = starteBetrieb(s, estateOf(s).owned[0]!, "sato", false);
      expect(FAELLE.filter((f) => !f.wenn || f.wenn(fallLage(s, h))).length, city).toBeGreaterThan(9);
    }
  });

  it("läuft zehn Jahre ohne Zahlenfehler, auch wenn sich niemand kümmert", () => {
    let s = nimm(spiel(["palma"]));
    for (let i = 0; i < 120; i++) s = close(s);
    const h = estateRead(s).owned.find((x) => x.id === "h1")!;
    expect(h).toBeDefined();
    expect(Number.isFinite(netWorth(s))).toBe(true);
    if (h.betrieb) {
      expect(h.betrieb.verlauf.length).toBeLessThanOrEqual(HOTEL.verlauf);
      expect(h.betrieb.ruf).toBeGreaterThan(20);
      expect(h.betrieb.ruf).toBeLessThan(80);
      expect(h.betrieb.log.length).toBeGreaterThan(3);
    }
  }, 120_000);

  it("ist ein geführtes Haus gut, ist es auch mehr wert", () => {
    const s = spiel();
    const h = starteBetrieb(s, estateOf(s).owned[0]!, "sato", false);
    const wert = (g: number) => propertyValue({ ...h, betrieb: { ...h.betrieb, guete: g } }, s.month);
    expect(wert(1.2)).toBeGreaterThan(wert(1) * 1.04);
    expect(wert(0.6)).toBeLessThan(wert(1) * 0.9);
  });

  it("verlangt Bewertung und Service für große Namen und nimmt sie wieder ab", () => {
    let s = nimm(spiel());
    p(s).betrieb.ruf = 60;
    expect(hausView(s, "h1")!.namen.find((n) => n.id === "fourseasons")!.sperre).toBeTruthy();
    p(s).betrieb.ruf = 95;
    p(s).betrieb.service = "erstklassig";
    p(s).condition = 5;
    s = act(s, { type: "hotel", move: "name", id: "h1", name: "fourseasons" } as A);
    expect(() => act(s, { type: "hotel", move: "fuehren", id: "h1", hoch: 0, ruhig: 0, service: "knapp" } as A)).toThrow(NAMEN.fourseasons.name);
    p(s).betrieb.ruf = 55;
    expect(p(close(s)).betrieb.name).toBe("ohne");
  });

  it("verpachtet wieder, und das Haus zahlt danach normale Pacht", () => {
    let s = nimm(spiel());
    s = act(s, { type: "hotel", move: "verpachten", id: "h1" } as A);
    const h = estateRead(s).owned[0]!;
    expect(h.betrieb).toBeUndefined();
    expect(h.lease!.until).toBeGreaterThan(s.month + 150);
  });

  it("gründet ab drei Häusern eine Gruppe, die eine echte Firma ist", () => {
    let s = spiel(["hamburg", "wien", "frankfurt"]);
    for (const x of estateOf(s).owned) starteBetrieb(s, x, DIREKTION[estateOf(s).owned.indexOf(x)]!.id, false);
    const gruenden = { type: "hotelgruppe", move: "gruenden", name: "Hansa Hotels", haeuser: ["h1", "h2", "h3"], payer: "p" } as A;
    expect(() => act(s, gruenden)).toThrow(/Monate/);
    for (let i = 0; i < 13; i++) {
      for (const x of gefuehrt(s)) if (x.betrieb.fall) s = act(s, { type: "hotel", move: "fall", id: x.id, wahl: 0 } as A);
      s = close(s);
    }
    const vorher = netWorth(s);
    s = act(s, gruenden);
    const g = hotelGruppe(s)!;
    expect(g.stake).toBe(100);
    expect(g.metrics.revenue * 12).toBeGreaterThan(10_000_000);
    expect(estateRead(s).owned.every((x) => x.gruppe === g.id && !x.betrieb && x.lease!.tenant === g.name)).toBe(true);
    // Trennen von Haus und Betrieb schafft Wert, aber nicht aus dem Nichts.
    expect(netWorth(s) / vorher).toBeGreaterThan(0.93);
    expect(netWorth(s) / vorher).toBeLessThan(1.25);
    for (let i = 0; i < 24; i++) s = close(s);
    expect(s.startups.find((x) => x.id === g.id)!.metrics.revenue).toBeGreaterThan(g.metrics.revenue * 0.6);
  }, 120_000);

  it("kostet eine Holding die erweiterte Kürzung", () => {
    let s = act(spiel(), { type: "holding", move: "found" } as A);
    const id = s.holdings![0]!.id;
    s.holdings![0]!.cash = 50_000_000;
    estateOf(s).owned[0]!.owner = id;
    expect(extendedCut(s, id)).toBe(true);
    const cash = s.cash;
    s = nimm(s);
    expect(s.cash).toBe(cash); // die Holding zahlt
    expect(extendedCut(s, id)).toBe(false);
  });

  it("nimmt nur gültige Züge an, und die Post führt dorthin", () => {
    expect(parseAction({ type: "hotel", move: "fall", id: "h1", wahl: 7 })).toBeNull();
    expect(parseAction({ type: "hotel", move: "fuehren", id: "h1", hoch: 0, ruhig: -10, service: "gut" })).toMatchObject({ hoch: 0 });
    expect(parseAction({ type: "hotel", move: "ausbau", id: "h1", ausbau: "casino" })).toBeNull();
    expect(parseAction({ type: "hotelgruppe", move: "gruenden", name: "X", haeuser: "h1", payer: "p" })).toBeNull();
    let s = nimm(spiel());
    p(s).betrieb.letzter = -20;
    for (let i = 0; i < 40 && !p(s).betrieb.fall; i++) s = close(s);
    const m = s.mails.find((x) => x.action === "hotel" && x.subject.includes(FAELLE.find((f) => f.id === p(s).betrieb.fall!.id)!.titel))!;
    expect(mailTask(s, m)).not.toBeNull();
  }, 60_000);

  it("Texte sind vollständig", () => {
    expect(new Set(FAELLE.map((f) => f.id)).size).toBe(FAELLE.length);
    for (const a of Object.keys(AUSBAU) as AusbauId[]) expect(existsSync(`public/boardroom/${AUSBAU[a].bild}.webp`), a).toBe(true);
    for (let i = 0; i < 40; i++) for (const b of Object.values(hotelBild({ id: `x${i}` }))) expect(existsSync(`public/boardroom/${b}.webp`), b).toBe(true);
    expect(Object.keys(SERVICE)).toHaveLength(3);
    expect(hotelOrt("nirgendwo")).toBe(HOTEL_ORTE.hamburg);
    expect(ctxOf(spiel()).worth()).toBeGreaterThan(0);
    expect(grossreiseRead(spiel())).toBeDefined();
    const s = spiel();
    expect(jahresLauf(s, starteBetrieb(s, estateOf(s).owned[0]!, "sato", false)).ergebnis).toBeGreaterThan(0);
  });
});
