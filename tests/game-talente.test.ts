import { describe, expect, it } from "vitest";
import { ctxOf, netWorth } from "../lib/game/engine";
import { ANLIEGEN, IDEEN, MOTIVE } from "../lib/game/talente-texte";
import { chancen, holPreis, sofort, spurText, talentDef, TALENTE, talenteMonat, talenteRead, talenteWert, type Talent } from "../lib/game/talente";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { talenteView } from "../lib/talente-view";
import { act, close, company, ownedGame } from "./helpers/owned";

function spiel(seed = 4): { s: GameState; id: string; t: Talent } {
  const { state, id } = ownedGame(40, seed, 150_000_000);
  const s: GameState = { ...state, cash: 400_000_000, talente: structuredClone(talenteRead(state)) };
  return { s, id, t: s.talente!.leute[0]! };
}
const wer = (s: GameState, id: string) => s.talente!.leute.find((x) => x.id === id)!;
/** Holt die Person sicher: probiert Monate durch, bis der Würfel passt. */
function geholt(weg: "ganz" | "halb" | "kopf", payer = "p"): { s: GameState; id: string; t: Talent } {
  for (let seed = 1; seed < 30; seed++) {
    const { s, id, t } = spiel(seed);
    const d = talentDef(s, t);
    const n = act(s, { type: "talent", move: "holen", id: t.id, weg, firma: id, argument: d.motiv.id, payer });
    if (wer(n, t.id).sparte) return { s: n, id, t: wer(n, t.id) };
  }
  throw new Error("nie geklappt");
}

describe("Im Blick: die Liste", () => {
  it("zeigt zehn verschiedene Leute, und dieselbe Partie sieht immer dieselben", () => {
    const { state } = ownedGame(40);
    const z = talenteRead(state);
    expect(talenteRead(state)).toEqual(z);
    const defs = z.leute.map((t) => talentDef(state, t));
    for (const k of ["firma", "name", "figur"] as const) expect(new Set(defs.map((d) => d[k])).size, k).toBe(TALENTE.zahl);
    for (const t of z.leute) expect(t.wert).toBeGreaterThan(1_000_000);
    // Sechzig Firmen nacheinander, ohne dass sich eine wiederholt.
    expect(new Set(Array.from({ length: IDEEN.length * 2 }, (_, n) => talentDef(state, { id: `t${n}`, seit: 0 }).firma)).size).toBe(IDEEN.length * 2);
  });

  it("die Spuren verraten den Beweggrund, ohne Platzhalter und ohne Kürzel", () => {
    const { s } = spiel();
    for (let n = 0; n < 60; n++) {
      const d = talentDef(s, { id: `t${n}`, seit: 0 });
      for (const i of [0, 1, 2]) {
        const text = spurText(d, i);
        expect(text).not.toMatch(/[{}]/);
        expect(text).not.toMatch(/[.?!] (sie|er) /);
      }
    }
    expect(new Set(MOTIVE.map((m) => m.argument)).size).toBe(5);
  });

  it("lebt zehn Jahre lang: Leute kommen und gehen, die Liste bleibt voll", () => {
    const { s } = spiel();
    const start = new Set(s.talente!.leute.map((t) => t.id));
    for (let i = 0; i < 120; i++) {
      s.month += 1;
      talenteMonat(ctxOf(s), []);
      s.mails = [];
      expect(s.talente!.leute.length).toBeLessThan(18);
    }
    expect(s.talente!.leute.filter((t) => t.status === "da").length).toBeGreaterThanOrEqual(6);
    expect(s.talente!.leute.some((t) => !start.has(t.id))).toBe(true);
    expect(JSON.stringify(s.talente).length).toBeLessThan(40_000);
  });
});

describe("Beteiligen", () => {
  it("kostet Geld, zählt zum Vermögen und zahlt beim Ende aus", () => {
    const { s, t } = spiel();
    const n = act(s, { type: "talent", move: "beteiligen", id: t.id, wahl: 2, payer: "p" });
    const a = n.talente!.anteile[0]!;
    expect(s.cash - n.cash).toBe(a.kosten);
    expect(netWorth(n)).toBeGreaterThan(netWorth(s) - a.kosten * 0.3);
    expect(talenteWert(n)).toBeGreaterThan(0);
    expect(() => act(n, { type: "talent", move: "beteiligen", id: t.id, wahl: 0, payer: "p" })).toThrow(/wieder in 12 Monaten/);
    wer(n, t.id).bieter = { wer: "Northgate Inc.", bis: n.month };
    const vorher = n.cash;
    for (let i = 0; i < 40 && n.talente!.anteile.length > 0; i++) {
      n.month += 1;
      const x = wer(n, t.id);
      if (x && !x.bieter) x.bieter = { wer: "Northgate Inc.", bis: n.month };
      talenteMonat(ctxOf(n), []);
    }
    expect(n.talente!.anteile).toHaveLength(0);
    expect(n.talente!.fertig[0]!.kosten).toBe(a.kosten);
    expect(n.cash - vorher).toBe(n.talente!.fertig[0]!.erloes);
  });
});

describe("Überzeugen", () => {
  it("das passende Argument wiegt schwer, ein falsches fast nie", () => {
    const { s, id, t } = spiel();
    const c = chancen(s, s.talente!, t, company(s, id), "ganz");
    expect(c.trifft).toBeGreaterThan(c.daneben + 35);
  });

  it("ein Nein kostet Tage, aber kein Geld, und sperrt drei Monate", () => {
    for (let seed = 1; seed < 30; seed++) {
      const { s, id, t } = spiel(seed);
      const falsch = MOTIVE.find((m) => m.id !== talentDef(s, t).motiv.id)!.id;
      const a: GameAction = { type: "talent", move: "holen", id: t.id, weg: "ganz", firma: id, argument: falsch, payer: "p" };
      const n = act(s, a);
      if (wer(n, t.id).sparte) continue;
      expect(n.cash).toBe(s.cash);
      expect(n.daysUsed - s.daysUsed).toBe(2);
      expect(() => act(n, a)).toThrow(/braucht es Zeit/);
      return;
    }
    throw new Error("immer Ja");
  });

  it("ganze Firma: Umsatz kommt mit, drei Viertel sofort, der Rest nach vier Jahren", () => {
    const { s, id, t } = geholt("ganz");
    const f = company(s, id);
    expect(s.cash).toBe(400_000_000 - sofort({ ...t } as Talent, "ganz"));
    expect(t.sparte!.rest!.betrag).toBe(holPreis(t, "ganz") - sofort(t, "ganz"));
    expect(f.metrics.sparte).toBeGreaterThanOrEqual(Math.round(t.umsatz));
    expect(f.kaeufe!.at(-1)!.ev).toBe(holPreis(t, "ganz"));
    const kasse = f.metrics.cash;
    s.month = t.sparte!.rest!.faellig;
    t.sparte!.bindung = 90;
    talenteMonat(ctxOf(s), []);
    expect(company(s, id).metrics.cash).toBeLessThan(kasse);
    expect(wer(s, t.id).sparte!.rest).toBeUndefined();
  });

  it("49 %: Du hältst fast die Hälfte, die Firma läuft weiter", () => {
    const { s, t } = geholt("halb");
    expect(s.talente!.anteile[0]!.pct).toBe(49);
    expect(talenteWert(s)).toBeGreaterThan(0);
    expect(t.sparte!.weg).toBe("halb");
  });

  it("geht nur mit Mehrheit und passender Größe, und je Firma nur einmal", () => {
    const { s, id, t } = geholt("kopf");
    const zweiter = s.talente!.leute.find((x) => x.status === "da")!;
    const a: GameAction = { type: "talent", move: "holen", id: zweiter.id, weg: "kopf", firma: id, argument: "bauen", payer: "p" };
    expect(() => act(s, a)).toThrow(/schon ein junges Talent/);
    delete t.sparte;
    company(s, id).stake = 30;
    expect(() => act(s, a)).toThrow(/Mehrheit/);
  });
});

describe("Die Sparte", () => {
  it("jede Antwort verschiebt Freiheit, Zufriedenheit oder Tempo, und keine zwei sind gleich", () => {
    for (const a of ANLIEGEN) {
      const { s, id, t } = geholt("kopf");
      company(s, id).metrics.cash = 50_000_000;
      t.sparte!.frage = { id: a.id, bis: s.month + 1 };
      const enden = ([0, 1, 2] as const).map((wahl) => {
        const n = act(s, { type: "talent", move: "antwort", id: t.id, wahl });
        const sp = wer(n, t.id).sparte!;
        expect(sp.frage).toBeUndefined();
        return `${sp.freiheit}|${sp.bindung}|${sp.tempo}`;
      });
      expect(new Set(enden).size).toBe(3);
      for (const l of talenteView(s).leute.find((x) => x.id === t.id)!.sparte!.frage!.options) expect(`${l.label}${l.text}`).not.toMatch(/[{}]/);
    }
  });

  it("lässt die Firma schneller wachsen als ohne", () => {
    const { s, id, t } = geholt("ganz");
    t.sparte!.bindung = 90;
    const ohne = structuredClone(s);
    ohne.talente!.leute = [];
    let a = s;
    let b = ohne;
    for (let i = 0; i < 12; i++) {
      a = close(a);
      b = close(b);
      const x = a.talente!.leute.find((y) => y.id === t.id);
      if (x?.sparte) x.sparte.bindung = 90;
    }
    expect(company(a, id).metrics.revenue).toBeGreaterThan(company(b, id).metrics.revenue * 1.03);
  });

  it("wer unglücklich ist, geht, nimmt Kunden mit und taucht wieder auf der Liste auf", () => {
    const { s, id, t } = geholt("kopf");
    const name = talentDef(s, t).name;
    company(s, id).metrics.revenue = 1_000_000;
    t.sparte!.umsatz = 400_000;
    for (let i = 0; i < 30 && wer(s, t.id)?.sparte; i++) {
      wer(s, t.id).sparte!.bindung = 5;
      s.month += 1;
      talenteMonat(ctxOf(s), []);
    }
    expect(company(s, id).metrics.revenue).toBeLessThan(1_000_000);
    expect(company(s, id).metrics.sparte).toBeUndefined();
    const neu = s.talente!.leute.find((x) => x.person === t.id)!;
    expect(talentDef(s, neu).name).toBe(name);
    expect(neu.status).toBe("da");
  });

  it("prüft die Eingaben", () => {
    expect(parseAction({ type: "talent", move: "spur", id: "t1", spur: 1 })).toBeTruthy();
    expect(parseAction({ type: "talent", move: "spur", id: "t1", spur: 4 })).toBeNull();
    expect(parseAction({ type: "talent", move: "holen", id: "t1", weg: "ganz", firma: "x", argument: "bauen", payer: "kasse" })).toBeTruthy();
    expect(parseAction({ type: "talent", move: "holen", id: "t1", weg: "gratis", firma: "x", argument: "bauen", payer: "p" })).toBeNull();
  });
});
