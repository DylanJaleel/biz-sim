import { describe, expect, it } from "vitest";
import { applyRound } from "../lib/game/captable";
import { fondsAnteile, gesellschafter, HAEUSER, hausSteigtEin, haeuserMonat, haeuserView, interesse, mitHaeusern, planChance, rueckkaufPreis, treueStimmen, ycBewertung } from "../lib/game/haeuser";
import { BANKEN, FONDSHAEUSER, INVESTOREN, zeichen } from "../lib/game/haeuser-texte";
import { waehleBieter } from "../lib/game/hyper";
import type { GameState, HypeStand, Notierung, Round, Startup } from "../lib/game/types";
import { companyValue, ventureRoundClosed } from "../lib/game/venture";
import { act } from "./helpers/owned";
import { ctxFuer, mitFirma, validAction } from "./helpers/hyper-spiel";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;
const summe = (s: Startup) => s.stake + s.capTable.reduce((n, h) => n + h.pct, 0);
const haus = (id: string) => INVESTOREN.find((h) => h.id === id)!;

/** Eine Firma, die gerade durchstartet und rund 60 Mio. € wert ist. */
function stark(paper = 60_000_000): GameState {
  const hyper = { trend: "", since: 18 } as HypeStand;
  const s = mitFirma({ revenue: 400_000, growth: 0.12, cash: 9_000_000 }, { stage: 1, paper }, hyper);
  firma(s).metrics.axes.product = 85;
  const rest = firma(s).capTable.reduce((n, h) => n + h.pct, 0);
  firma(s).capTable = firma(s).capTable.map((h) => ({ ...h, pct: (h.pct * (100 - firma(s).stake)) / rest }));
  s.cash = 90_000_000;
  return s;
}
/** Dieselbe Firma, nachdem das Haus eine Runde geführt hat. */
function mitHaus(id: string): GameState {
  const s = stark();
  const h = haus(id);
  const round: Round = { id: "r1", startupId: ID, month: s.month, label: "Serie B", amount: 12_000_000, preMoney: 60_000_000, leadId: `haus-${id}`, lead: h.name, down: false, status: "closed", venture: 2, terms: { pref: h.pref, seat: h.sitz, rivals: 0, asked: [] } };
  s.startups = s.startups.map((x) => (x.id === ID ? applyRound(x, round, 0) : x));
  ventureRoundClosed(ctxFuer(s), round, []);
  return s;
}

describe("Interesse der großen Häuser", () => {
  it("hängt an den Zahlen, nennt jeden Grund und stimmt mit der Summe überein", () => {
    const s = stark();
    const gut = interesse(s, firma(s), haus("a16z"));
    expect(gut.sperre).toBeUndefined();
    expect(gut.punkte).toBeGreaterThanOrEqual(HAEUSER.ab);
    expect(gut.gruende.reduce((n, g) => n + g.plus, 0)).toBeGreaterThanOrEqual(gut.punkte);
    const lahm = { ...firma(s), hyper: undefined, metrics: { ...firma(s).metrics, growth: 0.005, axes: { ...firma(s).metrics.axes, product: 40 } } };
    expect(interesse(s, lahm, haus("a16z")).punkte).toBeLessThan(HAEUSER.ab);
    expect(interesse(s, firma(s), haus("softbank")).sperre).toContain("400");
  });

  it("ein Gespräch kostet einen Tag, hebt das Interesse und geht erst nach einem halben Jahr wieder", () => {
    const s = stark();
    const vorher = interesse(s, firma(s), haus("founders"));
    const n = act(s, { type: "haus", startupId: ID, move: "einladen", haus: "founders" });
    const plus = interesse(n, firma(n), haus("founders")).gruende.reduce((a, g) => a + g.plus, 0) - vorher.gruende.reduce((a, g) => a + g.plus, 0);
    expect(plus).toBe(HAEUSER.gespraech.plus);
    expect(() => act(n, { type: "haus", startupId: ID, move: "einladen", haus: "founders" })).toThrow(/Wieder in/);
    expect(() => act(s, { type: "haus", startupId: ID, move: "einladen", haus: "yc" })).toThrow();
  });
});

describe("Runden mit großen Häusern", () => {
  it("die Angebote unterscheiden sich in Preis, Geld und Bedingungen, ohne Interesse bleibt alles beim Alten", () => {
    const basis = [{ lead: "Isar Capital", preMoney: 60e6, pref: 1, seat: true, kauft: 0, wunsch: "" }];
    const namen = new Set<string>();
    for (let seed = 1; seed < 40; seed++) {
      const s = stark();
      s.seed = seed;
      const b = mitHaeusern(s, firma(s), 60e6, 12e6, basis);
      // Ohne deine Wahl führt nie ein großes Haus.
      expect(b[0]).toBe(basis[0]);
      expect(b.length).toBeLessThanOrEqual(3);
      for (const x of b.slice(1)) {
        namen.add(x.haus!);
        expect(x.betrag! / (x.preMoney + x.betrag!)).toBeLessThan(0.36);
      }
    }
    expect(namen.size).toBeGreaterThanOrEqual(3);
    const s = mitFirma({ growth: 0.004 }, { stage: 1, paper: 30_000_000 });
    expect(mitHaeusern(s, firma(s), 30e6, 6e6, basis)).toBe(basis);
  });

  it("wer gewählt wird, bestimmt Preis, Betrag und den Eintrag in der Gesellschafterliste", () => {
    const s = stark();
    const round = { id: "r9", startupId: ID, month: s.month, status: "open", label: "Serie B", amount: 12e6, preMoney: 60e6, leadId: "growth-x", lead: "X", down: false, venture: 2, terms: { pref: 1, seat: false, rivals: 1, asked: [] }, gewaehlt: 0, bieter: [{ lead: "X", preMoney: 60e6, betrag: 12e6, pref: 1, seat: false, kauft: 0, wunsch: "" }, { lead: "SoftBank Vision Fund", haus: "softbank", preMoney: 80e6, betrag: 24e6, pref: 1.5, seat: true, kauft: 0, wunsch: "" }] } as Round;
    waehleBieter(ctxFuer(s), round, 1);
    expect(round).toMatchObject({ leadId: "haus-softbank", amount: 24e6, preMoney: 80e6 });
    waehleBieter(ctxFuer(s), round, 0);
    expect(round).toMatchObject({ leadId: "growth-x", amount: 12e6, preMoney: 60e6 });
  });

  it("der Einstieg macht Schlagzeilen, bringt Schwung und besetzt den Sitz mit der richtigen Person", () => {
    const s = mitHaus("sequoia");
    expect(s.news[0]!.title).toContain("Sequoia Capital steigt bei");
    expect(firma(s).push!.some((p) => p.id === "haus-sequoia" && p.growth > 0.004)).toBe(true);
    expect(firma(s).board.find((b) => b.seat === "vc")).toMatchObject({ name: haus("sequoia").person, title: "Sequoia Capital" });
    expect(summe(firma(s))).toBeCloseTo(100, 5);
    expect(zeichen("haus-sequoia")).toMatchObject({ kurz: "S", art: "Venture-Fonds" });
    // Zweimal einsteigen heißt nachlegen, nicht doppelt feiern.
    const n = s.news.length;
    hausSteigtEin(ctxFuer(s), ID, { leadId: "haus-sequoia", preMoney: 1, amount: 1 } as Round, []);
    expect(s.news.length).toBe(n);
  });
});

describe("Ein Jahr später", () => {
  function gefragt(id: string, growth: number): GameState {
    const s = mitHaus(id);
    firma(s).metrics.growth = growth;
    firma(s).haeuser!.drin[0]!.pruef = s.month;
    haeuserMonat(ctxFuer(s), []);
    return s;
  }

  it("fragt nach Tempo oder bietet Hilfe an, je nach Wachstum", () => {
    expect(firma(gefragt("a16z", 0.01)).haeuser!.frage!.art).toBe("tempo");
    const gut = gefragt("a16z", 0.12);
    expect(firma(gut).haeuser!.frage!.art).toBe("hilfe");
    expect(gut.mails[0]!.action ?? gut.mails.at(-1)!.action).toBe("haus");
    const n = act(gut, { type: "haus", startupId: ID, move: "antwort", wahl: "kunden" });
    expect(firma(n).metrics.revenue).toBeGreaterThan(firma(gut).metrics.revenue);
    expect(firma(n).haeuser!.frage).toBeUndefined();
    expect(() => act(gut, { type: "haus", startupId: ID, move: "antwort", wahl: "kaufen" })).toThrow();
  });

  it("rauskaufen kostet genau den gezeigten Preis und hebt deinen Anteil", () => {
    const s = gefragt("a16z", 0.01);
    const preis = rueckkaufPreis(firma(s), "a16z");
    const pct = firma(s).capTable.find((h) => h.id === "haus-a16z")!.pct;
    const n = act(s, { type: "haus", startupId: ID, move: "antwort", wahl: "kaufen" });
    expect(s.cash - n.cash).toBe(preis);
    expect(firma(n).stake).toBeCloseTo(firma(s).stake + pct, 5);
    expect(summe(firma(n))).toBeCloseTo(100, 5);
    expect(firma(n).haeuser!.drin).toHaveLength(0);
    s.cash = 100;
    expect(() => act(s, { type: "haus", startupId: ID, move: "antwort", wahl: "kaufen" })).toThrow(/fehlen/);
    expect(haeuserView(s, firma(s))!.frage!.options.find((o) => o.id === "kaufen")!.sperre).toContain("fehlen");
  });

  it("der Plan überzeugt oder das Haus steigt aus, beides kommt vor und ist sichtbar", () => {
    const ausgang = new Set<string>();
    for (let seed = 1; seed < 40 && ausgang.size < 2; seed++) {
      const s = gefragt("tiger", 0.01);
      s.seed = seed;
      const n = act(s, { type: "haus", startupId: ID, move: "antwort", wahl: "plan" });
      const weg = firma(n).capTable.some((h) => h.id === "zweitmarkt");
      ausgang.add(weg ? "weg" : "bleibt");
      expect(summe(firma(n))).toBeCloseTo(100, 5);
      if (weg) expect(firma(n).venture!.paper).toBeLessThan(firma(s).venture!.paper);
    }
    expect(ausgang.size).toBe(2);
    expect(planChance(stark(), firma(stark()))).toBeLessThanOrEqual(0.9);
  });

  it("ohne Antwort entscheidet das Haus, der Monatswechsel stürzt dabei nie ab", () => {
    for (const h of INVESTOREN) {
      const s = gefragt(h.id, 0);
      s.month += 2;
      expect(() => haeuserMonat(ctxFuer(s), [])).not.toThrow();
      expect(firma(s).haeuser!.frage).toBeUndefined();
      expect(summe(firma(s))).toBeCloseTo(100, 5);
    }
  });
});

describe("Y Combinator", () => {
  it("gibt Geld für einen kleinen Anteil, nach drei Monaten kommt der Vorstellungstag", () => {
    const s = stark(3_000_000);
    firma(s).venture!.paper = 3_000_000;
    firma(s).haeuser = { drin: [], yc: { bis: s.month + 1 } };
    const v = haeuserView(s, firma(s))!.yc!;
    const n = act(s, { type: "haus", startupId: ID, move: "yc", ja: true });
    expect(firma(n).stake).toBeCloseTo(v.bleibt, 5);
    expect(firma(n).metrics.cash - firma(s).metrics.cash).toBe(HAEUSER.yc.geld);
    expect(HAEUSER.yc.geld / ycBewertung(firma(s))).toBeLessThan(0.08);
    n.month += HAEUSER.yc.demo;
    const produkt = firma(n).metrics.axes.product;
    haeuserMonat(ctxFuer(n), []);
    expect(firma(n).metrics.axes.product).toBeGreaterThan(produkt);
    expect(firma(n).flags).toContain("investor_intro");
    const nein = act(s, { type: "haus", startupId: ID, move: "yc", ja: false });
    expect(firma(nein).stake).toBe(firma(s).stake);
  });
});

describe("An der Börse", () => {
  function notiert(kurs: number, bank = "deutsche"): GameState {
    const s = mitHaus("tiger");
    const x = firma(s);
    x.capTable = [...x.capTable.map((h) => ({ ...h, pct: h.pct * 0.75 })), { id: "boerse", name: "Aktionäre an der Börse", kind: "investor", pct: 25 }];
    x.stake *= 0.75;
    x.notiert = { seit: s.month, start: kurs, kurs, aufschlag: 1, verlauf: [kurs], ausblick: "realistisch", basis: 1, tempo: 0.01, zahlen: s.month + 3, verfehlt: 0, geliefert: 0, bank } as Notierung;
    return s;
  }

  it("je größer die Firma, desto größer die Fonds, und die Summe bleibt der Streubesitz", () => {
    const klein = fondsAnteile(firma(notiert(300e6))).map((f) => f.id);
    const gross = fondsAnteile(firma(notiert(20e9))).map((f) => f.id);
    expect(klein).toContain("dws");
    expect(klein).not.toContain("blackrock");
    expect(gross).toEqual(expect.arrayContaining(FONDSHAEUSER.map((f) => f.id)));
    for (const k of [100e6, 2e9, 50e9]) for (const b of BANKEN) {
      const x = firma(notiert(k, b.id));
      const z = gesellschafter(x);
      expect(x.stake + z.reduce((n, h) => n + h.pct, 0)).toBeCloseTo(100, 5);
      for (const h of z) expect(h.pct).toBeGreaterThan(0);
      for (const h of z.filter((y) => y.id.startsWith("fonds-"))) expect(zeichen(h.id)).toBeDefined();
    }
  });

  it("nach der Sperrfrist verkaufen die Wagniskapitalgeber, und neue Fonds kaufen sich ein", () => {
    const s = notiert(900e6);
    const c = ctxFuer(s);
    haeuserMonat(c, []);
    expect(firma(s).notiert!.fonds).not.toContain("blackrock");
    firma(s).notiert!.kurs = 1.2e9;
    haeuserMonat(c, []);
    expect(firma(s).notiert!.fonds).toContain("blackrock");
    expect(s.mails.some((m) => m.subject.includes("BlackRock ist jetzt Aktionär"))).toBe(true);
    s.month += HAEUSER.sperre;
    haeuserMonat(c, []);
    expect(firma(s).capTable.some((h) => h.id === "haus-tiger")).toBe(false);
    expect(summe(firma(s))).toBeCloseTo(100, 5);
  });

  it("die Fonds stimmen nur mit einer Führung, der sie vertrauen", () => {
    const s = notiert(5e9);
    firma(s).metrics.trust = 80;
    expect(treueStimmen(firma(s))).toBeGreaterThan(5);
    firma(s).metrics.trust = 30;
    expect(treueStimmen(firma(s))).toBe(0);
  });
});

it("nimmt nur gültige Eingaben an, und kein Text enthält Platzhalter", () => {
  expect(validAction({ type: "haus", startupId: ID, move: "antwort", wahl: "plan" })).toBe(true);
  expect(validAction({ type: "haus", startupId: ID, move: "antwort", wahl: "nix" })).toBe(false);
  expect(validAction({ type: "haus", startupId: ID, move: "yc" })).toBe(false);
  const v = haeuserView(stark(), firma(stark()))!;
  expect(v.schauen.length).toBeGreaterThan(0);
  expect(JSON.stringify(v)).not.toMatch(/undefined|NaN|\{firma/);
  expect(companyValue(firma(stark()))).toBeGreaterThan(20e6);
});
