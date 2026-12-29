import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "@/lib/game/engine";
import { mitkommen } from "@/lib/game/begleitung";
import { BEGLEITUNG, gastAnBord, plaetzeMit, weitereWagen, zusatzKosten, zusatzWagen } from "@/lib/game/begleitwagen";
import { fallFuer } from "@/lib/game/faelle";
import { spiele, zuZweit, type Fall, type Knoten } from "@/lib/game/fall-regeln";
import { fuhrparkOf } from "@/lib/game/fuhrpark";
import { gipfelRead } from "@/lib/game/gipfel";
import { GIPFEL } from "@/lib/game/gipfel-texte";
import { KOLONNE, kolonneZuOft } from "@/lib/game/kolonne";
import { OP_PROFILES } from "@/lib/game/team";
import { anreise, CITIES, kolonneKosten, LEIH, mitKolonne, travelOptions } from "@/lib/game/travel";
import type { GameState, Gig } from "@/lib/game/types";
import { parseAction } from "@/lib/game/validate";
import { ABEND_ORT, GANZ, KOLONNE_DA, vorDerTuer, vorfahrtBilder } from "@/lib/vorfeld";
import { kostenText } from "@/lib/reise";
import { mitFirma } from "./helpers/hyper-spiel";
import { vorfahrtFuer } from "@/lib/vorfeld-view";

const gig = (kind: string, id = "g1"): Gig => ({ id, month: 1, kind, client: `Kunde ${id}`, title: "Probe", text: "", days: 1, fee: 20_000, status: "offered" });
function spielstand(...gigs: Gig[]): GameState {
  const s = newGame(5);
  s.cash = 5_000_000;
  s.reputation = 90;
  s.team = OP_PROFILES.slice(0, 6).map((p) => ({ id: p.id, role: "operating" as const, name: p.name, salary: 1, hired: 1, profile: p.id }));
  s.gigs = gigs.map((g) => ({ ...g, month: s.month }));
  return s;
}
/** Spielt irgendeinen Weg bis zum Ende. */
function zuEnde(fall: Fall, vorab: boolean): number[] {
  const versuche = (z: number[]): number[] | null => {
    let k: Knoten | null;
    try {
      k = spiele(fall, z, vorab).knoten;
    } catch {
      return null;
    }
    if (!k) return z;
    for (const n of k.art === "wahl" ? k.wege.map((_, i) => i) : k.art === "zahl" ? [k.start, k.von, k.bis] : [-1]) {
      const r = versuche([...z, n]);
      if (r) return r;
    }
    return null;
  };
  return versuche([])!;
}
const fahre = (s: GameState, extra: object) => {
  const fall = fallFuer(s, s.gigs[0]!)!;
  return applyAction(s, { type: "gig", gigId: "g1", zuege: zuEnde(zuZweit(fall, 3), true), ...extra } as never).state;
};
const weg = (s: GameState, id: string) => travelOptions(s, s.gigs[0]!).find((o) => o.id === id)!;

describe("Kolonne", () => {
  it("gibt es zu jedem Auftrag auf der Straße, gemietet deutlich teurer als eigene Wagen", () => {
    const s = spielstand(gig("corporate"));
    const miete = weg(s, "kolonne3").cost;
    expect(weg(s, "kolonne5").cost).toBeGreaterThan(miete);
    s.garage = ["kolonne5"];
    // Fünf eigene Wagen reichen auch für drei.
    expect(weg(s, "kolonne3").cost).toBeLessThan(miete / 3);
    expect(weg(s, "kolonne3").name).not.toContain("gemietet");
  });

  it("hilft beim Konzern und schadet in der Werkhalle und bei Gründern", () => {
    expect(weg(spielstand(gig("corporate")), "kolonne3").passt).toBe(1);
    expect(weg(spielstand(gig("workshop")), "kolonne3").passt).toBe(-1);
    expect(weg(spielstand(gig("mentor")), "kolonne3").passt).toBe(-1);
  });

  it("wird nie von allein gewählt, auch nicht mit eigenen Wagen", () => {
    const s = spielstand(gig("corporate"));
    s.garage = ["kolonne3", "kolonne5"];
    s.cash = 900_000_000;
    for (const c of Object.values(CITIES)) expect(anreise(s, c).id).not.toMatch(/^kolonne/);
  });

  it("wer mitfliegt, braucht einen Platz: jeder weitere Wagen bringt Leute zum Flugzeug", () => {
    const s = spielstand(gig("corporate"));
    s.garage = ["jet", "super", "gls", "urus", "fahrer"];
    s.ride = { id: "super", driven: false };
    const ids = mitkommen(s, s.gigs[0]!).map((x) => x.id);
    const flug = weg(s, "jet");
    // Im SVJ sitzt eine Person neben dir.
    expect(plaetzeMit(s, flug)).toBe(1);
    expect(() => fahre(s, { travel: "jet", mit: ids[0], dazu: ids.slice(1, 3) })).toThrow("nur für eine Person");
    expect(plaetzeMit(s, flug, undefined, ["gls", "urus"])).toBe(7);
    const danach = fahre(s, { travel: "jet", wagen: ["gls", "urus"], mit: ids[0], dazu: ids.slice(1, 5) });
    expect(danach.gigs[0]!.trip!.dazu).toHaveLength(4);
    // Zwei Fahrer, und für fünf Leute stehen am Ziel genug Maybach GLS.
    const mehr = zusatzKosten(flug, 5, 2);
    expect(mehr).toBe(2 * BEGLEITUNG.fahrer + zusatzWagen(flug, 5) * LEIH.fahrer.kosten);
    expect(s.cash - danach.cash).toBe(flug.cost + mehr);
    // Was woanders steht, kann nicht mitfahren, und die Kolonne ersetzt die eigenen Wagen.
    const weg2 = structuredClone(s);
    fuhrparkOf(weg2).wagen.gls!.wo = "halle";
    expect(weitereWagen(weg2).map((v) => v.id)).toEqual(["urus"]);
    expect(() => fahre(weg2, { travel: "jet", wagen: ["gls"] })).toThrow("Wohnort");
    expect(() => fahre(s, { travel: "jet", kolonne: 3, wagen: ["gls"] })).toThrow("keine weiteren Wagen");
  });

  it("fliegt ein Gast mit, zählt der Auftritt: beim Konzern mehr Honorar, beim Familienbetrieb weniger", () => {
    const fuer = (kind: string) => {
      for (let i = 0; i < 40; i++) {
        const s = spielstand({ ...gig(kind), city: "wien" });
        s.seed = i;
        s.garage = ["jet", "maybach", "gls", "urus", "fahrer"];
        s.ride = { id: "maybach", driven: true };
        if (weg(s, "jet") && gastAnBord(s, s.gigs[0]!, weg(s, "jet"))) return s;
      }
      throw new Error("kein Gast");
    };
    for (const [kind, mehr] of [["corporate", 1.05], ["workshop", 0.95]] as const) {
      const s = fuer(kind);
      const ohne = fahre(s, { travel: "jet" }).gigs[0]!.fee;
      const mit = fahre(s, { travel: "jet", wagen: ["gls", "urus"] }).gigs[0]!.fee;
      expect(mit / ohne).toBeCloseTo(mehr, 1);
      expect(fahre(s, { travel: "jet", wagen: ["gls"] }).gigs[0]!.fee).toBe(ohne);
    }
  });

  it("nimmt mehrere Leute mit, aber nur so viele, wie hineinpassen", () => {
    const s = spielstand(gig("corporate"));
    const ids = mitkommen(s, s.gigs[0]!).map((x) => x.id);
    const kosten = weg(s, "kolonne3").cost;
    const danach = fahre(s, { travel: "kolonne3", mit: ids[0], dazu: ids.slice(1, 3) });
    const trip = danach.gigs[0]!.trip!;
    expect(trip.dazu).toHaveLength(2);
    expect(trip.mitName!.split(", ")).toHaveLength(3);
    expect(danach.cash).toBe(s.cash - kosten);
    expect(danach.kolonne!.einsaetze).toEqual([s.month]);
    expect(() => fahre(s, { travel: "kolonne3", mit: ids[0], dazu: ids.slice(1, 6) })).toThrow("Platz ist für 5 Leute");
    expect(() => fahre(s, { travel: "bahn2", mit: ids[0], dazu: ids.slice(1, 2) })).toThrow("Kolonne");
    // Alle drei haben diesen Monat keine Zeit mehr für eine zweite Reise.
    danach.gigs.push({ ...gig("bank", "g2"), month: danach.month });
    expect(mitkommen(danach, danach.gigs[1]!).filter((x) => x.sperre)).toHaveLength(3);
  });

  it("wartet beim Fliegen an beiden Flughäfen und kostet extra", () => {
    const s = spielstand(gig("corporate"));
    s.garage = ["jet"];
    const jet = weg(s, "jet");
    const beides = mitKolonne(s, s.gigs[0]!, jet, 5);
    // Statt des einzelnen Wagens am Ziel wartet die Kolonne.
    expect(beides.cost).toBe(jet.cost - LEIH.fahrer.kosten + kolonneKosten(s, 5));
    const ids = mitkommen(s, s.gigs[0]!).map((x) => x.id);
    const danach = fahre(s, { travel: "jet", kolonne: 5, mit: ids[0], dazu: ids.slice(1, 5) });
    expect(danach.cash).toBe(s.cash - beides.cost);
    expect(danach.gigs[0]!.trip!.dazu).toHaveLength(4);
    expect(vorfahrtFuer(s, jet, 5)).toEqual({ maschine: "challenger", wagen: "kolonne5", tuer: "hinten" });
  });

  it("wird belächelt, wenn du ständig so kommst, und danach eine Weile nicht wieder", () => {
    let s = spielstand(gig("corporate"));
    s.kolonne = { einsaetze: Array<number>(KOLONNE.spott.ab - 1).fill(s.month) };
    expect(kolonneZuOft(s)).toBe(true);
    const ohne = fahre({ ...structuredClone(s), kolonne: undefined }, { travel: "kolonne3" });
    s = fahre(s, { travel: "kolonne3" });
    expect(s.reputation).toBe(ohne.reputation + KOLONNE.spott.ruf);
    expect(s.mails.some((m) => m.from.includes("Kolumne"))).toBe(true);
    expect(kolonneZuOft(s)).toBe(false);
  });

  it("kommt bei den ganz Großen je nach Charakter an", () => {
    const nah = (wer: string, kolonne?: 3 | 5) => {
      const s = mitFirma({ revenue: 5e6, cash: 10e6, growth: 0.02 }, { stage: 3, paper: 400e6 });
      s.reputation = 90;
      s.cash = 400e6;
      s.ruhm = { wert: 70, stufe: 3, einfluss: 5, schutz: 0, verlauf: [], laeuft: [], zuletzt: {}, ergebnisse: [] };
      const danach = applyAction(s, { type: "gipfel", move: "treffen", wer, ...(kolonne ? { kolonne } : {}) } as never).state;
      return gipfelRead(danach).leute.find((l) => l.id === wer)!.nah;
    };
    expect(nah("thal", 5)).toBeGreaterThan(nah("thal", 3));
    expect(nah("thal", 3)).toBeGreaterThan(nah("thal"));
    expect(nah("tanaka", 3)).toBeLessThan(nah("tanaka"));
    expect(nah("solheim", 5)).toBe(nah("solheim"));
    expect(new Set(GIPFEL.map((g) => g.kolonne.mag)).size).toBe(3);
  });

  it("lässt nur saubere Eingaben durch", () => {
    expect(parseAction({ type: "gig", gigId: "g1", kolonne: 4 })).toBeNull();
    expect(parseAction({ type: "gig", gigId: "g1", dazu: ["a", 3] })).toBeNull();
    expect(parseAction({ type: "gig", gigId: "g1", kolonne: 3, mit: "a", dazu: ["b"] })).toMatchObject({ kolonne: 3, dazu: ["b"] });
  });

  it("rollt nur dort vor, wo Schauplatz und Film im gleichen Licht stehen", () => {
    for (const w of KOLONNE_DA) {
      expect(vorfahrtBilder({ maschine: "g700", wagen: w, tuer: "hinten" }).rollt).toBe(`/welt/rollt-${w}-abend.mp4`);
      expect(vorDerTuer({ img: "/x.webp", alt: "", vorplatz: "/welt/vorplatz-konzern.webp" }, w)?.rollt).toBe(`/welt/rollt-${w}-abend.mp4`);
      const alt = "vorplatz-gibtsnicht";
      expect(ABEND_ORT).not.toContain(alt);
      expect(vorDerTuer({ img: "/x.webp", alt: "", vorplatz: `/welt/${alt}.webp` }, w)).toBeNull();
    }
  });

  it("fährt vor deinem eigenen Haus in einem ganzen Film vor", () => {
    for (const g of GANZ) {
      for (const art of ["mp4", "webp"]) expect(statSync(`public/welt/ganz-${g}.${art}`).size, g).toBeGreaterThan(60_000);
      const [wagen, ...ort] = g.split("-");
      expect(vorDerTuer({ img: "/x.webp", alt: "", vorplatz: `/welt/vorplatz-${ort.join("-")}.webp` }, wagen)).toEqual({ platz: { img: `/welt/ganz-${g}.webp`, alt: "" }, rollt: `/welt/ganz-${g}.mp4`, voll: true });
    }
  });

  it("hat für jede Größe einen eigenen Film und ein eigenes Bild", () => {
    for (const w of KOLONNE_DA) {
      expect(statSync(`public/welt/rollt-${w}-abend.mp4`).size, w).toBeGreaterThan(300_000);
      expect(existsSync(`public/boardroom/${w}.webp`), w).toBe(true);
    }
    const [a, b] = KOLONNE_DA.map((w) => readFileSync(`public/boardroom/${w}.webp`));
    expect(a!.equals(b!)).toBe(false);
  });

  it("nennt auf der Straße die Kolonne und ihren Preis, nicht den Monatslohn", () => {
    expect(kostenText("chauffeur", "Kolonne mit drei Escalades, gemietet", 5_300)).toMatch(/^Kolonne mit drei Escalades, gemietet · −5\.300/);
    expect(kostenText("chauffeur", "Fahrer im Maybach", 300)).toContain("Fahrer im Monatslohn");
  });
});
