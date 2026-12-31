import { existsSync } from "node:fs";
import { lacke } from "@/lib/game/lack";
import { describe, expect, it } from "vitest";
import { VEHICLES } from "@/lib/game/travel";
import { HAEUSER, MOEBEL } from "@/lib/game/wohnen";
import { YACHTS } from "@/lib/game/lifestyle";
import { LAPTOP, WAND, moebelBild, moebelIn, wagenFeld, RAUM_IDS, raumAus, raumBasis, raumIn, EBENEN, wohnsitzVon, type RaumId, type Wohnsitz } from "@/lib/heim";
import { aufFlaeche, projektion, type Vier } from "@/lib/rundblick";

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

  it("jeder Wagen hat genau einen Stellplatz mit Bildern, und die Felder überschneiden sich nicht", () => {
    for (const v of VEHICLES) expect(existsSync(`public/boardroom/${v.image}.webp`), v.id).toBe(true);
    expect(EBENEN.flatMap((e) => e.plaetze).filter((id) => id !== "" && id !== "kolonne").sort()).toEqual(VEHICLES.filter((v) => v.kind === "car").map((v) => v.id).sort());
    for (const id of [...VEHICLES.filter((v) => v.kind === "car").map((v) => v.id), "kolonne3", "kolonne5"]) {
      for (const farbe of ["", ...lacke(id).slice(1).map((l) => `-${l.id}`)]) {
        const f = wagenFeld(id + farbe)!;
        for (const b of [f.klein, f.gross]) expect(existsSync(`public${b}`), b).toBe(true);
        expect(f.lon[0]).toBeGreaterThanOrEqual(-180);
        expect(f.lon[1]).toBeLessThanOrEqual(180);
      }
    }
    // Eine leere Ebene fragt nach keinem Bild, sonst bleibt die ganze Garage schwarz.
    expect(wagenFeld("")).toBeNull();
    for (const e of EBENEN) e.plaetze.forEach((id, i) => i > 0 && id && e.plaetze[i - 1] && expect(wagenFeld(id)!.lon[1]).toBeCloseTo(wagenFeld(e.plaetze[i - 1]!)!.lon[0]));
  });

  it("unbekannte Räume führen ins Arbeitszimmer", () => {
    expect(raumAus("keller")).toBe("arbeiten");
    expect(raumAus(undefined)).toBe("arbeiten");
    expect(raumAus("schlafen")).toBe("schlafen");
  });

  const lage = (m: string) => {
    const z = m.slice(9, -1).split(",").map(Number);
    return (x: number, y: number) => {
      const w = z[3]! * x + z[7]! * y + z[15]!;
      return [(z[0]! * x + z[4]! * y + z[12]!) / w, (z[1]! * x + z[5]! * y + z[13]!) / w] as const;
    };
  };

  it("legt den Bildschirminhalt genau auf die vier Ecken des Laptops", () => {
    const blick = { lon: -90, lat: -8, fov: 64 };
    const auf = lage(aufFlaeche(blick, 1280, 800, 640, 412, LAPTOP.ecken as Vier)!);
    LAPTOP.ecken.forEach(([lon, lat], i) => {
      const ziel = projektion(blick, 1280, 800, lon, lat)!;
      const [x, y] = auf(i === 1 || i === 2 ? 640 : 0, i > 1 ? 412 : 0);
      expect(x).toBeCloseTo(ziel[0], 1);
      expect(y).toBeCloseTo(ziel[1], 1);
    });
  });

  it("die Vitrine bleibt an ihrem Platz, auch wenn eine Ecke schon hinter dir liegt", () => {
    // Vom Schreibtisch aus gesehen: links ragt sie ins Bild, die rechte Kante ist nicht zu sehen.
    const blick = { lon: -78, lat: 0, fov: 64 };
    const [a, b, , d] = WAND.ecken;
    expect(projektion(blick, 1280, 800, b![0], b![1])).toBeNull();
    const auf = lage(aufFlaeche(blick, 1280, 800, WAND.w, WAND.h, WAND.ecken as Vier)!);
    for (const [p, y] of [[a!, 0], [d!, WAND.h]] as const) {
      const ziel = projektion(blick, 1280, 800, p[0], p[1])!;
      expect(auf(0, y)[0]).toBeCloseTo(ziel[0], 0);
      expect(auf(0, y)[1]).toBeCloseTo(ziel[1], 0);
    }
    expect(aufFlaeche({ ...blick, lon: 175 }, 1280, 800, WAND.w, WAND.h, WAND.ecken as Vier)).toBeNull();
  });

  it("zeigt nichts, was hinter dir liegt", () => {
    expect(projektion({ lon: 0, lat: 0, fov: 64 }, 1280, 800, 180, 0)).toBeNull();
  });
});
