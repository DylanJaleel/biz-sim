import { describe, expect, it } from "vitest";
import { applyAction, netWorth } from "../lib/game/engine";
import { aktienLage, firmaSperre, frageSperre, kiMonatskosten, kiPflegen, kiQuote, risiken, type KiState } from "../lib/game/ki";
import { GEBIET_IDS } from "../lib/game/ki-texte";
import { drehbuch, istBerichtszeit, nachtFirmen } from "../lib/game/nachtboerse";
import { holdingsOf } from "../lib/game/tax";
import type { GameAction, GameState } from "../lib/game/types";
import { modellVon } from "../lib/game/modell";
import { parseAction } from "../lib/game/validate";
import { kiView } from "../lib/ki-view";
import { monitorView } from "../lib/monitor-view";
import { ownedGame } from "./helpers/owned";

const spiel = (seed = 3): GameState => ({ ...ownedGame(5, seed).state, cash: 90_000_000 });
const zug = (s: GameState, a: GameAction) => applyAction(s, a).state;
const bau = (s: GameState) => zug(s, { type: "ki", move: "bauen", name: "Ada", payer: "p" });
const mit = (s: GameState, k: Partial<KiState>): GameState => ({ ...s, ki: { ...s.ki!, ...k } });
const monat = (s: GameState) => zug({ ...s, cash: 90_000_000 }, { type: "closeMonth" });

describe("Deine KI", () => {
  it("bauen kostet genau den Preis, nur einmal und erst ab 10 Mio. €", () => {
    const s = spiel();
    const n = bau(s);
    expect(s.cash - n.cash).toBe(400_000);
    expect(() => bau(n)).toThrow(/schon eine KI/);
    expect(() => bau(ownedGame(5, 3, 1_000_000).state)).toThrow(/Vermögen/);
    expect(() => zug(s, { type: "ki", move: "bauen", name: "<b>", payer: "p" })).toThrow(/Name/);
    expect(() => zug(s, { type: "ki", move: "bauen", name: "Ada", payer: "gibtsnicht" })).toThrow(/Konto/);
  });

  it("beantwortet eine Frage im Monat und klärt sie nach sechs Monaten", () => {
    let s = zug(bau(spiel()), { type: "ki", move: "frage", gebiet: "aktie" });
    const a = s.ki!.akten[0]!;
    expect(aktienLage(s).some((x) => x.id === a.ziel)).toBe(true);
    expect(a.urteil).toBeUndefined();
    expect(() => zug(s, { type: "ki", move: "frage", gebiet: "eigene" })).toThrow(/Ein Auftrag im Monat/);
    for (let i = 0; i < 6; i++) s = monat(s);
    expect(s.ki!.akten[0]!.urteil).toBeDefined();
    expect(s.ki!.urteile).toBe(1);
    expect(s.ki!.faelle.aktie).toBe(1);
    expect(s.mails.some((m) => m.from === "Ada" && /recht|falsch/.test(m.subject))).toBe(true);
  });

  it("verrät der Seite nicht, ob eine offene Antwort stimmt", () => {
    let s = bau(spiel());
    while (!istBerichtszeit(s.month)) s = monat(s);
    s = zug(s, { type: "ki", move: "frage", gebiet: "nacht", ziel: nachtFirmen(s)[0]!.id });
    expect(s.ki!.akten[0]!.wahr).toBeDefined();
    expect(JSON.stringify([kiView(s), monitorView(s).ki])).not.toMatch(/"wahr"|"mass"/);
    const d = drehbuch(s.seed, s.month, nachtFirmen(s)[0]!);
    const nr = s.ki!.akten[0]!.hinweis;
    expect(s.ki!.akten[0]!.wahr).toBe(nr === undefined ? d.hinweise.every((h) => h.stimmt !== false) : d.hinweise[nr]!.stimmt === false);
    s = monat(s);
    expect(s.ki!.akten[0]!.urteil?.richtig).toBe(s.ki!.akten[0]!.wahr);
  });

  it("wird mit Ausbau und Fällen besser, an der Börse nie über drei von vier", () => {
    const k = bau(spiel()).ki!;
    const voll = { ...k, stufe: 4, faelle: { aktie: 99, firma: 99, eigene: 99, nacht: 99 } };
    for (const g of GEBIET_IDS) expect(kiQuote(voll, g)).toBeGreaterThan(kiQuote(k, g));
    expect(kiQuote(k, "firma")).toBeCloseTo(0.6);
    expect(kiQuote(voll, "firma")).toBeCloseTo(0.85);
    expect(kiQuote(voll, "aktie")).toBeLessThan(0.75);
    expect(kiQuote({ ...voll, firma: "x" }, "firma")).toBeLessThanOrEqual(0.66);
  });

  it("baut aus, kostet laufend und pausiert, wenn das Geld fehlt", () => {
    let s = zug(bau(spiel()), { type: "ki", move: "ausbau" });
    expect(() => zug(s, { type: "ki", move: "ausbau" })).toThrow(/läuft schon/);
    const vorher = s.ki!.gezahlt;
    s = monat(monat(s));
    expect(s.ki!.stufe).toBe(1);
    expect(s.ki!.gezahlt).toBeGreaterThan(vorher);
    s = zug(s, { type: "ki", move: "pause" });
    expect(kiMonatskosten(s, s.ki!)).toBeLessThan(10_000);
    expect(frageSperre(s)).toMatch(/pausiert/);
    s = zug(s, { type: "ki", move: "pause" });
    expect(frageSperre(s)).toBeNull();
    const arm = applyAction({ ...s, cash: 100 }, { type: "closeMonth" }).state;
    expect(arm.ki!.pause).toBe(true);
  });

  it("eine Holding kann bezahlen", () => {
    const s = spiel();
    s.holdings = [{ id: "h1", name: "Testholding", cash: 5_000_000, profit: 0, paidIn: 5_000_000 } as never];
    const n = zug(s, { type: "ki", move: "bauen", name: "Ada", payer: "h1" });
    expect(n.cash).toBe(s.cash);
    expect(holdingsOf(n)[0]!.cash).toBe(4_600_000);
  });

  it("sieht Folgen, die in deinen Firmen schon angelegt sind", () => {
    const s = spiel();
    const f = s.startups.find((x) => x.status === "active" && !x.corporate)!;
    s.effects.push({ startupId: f.id, itemId: "finding-test", due: s.month + 2, delta: { cash: -Math.round((f.metrics.cash + f.metrics.revenue) * 0.5) } } as GameState["effects"][number]);
    expect(risiken(s)[0]!.s.id).toBe(f.id);
    expect(risiken(s)[0]!.in).toBe(2);
  });

  it("wird zur Firma, wenn sie sich bewährt hat, und das Vermögen bleibt erhalten", () => {
    let s = bau(spiel());
    expect(firmaSperre(s.ki!)).toMatch(/Erst ab/);
    s = mit(s, { stufe: 2, treffer: 8, urteile: 11 });
    expect(firmaSperre(s.ki!)).toBeNull();
    const vorher = netWorth(s);
    const n = zug(s, { type: "ki", move: "gruenden", name: "Ada Technologies" });
    const f = n.startups.find((x) => x.id === n.ki!.firma)!;
    expect(f.status).toBe("active");
    expect(modellVon(f).id).toBe("ki");
    expect(f.stake + f.capTable.reduce((a, h) => a + h.pct, 0)).toBeCloseTo(100);
    expect(netWorth(n)).toBeGreaterThan(vorher - 1_000_000);
    expect(netWorth(n)).toBeLessThan(vorher + 60_000_000);
    expect(kiMonatskosten(n, n.ki!)).toBe(0);
    let x = n;
    for (let i = 0; i < 8; i++) x = monat(x);
    expect(x.ki).toBeDefined();
  });

  it("ein Monat endet auch, wenn eine Folge zu einer verschwundenen Firma gehört", () => {
    const s = spiel();
    s.effects.push({ startupId: "weg", itemId: "v1", due: s.month, delta: {} } as unknown as GameState["effects"][number]);
    expect(monat(s).month).toBe(s.month + 1);
  });

  it("prüft, was vom Browser kommt", () => {
    expect(parseAction({ type: "ki", move: "frage", gebiet: "aktie" })).toEqual({ type: "ki", move: "frage", gebiet: "aktie" });
    expect(parseAction({ type: "ki", move: "frage", gebiet: "lotto" })).toBeNull();
    expect(parseAction({ type: "ki", move: "bauen", name: 7, payer: "p" })).toBeNull();
    expect(kiPflegen(spiel())).toEqual([]);
  });
});
