import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "@/lib/game/engine";
import { fallFuer } from "@/lib/game/faelle";
import { offen, spiele, type Fall, type Stand } from "@/lib/game/fall-regeln";
import { aufKarte, ortVon, wegKm } from "@/lib/game/orte";
import { STANDORT_FAELLE } from "@/lib/game/standort-faelle";
import { aussicht, LAENDER, STANDORT, type Plan } from "@/lib/game/standort-regeln";
import { standortBlocker } from "@/lib/game/standorte";
import { CITIES, travelOptions, vonZuhause } from "@/lib/game/travel";
import type { GameState, Startup } from "@/lib/game/types";
import { parseAction } from "@/lib/game/validate";

function zuege(s: Stand): number[] {
  const k = s.knoten!;
  if (k.art === "wahl") return k.wege.flatMap((w, i) => (offen(w, s.merkt) ? [i] : []));
  if (k.art === "umsehen") return k.blicke.flatMap((_, i) => (s.gesehen.includes(i) ? [] : [i]));
  if (k.art === "zahl") return k.stufen.map((x) => Math.min(x.bis, k.bis));
  return [-1, ...k.zeilen.map((_, i) => i)];
}
function enden(fall: Fall, vorab: boolean) {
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

/** Ein Spiel mit einer großen, gesunden Firma. */
function gross(seed = 5): { state: GameState; firma: Startup } {
  const state = newGame(seed);
  const firma = state.startups[0]!;
  Object.assign(firma, { status: "active", stake: 60, joined: 1, offer: undefined });
  firma.metrics = { ...firma.metrics, revenue: 1_500_000, grossMargin: 0.5, opex: 600_000, cash: 9_000_000, morale: 72 };
  return { state, firma };
}
const monate = (state: GameState, n: number) => {
  for (let i = 0; i < n; i++) state = applyAction(state, { type: "closeMonth" }).state;
  return state;
};
const plan = (x: Partial<Plan> = {}): Plan => ({ land: "at", stadt: "wien", weg: "aufbau", budget: 1, leitung: "intern", ...x });
function gegruendet(seed: number, x: Partial<Plan> = {}): GameState {
  const { state, firma } = gross(seed);
  const s = applyAction(state, { type: "standort", move: "pruefen", startupId: firma.id }).state;
  const v = s.standorte!.vorschlaege[0]!;
  v.laender = [x.land ?? "at", "fr"];
  return applyAction(s, { type: "standort", move: "gruenden", id: v.id, ...plan(x) }).state;
}

describe("Karte und Entfernungen", () => {
  it("legt jeden Ort auf die Karte und misst echte Wege", () => {
    for (const l of LAENDER)
      for (const s of l.staedte) {
        expect(CITIES[s.id]?.name, s.id).toBe(s.name);
        const p = aufKarte(ortVon(s.name));
        expect(p.x > 2 && p.x < 98 && p.y > 2 && p.y < 98, s.name).toBe(true);
      }
    expect(wegKm(ortVon("Köln"), ortVon("Paris"))).toBeGreaterThan(450);
    expect(wegKm(ortVon("Köln"), ortVon("Paris"))).toBeLessThan(550);
    expect(ortVon("Kaiserbach")).toEqual(ortVon("Kaiserbach"));
  });

  it("macht Termine in der Region deines Hauses ohne Reisetag möglich", () => {
    const { state } = gross();
    expect(vonZuhause(state, CITIES.madrid!).distance).toBe("international");
    const marbella = { lifestyle: { wohnen: { owned: [], moebel: [], steht: {}, lives: "modern" } } } as unknown as GameState;
    expect(vonZuhause(marbella, CITIES.madrid!)).toMatchObject({ distance: "local" });
    expect(vonZuhause(marbella, CITIES.koeln!).distance).toBe("international");
  });
});

describe("Standorte", () => {
  it("gibt es nur für große Firmen, an denen du genug hältst", () => {
    const { state, firma } = gross();
    expect(standortBlocker(state, firma)).toBeNull();
    expect(standortBlocker(state, { ...firma, stake: 5 })).toMatch(/Anteile/);
    expect(standortBlocker(state, { ...firma, metrics: { ...firma.metrics, revenue: 90_000 } })).toMatch(/Umsatz/);
  });

  it("zeigt Kosten und Chancen, die sich zwischen den Wegen wirklich unterscheiden", () => {
    const { firma } = gross();
    const bau = aussicht(firma, plan());
    const kauf = aussicht(firma, plan({ weg: "kauf" }));
    const partner = aussicht(firma, plan({ weg: "partner" }));
    expect(partner.kosten).toBeLessThan(bau.kosten);
    expect(kauf.kosten).toBeGreaterThan(bau.kosten);
    expect(kauf.dauer).toBeLessThan(bau.dauer);
    expect(partner.ziel).toBeLessThan(bau.ziel);
    // In Frankreich hilft eine Leitung von dort, in Österreich eine aus der eigenen Firma.
    expect(aussicht(firma, plan({ land: "fr", stadt: "paris", leitung: "lokal" })).guete).toBeGreaterThan(aussicht(firma, plan({ land: "fr", stadt: "paris" })).guete);
    expect(bau.guete).toBeGreaterThanOrEqual(aussicht(firma, plan({ leitung: "lokal" })).guete);
    expect(aussicht({ ...firma, metrics: { ...firma.metrics, cash: 10_000 } }, plan()).blocker).toMatch(/Kasse/);
  });

  it("kostet erst Geld, eröffnet dann und ruft dich mit einem echten Termin", () => {
    let s = gegruendet(5);
    const x0 = s.standorte!.liste[0]!;
    expect(x0.status).toBe("aufbau");
    const kasse = s.startups.find((f) => f.id === x0.startupId)!.metrics.cash;
    expect(kasse).toBeLessThan(9_000_000);
    let n = 0;
    while (s.standorte!.liste[0]!.status === "aufbau" && n++ < 20) s = monate(s, 1);
    const x = s.standorte!.liste[0]!;
    expect(x.status).toBe("offen");
    expect(n).toBeGreaterThanOrEqual(6);
    expect(x.anlass?.art).toBe("eroeffnung");
    const gig = s.gigs.find((g) => g.id === x.anlass!.gigId)!;
    expect(gig).toMatchObject({ kind: "standort", fee: 0, city: "wien", status: "offered" });
    const fall = fallFuer(s, gig)!;
    expect(JSON.stringify(fall)).not.toMatch(/\{(chef|firma|stadt|land|er|Er|ihm|ihn|sein|Sein)\}/);
    const weg = travelOptions(s, gig).find((o) => !o.locked && o.mode === "train")!;
    const beste = enden(fall, true)[0]!;
    const nach = applyAction(s, { type: "gig", gigId: gig.id, travel: weg.id, zuege: beste.zuege }).state;
    const y = nach.standorte!.liste[0]!;
    expect(y.guete).toBeGreaterThan(x.guete);
    expect(y.anlass).toBeUndefined();
  });

  it("merkt sich, wenn niemand kommt, und dein Team kann einspringen", () => {
    let s = gegruendet(5);
    while (s.standorte!.liste[0]!.status === "aufbau") s = monate(s, 1);
    const vorher = s.standorte!.liste[0]!.guete;
    expect(monate(s, 1).standorte!.liste[0]!.guete).toBeLessThan(vorher);
  });

  it("bringt mit guter Führung Umsatz und scheitert mit schlechter", () => {
    const lauf = (guete: number) => {
      let s = gegruendet(11);
      s.standorte!.liste[0]!.guete = guete;
      for (let i = 0; i < 30 && s.standorte!.liste[0]!.status !== "zu"; i++) {
        s = monate(s, 1);
        const x = s.standorte!.liste[0]!;
        if (x.status !== "zu") x.guete = guete;
        const f = s.startups.find((y) => y.id === x.startupId)!;
        if (f.status !== "active") break;
        f.metrics.cash = Math.max(f.metrics.cash, 4_000_000);
      }
      return s.standorte!.liste[0]!;
    };
    const gut = lauf(80);
    expect(gut.status).toBe("offen");
    expect(gut.umsatz).toBeGreaterThan(gut.ziel * 0.9);
    expect(lauf(12).status).toBe("zu");
  });

  it("prüft jede Eingabe", () => {
    expect(parseAction({ type: "standort", move: "gruenden", id: "so1", ...plan() })).not.toBeNull();
    expect(parseAction({ type: "standort", move: "gruenden", id: "so1", ...plan({ stadt: "paris" }) })).toBeNull();
    expect(parseAction({ type: "standort", move: "gruenden", id: "so1", ...plan(), budget: 7 })).toBeNull();
    expect(parseAction({ type: "standort", move: "klauen", id: "so1" })).toBeNull();
  });

  it("fragt bei großen Firmen von selbst, aber nicht ständig", () => {
    let fragen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let s = gross(seed).state;
      for (let i = 0; i < 10; i++) {
        s = monate(s, 1);
        const f = s.startups[0]!;
        if (f.status !== "active") break;
        f.metrics.cash = Math.max(f.metrics.cash, 9_000_000);
      }
      fragen += s.standorte?.zuletzt[s.startups[0]!.id] ? 1 : 0;
    }
    expect(fragen).toBeGreaterThanOrEqual(4);
  });
});

describe("Fälle am Standort", () => {
  it.each(STANDORT_FAELLE.map((f) => [f.id, f] as const))("%s: führt zu einem Ende, und die Wahl entscheidet", (_id, f) => {
    const fall = { ...f, kind: "standort", person: { name: "A", rolle: "B", figur: "f1" } } as Fall;
    for (const vorab of [false, true]) {
      const e = enden(fall, vorab);
      expect(e[0]!.guete).toBeGreaterThanOrEqual(9);
      expect(e.at(-1)!.guete).toBeLessThan(0);
    }
    // Wer vorbereitet kommt, kann mehr erreichen oder mindestens gleich viel.
    expect(enden(fall, true)[0]!.guete).toBeGreaterThanOrEqual(enden(fall, false)[0]!.guete);
    const noetig = Object.values(f.knoten).flatMap((k) => (k.art === "wahl" ? k.wege.flatMap((w) => (w.nur ? [w.nur] : [])) : []));
    expect(JSON.stringify(f)).not.toMatch(/undefined/);
    for (const n of noetig) expect(n === "vorab" || JSON.stringify(f).includes(`"merkt":"${n}"`), n).toBe(true);
  });

  it("hat für jeden Anlass mehrere Geschichten", () => {
    for (const a of ["eroeffnung", "krise", "wechsel"] as const) expect(STANDORT_FAELLE.filter((f) => f.anlass === a && !f.weg).length).toBeGreaterThanOrEqual(3);
    expect(STANDORT.hoechstens).toBe(3);
  });
});
