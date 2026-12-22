import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VEHICLES, vehicleOf } from "@/lib/game/travel";
import { LAPTOP, platzFeld, RAEUME, RAUM_IDS, raumAus, raumBasis, STELLPLAETZE, type RaumId } from "@/lib/heim";
import { aufEcken, projektion } from "@/lib/rundblick";

describe("Zuhause", () => {
  it("hat zu jedem Raum Vorschau und vier Kacheln, dazu den Grundriss", () => {
    for (const r of RAUM_IDS) for (const k of ["v", "0", "1", "2", "3"]) expect(existsSync(`public${raumBasis(r)}${k}.webp`), `${r} ${k}`).toBe(true);
    expect(existsSync("public/heim/grundriss.webp")).toBe(true);
  });

  it("jeder Raum ist von jedem anderen aus zu Fuß erreichbar", () => {
    for (const start of RAUM_IDS) {
      const da = new Set<RaumId>([start]);
      for (const r of da) for (const d of RAEUME[r].dinge) if ("geh" in d.griff) da.add(d.griff.geh);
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
