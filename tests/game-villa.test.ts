import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { bekanntRead, nachbarSperre } from "../lib/game/nachbarn";
import { NACHBARN, SAISON } from "../lib/game/nachbarn-texte";
import { freiePlaetze } from "../lib/game/fuhrpark";
import { kellerPlatz } from "../lib/game/home-life";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { bauOrt, rate, VILLA, villaFall, villaKosten, villaMonate, villaWert, type VillaAction } from "../lib/game/villa";
import { FAELLE, ORTE, RAEUME, STELLEN, STILE, type RaumExtra } from "../lib/game/villa-texte";
import { bauplaetze, villaRechnung, villaView } from "../lib/game/villa-view";
import { hatRaum, hausIn, wohnRead } from "../lib/game/wohnen";

type Zug = VillaAction extends infer A ? (A extends VillaAction ? Omit<A, "type"> : never) : never;
const zug = (s: GameState, a: Zug) => applyAction(s, { type: "villa", ...a } as GameAction).state;
const monat = (s: GameState) => applyAction({ ...s, cash: Math.max(s.cash, 60_000_000) }, { type: "closeMonth" }).state;

function reich(seed = 5): GameState {
  const s = newGame(seed);
  Object.assign(s, { cash: 90_000_000, reputation: 70 });
  return s;
}
/** Spielt bis zu einer Phase; Fälle bekommen immer dieselbe Antwort. */
function bis(s: GameState, phase: string, wahl: 0 | 1 | 2 = 0): GameState {
  for (let i = 0; i < 60 && s.villa!.bau!.phase !== phase; i++) s = s.villa!.bau!.fall ? zug(s, { move: "fall", wahl }) : monat(s);
  expect(s.villa!.bau!.phase).toBe(phase);
  return s;
}
const start = (raeume: RaumExtra[] = ["speise", "garage"], haus: "elbe" | "kueste" | "hang" = "kueste") =>
  zug(zug(reich(), { move: "kaufen", haus, platz: 1, payer: "p" }), { move: "planen", stil: "stein", raeume });

describe("Dein eigenes Haus", () => {
  it("wird in Raten bezahlt und gehört danach dir, mit Namen und Räumen", () => {
    let s = start();
    const b = s.villa!.bau!;
    expect(b.bezahlt).toBe(Math.round(b.plan! * 0.3));
    expect(90_000_000 - s.cash).toBe(b.land + b.bezahlt);
    s = bis(s, "rundgang");
    s = zug(s, { move: "weiter" });
    s = bis(s, "schluessel");
    const plan = s.villa!.bau!.plan!;
    const offen = rate(s.villa!.bau!);
    expect(s.villa!.bau!.bezahlt + offen).toBe(plan);
    const vorher = s.cash;
    s = zug(s, { move: "einziehen", name: "  Haus Seeblick ", fest: "nachbarn" });
    expect(vorher - s.cash).toBe(offen + 18_000);
    expect(s.villa!.bau).toBeUndefined();
    expect(wohnRead(s).lives).toBe("kueste");
    expect(hausIn(s, "kueste")!.name).toBe("Haus Seeblick");
    expect(hatRaum(s, "speise")).toBe(true);
    expect(hatRaum(s, "spa")).toBe(false);
    expect(kellerPlatz(s)).toBe(600);
    expect(freiePlaetze(s, "kueste")).toBeGreaterThan(9);
  });

  it("die Baustelle steht still, bis du antwortest, und jede Antwort hat eine Folge", () => {
    let s = start();
    for (let i = 0; i < 20 && !s.villa!.bau!.fall; i++) s = monat(s);
    const f = villaFall(s.villa!.bau!.fall!);
    const abstand = s.villa!.bau!.bis! - s.month;
    s = monat(monat(s));
    expect(s.villa!.bau!.bis! - s.month).toBe(abstand);
    expect(s.mails.some((m) => m.subject.endsWith(f.titel))).toBe(true);
    for (const x of FAELLE) for (const w of x.wahl) expect(Boolean(w.geld || w.monate || w.guete || w.naehe || w.ruf || w.risiko), `${x.id}: ${w.label}`).toBe(true);
    // Prozente und Monate stehen vorher im Text.
    for (const x of FAELLE) for (const w of x.wahl) if ((w.geld ?? 0) > 0) expect(w.text, `${x.id}: ${w.label}`).toContain(`${(w.geld! * 100).toLocaleString("de-DE")} %`);
  });

  it("wer beim Rundgang hinschaut, zahlt später keine Reparatur", () => {
    const roh = bis(start(), "rundgang");
    const [a, c] = roh.villa!.bau!.maengel;
    expect(villaView(roh)!.rundgang!.hinweis).toBe(STELLEN.find((x) => x.id === a)!.hinweis);
    let gut = zug(zug(roh, { move: "sehen", stelle: a! }), { move: "sehen", stelle: c! });
    expect(gut.daysUsed).toBe(roh.daysUsed + 1);
    gut = zug(gut, { move: "sehen", stelle: STELLEN.find((x) => x.id !== a && x.id !== c)!.id });
    expect(() => zug(gut, { move: "sehen", stelle: STELLEN.filter((x) => x.id !== a && x.id !== c)[1]!.id })).toThrow(/dunkel/);
    const ende = (s: GameState) => {
      let x = zug(bis(zug(s, { move: "weiter" }), "schluessel"), { move: "einziehen", name: "Haus Test", fest: "partner" });
      for (let i = 0; i < VILLA.spaeter.bis + 1; i++) x = monat(x);
      return x.mails.filter((m) => m.from === "Hausverwaltung" && m.subject.startsWith("Haus Test")).length;
    };
    expect(ende(gut)).toBe(0);
    expect(ende(roh)).toBe(2);
  });

  it("Bauen vernichtet kein Vermögen und druckt auch keines", () => {
    for (const o of ORTE)
      for (const platz of [0, 1] as const)
        for (const stil of STILE) {
          const raeume = RAEUME.slice(0, o.plaetze[platz].raeume).map((r) => r.id);
          const land = o.plaetze[platz].preis * (1 + VILLA.erwerb);
          const b = { haus: o.id, platz, land };
          const plan = villaKosten(b, stil.id, raeume);
          const faktor = villaWert(b, stil.id, plan, VILLA.guete.start + 6) / (land + plan);
          expect(faktor, `${o.id} ${platz} ${stil.id}`).toBeGreaterThan(0.88);
          expect(faktor, `${o.id} ${platz} ${stil.id}`).toBeLessThan(1.15);
          expect(villaMonate(b, stil.id, raeume)).toBeLessThan(20);
        }
    // Kein Stil gewinnt überall.
    expect(new Set(ORTE.map((o) => STILE.map((s) => s.id).sort((x, y) => o.passt[y] - o.passt[x])[0])).size).toBe(3);
    const s = start();
    expect(netWorth(reich()) - netWorth(s)).toBeLessThan((s.villa!.bau!.land + s.villa!.bau!.bezahlt) * 0.2);
  });

  it("zahlt auch die Holding, und ihr Posten wächst mit jeder Rate", () => {
    let s = applyAction(reich(), { type: "holding", move: "found" } as GameAction).state;
    const h = () => s.holdings![0]!;
    h().cash = 60_000_000;
    const id = h().id;
    s = zug(zug(s, { move: "kaufen", haus: "elbe", platz: 0, payer: id }), { move: "planen", stil: "beton", raeume: ["saal", "spa"] });
    const b = s.villa!.bau!;
    expect(h().perks!.filter((p) => p.id === "villa-elbe")).toHaveLength(1);
    expect(h().perks!.find((p) => p.id === "villa-elbe")!.price).toBe(b.land + b.bezahlt);
    expect(60_000_000 - h().cash).toBe(b.land + b.bezahlt);
  });

  it("hält Grenzen ein: Ruf, Platz, ein Bau zur Zeit", () => {
    expect(() => zug({ ...reich(), reputation: 20 }, { move: "kaufen", haus: "hang", platz: 0, payer: "p" })).toThrow(/Ruf/);
    const s = zug(reich(), { move: "kaufen", haus: "elbe", platz: 1, payer: "p" });
    expect(() => zug(s, { move: "kaufen", haus: "hang", platz: 0, payer: "p" })).toThrow();
    expect(() => zug(s, { move: "planen", stil: "weiss", raeume: RAEUME.slice(0, 4).map((r) => r.id) })).toThrow(/passen/);
    expect(() => zug(s, { move: "planen", stil: "weiss", raeume: ["spa"] })).toThrow(/mindestens/);
    expect(zug(s, { move: "aufgeben" }).villa!.bau).toBeUndefined();
    expect(parseAction({ type: "villa", move: "kaufen", haus: "stadt", platz: 0 })).toBeNull();
    expect(parseAction({ type: "villa", move: "planen", stil: "beton", raeume: ["thron"] })).toBeNull();
    expect(parseAction({ type: "villa", move: "kaufen", haus: "elbe", platz: 1 })).toMatchObject({ payer: "p" });
  });

  it("jeder Bauplatz hat zwei Nachbarn und eine Saison, die Bauzeit wirkt auf sie", () => {
    for (const o of ORTE) {
      expect(NACHBARN.filter((n) => n.haus === o.id)).toHaveLength(2);
      expect(SAISON[o.id].monate.length).toBeGreaterThan(2);
    }
    let s = zug(bis(zug(bis(start(), "rundgang"), { move: "weiter" }), "schluessel"), { move: "einziehen", name: "Haus Test", fest: "nachbarn" });
    expect(nachbarSperre(s, "ferrer")).toBeNull();
    const extra = wohnRead(s).owned[0]!.eigen!.naehe;
    expect(extra).toBeGreaterThan(0);
    s = applyAction(s, { type: "home", move: "nachbar", id: "ferrer", choice: 2 } as GameAction).state;
    expect(bekanntRead(s, "ferrer")!.naehe).toBe(25 + extra - 4);
  });

  it("zeigt jeden Schritt, und jedes Bild gibt es", () => {
    const da = (p: string) => expect(existsSync(`public${p}`), p).toBe(true);
    for (const o of bauplaetze(reich())) da(o.bild);
    for (const o of ORTE) {
      for (const x of ["grube", "rohbau"]) da(`/boardroom/villa-${o.id}-${x}.webp`);
      for (const s of STILE) for (const t of ["", "-abend"]) da(`/boardroom/villa-${o.id}-${s.id}${t}.webp`);
    }
    const s = zug(reich(), { move: "kaufen", haus: "hang", platz: 0, payer: "p" });
    const r = villaRechnung(s)!;
    const b = s.villa!.bau!;
    for (const st of STILE) expect(Math.abs(r[st.id].basis + r[st.id].raum.spa + r[st.id].raum.pool - villaKosten(b, st.id, ["spa", "pool"]))).toBeLessThanOrEqual(20_000);
    expect(villaView(s)!.ort).toBe(bauOrt("hang").ort);
  });
});
