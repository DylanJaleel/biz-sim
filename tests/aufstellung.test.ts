import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { aufstellung, KULISSE, kulisse, REIHE } from "@/lib/aufstellung";
import { VEHICLES } from "@/lib/game/travel";

describe("Aufstellung: mehrere Wagen in einem Bild", () => {
  it("kennt jeden Wagen, den du kaufen kannst", () => {
    expect([...REIHE].sort()).toEqual(VEHICLES.filter((v) => v.kind === "car").map((v) => v.id).sort());
  });

  it.each(["stadt", "penthouse"])("zeigt genau die Wagen, die dazugehören, jeden auf einem eigenen Platz: %s", (ort) => {
    // Jeder Wagen auf jedem Platz, der für ihn vorkommen kann: die ersten n ohne k andere davor.
    for (let r = 0; r < REIHE.length; r++)
      for (let davor = 0; davor <= r; davor++) {
        const ids = [...REIHE.slice(0, davor), REIHE[r]!];
        const da = aufstellung(ids, ort);
        expect(da.map((w) => w.id).sort(), ids.join()).toEqual([...ids].sort());
        for (const w of da) {
          expect(existsSync(`public${w.img}`), w.img).toBe(true);
          expect(w.lage[0]! >= -1 && w.lage[0]! + w.lage[2]! <= 101, w.img).toBe(true);
        }
      }
    expect(aufstellung(REIHE, ort).length).toBe(REIHE.length);
    expect(new Set(aufstellung(REIHE, ort).map((w) => w.img)).size).toBe(REIHE.length);
  });

  it("nimmt den Wagen auch in anderer Farbe und lässt Fremdes weg", () => {
    expect(aufstellung(["gls-silber", "kolonne3", "gls"]).map((w) => w.id)).toEqual(["gls"]);
    expect(aufstellung([])).toEqual([]);
  });

  it("nimmt drinnen die Bilder im Licht des Raums", () => {
    for (const ort of ["penthouse", "halle"]) expect(aufstellung(["gls"], ort)[0]!.img).toBe("/welt/reihe-innen/gls-0.webp");
    expect(aufstellung(["gls"], "toskana")[0]!.img).toBe("/welt/reihe/gls-0.webp");
  });

  it("hat zu jeder Kulisse ein Bild", () => {
    for (const k of KULISSE) expect(existsSync(`public${kulisse(k)}`), k).toBe(true);
    expect(kulisse("heli")).toBeUndefined();
  });
});
