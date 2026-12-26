import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VEHICLES, vehicleOf } from "@/lib/game/travel";
import { HAEUSER, MOEBEL } from "@/lib/game/wohnen";
import { YACHTS } from "@/lib/game/lifestyle";
import { LAPTOP, moebelBild, moebelIn, platzFeld, RAUM_IDS, raumAus, raumBasis, raumIn, STELLPLAETZE, wohnsitzVon, type RaumId, type Wohnsitz } from "@/lib/heim";
import { aufEcken, projektion } from "@/lib/rundblick";

const SELBSTBAU = (["beton", "stein", "weiss"] as const).flatMap((stil) => (["elbe", "kueste", "hang"] as const).map((id) => wohnsitzVon(id, { id, stil })));
const WOHNSITZE: Wohnsitz[] = ["penthouse", ...HAEUSER.map((h) => h.id), ...SELBSTBAU];

describe("Zuhause", () => {
  it("hat zu jedem Raum in jedem Haus Vorschau und vier Kacheln", () => {
    for (const h of WOHNSITZE) for (const abend of [false, true]) for (const r of RAUM_IDS) for (const k of ["v", "0", "1", "2", "3"]) expect(existsSync(`public${raumBasis(r, h, abend)}${k}.webp`), `${h} ${r} ${k} ${abend ? "abends" : "tags"}`).toBe(true);
    for (const h of WOHNSITZE) for (const r of ["schlafen", "arbeiten", "wohnen"] as const) expect(raumBasis(r, h, true), `${h} ${r}`).not.toBe(raumBasis(r, h));
  });

  it("jedes Haus, jede Yacht und jedes Möbelstück hat ein Bild, und jedes gekaufte Stück steht auch im Zimmer", () => {
    for (const h of HAEUSER) expect(existsSync(`public/boardroom/haus-${h.id}.webp`), h.id).toBe(true);
    for (const y of Object.keys(YACHTS)) expect(existsSync(`public/boardroom/yacht-${y}.webp`), y).toBe(true);
    for (const h of WOHNSITZE) for (const m of MOEBEL) if (m.id !== "lampe-keine") expect(existsSync(`public${moebelIn(h, m).bild}`), `${h} ${m.id}`).toBe(true);
    for (const m of MOEBEL) {
      if (m.id !== "lampe-keine") expect(existsSync(`public/boardroom/${m.id}.webp`), m.id).toBe(true);
      if (!m.dabei) for (const h of WOHNSITZE) for (const abend of [false, true]) expect(existsSync(`public${moebelBild(m.id, h, abend)}`), `${h} ${m.id} ${abend ? "abends" : "tags"}`).toBe(true);
    }
  });

  it.each(WOHNSITZE)("%s: jeder Raum ist von jedem anderen aus zu Fuß erreichbar", (haus) => {
    for (const start of RAUM_IDS) {
      const da = new Set<RaumId>([start]);
      for (const r of da) for (const d of raumIn(haus, r).dinge) if ("geh" in d.griff) da.add(d.griff.geh);
      expect(da.size, start).toBe(RAUM_IDS.length);
    }
  });

  it("jeder Stellplatz hat einen kaufbaren Wagen mit Bild, und die Felder überschneiden sich nicht", () => {
    for (const k of ["v", "0", "1", "2", "3"]) expect(existsSync(`public/heim/wagen-${k}.webp`)).toBe(true);
    for (const v of VEHICLES) expect(existsSync(`public/boardroom/${v.image}.webp`), v.id).toBe(true);
    STELLPLAETZE.forEach((id, i) => {
      expect(vehicleOf(id)?.kind, id).toBe("car");
      const [von, bis] = platzFeld(i);
      expect(von).toBeGreaterThanOrEqual(-180);
      expect(bis).toBeLessThanOrEqual(180);
      if (i > 0) expect(bis).toBeCloseTo(platzFeld(i - 1)[0]);
    });
  });

  it("unbekannte Räume führen ins Arbeitszimmer", () => {
    expect(raumAus("keller")).toBe("arbeiten");
    expect(raumAus(undefined)).toBe("arbeiten");
    expect(raumAus("schlafen")).toBe("schlafen");
  });

  it("legt den Bildschirminhalt genau auf die vier Ecken des Laptops", () => {
    const ecken = LAPTOP.ecken.map(([lon, lat]) => projektion({ lon: -90, lat: -8, fov: 64 }, 1280, 800, lon, lat)!);
    const [a, b, c, d] = ecken as [[number, number], [number, number], [number, number], [number, number]];
    const m = aufEcken(640, 412, [a, b, c, d]).slice(9, -1).split(",").map(Number);
    const auf = (x: number, y: number) => {
      const w = m[3]! * x + m[7]! * y + m[15]!;
      return [(m[0]! * x + m[4]! * y + m[12]!) / w, (m[1]! * x + m[5]! * y + m[13]!) / w];
    };
    for (const [[x, y], ziel] of [[[0, 0], a], [[640, 0], b], [[640, 412], c], [[0, 412], d]] as const) {
      expect(auf(x, y)[0]).toBeCloseTo(ziel[0], 0);
      expect(auf(x, y)[1]).toBeCloseTo(ziel[1], 0);
    }
    expect(b[0]).toBeGreaterThan(a[0]);
    expect(d[1]).toBeGreaterThan(a[1]);
  });

  it("zeigt nichts, was hinter dir liegt", () => {
    expect(projektion({ lon: 0, lat: 0, fov: 64 }, 1280, 800, 180, 0)).toBeNull();
  });
});
