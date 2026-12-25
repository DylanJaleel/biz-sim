import { describe, expect, it } from "vitest";
import { kalenderMonat } from "../lib/game/config";
import { applyAction, closeMonth, ctxOf, netWorth, newGame } from "../lib/game/engine";
import { abendSperre, istOffen, kreisMonat, kreiseRead, verbindenSperre, vorstellbar, type KreisAction } from "../lib/game/kreise";
import { KREIS_LEUTE, KREISE } from "../lib/game/kreise-texte";
import { passung } from "../lib/game/kreis-passung";
import type { GameState, IncomeLines } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { kreiseView, kreisFigur } from "../lib/kreise-view";

const zug = (s: GameState, a: Omit<KreisAction, "type"> & Record<string, unknown>) => applyAction(s, { type: "kreis", ...a } as KreisAction).state;
const reich = (seed = 7): GameState => ({ ...newGame(seed), reputation: 85, cash: 60_000_000 });
const leer = (): IncomeLines => ({ consulting: 0, boardFees: 0, payouts: 0, living: 0, interest: 0 });

/** Alle Leute kennen, wie nach einigen Jahren. */
function bekannt(s: GameState, naehe = 70): GameState {
  const n = structuredClone(s);
  n.network = { ...(n.network ?? { favors: [], events: [], ties: [], log: { given: 0, declined: 0, lapsed: 0, events: 0, talks: 0, refusals: 0, specialists: 0, hints: 0 } }) };
  n.network.kreise = { offen: { luxemburg: 1, berlin: 1, mosel: 1, ring: 1 }, letzter: {}, verbindungen: [], verdient: 0, leute: Object.fromEntries(KREIS_LEUTE.map((p) => [p.id, { naehe, gehoert: 1 }])) };
  return n;
}

describe("Kreise", () => {
  it("bleiben zu, bis dich jemand mitnimmt oder dein Ruf reicht, und nennen immer einen Weg", () => {
    const neu = newGame(3);
    for (const k of KREISE) expect(istOffen(neu, k.id)).toBe(false);
    expect(() => zug(neu, { move: "hin", kreis: "berlin" })).toThrow();
    for (const k of kreiseView(neu).karten) expect(k.tueren.length).toBeGreaterThanOrEqual(3);
    for (const k of KREISE) expect(istOffen(reich(), k.id)).toBe(true);
  });

  it("ein Abend kostet Geld und Zeit, bringt Bekannte und endet, wenn die Gespräche aufgebraucht sind", () => {
    const vor = reich();
    let s = zug(vor, { move: "hin", kreis: "luxemburg" });
    expect(s.cash).toBeLessThan(vor.cash);
    expect(s.daysUsed).toBeGreaterThan(vor.daysUsed);
    const [a, b] = kreiseRead(s).abend!.gaeste;
    expect(kreiseView(s).abend!.gaeste[0]!.sucht).toBeUndefined();
    s = zug(s, { move: "hoeren", person: a! });
    expect(kreiseView(s).abend!.gaeste[0]!.sucht).toBeDefined();
    s = zug(s, { move: "vorstellen", a: a!, b: b! });
    s = zug(s, { move: "hoeren", person: b! });
    expect(() => zug(s, { move: "hoeren", person: a! })).toThrow(/zu Ende/);
    s = zug(s, { move: "gehen" });
    expect(kreiseRead(s).abend).toBeUndefined();
    expect(abendSperre(s, "luxemburg")).toMatch(/nächste Abend/);
  });

  it("auf dem eigenen Weingut kommen alle, und es gibt ein Gespräch mehr", () => {
    const s = reich();
    s.lifestyle = { ...(s.lifestyle ?? { shown: [] }), winery: { value: 2_000_000, vintages: 0, tops: 0 } } as unknown as GameState["lifestyle"];
    const abend = kreiseRead(zug(s, { move: "hin", kreis: "mosel" })).abend!;
    expect(abend).toMatchObject({ eigen: true, zeiten: 4 });
    expect(abend.gaeste).toHaveLength(4);
  });

  it("wer dir vertraut, tut etwas für dich, aber nicht zweimal im Jahr", () => {
    let s = zug(bekannt(reich(), 90), { move: "hin", kreis: "mosel" });
    const p = kreiseRead(s).abend!.gaeste[0]!;
    const angebote = s.startups.filter((x) => x.status === "offered").length;
    s = zug(s, { move: "bitten", person: p });
    expect(s.startups.filter((x) => x.status === "offered").length).toBe(angebote + 1);
    expect(() => zug(s, { move: "bitten", person: p })).toThrow(/geholfen/);
  });

  it("passende Paare bringen meist ein Geschäft, unpassende fast nie", () => {
    const quote = (a: string, b: string) => {
      let gut = 0;
      for (let i = 0; i < 80; i++) {
        const s = zug(bekannt(reich(i + 1)), { move: "verbinden", a, b });
        const v = kreiseRead(s).verbindungen[0]!;
        s.month = v.faellig;
        kreisMonat(ctxOf(s), leer(), []);
        gut += Number(kreiseRead(s).verbindungen[0]!.ausgang === "geschaeft");
      }
      return gut / 80;
    };
    // Harff hat Firmen und sucht Leute, Falk hat Leute und sucht Firmen.
    expect(quote("harff", "falk")).toBeGreaterThan(0.78);
    expect(quote("wintgen", "linde")).toBeGreaterThan(0.45);
    expect(quote("wintgen", "delvaux")).toBeLessThan(0.2);
  });

  it("die Seite verrät nur, was du schon weißt", () => {
    const s = bekannt(reich());
    s.network!.kreise!.leute.harff!.gehoert = 0;
    const m = vorstellbar(s);
    const harff = m.find((x) => x.id === "harff")!;
    expect(harff.sucht).toBeUndefined();
    expect(passung(harff, m.find((x) => x.id === "delvaux")!).ton).toBe("offen");
    expect(passung(m.find((x) => x.id === "wintgen")!, m.find((x) => x.id === "linde")!).ton).toBe("gut");
  });

  it("dasselbe Paar und zwei Paare im selben Monat gehen nicht", () => {
    const s = zug(bekannt(reich()), { move: "verbinden", a: "harff", b: "falk" });
    expect(verbindenSperre(s, "falk", "harff")).toMatch(/schon vorgestellt/);
    expect(verbindenSperre(s, "wintgen", "linde")).toMatch(/im Monat/);
    s.month += 1;
    expect(verbindenSperre(s, "wintgen", "linde")).toBeNull();
  });

  it("Hilfe beim Sturz lohnt sich später, Schweigen kostet Zugang", () => {
    const lauf = (wie: "geld" | "nein") => {
      let oben = 0;
      let groll = 0;
      for (let i = 0; i < 60; i++) {
        let s = bekannt(reich(i + 1), 40);
        s.network!.kreise!.leute.esch!.krise = { bis: s.month + 2 };
        const vor = s.cash;
        s = zug(s, { move: "helfen", person: "esch", wie });
        if (wie === "geld") expect(s.cash).toBeLessThan(vor);
        s.month = kreiseRead(s).leute.esch!.danach!.faellig;
        const cash = s.cash;
        kreisMonat(ctxOf(s), leer(), []);
        const k = kreiseRead(s).leute.esch!;
        if (wie === "geld") expect(s.cash).toBeGreaterThan(cash);
        oben += Number(!!k.oben);
        groll += Number(!!k.groll);
      }
      return { oben, groll };
    };
    const geld = lauf("geld");
    const nein = lauf("nein");
    expect(geld.oben).toBeGreaterThan(nein.oben);
    expect(geld.groll).toBe(0);
    expect(nein.groll).toBe(nein.oben);
  });

  it("höchstens eine Person stürzt zur selben Zeit, und jede Bitte läuft irgendwann ab", () => {
    const s = bekannt(reich(11));
    let gestuerzt = 0;
    for (let i = 0; i < 48; i++) {
      closeMonth(s);
      const offen = Object.values(kreiseRead(s).leute).filter((k) => k.krise);
      expect(offen.length).toBeLessThanOrEqual(1);
      for (const k of offen) expect(k.krise!.bis).toBeGreaterThanOrEqual(s.month - 1);
      gestuerzt += offen.length;
    }
    expect(gestuerzt).toBeGreaterThan(0);
    expect(Number.isFinite(netWorth(s))).toBe(true);
  }, 60_000);

  it("an keinem Abend sitzen zwei gleiche Gesichter, und jedes passt zur Person", () => {
    for (const k of KREISE) {
      const leute = KREIS_LEUTE.filter((p) => p.kreis === k.id);
      expect(new Set(leute.map((p) => kreisFigur(p.id))).size).toBe(4);
      for (const p of leute) expect(kreisFigur(p.id).startsWith(p.female ? "f" : "m"), p.name).toBe(true);
    }
  });

  it("nimmt nur saubere Züge an", () => {
    expect(parseAction({ type: "kreis", move: "hin", kreis: "paris" })).toBeNull();
    expect(parseAction({ type: "kreis", move: "helfen", person: "esch", wie: "viel" })).toBeNull();
    expect(parseAction({ type: "kreis", move: "verbinden", a: "esch", b: "falk" })).toEqual({ type: "kreis", move: "verbinden", a: "esch", b: "falk" });
  });

  it("das Spiel beginnt im Oktober, und alle Jahreszeiten rechnen so", () => {
    expect(kalenderMonat(1)).toBe(10);
    expect(kalenderMonat(4)).toBe(1);
    expect(kalenderMonat(13)).toBe(10);
  });
});
