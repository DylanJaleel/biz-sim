import { describe, expect, it } from "vitest";
import { ANFRAGEN } from "../lib/game/marke-texte";
import { jetMitZeichen, kraftZiel, logoVon, markeMonat, markenMiete, markenSkandal, markenWachstum, markeView, umbauKosten } from "../lib/game/marke";
import type { GameState, Startup } from "../lib/game/types";
import { ruhmRead } from "../lib/game/ruhm";
import { pushGrowth } from "../lib/game/sim";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";
import { startBild } from "../lib/reise";
import { WELT } from "../lib/welt";
import { act, close } from "./helpers/owned";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;
const GRUENDEN = { type: "marke", move: "gruenden", name: "Jaro", zeichen: "bogen", farbe: "petrol", payer: "p" } as const;

function spiel(marke = true): GameState {
  const s = mitFirma({ revenue: 2e6, cash: 5e6, trust: 70, morale: 70 }, { stage: 3, paper: 200e6 });
  firma(s).stake = 70;
  firma(s).capTable = [{ id: "du", name: "Du", kind: "player", pct: 70 }, { id: "g", name: "Gründung", kind: "founder", pct: 30 }] as Startup["capTable"];
  s.cash = 100e6;
  s.reputation = 70;
  s.ruhm = { ...ruhmRead(s, 200e6), wert: 60 };
  return marke ? act(s, GRUENDEN) : s;
}
const monat = (s: GameState): [GameState, string[]] => {
  const n = structuredClone(s);
  const notes: string[] = [];
  markeMonat(ctxFuer(n), notes);
  return [n, notes];
};

describe("Gründen", () => {
  it("kostet Geld, startet schwach und braucht Vermögen und einen sauberen Namen", () => {
    const vorher = spiel(false);
    const s = act(vorher, GRUENDEN);
    expect(vorher.cash - s.cash).toBe(250_000);
    expect(s.marke!.kraft).toBeGreaterThan(5);
    expect(s.marke!.kraft).toBeLessThanOrEqual(30);
    expect(logoVon(s)).toEqual({ name: "Jaro", zeichen: "bogen", farbe: "petrol" });
    // Das eigene Zeichen ersetzt nur das Muster: kein Geld, keine Stärke verloren.
    const dj = act(s, { ...GRUENDEN, move: "aendern", zeichen: "dj" });
    expect(dj.cash).toBe(s.cash);
    expect(dj.marke).toEqual({ ...s.marke, zeichen: "dj" });
    // Am Leitwerk nur beim eigenen Jet und nur, wenn er lackiert ist.
    const jet = { ...dj, garage: [...dj.garage, "g700"], marke: { ...dj.marke!, jet: true as const } };
    expect(jetMitZeichen(jet, "g700")).toBe(true);
    expect(jetMitZeichen(jet, "jet")).toBe(false);
    expect(jetMitZeichen({ ...jet, marke: { ...jet.marke, zeichen: "bogen" } }, "g700")).toBe(false);
    expect(startBild("g700", true)).toBe(WELT["g700-abheben-dj"]);
    expect(startBild("jet-karte", false)).toBe(WELT.abheben);
    expect(() => act(vorher, { ...GRUENDEN, name: "<b>" })).toThrow();
    expect(() => act({ ...vorher, cash: 1e6, startups: [] }, GRUENDEN)).toThrow(/Vermögen/);
  });
  it("lässt nur gültige Züge durch", () => {
    expect(validAction(GRUENDEN)).toBe(true);
    expect(validAction({ ...GRUENDEN, zeichen: "toString" })).toBe(false);
    expect(validAction({ ...GRUENDEN, zeichen: "constructor" })).toBe(false);
    expect(validAction({ ...GRUENDEN, farbe: "rot" })).toBe(false);
    expect(validAction({ type: "marke", move: "firma", startupId: ID, wie: "halb" })).toBe(false);
  });
});

describe("Firmen mit deinem Namen", () => {
  it("wachsen schneller, der Zusatz halb so viel, und zahlen die Schilder selbst", () => {
    const s = spiel();
    const kosten = umbauKosten(firma(s), "voll");
    const voll = act(s, { type: "marke", move: "firma", startupId: ID, wie: "voll" });
    expect(firma(s).metrics.cash - firma(voll).metrics.cash).toBe(kosten);
    expect(pushGrowth(firma(voll)) - pushGrowth(firma(s))).toBeCloseTo(markenWachstum(voll.marke!, "voll"), 3);
    expect(markenWachstum(voll.marke!, "zusatz")).toBeCloseTo(markenWachstum(voll.marke!, "voll") / 2);
    const ab = act(voll, { type: "marke", move: "firma", startupId: ID, wie: "nicht" });
    expect(pushGrowth(firma(ab))).toBeCloseTo(pushGrowth(firma(s)), 6);
  });
  it("gute Firmen stärken die Marke, schlechte schwächen sie", () => {
    const s = act(spiel(), { type: "marke", move: "firma", startupId: ID, wie: "voll" });
    const gut = kraftZiel(s, s.marke!);
    const schlecht = structuredClone(s);
    Object.assign(firma(schlecht).metrics, { trust: 10, morale: 10, axes: { ...firma(s).metrics.axes, product: 10 } });
    expect(kraftZiel(schlecht, schlecht.marke!)).toBeLessThan(gut);
  });
  it("wo du nicht allein bestimmst, hängt kein Schild", () => {
    const s = act(spiel(), { type: "marke", move: "firma", startupId: ID, wie: "voll" });
    firma(s).capTable = firma(s).capTable.map((h) => ({ ...h, pct: h.id === "du" ? 30 : 70 }));
    firma(s).stake = 30;
    const [n, notes] = monat(s);
    expect(n.marke!.firmen[ID]).toBeUndefined();
    expect(notes.join(" ")).toContain("nicht mehr allein");
    expect(() => act(n, { type: "marke", move: "firma", startupId: ID, wie: "voll" })).toThrow();
  });
});

describe("Skandal", () => {
  const mit = () => {
    const s = act(spiel(), { type: "marke", move: "firma", startupId: ID, wie: "voll" });
    s.marke!.kraft = 60;
    markenSkandal(ctxFuer(s), "Rückruf", 2, ID);
    return s;
  };
  it("trifft nur, wenn dein Name dransteht", () => {
    const s = spiel();
    markenSkandal(ctxFuer(s), "Rückruf", 3, ID);
    expect(s.marke!.skandal).toBeUndefined();
    expect(mit().marke!.kraft).toBe(42);
  });
  it("abnehmen holt die Hälfte zurück und verärgert das Team", () => {
    const s = mit();
    const n = act(s, { type: "marke", move: "skandal", wahl: "abnehmen" });
    expect(n.marke!.kraft).toBe(51);
    expect(n.marke!.firmen[ID]).toBeUndefined();
    expect(firma(n).metrics.morale).toBeLessThan(firma(s).metrics.morale);
  });
  it("geradestehen zeigt sich nach drei Monaten", () => {
    let s = act(mit(), { type: "marke", move: "skandal", wahl: "stellen" });
    s.month = s.marke!.probe!.month;
    const vorher = s.marke!.kraft;
    s = monat(s)[0];
    expect(s.marke!.probe).toBeUndefined();
    expect(s.marke!.kraft).not.toBe(vorher);
  });
  it("aussitzen und schweigen kosten jeden Monat", () => {
    for (const still of [false, true]) {
      let s = still ? mit() : act(mit(), { type: "marke", move: "skandal", wahl: "aussitzen" });
      if (still) s.month = s.marke!.skandal!.bis + 1;
      s = monat(s)[0];
      expect(s.marke!.skandal).toBeUndefined();
      expect(s.marke!.schatten).toBeGreaterThan(s.month);
      expect(s.marke!.kraft).toBe(41);
    }
  });
});

describe("Name vermieten", () => {
  function anfrage(id: string, month: number): GameState {
    const s = spiel();
    s.month = month;
    s.marke!.anfrage = { id, month, gebuehr: 600_000 };
    return s;
  }
  /** Eine saubere und eine faule Anfrage finden. */
  const suche = (gut: boolean): GameState => {
    for (let m = 20; m < 60; m++)
      for (const a of ANFRAGEN) {
        const s = anfrage(a.id, m);
        if (markeView(s, 2e8).anfrage!.sagt === (gut ? a.gut : a.schlecht)) return s;
      }
    throw new Error("nichts gefunden");
  };
  const reif = (s: GameState): [GameState, string[]] => {
    s.month = s.marke!.lizenzen[0]!.zeigt;
    return monat(s);
  };
  it("die Prüfung sagt die Wahrheit und passt zum Satz im Gespräch", () => {
    for (const gut of [true, false]) {
      const s = act(suche(gut), { type: "marke", move: "anfrage", wahl: "pruefen" });
      expect(markeView(s, 2e8).anfrage!.befund!.gut).toBe(gut);
    }
  });
  it("saubere Verträge zahlen und stärken, faule werden zum Skandal", () => {
    const [gut] = reif(act(suche(true), { type: "marke", move: "anfrage", wahl: "ja" }));
    expect(gut.marke!.lizenzen[0]!.ok).toBe(true);
    const [faul] = reif(act(suche(false), { type: "marke", move: "anfrage", wahl: "ja" }));
    expect(faul.marke!.lizenzen).toHaveLength(0);
    expect(faul.marke!.skandal).toBeDefined();
  });
  it("mit Mitsprache gibt es weniger Geld, aber keinen Skandal", () => {
    const s = act(suche(false), { type: "marke", move: "anfrage", wahl: "mitsprache" });
    expect(s.marke!.lizenzen[0]!.gebuehr).toBe(360_000);
    const [n] = reif(s);
    expect(n.marke!.skandal).toBeUndefined();
    expect(n.marke!.lizenzen).toHaveLength(0);
  });
  it("die Gebühr kommt jeden Monat an und wird versteuert", () => {
    const s = act(suche(true), { type: "marke", move: "anfrage", wahl: "ja" });
    const [n] = monat(s);
    expect(n.cash - s.cash).toBe(50_000);
    expect(JSON.stringify(n.tax)).toContain('"marke"');
  });
});

it("Häuser ohne Schild und ohne Marke behalten ihre Miete", () => {
  const p = { id: "h1", kind: "buero" } as const;
  expect(markenMiete({}, p)).toBe(0);
  const s = spiel();
  expect(markenMiete(s, p)).toBe(0);
  s.marke!.haeuser = ["h1"];
  s.marke!.kraft = 50;
  expect(markenMiete(s, p)).toBeCloseTo(0.04);
});

it("läuft drei Jahre im echten Spiel mit, ohne zu brechen", () => {
  let s = act(spiel(), { type: "marke", move: "firma", startupId: ID, wie: "voll" });
  let gefragt = 0;
  for (let i = 0; i < 36; i++) {
    s = close(s);
    if (s.marke!.anfrage) gefragt++;
    expect(s.marke!.kraft).toBeGreaterThanOrEqual(0);
    expect(s.marke!.kraft).toBeLessThanOrEqual(100);
  }
  expect(gefragt).toBeGreaterThan(0);
});
