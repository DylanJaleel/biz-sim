import { describe, expect, it } from "vitest";
import { ANTEIL, anteilPreis } from "../lib/anteil-preis";
import { abfindung, anteilView, grundVon, KAUF, nachschlagKosten, ratenSchuld } from "../lib/game/anteile";
import { amTisch, beirat, meineStimmen } from "../lib/game/beirat";
import { netWorth, previewMeeting } from "../lib/game/engine";
import { aufteilung, KAUFANGEBOT, nachlaufWert } from "../lib/game/kaufangebot";
import { parseAction } from "../lib/game/validate";
import type { GameState, Holder, Startup } from "../lib/game/types";
import { companyValue } from "../lib/game/venture";
import { act, close, company, ownedGame } from "./helpers/owned";

const teile = (stake: number, rest: Holder[]) => ({ stake, capTable: rest });
const h = (id: string, name: string, kind: Holder["kind"], pct: number): Holder => ({ id, name, kind, pct });

function spiel(stake = 60, rest: Holder[] = [h("ceo", "", "founder", 32), h("cto", "", "cofounder", 8)], seed = 4): { state: GameState; id: string } {
  const g = ownedGame(30, seed);
  const s = company(g.state, g.id);
  Object.assign(s, teile(stake, rest.map((x) => ({ ...x, name: x.name || s.board.find((b) => b.seat === x.id)!.name }))));
  g.state.cash = 80_000_000;
  return g;
}

/** Erster Monat, in dem die Person verkaufen will und die Bedingung passt. */
function willig(g: { state: GameState; id: string }, holder: string, ok: (b: string) => boolean = () => true): void {
  for (let m = 30; m < 200; m++) {
    g.state.month = m;
    const s = company(g.state, g.id);
    const x = s.capTable.find((y) => y.id === holder)!;
    const grund = grundVon(g.state, s, x);
    if (grund && ok(grund.bedingung)) return;
  }
  throw new Error("niemand will");
}

describe("Beirat aus den Anteilen", () => {
  it("gibt nur ab 10 % einen Sitz und nennt den Grund", () => {
    const { state, id } = spiel();
    const t = beirat(state, company(state, id));
    expect(t.map((m) => m.seat)).toEqual(["ceo"]);
    expect(t[0]!.warum).toMatch(/32 %/);
    const mehr = spiel(40, [h("ceo", "", "founder", 35), h("vc", "Main Ventures", "vc", 21), h("angel", "Ida Marx", "angel", 4)]);
    const u = beirat(mehr.state, company(mehr.state, mehr.id));
    expect(u).toHaveLength(2);
    expect(u[1]).toMatchObject({ title: "Main Ventures", warum: "Sitzt hier wegen 21 %", stimmen: 20 });
  });

  it("wer alles besitzt, sitzt nur mit der eigenen Leitung am Tisch, auch bei 98 %", () => {
    const { state, id } = spiel(98.2, [h("ceo", "", "founder", 1.8)]);
    const s = company(state, id);
    const t = beirat(state, s);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ title: "Geschäftsführung", stimmen: 0 });
    expect(t.map((m) => m.title).join()).not.toMatch(/Betriebsrat|Hausbank|Steuerberater|Inhaber/);
  });

  it("mit der Mehrheit setzt sich dein Votum durch, darunter zählt jeder Sitz gleich", () => {
    const viele = [h("ceo", "", "founder", 15), h("vc", "Main Ventures", "vc", 12), h("angel", "Ida Marx", "angel", 12)];
    const { state, id } = spiel(61, viele);
    const s = company(state, id);
    const t = beirat(state, s);
    const andere = t.reduce((n, m) => n + (m.stimmen ?? 0), 0);
    expect(meineStimmen(s, t)).toBeGreaterThan(andere);
    expect(meineStimmen({ ...s, stake: 30 }, t)).toBe(20);
  });

  it("Texte kennen weiter alle Leute der Firma, auch wenn sie nicht am Tisch sitzen", () => {
    let { state } = spiel();
    for (let i = 0; i < 8 && !state.items.some((x) => x.status === "open"); i++) state = close(state);
    for (const item of state.items.filter((x) => x.status === "open")) {
      const p = previewMeeting(state, item.id, null, "go");
      expect(JSON.stringify(p.events)).not.toMatch(/\{(cto|vc|indep|angel|ceo)\}/);
      expect(p.outcome).toBe("go");
    }
  });

  it("Fachleute beraten, stimmen nicht mit und kosten die Firma Geld", () => {
    const { state, id } = spiel(100, []);
    Object.assign(state.contacts.find((c) => c.id === "bank")!, { met: true, warmth: 60 });
    const vorher = company(state, id).metrics.opex;
    const next = act(state, { type: "beirat", startupId: id, move: "berufen", kontakt: "bank" });
    const s = company(next, id);
    expect(s.metrics.opex).toBeGreaterThan(vorher);
    expect(beirat(next, s).at(-1)).toMatchObject({ rolle: "Fachrat", stimmen: 0 });
    expect(amTisch(next, s).meineStimmen).toBe(20);
    const weg = act(next, { type: "beirat", startupId: id, move: "abberufen", kontakt: "bank" });
    expect(company(weg, id).metrics.opex).toBeCloseTo(vorher, 0);
    expect(() => act(state, { type: "beirat", startupId: id, move: "berufen", kontakt: "kartell" })).toThrow();
  });
});

describe("Anteile gezielt kaufen", () => {
  it("rechnet Teilpaket, Mehrheit und Raten einzeln auf", () => {
    const q = { wert: 10_000_000, hat: 20, pct: 20, faktor: 1, meiner: 60, raten: false };
    expect(anteilPreis(q).preis).toBe(2_000_000);
    expect(anteilPreis({ ...q, pct: 10 }).preis).toBe(1_000_000 * (1 + ANTEIL.teil));
    expect(anteilPreis({ ...q, meiner: 40 }).posten.map((p) => p.text)).toContain("Damit bekommst du die Mehrheit");
    expect(anteilPreis({ ...q, raten: true }).jetzt).toBe(Math.round((2_000_000 * 1.05) / 3));
  });

  it("nur mit Grund, dann aber auch das ganze Paket, und danach ist drei Monate Ruhe", () => {
    const g = spiel(45, [h("ceo", "", "founder", 30), h("angel", "Ida Marx", "angel", 25)]);
    willig(g, "angel");
    const next = act(g.state, { type: "anteile", startupId: g.id, holderId: "angel", pct: 25, raten: false });
    const s = company(next, g.id);
    expect(s.stake).toBeCloseTo(70, 5);
    expect(s.capTable.some((x) => x.id === "angel")).toBe(false);
    expect(s.stake + s.capTable.reduce((n, x) => n + x.pct, 0)).toBeCloseTo(100, 5);
    expect(anteilView(next, s).sperre).toMatch(/frisch/);
    expect(() => act(next, { type: "anteile", startupId: g.id, holderId: "ceo", pct: 30, raten: false })).toThrow(/frisch/);
    next.month += KAUF.pauseFirma;
    expect(anteilView(next, s).sperre).toBeNull();
  });

  it("ohne Grund verkauft niemand", () => {
    const g = spiel(45, [h("ceo", "", "founder", 30), h("angel", "Ida Marx", "angel", 25)]);
    let m = 30;
    while (grundVon({ ...g.state, month: m }, company(g.state, g.id), company(g.state, g.id).capTable[1]!)) m++;
    g.state.month = m;
    expect(() => act(g.state, { type: "anteile", startupId: g.id, holderId: "angel", pct: 25, raten: false })).toThrow(/nicht verkaufen/);
  });

  it("Raten stehen als Schuld im Vermögen und werden nach zwölf Monaten fällig", () => {
    const g = spiel(45, [h("ceo", "", "founder", 30), h("angel", "Ida Marx", "angel", 25)]);
    willig(g, "angel", (b) => b !== "sofort");
    const next = act(g.state, { type: "anteile", startupId: g.id, holderId: "angel", pct: 25, raten: true });
    expect(next.raten).toHaveLength(2);
    const schuld = ratenSchuld(next);
    expect(netWorth({ ...next, raten: [] }) - netWorth(next)).toBeCloseTo(schuld, 0);
    next.raten![0]!.due = next.month + 1;
    expect(close(next).raten!.length).toBe(1);
  });

  it("ab 95 % lässt sich der Rest abfinden, knapp mit Risiko", () => {
    const { state, id } = spiel(96, [h("ceo", "", "founder", 4)]);
    const a = abfindung(company(state, id));
    const next = act(state, { type: "abfinden", startupId: id, wie: "fair" });
    expect(company(next, id).stake).toBeCloseTo(100, 5);
    expect(state.cash - next.cash).toBeCloseTo(a.fair + a.gutachten, 0);
    expect(company(next, id).anteile?.klage).toBeUndefined();
    const arm = spiel(80, [h("ceo", "", "founder", 20)]);
    expect(() => act(arm.state, { type: "abfinden", startupId: arm.id, wie: "fair" })).toThrow(/95 %/);
  });

  it("wer sich beteiligt hat, bekommt die Hälfte des Mehrpreises", () => {
    const { state, id } = spiel(80, [h("ceo", "", "founder", 20)]);
    const s: Startup = { ...company(state, id), anteile: { nachschlag: [{ name: "Ida Marx", pct: 10, preis: 1_000_000, bis: state.month + 5 }] } };
    expect(nachschlagKosten(state, s, 16_000_000)).toEqual([{ name: "Ida Marx", betrag: 500_000 }]);
    expect(nachschlagKosten({ ...state, month: state.month + 9 }, s, 16_000_000)).toEqual([]);
  });
});

describe("Kaufangebote", () => {
  const start = (seed = 4) => {
    const g = spiel(100, [], seed);
    const s = company(g.state, g.id);
    g.state.exits.push({ id: "xt", startupId: g.id, month: g.state.month, buyer: "Alpenblick Private Equity", price: Math.round(companyValue(s) * 1.2), status: "open", reason: "Passt." });
    const state = act(g.state, { type: "readMails" as const, mailIds: [] });
    return { state, id: g.id, o: state.exits.find((e) => e.id === "xt")! };
  };

  it("haben Käufer mit Grund, Zahlungsart und Geduld", () => {
    const zahl = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => start(n).o.kaeufer!.length);
    expect(Math.max(...zahl)).toBeGreaterThan(1);
    const { o } = start();
    for (const k of o.kaeufer!) {
      expect(k.grund.length).toBeGreaterThan(4);
      expect(k.geduld).toBeGreaterThan(1);
      if (k.sofort < 1) expect(k.ziel).toMatch(/Umsatz/);
    }
  });

  it("Forderungen kosten Geduld und ändern den Vertrag", () => {
    const { state, o } = start();
    const next = act(state, { type: "kauf", exitId: "xt", move: "hebel", hebel: "behalten" });
    const p = next.exits.find((e) => e.id === "xt")!;
    const k = p.kaeufer!.find((x) => x.id === p.wahl)!;
    expect(k.behalten).toBe(KAUFANGEBOT.behalten);
    expect(k.geduld).toBeLessThan(o.kaeufer![0]!.geduld);
    const a = aufteilung(p, 10_000_000);
    expect(a.jetzt + a.spaeter + a.rest).toBe(10_000_000);
    expect(a.rest).toBe(2_000_000);
  });

  it("Offenlegen kostet weniger, als wenn die Käufer es finden", () => {
    const { state, id, o } = start();
    company(state, id).metrics.topCustomer = 0.5;
    o.funde = [{ id: "kunde", titel: "Großer Kunde", text: "", abzug: 0.08 }];
    const offen = act(state, { type: "kauf", exitId: "xt", move: "pruefung", offen: ["kunde"] }).exits.find((e) => e.id === "xt")!;
    const still = act(state, { type: "kauf", exitId: "xt", move: "pruefung", offen: [] }).exits.find((e) => e.id === "xt")!;
    expect(offen.phase).toBe("vertrag");
    expect(offen.price).toBeLessThan(o.price);
    if (still.funde![0]!.stand === "gefunden") expect(still.price).toBeLessThan(offen.price);
    else expect(still.price).toBe(o.price);
  });

  it("Unterschrift zahlt nur den sofortigen Teil, der Rest zählt als Aussicht und kommt später", () => {
    const { state, id } = start();
    const geprueft = act(state, { type: "kauf", exitId: "xt", move: "pruefung", offen: [] });
    const p = geprueft.exits.find((e) => e.id === "xt")!;
    const next = act(geprueft, { type: "exit", exitId: "xt", choice: "accept" });
    expect(company(next, id).status).toBe("exited");
    const a = aufteilung(p, p.price);
    expect(next.cash - geprueft.cash).toBeCloseTo(a.jetzt, -1);
    if (a.spaeter > 0) {
      const x = next.nachlauf!.find((n) => n.art === "ziel")!;
      expect(nachlaufWert(next)).toBeGreaterThan(0);
      x.chance = 1;
      x.due = next.month + 1;
      const dann = close(next);
      expect(dann.nachlauf!.some((n) => n.id === x.id)).toBe(false);
      expect(dann.mails.some((m) => /Ziel erreicht/.test(m.subject))).toBe(true);
    }
  });

  it("wer hingehalten wird, kauft woanders und kommt nicht wieder", () => {
    const { state, id, o } = start();
    const next = close(state);
    expect(company(next, id).status).toBe("active");
    expect(next.exits.find((e) => e.id === "xt")!.status).toBe("withdrawn");
    expect(next.verprellt).toContain(o.kaeufer![0]!.name);
  });

  it("wer schon prüft, wartet einen Monat länger", () => {
    const { state } = start();
    const geprueft = act(state, { type: "kauf", exitId: "xt", move: "pruefung", offen: [] });
    if (geprueft.exits.find((e) => e.id === "xt")!.status !== "open") return;
    const next = close(geprueft);
    expect(next.exits.find((e) => e.id === "xt")!.status).toBe("open");
    expect(close(next).exits.find((e) => e.id === "xt")!.status).toBe("withdrawn");
  });

  it("nimmt nur gültige Züge an", () => {
    expect(parseAction({ type: "kauf", exitId: "x", move: "hebel", hebel: "alles" })).toBeNull();
    expect(parseAction({ type: "kauf", exitId: "x", move: "pruefung", offen: ["a"] })).toEqual({ type: "kauf", exitId: "x", move: "pruefung", offen: ["a"] });
    expect(parseAction({ type: "anteile", startupId: "a", holderId: "b", pct: 400 })).toBeNull();
  });
});
