import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "../lib/game/engine";
import { fallFuer } from "../lib/game/faelle";
import { offen, spiele, type Fall, type Stand } from "../lib/game/fall-regeln";
import { luxKosten, sitzOf } from "../lib/game/luxemburg";
import { LUX_FAELLE } from "../lib/game/luxemburg-faelle";
import { LUX_LEITUNG, LUX_REGELN } from "../lib/game/luxemburg-regeln";
import { book } from "../lib/game/tax";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { karteView } from "../lib/karte-view";

const act = (s: GameState, a: GameAction): GameState => applyAction({ ...s, daysUsed: 0 }, a).state;
const lux = (s: GameState) => s.holdings!.find((h) => h.lux)!;
const monate = (s: GameState, n: number) => {
  for (let i = 0; i < n; i++) s = act(s, { type: "closeMonth" });
  return s;
};

function start(wer: "treuhand" | "vorort" | "senior" | null = "vorort", seed = 5): GameState {
  let s: GameState = { ...newGame(seed), cash: 3_000_000 };
  s = act(s, { type: "holding", move: "found", variant: "lu" });
  lux(s).cash = 5_000_000;
  return wer ? act(s, { type: "luxemburg", move: "leitung", holdingId: lux(s).id, wer }) : s;
}
/** Stellt einen Termin her, wie ihn der Monatswechsel anlegt. */
function termin(s: GameState, art: "versammlung" | "pruefung", nachweis = 55, gespart = 80_000): GameState {
  const n = structuredClone(s);
  const h = lux(n);
  n.gigs.push({ id: "lx1", month: n.month, kind: "board", client: h.name, title: "Termin", text: "", days: 1, fee: 0, status: "offered", city: "luxemburg", lux: h.id });
  Object.assign(h.lux!, { anlass: { art, gigId: "lx1", month: n.month }, nachweis, gespart });
  return n;
}
function zuege(s: Stand): number[] {
  const k = s.knoten!;
  if (k.art === "wahl") return k.wege.flatMap((w, i) => (offen(w, s.merkt) ? [i] : []));
  if (k.art === "umsehen") return k.blicke.flatMap((_, i) => (s.gesehen.includes(i) ? [] : [i]));
  if (k.art === "zahl") return k.stufen.map((x) => Math.min(x.bis, k.bis));
  return [-1, ...k.zeilen.map((_, i) => i)];
}
function enden(fall: Fall, vorab = false) {
  const alle: { zuege: number[]; guete: number }[] = [];
  const geh = (z: number[]) => {
    const s = spiele(fall, z, vorab);
    if (!s.knoten) return void alle.push({ zuege: z, guete: s.wirkungen.reduce((a, w) => a + (w.guete ?? 0), 0) });
    const offene = zuege(s);
    expect(offene.length, `${fall.id} hängt nach ${z.join(",")}`).toBeGreaterThan(0);
    for (const x of offene) geh([...z, x]);
  };
  geh([]);
  return alle.sort((a, b) => b.guete - a.guete);
}

describe("Holding in Luxemburg", () => {
  it("jede Leitung hat ihren Preis, und erst mit ihr zählt der Sitz", () => {
    const ohne = start(null);
    expect(lux(ohne).lux!.substance).toBe(false);
    expect(luxKosten(lux(ohne))).toBe(0);
    for (const wer of ["treuhand", "vorort", "senior"] as const) {
      const s = start(wer);
      expect(lux(s).lux!.substance).toBe(true);
      expect(luxKosten(lux(s))).toBe(LUX_LEITUNG[wer].monat);
      expect(lux(s).cash).toBe(5_000_000 - 2 * LUX_LEITUNG[wer].monat);
      expect(karteView(s).sitze[0]).toMatchObject({ ort: "Luxemburg", substanz: true, leitung: wer });
    }
  });

  it("liest ältere Spielstände ohne Angaben zur Leitung", () => {
    const s = start(null);
    lux(s).lux = { substance: true };
    expect(sitzOf(lux(s)).leitung).toBe("vorort");
    expect(() => monate(s, 3)).not.toThrow();
    expect(karteView(s).sitze[0]!.chef).toBeTruthy();
  });

  it("merkt sich, was der Sitz spart", () => {
    const s = start();
    book(s, lux(s).id, "hrent", 0);
    const vorher = lux(s).lux!.gespart ?? 0;
    book(s, lux(s).id, "hdepot", 100_000);
    expect(lux(s).lux!.gespart! - vorher).toBeGreaterThan(15_000);
  });

  it("ruft dich zur Versammlung, und fehlen kostet Nachweis, außer die Leitung kann es allein", () => {
    const s = monate(start(), LUX_REGELN.erste);
    const a = lux(s).lux!.anlass!;
    expect(a.art).toBe("versammlung");
    expect(s.gigs.find((g) => g.id === a.gigId)).toMatchObject({ status: "offered", city: "luxemburg" });
    const vorher = lux(s).lux!.nachweis!;
    expect(lux(monate(s, 1)).lux!.nachweis!).toBeLessThan(vorher - 5);
    const allein = monate(start("senior"), LUX_REGELN.erste);
    expect(lux(monate(allein, 1)).lux!.nachweis!).toBeGreaterThanOrEqual(lux(allein).lux!.nachweis!);
  });

  it("ein guter Besuch hebt den Nachweis, eine bestandene Prüfung lässt dir das Geld", () => {
    for (const art of ["versammlung", "pruefung"] as const) {
      const s = termin(start(), art);
      const gig = s.gigs.find((g) => g.id === "lx1")!;
      const fall = fallFuer(s, gig)!;
      expect(JSON.stringify(fall)).not.toMatch(/\{[a-zA-Z]+\}/);
      const beste = enden(fall)[0]!;
      const n = act(s, { type: "gig", gigId: "lx1", travel: "bahn2", zuege: beste.zuege });
      expect(lux(n).lux!.nachweis!).toBeGreaterThan(60);
      expect(lux(n).lux!.anlass).toBeUndefined();
      if (art === "pruefung") {
        expect(lux(n).lux!.gespart).toBe(0);
        expect((n.tax?.debts ?? []).some((d) => d.kind === "audit")).toBe(false);
      }
    }
  });

  it("wer durchfällt, zahlt mit Zinsen nach und verliert den Sitz", () => {
    const s = termin(start("treuhand"), "pruefung", 25);
    const n = act(s, { type: "closeMonth" });
    const schuld = n.tax!.debts.find((d) => d.kind === "audit")!;
    expect(schuld.amount).toBe(Math.round(80_000 * (1 + LUX_REGELN.zins)));
    expect(lux(n).lux!.substance).toBe(false);
    expect(n.mails.some((m) => m.subject.includes("nicht anerkannt"))).toBe(true);
    // Ein neuer Anfang ist möglich.
    expect(lux(act(n, { type: "luxemburg", move: "leitung", holdingId: lux(n).id, wer: "senior" })).lux!.substance).toBe(true);
  });

  it("jeder Fall lässt sich zu Ende spielen, hat gute und schlechte Ausgänge und wiederholt sich spät", () => {
    const s = termin(start(), "versammlung");
    for (const art of ["versammlung", "pruefung"] as const) {
      const gesehen: string[] = [];
      const t = termin(s, art);
      for (const f of LUX_FAELLE.filter((x) => x.anlass === art)) {
        lux(t).lux!.war = gesehen;
        const fall = fallFuer(t, t.gigs.find((g) => g.id === "lx1")!)!;
        expect(gesehen, f.id).not.toContain(fall.id);
        gesehen.push(fall.id);
        for (const vorab of [false, true]) {
          const alle = enden(fall, vorab);
          expect(alle[0]!.guete, fall.id).toBeGreaterThanOrEqual(14);
          expect(alle.at(-1)!.guete, fall.id).toBeLessThan(0);
        }
      }
    }
  });

  it("nimmt nur gültige Aufträge an", () => {
    expect(parseAction({ type: "luxemburg", move: "leitung", holdingId: "h1", wer: "niemand" })).toBeNull();
    expect(parseAction({ type: "luxemburg", move: "aufgeben", holdingId: "h1" })).toMatchObject({ move: "aufgeben" });
  });
});
