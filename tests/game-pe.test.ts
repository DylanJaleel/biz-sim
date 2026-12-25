import { describe, expect, it } from "vitest";
import { netWorth } from "../lib/game/engine";
import { alleFirmen, LISTED, marketCap } from "../lib/game/market";
import { boersenPlan, boersenSperre, PE, peHolder, peMonat, peRead, peView, preisFaktor, type PeFrage } from "../lib/game/pe";
import { HAEUSER, PARTNER_FRAGEN, PE_FIRMEN, SPARTEN, TRENNUNG } from "../lib/game/pe-texte";
import type { GameState, Startup } from "../lib/game/types";
import { companyValue } from "../lib/game/venture";
import { ctxFuer, validAction } from "./helpers/hyper-spiel";
import { act, close, ownedGame } from "./helpers/owned";

function reich(cash = 600e6, seed = 5): GameState {
  const s = ownedGame(24, seed, 40e6).state;
  s.cash = cash;
  s.reputation = 85;
  s.daysUsed = 0;
  return s;
}
const meine = (s: GameState): Startup => s.startups.find((x) => x.status === "active" && x.metrics.valuedOn === "ebitda" && x.stake >= 40)!;
function bereit(s: GameState): { haus: string; firma: string } {
  s.pe = structuredClone(peRead(s));
  const h = s.pe.haeuser.find((x) => x.id === "hanse")!;
  h.firmen[0]!.muss = s.month + 3;
  return { haus: h.id, firma: h.firmen[0]!.id };
}
const kaufe = (s: GameState, id: string): GameState => act({ ...s, daysUsed: 0 }, { type: "acquire", targetId: id, bid: 1, bank: 0.3, vendor: 0, earnout: 0 } as never);
const frage = (s: GameState, f: Partial<PeFrage> & { art: PeFrage["art"] }): GameState => {
  s.pe = structuredClone(peRead(s));
  s.pe.fragen = [{ id: "q", bis: s.month + 2, firma: meine(s).id, ...f } as PeFrage];
  return s;
};

describe("Private Equity: die Fonds", () => {
  it("jeder Fonds hat drei Firmen in seiner Größe, und alle Texte sind vollständig", () => {
    const z = peRead(reich());
    expect(z.haeuser).toHaveLength(11);
    for (const h of z.haeuser) {
      const d = HAEUSER.find((x) => x.id === h.id)!;
      expect(h.firmen).toHaveLength(PE.firmen);
      for (const f of h.firmen) {
        expect(f.ev).toBeGreaterThanOrEqual(d.groesse[0] * 1e6);
        expect(f.ev).toBeLessThanOrEqual(d.groesse[1] * 1e6);
        expect(f.muss).toBeGreaterThan(f.gekauft);
      }
    }
    const namen = z.haeuser.flatMap((h) => h.firmen.map((f) => f.name));
    expect(new Set(namen).size).toBe(namen.length);
    for (const s of SPARTEN) {
      expect(LISTED.some((l) => l.id === s.konzern), s.id).toBe(true);
      expect(PE_FIRMEN[s.sector], s.id).toBeDefined();
    }
  });

  it("sie kaufen und verkaufen zwölf Jahre lang, ohne dass etwas hängen bleibt", () => {
    for (const seed of [1, 2, 3]) {
      const s = reich(300e6, seed);
      const arten = new Set<string>();
      for (let i = 0; i < 144; i++) {
        s.month++;
        for (const x of s.startups) if (x.status === "offered" && x.offer!.expires < s.month) x.status = "declined";
        peMonat(ctxFuer(s), []);
        for (const f of s.pe!.fragen) arten.add(f.art);
        for (const h of s.pe!.haeuser) for (const f of h.firmen) expect(state12(f.muss, s.month)).toBe(true);
        expect(s.pe!.fragen.length).toBeLessThanOrEqual(PE.offen + 1);
      }
      expect(s.pe!.log.length).toBeGreaterThan(5);
      expect(s.mails.some((m) => m.subject.includes("Wir verkaufen"))).toBe(true);
      expect(s.mails.some((m) => m.subject.includes("trennt sich von"))).toBe(true);
      expect(arten.has("minderheit")).toBe(true);
    }
  });

  it("Zeitdruck und Vertrauen machen den Preis kleiner", () => {
    const s = reich();
    const frueh = preisFaktor(s, { muss: s.month + 30 }, 0);
    const spaet = preisFaktor(s, { muss: s.month - 6 }, 0);
    expect(frueh).toBeGreaterThan(1.1);
    expect(spaet).toBeLessThan(0.96);
    expect(preisFaktor(s, { muss: s.month }, 40)).toBeLessThan(preisFaktor(s, { muss: s.month }, 0));
  });
});

/** Nichts bleibt ewig über seiner Zeit liegen. */
const state12 = (muss: number, month: number) => month - muss < 40;

describe("Private Equity: kaufen", () => {
  it("anfragen, nachfragen, einen Fonds mitnehmen und kaufen", () => {
    const s = reich();
    const x = act(s, { type: "pe", move: "anfragen", ...bereit(s) });
    const d = x.startups.at(-1)!;
    expect(d).toMatchObject({ status: "offered", offer: { source: "fonds", haus: "hanse" } });
    expect(x.mails.findLast((m) => m.startupId === d.id)!.from).toContain("Jan Petersen");
    expect(() => act(x, { type: "pe", move: "anfragen", ...{ haus: "hanse", firma: x.pe!.haeuser.find((h) => h.id === "hanse")!.firmen[0]!.id } })).toThrow(/Tisch/);
    const y = act(x, { type: "pe", move: "gestrichen", firma: d.id });
    expect(y.startups.at(-1)!.offer!.gefragt).toBe(true);
    const partner = "rheintal";
    const m = act(y, { type: "pe", move: "mit", firma: d.id, haus: partner, pct: 40 });
    expect(m.startups.at(-1)!.stake).toBe(60);
    const zurueck = act(m, { type: "pe", move: "mit", firma: d.id, haus: null });
    expect(zurueck.startups.at(-1)!.stake).toBe(100);
    expect(peHolder(zurueck.startups.at(-1)!)).toBeUndefined();
    const allein = kaufe(zurueck, d.id);
    const zusammen = kaufe(m, d.id);
    expect(zusammen.startups.at(-1)!).toMatchObject({ status: "active", stake: 60 });
    expect(m.cash - zusammen.cash).toBeLessThan((zurueck.cash - allein.cash) * 0.72);
    zusammen.month++;
    peMonat(ctxFuer(zusammen), []);
    expect(zusammen.pe!.partner[0]).toMatchObject({ firma: d.id, haus: partner });
    expect(zusammen.pe!.haeuser.find((h) => h.id === "hanse")!.firmen.some((f) => f.deal === d.id)).toBe(false);
    expect(zusammen.pe!.haeuser.find((h) => h.id === "hanse")!.nah).toBeGreaterThan(0);
  });

  it("was gestrichen wurde, kostet nur dann, wenn niemand fragt", () => {
    let gefunden = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = reich(600e6, seed);
      const x = act(s, { type: "pe", move: "anfragen", ...bereit(s) });
      const f = x.startups.at(-1)!.findings!.find((y) => y.title.includes("gespart"));
      if (!f) continue;
      gefunden++;
      expect(f.found).toBeFalsy();
      const y = act(x, { type: "pe", move: "gestrichen", firma: x.startups.at(-1)!.id });
      expect(y.startups.at(-1)!.findings!.find((z) => z.title.includes("gespart"))!.found).toBe(true);
    }
    // Hanse spart hart: vier von fünf Firmen haben etwas.
    expect(gefunden).toBeGreaterThan(9);
  });

  it("zu große, zu frische und abgelehnte Firmen sagen, warum es nicht geht", () => {
    const s = reich(1e6);
    const z = bereit(s);
    s.pe!.haeuser.find((h) => h.id === "hanse")!.firmen[0]!.ev = 5e9;
    expect(() => act(s, { type: "pe", move: "anfragen", ...z })).toThrow(/Zu groß/);
    const f = s.pe!.haeuser.find((h) => h.id === "hanse")!.firmen[0]!;
    f.ev = 10e6;
    f.muss = s.month + 40;
    expect(() => act(s, { type: "pe", move: "anfragen", ...z })).toThrow(/frühestens/);
  });
});

describe("Private Equity: Miteigentümer", () => {
  it("30 % verkaufen bringt Geld und einen Partner, der später wieder hinauswill", () => {
    const s = frage(reich(5e6), { art: "minderheit", haus: "rheintal", pct: 30, wert: 60e6 });
    const vorher = meine(s).stake;
    const x = act(s, { type: "pe", move: "antwort", frage: "q", wahl: 0 });
    expect(meine(x).stake).toBeCloseTo(vorher - 30);
    expect(peHolder(meine(x))).toMatchObject({ id: "pe-rheintal", pct: 30 });
    expect(x.cash - s.cash).toBeGreaterThan(10e6);
    expect(x.cash - s.cash).toBeLessThanOrEqual(18e6);
    const p = x.pe!.partner[0]!;
    x.month = p.bis;
    p.naechste = 9999;
    peMonat(ctxFuer(x), []);
    expect(x.pe!.fragen.some((f) => f.art === "ausstieg")).toBe(true);
    const q = x.pe!.fragen.find((f) => f.art === "ausstieg")!;
    expect(() => act({ ...x, cash: 1000 }, { type: "pe", move: "antwort", frage: q.id, wahl: 0 })).toThrow(/fehlen/);
    x.cash = 500e6;
    const preis = (companyValue(meine(x)) * 30) / 100;
    const gekauft = act(x, { type: "pe", move: "antwort", frage: q.id, wahl: 0 });
    expect(meine(gekauft).stake).toBeCloseTo(vorher);
    expect(x.cash - gekauft.cash).toBeCloseTo(preis, -4);
    const weiter = act(x, { type: "pe", move: "antwort", frage: q.id, wahl: 2 });
    expect(peHolder(meine(weiter))!.id).not.toBe("pe-rheintal");
    expect(weiter.pe!.partner).toHaveLength(1);
    const zusammen = act(x, { type: "pe", move: "antwort", frage: q.id, wahl: 1 });
    expect(meine(zusammen).verkauf).toBeDefined();
  });

  it("mehr verlangen klappt oder das Angebot ist weg", () => {
    const enden = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const s = frage(reich(5e6, i + 1), { art: "minderheit", haus: "rheintal", pct: 30, wert: 60e6 });
      const x = act(s, { type: "pe", move: "antwort", frage: "q", wahl: 1 });
      const f = x.pe!.fragen[0] as Extract<PeFrage, { art: "minderheit" }> | undefined;
      enden.add(f ? "mehr" : "weg");
      if (f) expect(f.wert).toBeCloseTo(67.2e6, -5);
    }
    expect(enden.size).toBe(2);
  });

  it("jede Forderung hat drei Antworten, die alle etwas ändern", () => {
    for (const q of PARTNER_FRAGEN)
      for (const wahl of [0, 1, 2] as const) {
        const s = frage(reich(5e6), { art: "partner", haus: "castell", frage: q.id });
        const f = meine(s);
        f.metrics.cash = f.metrics.revenue * 12;
        f.capTable = [{ id: "pe-castell", name: "Castell Kapital", kind: "investor", pct: 30 }];
        f.stake = 70;
        const vor = JSON.stringify(f.metrics);
        const x = act(s, { type: "pe", move: "antwort", frage: "q", wahl });
        expect(JSON.stringify(meine(x).metrics) !== vor || x.pe!.haeuser.find((h) => h.id === "castell")!.nah !== 0, `${q.id} ${wahl}`).toBe(true);
        expect(x.pe!.fragen).toHaveLength(0);
        if (q.id === "dividende" && wahl === 0) expect(x.cash).toBeGreaterThan(s.cash);
      }
  });

  it("ohne Antwort entscheidet die Leitung, und nichts bricht", () => {
    for (const f of [...PARTNER_FRAGEN.map((q) => ({ art: "partner" as const, haus: "castell", frage: q.id })), ...TRENNUNG.map((_, i) => ({ art: "trennung" as const, schritt: i })), { art: "ausstieg" as const, haus: "castell" }]) {
      const s = frage(reich(5e6), f);
      meine(s).metrics.cash = 0;
      meine(s).capTable = [{ id: "pe-castell", name: "Castell Kapital", kind: "investor", pct: 30 }];
      s.month += 3;
      peMonat(ctxFuer(s), []);
      expect(s.pe!.fragen.some((x) => x.id === "q")).toBe(false);
      expect(meine(s).metrics.cash).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("Private Equity: Sparten", () => {
  it("wird gekauft, in drei Schritten gelöst und ist danach mehr wert als bezahlt", () => {
    let s = reich();
    s.pe = { ...structuredClone(peRead(s)), naechsteSparte: s.month };
    peMonat(ctxFuer(s), []);
    const d = s.startups.find((x) => x.offer?.source === "sparte")!;
    expect(d.name).toBe(SPARTEN.find((x) => x.id === d.offer!.sparte)!.name);
    s = kaufe(s, d.id);
    const bezahlt = s.startups.find((x) => x.id === d.id)!.lbo!.entryEv;
    let schritte = 0;
    for (let i = 0; i < 14; i++) {
      s.month++;
      s.startups.find((x) => x.id === d.id)!.metrics.cash = 60e6;
      peMonat(ctxFuer(s), []);
      const q = s.pe!.fragen.find((f) => f.art === "trennung");
      if (!q) continue;
      schritte++;
      s = act(s, { type: "pe", move: "antwort", frage: q.id, wahl: 0 });
    }
    expect(schritte).toBe(3);
    expect(s.pe!.sparten).toHaveLength(0);
    const f = s.startups.find((x) => x.id === d.id)!;
    expect(companyValue({ ...f, metrics: { ...f.metrics, cash: 0, ebitdaLtm: undefined } } as Startup)).toBeGreaterThan(bezahlt * 0.9);
  });
});

describe("Private Equity: von der Börse nehmen", () => {
  function mitAktien(pct: number): GameState {
    const s = reich(900e6);
    const d = LISTED.find((x) => x.id === "alpenblick")!;
    s.market.stakes = { alpenblick: { shares: Math.round((d.shares * pct) / 100), cost: 20e6, owner: "p", since: 10, reported: 10 } };
    return s;
  }
  it("mit Fonds ab 10 %, allein ab 50 %, und die Rechnung geht auf", () => {
    expect(boersenSperre(mitAktien(5), "alpenblick", "hohenried")).toMatch(/ab 10 %/);
    expect(boersenSperre(mitAktien(20), "alpenblick")).toMatch(/Allein/);
    expect(boersenSperre(mitAktien(20), "alpenblick", "hohenried")).toBeNull();
    const s = mitAktien(20);
    const p = boersenPlan(s, "alpenblick", "hohenried", 1);
    expect(p.eigen + p.partner + p.kredit).toBeCloseTo(p.rest, -4);
    expect(p.partnerPct).toBeLessThanOrEqual(49);
    expect(p.anteil + p.partnerPct).toBeCloseTo(100);
    expect(boersenPlan(s, "alpenblick", "hohenried", 2).chance).toBeGreaterThan(p.chance);
  });

  it("gelingt es, ist die Firma im Portfolio und von der Börse; sonst kommt das Geld zurück", () => {
    const enden = new Set<boolean>();
    for (let seed = 1; seed <= 12; seed++) {
      const s = mitAktien(20);
      s.seed = seed;
      const vermoegen = netWorth(s);
      const x = act(s, { type: "pe", move: "boerse", listedId: "alpenblick", haus: "hohenried", aufschlag: 1 });
      expect(Math.abs(netWorth(x) - vermoegen)).toBeLessThan(vermoegen * 0.01);
      const eigen = x.pe!.boerse!.plan.eigen;
      x.month++;
      peMonat(ctxFuer(x), []);
      const f = x.startups.find((y) => y.name === "Alpenblick Hotels AG");
      enden.add(Boolean(f));
      if (!f) {
        expect(x.cash).toBeCloseTo(s.cash, 0);
        expect(boersenSperre(x, "alpenblick", "hohenried")).toMatch(/ein Jahr/);
        continue;
      }
      expect(f.status).toBe("active");
      expect(peHolder(f)!.id).toBe("pe-hohenried");
      expect(x.cash).toBeCloseTo(s.cash - eigen, 0);
      expect(x.market.stakes!.alpenblick).toBeUndefined();
      expect(alleFirmen(x.market).some((d) => d.id === "alpenblick")).toBe(false);
      expect(companyValue(f)).toBeGreaterThan(marketCap(s.market, "alpenblick") * 0.45);
      // Teuer bezahlt, aber kein Geldgrab und kein Goldesel.
      expect(Math.abs(netWorth(x) - vermoegen)).toBeLessThan(marketCap(s.market, "alpenblick") * 0.45);
      const nach = close(x);
      expect(nach.startups.find((y) => y.id === f.id)!.status).toBe("active");
    }
    expect(enden.size).toBe(2);
  });
});

describe("Private Equity: Ansicht und Eingaben", () => {
  it("die Seite lässt sich in jedem Zustand zeichnen, falsche Eingaben fallen durch", () => {
    expect(peView(reich(1000), 1e6).sperre).toMatch(/Dir fehlen/);
    const s = frage(reich(), { art: "minderheit", haus: "rheintal", pct: 30, wert: 60e6 });
    expect(peView(s, netWorth(s)).fragen[0]!.wahl).toHaveLength(3);
    expect(validAction({ type: "pe", move: "antwort", frage: "q", wahl: 5 })).toBe(false);
    expect(validAction({ type: "pe", move: "mit", firma: "x", haus: "castell", pct: 90 })).toBe(false);
    expect(validAction({ type: "pe", move: "mit", firma: "x", haus: null })).toBe(true);
    expect(validAction({ type: "pe", move: "boerse", listedId: "alpenblick", aufschlag: 1, haus: "castell" })).toBe(true);
  });
});
