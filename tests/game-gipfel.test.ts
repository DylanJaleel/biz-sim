import { describe, expect, it } from "vitest";
import { ehemaligeMonat, ehemaligView } from "../lib/game/ehemalige";
import { netWorth } from "../lib/game/engine";
import { GIPFEL_REGEL, gipfelMonat, gipfelRead, gipfelView, gipfelWert, hatWas, vorfallText, type Vorfall, type VorfallArt } from "../lib/game/gipfel";
import { GIPFEL, ZIELE } from "../lib/game/gipfel-texte";
import { etappenChance, MOND, mondMonat, mondView, mondWert, type MondWeg } from "../lib/game/mond";
import { CHEFS, MONDE, MONDFRAGEN } from "../lib/game/mond-texte";
import { gruende, talentDef, talenteRead } from "../lib/game/talente";
import type { GameState, Startup } from "../lib/game/types";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";
import { act } from "./helpers/owned";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;
function reich(cash = 400e6): GameState {
  const s = mitFirma({ revenue: 3e6, cash: 10e6, growth: 0.02 }, { stage: 3, paper: 80e6 });
  const f = firma(s);
  const rest = f.capTable.reduce((n, h) => n + h.pct, 0);
  f.stake = 60;
  f.capTable = f.capTable.map((h) => ({ ...h, pct: (h.pct * 40) / rest }));
  s.cash = cash;
  return s;
}
function mit(art: VorfallArt, extra: Partial<Vorfall> = {}, nah = 0): GameState {
  const s = reich();
  s.talente = talenteRead(s);
  s.talente.leute[0]!.merken = true;
  s.gipfel = structuredClone(gipfelRead(s));
  s.gipfel.leute.find((l) => l.id === "solheim")!.nah = nah;
  s.gipfel.vorfall = { art, wer: "solheim", bis: s.month + 2, ziel: "kabel", firma: ID, talent: s.talente.leute[0]!.id, marke: 4e6, ...extra };
  return s;
}
const ARTEN: VorfallArt[] = ["bieten", "angebot", "wette", "spitze", "talent", "leihen"];

describe("Die ganz Großen", () => {
  it("jeder braucht etwas anderes, und mit genug Vermögen meldet sich jemand", () => {
    const s = reich();
    expect(hatWas(s, "solheim")).toBe(true);
    expect(hatWas(s, "halberg")).toBe(false);
    const arten = new Set<string>();
    for (let i = 0; i < 60; i++) {
      s.month++;
      gipfelMonat(ctxFuer(s), []);
      if (s.gipfel!.vorfall) arten.add(s.gipfel!.vorfall.art);
    }
    expect(arten.size).toBeGreaterThanOrEqual(5);
    expect(s.mails.some((m) => m.action === "gipfel")).toBe(true);
  });

  it("alle achtzehn Antworten gehen und schreiben etwas ins Protokoll", () => {
    for (const art of ARTEN)
      for (const wahl of [0, 1, 2] as const) {
        const s = mit(art, {}, 15);
        const x = act(s, { type: "gipfel", move: "antwort", wahl, payer: "p" });
        expect(x.gipfel!.vorfall, `${art} ${wahl}`).toBeUndefined();
        expect(x.gipfel!.log.length).toBe(1);
        const b = vorfallText(s, s.gipfel!, s.gipfel!.vorfall!, netWorth(s)).wahl[wahl].betrag;
        if (b > 0) expect(x.cash).toBeCloseTo(s.cash - b, -1);
      }
  });

  it("Vertrauen entscheidet, ob du die Wahrheit hörst", () => {
    const antwort = (nah: number, ziel: string) => {
      const s = act(mit("bieten", { ziel }, nah), { type: "gipfel", move: "fragen" });
      return gipfelView(s, 1e9).vorfall!.antwort!;
    };
    for (const z of ZIELE) expect(antwort(0, z.id)).toContain(z.gut.slice(0, 20));
    const ehrlich = ZIELE.map((z) => (antwort(40, z.id).includes(z.schlecht.slice(0, 20)) ? "schlecht" : "gut"));
    expect(new Set(ehrlich).size).toBe(2);
    // Und die ehrliche Antwort stimmt mit dem Ende überein.
    ZIELE.forEach((z, i) => {
      const x = act(mit("bieten", { ziel: z.id }, 40), { type: "gipfel", move: "antwort", wahl: 0, payer: "p" });
      expect(Boolean(x.gipfel!.posten[0]!.sicher)).toBe(ehrlich[i] === "gut");
    });
  });

  it("gemeinsame Käufe, Wetten und Geliehenes werden abgerechnet", () => {
    for (const art of ["bieten", "wette", "leihen"] as const) {
      const x = act(mit(art, { marke: 1 }), { type: "gipfel", move: "antwort", wahl: 0, payer: "p" });
      const p = x.gipfel!.posten[0]!;
      const vorher = x.cash;
      expect(gipfelWert(x)).toBe(art === "wette" ? 0 : p.betrag);
      x.month = p.bis;
      gipfelMonat(ctxFuer(x), []);
      expect(x.gipfel!.posten).toHaveLength(0);
      expect(x.cash).toBeGreaterThan(vorher);
    }
  });

  it("eine verlorene Wette kostet genau den Einsatz", () => {
    const s = mit("wette", { marke: 1e12 });
    const x = act(s, { type: "gipfel", move: "antwort", wahl: 1, payer: "p" });
    const p = x.gipfel!.posten[0]!;
    x.month = p.bis;
    const vorher = x.cash;
    gipfelMonat(ctxFuer(x), []);
    expect(x.cash).toBe(vorher);
    expect(s.cash - x.cash).toBe(p.betrag);
  });

  it("wer kein Geld hat, liest was fehlt; wer nicht antwortet, kühlt das Verhältnis ab", () => {
    const s = mit("bieten");
    s.cash = 0;
    expect(() => act(s, { type: "gipfel", move: "antwort", wahl: 1, payer: "p" })).toThrow(/fehlen/);
    s.month += 3;
    gipfelMonat(ctxFuer(s), []);
    expect(s.gipfel!.leute.find((l) => l.id === "solheim")!.nah).toBeLessThan(0);
  });

  it("die Liste führt Personen und dich nach Vermögen", () => {
    const v = gipfelView(reich(), 40e9);
    expect(v.liste).toHaveLength(GIPFEL.length + 1);
    expect(v.liste.map((x) => x.geld)).toEqual([...v.liste.map((x) => x.geld)].sort((a, b) => b - a));
    expect(validAction({ type: "gipfel", move: "treffen", wer: "niemand" })).toBe(false);
    expect(GIPFEL_REGEL.ab).toBeLessThan(MOND.ab);
  });
});

/** Spielt ein Mondprojekt zu Ende und gibt zurück, was am Ende da ist. */
function fliege(seed: number, chef: string, weg: MondWeg, wahl: 0 | 1 | 2): { gut: boolean; monate: number; gezahlt: number; ende: number } {
  let s = reich(3e9);
  s.seed = seed;
  const start = s.month;
  const vor = s.cash;
  s = act(s, { type: "mond", move: "starten", id: "rakete", chef, payer: "p" });
  for (let i = 0; i < 160 && s.mond!.lauf; i++) {
    const o = s.mond!.lauf.offen;
    if (o?.art === "weg") s = act(s, { type: "mond", move: "weg", weg });
    else if (o?.art === "rueckschlag") s = act(s, { type: "mond", move: "nochmal" });
    else if (o?.art === "frage") s = act(s, { type: "mond", move: "antwort", wahl });
    s.month++;
    mondMonat(ctxFuer(s), []);
  }
  expect(s.mond!.lauf).toBeUndefined();
  return { gut: Boolean(s.mond!.erfolg), monate: s.month - start, gezahlt: vor - s.cash, ende: s.cash + mondWert(s) - vor };
}

describe("Mondprojekt", () => {
  it("meistens scheitert es, und gute Entscheidungen heben die Chance deutlich", () => {
    const quote = (chef: string, weg: MondWeg, wahl: 0 | 1 | 2) => {
      const l = Array.from({ length: 120 }, (_, i) => fliege(i + 1, chef, weg, wahl));
      return { gut: l.filter((x) => x.gut).length / l.length, monate: l.filter((x) => x.gut).reduce((n, x) => n + x.monate, 0) / Math.max(1, l.filter((x) => x.gut).length), schnitt: l.reduce((n, x) => n + x.ende, 0) / l.length };
    };
    const [stark, hastig] = [quote("rechner", "gruendlich", 0), quote("rechner", "schnell", 2)];
    expect(stark.gut).toBeLessThan(0.65);
    // Es lohnt sich im Schnitt, aber nicht maßlos.
    expect(stark.schnitt).toBeGreaterThan(0);
    expect(stark.schnitt).toBeLessThan(1.6e9);
    expect(stark.gut).toBeGreaterThan(hastig.gut + 0.1);
    expect(hastig.gut).toBeGreaterThan(0.03);
    expect(hastig.gut).toBeLessThan(0.3);
    expect(stark.monate).toBeGreaterThan(84);
  });

  it("jede Etappe wird einzeln bezahlt, Aufhören bringt ein Fünftel zurück", () => {
    let s = act(reich(900e6), { type: "mond", move: "starten", id: "medikament", chef: "macher", payer: "p" });
    expect(s.cash).toBe(900e6);
    s = act(s, { type: "mond", move: "weg", weg: "gruendlich" });
    const gezahlt = 900e6 - s.cash;
    expect(gezahlt).toBeCloseTo(300e6 * 0.15 * 1.25, -6);
    expect(() => act(s, { type: "mond", move: "aufhoeren" })).toThrow();
    s.mond!.lauf!.offen = { art: "rueckschlag" };
    s = act(s, { type: "mond", move: "aufhoeren" });
    expect(s.cash).toBeCloseTo(900e6 - gezahlt * 0.8, -3);
    expect(mondView(s, 1e9).fertig[0]!.gut).toBe(false);
  });

  it("Partner zahlen mit und bekommen ein Viertel; Erfolg lässt sich verkaufen", () => {
    let s = act(reich(900e6), { type: "mond", move: "starten", id: "rakete", chef: "genie", payer: "p" });
    s = act(s, { type: "mond", move: "weg", weg: "partner" });
    expect(s.mond!.lauf!.anteil).toBeCloseTo(67.5);
    s.mond = { fertig: [], log: [], erfolg: { id: "rakete", von: "p", seit: s.month, wert: 5e9, anteil: 60, kosten: 400e6 } };
    expect(mondWert(s)).toBe(3e9);
    const x = act(s, { type: "mond", move: "verkaufen", teil: 25 });
    expect(x.cash - s.cash).toBeCloseTo(750e6, -3);
    expect(x.mond!.erfolg!.anteil).toBeCloseTo(45);
    expect(act(x, { type: "mond", move: "verkaufen", teil: 100 }).mond!.erfolg).toBeUndefined();
  });

  it("erst ab dem nötigen Vermögen, nie zwei, und keine Leitung ist überall die beste", () => {
    expect(() => act(reich(10e6), { type: "mond", move: "starten", id: "rakete", chef: "genie", payer: "p" })).toThrow(/Vermögen/);
    const s = act(reich(900e6), { type: "mond", move: "starten", id: "rakete", chef: "genie", payer: "p" });
    expect(() => act(s, { type: "mond", move: "starten", id: "fusion", chef: "genie", payer: "p" })).toThrow();
    const beste = [0, 1, 2, 3].map((e) => [...CHEFS].sort((a, b) => etappenChance({ chef: b.id, etappe: e }, "schnell") - etappenChance({ chef: a.id, etappe: e }, "schnell"))[0]!.id);
    expect(new Set(beste).size).toBeGreaterThan(1);
    expect(MONDFRAGEN.length).toBeGreaterThanOrEqual(8);
    expect(MONDE).toHaveLength(3);
  });
});

describe("Deine Leute werden groß", () => {
  function team(): GameState {
    let s = reich();
    s.reputation = 90;
    s.familyOffice = 1;
    s.daysUsed = 0;
    s = act(s, { type: "hire", role: "operating", profile: "voss" });
    s.team[0]!.hired = s.month - 40;
    s.ehemalige = { naechste: 0, gefragt: {}, team: [] };
    ehemaligeMonat(ctxFuer(s), []);
    s.daysUsed = 0;
    return s;
  }
  it("wer lange da ist, fragt einmal, und alle drei Antworten haben Folgen", () => {
    const s = team();
    const m = s.team[0]!;
    expect(ehemaligView(s)!.name).toBe(m.name);
    const [mitGeld, bleibt, nein] = ([0, 1, 2] as const).map((wahl) => act(structuredClone(s), { type: "ehemalig", wahl, payer: "p" }));
    expect(mitGeld!.team).toHaveLength(0);
    const t = mitGeld!.talente!.leute.at(-1)!;
    expect(talentDef(mitGeld!, t).name).toBe(m.name);
    expect(mitGeld!.talente!.anteile.at(-1)).toMatchObject({ talent: t.id, pct: 20 });
    expect(s.cash - mitGeld!.cash).toBeCloseTo(t.wert * 0.2, -4);
    expect(gruende(mitGeld!, mitGeld!.talente!, t, firma(mitGeld!), "kopf").some((g) => g.text.includes("zusammen gearbeitet"))).toBe(true);
    expect(bleibt!.team[0]!.salary).toBeGreaterThan(m.salary);
    expect(nein!.reputation).toBeLessThan(s.reputation);
  });
  it("ohne Antwort geht die Person und gründet ohne dich", () => {
    const s = team();
    const name = s.team[0]!.name;
    s.month += 3;
    ehemaligeMonat(ctxFuer(s), []);
    expect(s.team).toHaveLength(0);
    expect(s.talente!.leute.some((t) => talentDef(s, t).name === name)).toBe(true);
    expect(s.talente!.anteile).toHaveLength(0);
  });
  it("wer das Frühprogramm oder die Firmensuche leitet, fragt nicht mittendrin", () => {
    const s = team();
    delete s.ehemalige!.offen;
    s.ehemalige!.naechste = 0;
    s.ehemalige!.gefragt = {};
    s.scout = { stakes: [], summe: { n: 0, einsatz: 0, erloes: 0, tot: 0, treffer: 0 }, an: true, wer: s.team[0]!.id } as never;
    ehemaligeMonat(ctxFuer(s), []);
    expect(s.ehemalige!.offen).toBeUndefined();
  });
});
