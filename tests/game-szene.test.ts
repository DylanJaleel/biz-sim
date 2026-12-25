import { describe, expect, it } from "vitest";
import { ctxOf, netWorth } from "../lib/game/engine";
import { FONDS } from "../lib/game/scout";
import { anteilWert, erloesBei, kennt, platz, SZENE, szeneMonat, szeneRead, szeneSuche, szeneWert, verkaufErloes, type SzeneFirma } from "../lib/game/szene";
import { SZENE_FIRMEN } from "../lib/game/szene-texte";
import { parseAction } from "../lib/game/validate";
import type { GameState } from "../lib/game/types";
import { szeneView } from "../lib/szene-view";
import { act, close, ownedGame } from "./helpers/owned";

/** Ein reiches Spiel mit einer offenen Runde bei der ersten Firma. */
function reich(andrang = 1): { s: GameState; f: SzeneFirma } {
  const { state } = ownedGame(40);
  const s: GameState = { ...state, cash: 200_000_000, szene: structuredClone(szeneRead(state)) };
  const f = s.szene!.firmen[0]!;
  f.kontakt = true;
  f.runde = { stufe: f.stufe + 1, betrag: 100_000_000, pre: 900_000_000, lead: "Isar Growth", bis: 41, andrang };
  return { s, f };
}
const firma = (s: GameState, id: string) => s.szene!.firmen.find((x) => x.id === id)!;

describe("Große Startups", () => {
  it("hat acht verschiedene Firmen, und dieselbe Partie sieht immer dieselben", () => {
    const { state } = ownedGame(40);
    const a = szeneRead(state);
    expect(new Set(a.firmen.map((f) => f.id)).size).toBe(SZENE.zahl);
    expect(szeneRead(state)).toEqual(a);
    expect(new Set(SZENE_FIRMEN.map((f) => f.name)).size).toBe(SZENE_FIRMEN.length);
    for (const f of a.firmen) expect(f.wert).toBeGreaterThan(200_000_000);
  });

  it("zeichnet eine Runde: Geld weg, Anteil da, Vermögen fast gleich, nach dem Schließen der versprochene Anteil", () => {
    const { s, f } = reich();
    const t = szeneView(s).firmen.find((x) => x.id === f.id)!.runde!.tickets[0]!;
    const n = act(s, { type: "szene", move: "zeichnen", firma: f.id, wahl: t.wahl, payer: "p" });
    expect(s.cash - n.cash).toBe(t.betrag);
    expect(n.daysUsed - s.daysUsed).toBe(2);
    expect(netWorth(n)).toBeGreaterThan(netWorth(s) - t.betrag * 0.4);
    expect(() => act(n, { type: "szene", move: "zeichnen", firma: f.id, wahl: t.wahl, payer: "p" })).toThrow(/schon gezeichnet/);
    expect(() => act({ ...n, month: 41 }, { type: "szene", move: "zeichnen", firma: f.id, wahl: t.wahl, payer: "p" })).toThrow(/schon gezeichnet/);
    n.month = 42;
    szeneMonat(ctxOf(n), []);
    expect(n.szene!.anteile[0]!.pct).toBeCloseTo(t.pct, 1);
    expect(kennt(n.szene!, firma(n, f.id), "wachstum")).toBe(true);
  });

  it("lässt dich nur mit Türöffnern hinein und nennt den Weg", () => {
    const { s, f } = reich(3);
    delete firma(s, f.id).kontakt;
    expect(platz(s, firma(s, f.id))).toBe(0);
    expect(() => act(s, { type: "szene", move: "zeichnen", firma: f.id, wahl: 0, payer: "p" })).toThrow(/überzeichnet/);
    for (const t of szeneView(s).firmen.find((x) => x.id === f.id)!.tueren) expect(t.weg.length).toBeGreaterThan(20);
  });

  it("zahlt aus Holding und Fonds, und das Geld kommt dorthin zurück", () => {
    const { s, f } = reich();
    s.holdings = [{ ...(s.holdings?.[0] ?? {}), id: "h1", name: "Test Holding", founded: 1, cash: 90_000_000, profit: 0, contributed: 90_000_000 } as never];
    s.fund = { name: "Fonds I", size: 100_000_000, raised: 38, cash: 80_000_000, invested: 0 } as never;
    const h = act(s, { type: "szene", move: "zeichnen", firma: f.id, wahl: 0, payer: "h1" });
    expect(h.cash).toBe(s.cash);
    expect(h.holdings![0]!.cash).toBeLessThan(90_000_000);
    const g = act(s, { type: "szene", move: "zeichnen", firma: f.id, wahl: 0, payer: FONDS });
    expect(g.fund!.cash).toBeLessThan(80_000_000);
    expect(szeneWert(g)).toBe(0);
    h.month = 41;
    const a = h.szene!.anteile[0]!;
    const erloes = verkaufErloes(firma(h, f.id), a, 100);
    const v = act(h, { type: "szene", move: "verkaufen", anteil: a.id, teil: 100 });
    expect(v.holdings![0]!.cash - h.holdings![0]!.cash).toBe(erloes);
    expect(v.szene!.anteile).toHaveLength(0);
    expect(v.szene!.fertig[0]!.erloes).toBe(erloes);
  });

  it("verkauft Mitarbeiteranteile billiger, stellt sie beim Verkauf aber hinten an", () => {
    const { s, f } = reich();
    delete firma(s, f.id).runde;
    const n = act(s, { type: "szene", move: "mitarbeiter", firma: f.id, wahl: 0, payer: "p" });
    const a = n.szene!.anteile[0]!;
    expect((a.pct / 100) * f.wert).toBeGreaterThan(a.kosten * 1.2);
    expect(() => act(n, { type: "szene", move: "mitarbeiter", firma: f.id, wahl: 0, payer: "p" })).toThrow(/Wieder in/);
    const billig = f.vorrechte * 0.9;
    expect(erloesBei(f, a, billig)).toBe(0);
    expect(erloesBei(f, { ...a, art: "runde" }, billig)).toBeGreaterThan(a.kosten * 0.8);
  });

  it("gibt Rat, der Verlust und Tempo wirklich ändert", () => {
    let gehoert = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { s, f } = reich();
      s.seed = seed;
      s.szene!.anteile.push({ id: "x", firma: f.id, art: "runde", von: "p", pct: 5, kosten: 40_000_000, seit: 30 });
      const n = firma(act(s, { type: "szene", move: "rat", firma: f.id, wahl: "sparen" }), f.id);
      if (n.brennt < f.brennt) gehoert++;
    }
    expect(gehoert).toBeGreaterThan(4);
    expect(gehoert).toBeLessThan(12);
  });

  it("macht aus einem gefallenen Star eine Firma, die du kaufen kannst", () => {
    const { s, f } = reich();
    const x = firma(s, f.id);
    x.status = "stern";
    x.ende = 40;
    delete x.runde;
    const n = act(s, { type: "szene", move: "uebernehmen", firma: f.id });
    const name = SZENE_FIRMEN.find((d) => d.id === f.id)!.name;
    const neu = n.startups.find((y) => y.name === name)!;
    expect(neu.status).toBe("offered");
    expect(neu.offer!.ev!).toBeLessThan(f.wert * 0.2);
    expect(szeneView(n).firmen.find((y) => y.id === f.id)!.kern!.href).toBe(`/uebernahme/${neu.id}`);
    expect(() => act(n, { type: "szene", move: "uebernehmen", firma: f.id })).toThrow();
  });

  it("schickt das Deal-Team zu den Spitzen: Kontakt, Antworten, Post", () => {
    const { s } = reich();
    const vorher = s.szene!.firmen.filter((f) => f.kontakt).length;
    expect(szeneSuche(ctxOf(s), "Jonas Reiter", () => 0.5, 2)).toBe(true);
    const neu = s.szene!.firmen.filter((f) => f.kontakt);
    expect(neu).toHaveLength(vorher + 1);
    expect(s.mails.some((m) => m.subject.includes("getroffen"))).toBe(true);
    for (const f of s.szene!.firmen) f.kontakt = true;
    expect(szeneSuche(ctxOf(s), "Jonas Reiter", () => 0.5, 2)).toBe(false);
  });

  it("endet gemischt: Viele verlieren fast alles, viele vervielfachen sich, Gute sind schwerer zu bekommen", () => {
    const mal: { m: number; andrang: number }[] = [];
    for (let k = 1; k <= 24; k++) {
      const { state: s } = ownedGame(1, k);
      s.szene = structuredClone(szeneRead(s));
      const pos = new Map<string, { andrang: number; pct: number }>();
      for (let m = 2; m <= 150; m++) {
        s.month = m;
        const davor = new Map(s.szene!.anteile.map((a) => [a.firma, a]));
        szeneMonat(ctxOf(s), []);
        for (const f of s.szene!.firmen) {
          const key = `${f.id}-${f.seit}`;
          const p = pos.get(key);
          if (p && f.status !== "da" && davor.has(f.id)) {
            const a = davor.get(f.id)!;
            mal.push({ andrang: p.andrang, m: f.status === "boerse" ? anteilWert(s.szene!, a) / a.kosten : (s.szene!.fertig.find((x) => x.month === m && x.name === SZENE_FIRMEN.find((d) => d.id === f.id)!.name)?.erloes ?? 0) / a.kosten });
            s.szene!.anteile = s.szene!.anteile.filter((x) => x.firma !== f.id);
          }
          if (!p && f.runde?.bis === m + 1) {
            pos.set(key, { andrang: f.runde.andrang, pct: 0 });
            s.szene!.anteile.push({ id: key, firma: f.id, art: "runde", von: "p", pct: 1, kosten: f.runde.pre / 100, seit: m });
          }
        }
        expect(s.szene!.firmen.filter((f) => f.status === "da").length).toBeGreaterThan(3);
      }
    }
    const anteil = (f: (x: number) => boolean) => mal.filter((x) => f(x.m)).length / mal.length;
    const mittel = (n: number) => mal.filter((x) => x.andrang === n).reduce((q, x) => q + x.m, 0) / mal.filter((x) => x.andrang === n).length;
    expect(mal.length).toBeGreaterThan(200);
    expect(anteil((m) => m < 0.3)).toBeGreaterThan(0.15);
    expect(anteil((m) => m < 0.3)).toBeLessThan(0.35);
    expect(anteil((m) => m >= 2.5)).toBeGreaterThan(0.12);
    expect(mittel(3)).toBeGreaterThan(mittel(1) * 1.5);
  });

  it("läuft im normalen Monat mit und nimmt nur gültige Eingaben an", () => {
    const { s } = reich();
    delete s.szene;
    expect(close(s).szene!.firmen.length).toBeGreaterThanOrEqual(SZENE.zahl - 1);
    expect(parseAction({ type: "szene", move: "zeichnen", firma: "kognos", wahl: 1, payer: "p" })).toEqual({ type: "szene", move: "zeichnen", firma: "kognos", wahl: 1, payer: "p" });
    expect(parseAction({ type: "szene", move: "zeichnen", firma: "kognos", wahl: 7, payer: "p" })).toBeNull();
    expect(parseAction({ type: "szene", move: "verkaufen", anteil: "a", teil: 33 })).toBeNull();
  });
});
