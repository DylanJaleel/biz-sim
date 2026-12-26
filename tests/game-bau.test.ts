import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anhoerungChance, AUSBAU, bauRead, bauWert, rechnung, type Bauprojekt, type Grundstueck, type Plan } from "@/lib/game/bau";
import { KLASSE, NACHBARN, NUTZUNG, ORTE, VORFAELLE } from "@/lib/game/bau-texte";
import { baustelle, bauView, projektView } from "@/lib/game/bau-view";
import { netWorth } from "@/lib/game/engine";
import { estateRead } from "@/lib/game/estate";
import type { BauAction } from "@/lib/game/bau";
import type { GameState } from "@/lib/game/types";
import { parseAction } from "@/lib/game/validate";
import { act, close, ownedGame } from "./helpers/owned";

const PLATZ: Grundstueck = { id: "bg-test", ort: "hamburg", platz: "Altona", lage: "gut", hoehe: 8, etage: 800, preis: 7_000_000, bis: 90 };

function start(cash = 60_000_000, platz: Partial<Grundstueck> = {}): GameState {
  const { state } = ownedGame(40);
  state.cash = cash;
  state.bau = { angebote: [{ ...PLATZ, ...platz }], neu: 60, projekte: [], fertig: [], spaeter: [] };
  return state;
}
const spiele = (s: GameState, a: BauAction): GameState => act(s, a);
const eins = (s: GameState): Bauprojekt => bauRead(s).projekte[0]!;
const monat = (s: GameState): GameState => close(s);
function bisBau(s: GameState, vorverkauf: 0 | 30 | 60 = 0): GameState {
  let x = spiele(s, { type: "bau", move: "kaufen", id: "bg-test", payer: "p", mehr: false });
  x = spiele(x, { type: "bau", move: "antrag", id: eins(x).id, etagen: 8 });
  for (let i = 0; i < 6 && eins(x).phase === "recht"; i++) x = monat(x);
  expect(eins(x).phase).toBe("entwurf");
  return spiele(x, { type: "bau", move: "starten", id: eins(x).id, nutzung: "wohnen", klasse: "gehoben", architekt: "halden", vorverkauf });
}
function bisFertig(s: GameState): GameState {
  let x = s;
  for (let i = 0; i < 60 && eins(x).phase === "bau"; i++) {
    const p = eins(x);
    if (p.vorfall) x = spiele(x, { type: "bau", move: "vorfall", id: p.id, wahl: p.vorfall.id === "bieter" ? 2 : 0 });
    if (eins(x).ausbau === "offen") x = spiele(x, { type: "bau", move: "ausbau", id: p.id, wahl: "plan" });
    x = monat(x);
  }
  return x;
}

describe("Bauprojekte", () => {
  it("zeigt zu jedem Baufortschritt ein Bild, das es gibt", () => {
    const bilder = [5, 20].flatMap((etagen) => [0, 0.2, 0.5, 0.8].map((stand) => baustelle({ phase: "bau", stand, etagen })!.bild).concat(baustelle({ phase: "fertig", stand: 1, etagen })!.bild));
    expect(new Set(bilder).size).toBe(10);
    for (const b of bilder) expect(existsSync(`public/boardroom/${b}.webp`), b).toBe(true);
    expect(baustelle({ phase: "entwurf", stand: 0, etagen: 5 })).toBeNull();
  });

  it("führt vom Grundstück bis zum Verkauf am Stück, und das Geld stimmt", () => {
    let s = bisBau(start());
    expect(eins(s).eigen).toBeGreaterThan(eins(s).land);
    s = bisFertig(s);
    const p = eins(s);
    expect(p.phase).toBe("fertig");
    expect(p.verbaut).toBeGreaterThanOrEqual(p.plan! * 0.99);
    // Alles Verbaute kam von dir oder von der Bank.
    expect(Math.abs(p.eigen - p.land + p.kredit! - p.verbaut!)).toBeLessThan(p.plan! * 0.02);
    const weg = projektView(s, p.id)!.fertig!.wege.find((w) => w.wie === "investor")!;
    const vorher = s.cash;
    const nach = spiele(s, { type: "bau", move: "abschluss", id: p.id, wie: "investor" });
    expect(nach.cash - vorher).toBe(weg.geld);
    expect(bauRead(nach).projekte).toHaveLength(0);
    expect(bauRead(nach).fertig[0]!.gewinn).toBe(Math.round(weg.gewinn));
  });

  it("macht aus einem behaltenen Haus eine normale Immobilie mit Hypothek", () => {
    let s = bisFertig(bisBau(start()));
    const p = eins(s);
    const vorher = netWorth(s);
    const weg = projektView(s, p.id)!.fertig!.wege.find((w) => w.wie === "behalten")!;
    s = spiele(s, { type: "bau", move: "abschluss", id: p.id, wie: "behalten", name: "Altona Eins" });
    const haus = estateRead(s).owned.find((x) => x.name === "Altona Eins")!;
    expect(haus.basis).toBeGreaterThan(p.land);
    expect(haus.loan!.balance).toBeLessThanOrEqual(haus.price * 0.6 + 1);
    expect(haus.rent / haus.price).toBeGreaterThan(0.025);
    expect(haus.rent / haus.price).toBeLessThan(0.07);
    // Das Vermögen ändert sich genau um den gezeigten Gewinn, nichts verschwindet.
    expect(Math.abs(netWorth(s) - vorher - weg.gewinn - p.zinsen!)).toBeLessThan(vorher * 0.005);
    // Die Bank beanstandet das neue Haus nicht: Die Miete deckt die Zinsen.
    const spaeter = monat(monat(monat(s)));
    expect(estateRead(spaeter).owned.find((x) => x.name === "Altona Eins")!.breach).toBeUndefined();
  });

  it("verkauft Wohnungen über Monate und zahlt zuerst die Bank", () => {
    let s = bisFertig(bisBau(start(), 30));
    const id = eins(s).id;
    expect(projektView(s, id)!.fertig!.wege.find((w) => w.wie === "behalten")!.sperre).toContain("schon verkauft");
    s = spiele(s, { type: "bau", move: "abschluss", id, wie: "einzeln" });
    for (let i = 0; i < 10 && bauRead(s).projekte.length > 0; i++) s = monat(s);
    expect(bauRead(s).projekte).toHaveLength(0);
    expect(bauRead(s).fertig[0]!.wie).toBe("einzeln");
  });

  it("nennt ohne Bodenprüfung den Mangel erst beim Graben und macht ihn teurer", () => {
    const blind = monat(bisBau(start(60_000_000, { mangel: "altlast" })));
    const klug = monat(bisBau(spiele(start(60_000_000, { mangel: "altlast" }), { type: "bau", move: "pruefen", id: "bg-test", payer: "p" })));
    expect(eins(blind).plan! - eins(klug).plan!).toBeGreaterThan(300_000);
    expect(eins(blind).monate!).toBeGreaterThan(eins(klug).monate!);
  });

  it("lässt höher bauen nur mit Anhörung, und passende Zusagen helfen", () => {
    let s = spiele(start(), { type: "bau", move: "kaufen", id: "bg-test", payer: "p", mehr: false });
    s = spiele(s, { type: "bau", move: "antrag", id: eins(s).id, etagen: 11 });
    for (let i = 0; i < 6 && eins(s).phase === "recht"; i++) s = monat(s);
    const p = eins(s);
    expect(p.phase).toBe("anhoerung");
    const wuensche = [...new Set(p.nachbarn!.map((n) => NACHBARN.find((x) => x.id === n)!.will))];
    expect(wuensche).toHaveLength(3);
    expect(anhoerungChance(p, wuensche.slice(0, 2), 60)).toBeGreaterThan(anhoerungChance(p, [], 60) + 0.3);
    s = spiele(s, { type: "bau", move: "anhoerung", id: p.id, zusagen: wuensche.slice(0, 2) });
    expect(eins(s).phase).toBe("entwurf");
    expect([8, 11]).toContain(eins(s).etagen);
  });

  it("bremst die Baustelle, wenn niemand entscheidet, und wählt dann den billigsten Weg", () => {
    let s = bisBau(start());
    s.bau!.projekte[0]!.vorfall = { id: "kran", bis: s.month + 1 };
    const tempo = monat(s);
    expect(eins(tempo).stand).toBeLessThan(0.6 / eins(tempo).monate!);
    s = monat(monat(tempo));
    expect(eins(s).vorfall?.id).not.toBe("kran");
    expect(eins(s).log.some((l) => l.text.includes("nicht gemeldet"))).toBe(true);
  });

  it("hält, was eine Entscheidung verspricht: vier Monate länger sind vier Monate", () => {
    const s = bisBau(start());
    Object.assign(s.bau!.projekte[0]!, { stand: 0.5, monate: 20, verbaut: 8_000_000, vorfall: { id: "pleite", bis: s.month + 1 } });
    const p = eins(spiele(s, { type: "bau", move: "vorfall", id: eins(s).id, wahl: 1 }));
    expect((1 - p.stand!) * p.monate!).toBeCloseTo(14, 5);
  });

  it("weist ab, was nicht geht, mit einem klaren Grund", () => {
    const arm = start(1_000_000);
    arm.startups = [];
    expect(() => spiele(arm, { type: "bau", move: "kaufen", id: "bg-test", payer: "p", mehr: false })).toThrow(/Baukredit/);
    const knapp = start(6_000_000);
    expect(() => spiele(knapp, { type: "bau", move: "kaufen", id: "bg-test", payer: "p", mehr: false })).toThrow(/Überweise/);
    expect(parseAction({ type: "bau", move: "antrag", id: "x", etagen: 1.5 })).toBeNull();
    expect(parseAction({ type: "bau", move: "starten", id: "x", nutzung: "zoo", klasse: "solide", architekt: "halden", vorverkauf: 0 })).toBeNull();
    expect(parseAction({ type: "bau", move: "abschluss", id: "x", wie: "behalten", name: " Turm " })).toEqual({ type: "bau", move: "abschluss", id: "x", wie: "behalten", name: "Turm" });
  });

  it("verschiebt beim Kauf nur Vermögen und zählt nichts doppelt", () => {
    const s = start();
    const vorher = netWorth(s);
    const nach = spiele(s, { type: "bau", move: "kaufen", id: "bg-test", payer: "p", mehr: false });
    expect(Math.abs(netWorth(nach) - vorher)).toBeLessThan(5);
    expect(bauWert(nach)).toBe(eins(nach).eigen);
  });

  it("belohnt in jeder Stadt den passenden Entwurf und bestraft den falschen", () => {
    const { state } = ownedGame(40);
    for (const o of ORTE) {
      const alle: number[] = [];
      for (const lage of ["rand", "gut", "beste"] as const) {
        const hoehe = Math.round((o.hoehe[0] + o.hoehe[1]) / 2);
        const land = hoehe * 900 * o.land * { rand: 0.7, gut: 1, beste: 1.5 }[lage] * 1.09;
        const b = { ort: o.id, lage, hoehe, etage: 900, zusagen: [], land, etagen: hoehe } as unknown as Bauprojekt;
        for (const nutzung of Object.keys(NUTZUNG) as (keyof typeof NUTZUNG)[]) for (const klasse of Object.keys(KLASSE) as (keyof typeof KLASSE)[]) {
          const plan: Plan = { etagen: hoehe, nutzung, klasse, architekt: "halden", vorverkauf: 0 };
          const r = rechnung(state, b, plan);
          alle.push(r.gewinn / r.gesamt);
        }
      }
      expect(Math.max(...alle), o.name).toBeGreaterThan(0.1);
      expect(Math.max(...alle), o.name).toBeLessThan(0.3);
      expect(Math.min(...alle), o.name).toBeLessThan(-0.1);
    }
  });

  it("hat Texte ohne Lücken und legt jeden Monat höchstens vier Grundstücke vor", () => {
    expect(new Set(VORFAELLE.map((v) => v.id)).size).toBe(18);
    for (const v of VORFAELLE) for (const w of v.wahl) if (w.risiko) expect(w.schief, `${v.id}: ${w.label}`).toBeTruthy();
    expect(AUSBAU.sparen.geld).toBeLessThan(0);
    let s = start();
    delete s.bau;
    for (let i = 0; i < 8; i++) {
      s = monat(s);
      const a = bauView(s, netWorth(s)).angebote;
      expect(a.length).toBeLessThanOrEqual(4);
      expect(a.length).toBeGreaterThan(0);
    }
  });
});
