import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ctxOf } from "../lib/game/engine";
import { antworten, bedingungen, faktStimmt, fuelle, grossreiseMonat, reiseFirmen, reiseSperre, zielSperre, type Bordzeit, type Grossreise } from "../lib/game/grossreise";
import { REISEZIELE, VORFAELLE, type ReiseZiel } from "../lib/game/grossreise-texte";
import { parseAction } from "../lib/game/validate";
import { planView, unterwegsView } from "../lib/grossreise-view";
import { etappen } from "../lib/reise";
import { WELT } from "../lib/welt";
import type { GameAction, GameState } from "../lib/game/types";
import { act, ownedGame } from "./helpers/owned";

// Große Reisen: Vorbereitung und Schlaf müssen sich lohnen, jede Reise bringt etwas Messbares.

function welt(seed = 4): GameState {
  const { state } = ownedGame(30, seed, 12_000_000);
  Object.assign(state, { cash: 60_000_000, reputation: 75, rang: 75, energy: 24 });
  state.contacts.slice(0, 3).forEach((c) => Object.assign(c, { met: true, warmth: 60 }));
  // Die Kulisse setzt Anteile von Hand: auf 100 % bringen.
  for (const x of state.startups) {
    const andere = x.capTable.reduce((a, h) => a + h.pct, 0);
    if (andere > 0) x.capTable = x.capTable.map((h) => ({ ...h, pct: (h.pct * (100 - x.stake)) / andere }));
  }
  return state;
}
const reise = (s: GameState) => s.grossreise!.reise!;
const los = (s: GameState, ziel: ReiseZiel, mehr: Partial<Extract<GameAction, { type: "grossreise"; move: "los" }>> = {}) =>
  act(s, { type: "grossreise", move: "los", ziel, startupId: reiseFirmen(s)[0]!.id, weg: "g700miete", ...mehr });

/** Spielt bis zum Angebot. `gut`: weiß, was die Leute hören wollen. */
function spiele(s: GameState, bord: Bordzeit[], gut: boolean, w = 1): GameState {
  let n = s;
  for (let i = 0; reise(n).phase === "flug"; i++) n = act(n, { type: "grossreise", move: "bord", was: bord[i % bord.length]! });
  n = act(n, { type: "grossreise", move: "vorfall", wahl: w });
  while (reise(n).phase === "treffen") {
    const g = reise(n);
    const f = n.startups.find((x) => x.id === g.startupId)!;
    const werte = antworten(n, g).map((x) => (!x.braucht || faktStimmt(f, x.braucht) ? x.plus : x.sonst!.minus));
    const wahl = gut ? werte.indexOf(Math.max(...werte)) : g.i % 3;
    n = act(n, { type: "grossreise", move: "treffen", wahl });
  }
  return n;
}

describe("Große Reisen", () => {
  it("hat vollständige Texte, bekannte Räume und je Treffen eine klar beste und eine schlechte Antwort", () => {
    for (const z of REISEZIELE) {
      expect(z.treffen).toHaveLength(5);
      for (const t of z.treffen) {
        expect(WELT[t.raum], t.id).toBeTruthy();
        expect(existsSync(`public${WELT[t.raum].img}`), t.raum).toBe(true);
        const w = t.wege.map((x) => x.plus);
        expect(Math.max(...w), t.id).toBeGreaterThanOrEqual(12);
        for (const x of t.wege) expect(Boolean(x.braucht), t.id).toBe(Boolean(x.sonst));
        expect(t.wege.some((x) => x.plus < 0 || x.sonst), t.id).toBe(true);
      }
    }
    expect(existsSync(`public${WELT["g700-suite"].img}`)).toBe(true);
  });

  it("jedes Ziel bringt, was es verspricht", () => {
    for (const ziel of ["newyork", "dubai", "tokio", "singapur"] as const) {
      const s = welt();
      const vor = reiseFirmen(s)[0]!;
      const geld = s.cash;
      let n = spiele(los(s, ziel), ["lesen", "schlafen", "schlafen"], true);
      expect(reise(n).angebot, ziel).toBeTruthy();
      const b = bedingungen(n, reise(n))!;
      const davor = n.cash;
      n = act(n, { type: "grossreise", move: "abschluss", wahl: "ja" });
      const nach = n.startups.find((x) => x.id === vor.id)!;
      if (ziel === "newyork") {
        expect(nach.metrics.cash - vor.metrics.cash).toBeCloseTo(b.betrag, -4);
        expect(nach.stake).toBeLessThan(vor.stake);
        expect(nach.stake + nach.capTable.reduce((a, h) => a + h.pct, 0)).toBeCloseTo(vor.stake + vor.capTable.reduce((a, h) => a + h.pct, 0), 1);
      }
      if (ziel === "dubai") {
        expect(n.cash).toBeGreaterThan(davor);
        expect(nach.stake).toBeCloseTo(vor.stake * 0.8, 3);
      }
      if (ziel === "tokio") expect(nach.push!.some((p) => p.id === "reise" && p.growth > 0.004)).toBe(true);
      if (ziel === "singapur") expect(nach.metrics.grossMargin).toBeGreaterThan(vor.metrics.grossMargin);
      expect(n.cash).not.toBe(geld);
      expect(n.grossreise!.reise).toBeUndefined();
      expect(n.grossreise!.berichte[0]!.gut).toBe(true);
      expect(zielSperre(n, ziel)).not.toBeNull();
      expect(reiseSperre(n, 1e9)).not.toBeNull();
    }
  });

  it("wer ausgeschlafen und vorbereitet ist, bekommt mehr als wer rät und durcharbeitet", () => {
    let gut = 0;
    let schlecht = 0;
    for (let seed = 1; seed <= 8; seed++) {
      gut += reise(spiele(los(welt(seed), "tokio"), ["lesen", "schlafen", "schlafen"], true)).vertrauen;
      schlecht += reise(spiele(los(welt(seed), "tokio"), ["lesen", "schlafen", "schlafen"], false, 0)).vertrauen;
    }
    expect(gut / 8).toBeGreaterThan(schlecht / 8 + 15);
    expect(gut / 8).toBeGreaterThan(70);
  });

  it("zeigt den Tipp nur nach dem Dossier und verrät nicht, welcher Satz einen Fakt braucht", () => {
    for (const [bord, da] of [[["schlafen"], false], [["lesen", "schlafen"], true]] as [Bordzeit[], boolean][]) {
      let n = los(welt(), "dubai");
      for (let i = 0; reise(n).phase === "flug"; i++) n = act(n, { type: "grossreise", move: "bord", was: bord[i % bord.length]! });
      reise(n).vorfall = "nebel";
      n = act(n, { type: "grossreise", move: "vorfall", wahl: 0 });
      const v = unterwegsView(n)!;
      expect(v.treffen!.tipp !== null).toBe(da);
      expect(JSON.stringify(v)).not.toMatch(/braucht|\{firma\}|\{umsatz\}|"plus":1[0-9]/);
    }
  });

  it("die Landung kommt einmal: nach Zwischenfällen in der Luft, aber vor der Einladung im Hotel", () => {
    for (const d of REISEZIELE) {
      const bild = WELT[`ankunft-${d.id}`];
      expect(existsSync(`public${bild.img}`), d.id).toBe(true);
      expect(existsSync(`public${bild.img.replace(".webp", "-klein.webp")}`), d.id).toBe(true);
      for (const [vorfall, davor] of [["nebel", false], ["einladung", true]] as const) {
        let n = los(welt(), d.id);
        expect(unterwegsView(n)!.ankunft).toBeNull();
        while (reise(n).phase === "flug") n = act(n, { type: "grossreise", move: "bord", was: unterwegsView(n)!.bord!.wahl.find((w) => w.sperre === null)!.id });
        reise(n).vorfall = vorfall;
        expect(unterwegsView(n)!.ankunft?.bild === bild).toBe(davor);
        n = act(n, { type: "grossreise", move: "vorfall", wahl: 0 });
        expect(unterwegsView(n)!.ankunft?.bild === bild).toBe(!davor);
        n = act(n, { type: "grossreise", move: "treffen", wahl: 0 });
        expect(unterwegsView(n)!.ankunft).toBeNull();
      }
    }
  });

  it("jeder Zwischenfall lässt sich auf drei Arten lösen, und jede hat eine Folge", () => {
    for (const id of Object.keys(VORFAELLE) as Grossreise["vorfall"][])
      for (const wahl of [0, 1, 2]) {
        let n = los(welt(), "newyork");
        n = act(n, { type: "grossreise", move: "bord", was: "schlafen" });
        n = act(n, { type: "grossreise", move: "bord", was: "lesen" });
        reise(n).vorfall = id;
        const vor = JSON.stringify([reise(n).kraft, reise(n).vertrauen, reise(n).treffen, n.cash, n.startups]);
        n = act(n, { type: "grossreise", move: "vorfall", wahl });
        expect(JSON.stringify([reise(n).kraft, reise(n).vertrauen, reise(n).treffen, n.cash, n.startups]), `${id} ${wahl}`).not.toBe(vor);
        expect(reise(n).phase).toBe("treffen");
      }
  });

  it("die beste Antwort steht mal oben, mal in der Mitte, mal unten", () => {
    const stelle = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const s = los(welt(seed), "dubai");
      const w = antworten(s, reise(s)).map((x) => x.plus);
      stelle.add(w.indexOf(Math.max(...w)));
    }
    expect(stelle.size).toBe(3);
  });

  it("bringt beim zweiten Besuch neue Leute an den Tisch", () => {
    let n = spiele(los(welt(), "tokio"), ["schlafen"], true, 1);
    const erste = [...reise(n).treffen];
    n = act(n, { type: "grossreise", move: "abschluss", wahl: "nein" });
    n.month += 12;
    const zweite = reise(los(n, "tokio")).treffen;
    expect(zweite.filter((x) => !erste.includes(x)).length).toBeGreaterThanOrEqual(2);
  });

  it("lädt von selbst ein und beendet eine offene Reise mit dem Monat", () => {
    const s = welt();
    let da = 0;
    for (let i = 0; i < 24; i++) {
      s.month += 1;
      grossreiseMonat(ctxOf(s), []);
      if (s.grossreise?.einladung) da += 1;
    }
    expect(da).toBeGreaterThan(5);
    const n = los(welt(), "dubai");
    grossreiseMonat(ctxOf(n), []);
    expect(n.grossreise!.reise).toBeUndefined();
    expect(planView(n).berichte).toHaveLength(1);
  });

  it("kürzt bekannte Strecken und prüft Eingaben", () => {
    const ms = (b: boolean) => etappen("jet", { name: "x" }, "g700", true, 9_350, b).reduce((a, e) => a + e.ms, 0);
    expect(ms(true)).toBeLessThan(10_000);
    expect(ms(false)).toBeGreaterThan(15_000);
    expect(parseAction({ type: "grossreise", move: "los", ziel: "paris", startupId: "a", weg: "eco" })).toBeNull();
    expect(parseAction({ type: "grossreise", move: "treffen", wahl: 3 })).toBeNull();
    expect(fuelle("{firma}", undefined)).toBe("{firma}");
  });
});
