import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "@/lib/game/engine";
import { abWerk, LACK_DA, lacke, lackKosten, lackVon, mitLack, ohneLack, wagenBild } from "@/lib/game/lack";
import { vehicleOf, VEHICLES } from "@/lib/game/travel";
import { aufstellung, REIHE } from "@/lib/aufstellung";
import { ABEND, GANZ, vorfahrtBilder } from "@/lib/vorfeld";
import { AUSSTIEG } from "@/lib/welt";

describe("Wagenfarben", () => {
  const id = LACK_DA[0];

  it("jede wählbare Farbe hat jedes Bild und jeden Film, in dem der Wagen vorkommt", () => {
    for (const w of LACK_DA) {
      expect(ABEND, w).toContain(w);
      expect(lacke(w)[0]!.id).toBe(abWerk(w));
      for (const [i, l] of lacke(w).entries()) {
        const zusatz = i === 0 ? "" : `-${l.id}`;
        expect(existsSync(`public/boardroom/${vehicleOf(w)!.image}${zusatz}.webp`), w + zusatz).toBe(true);
        const dateien = [`welt/rollt-${w}${zusatz}-abend.mp4`, `heim/garage-wagen-${w}${zusatz}.webp`, `heim/garage-wagen-${w}${zusatz}-k.webp`];
        for (const g of GANZ.filter((x) => ohneLack(x) === w)) dateien.push(`welt/ganz-${w}${zusatz}${g.slice(w.length)}.mp4`, `welt/ganz-${w}${zusatz}${g.slice(w.length)}.webp`);
        // An der Jettreppe wartet am Ziel immer der gemietete Wagen, den gibt es nur ab Werk.
        if (AUSSTIEG.includes(w) && !zusatz) dateien.push(`welt/ausstieg-${w}.mp4`, `welt/ausstieg-${w}.webp`);
        for (let platz = 0; platz <= REIHE.indexOf(w); platz++)
          for (const ort of platz < 18 ? ["stadt", "halle"] : ["halle"])
            dateien.push(aufstellung([...REIHE.slice(0, platz), `${w}${zusatz}`], ort).find((x) => x.id === w)!.img.slice(1));
        for (const d of dateien) expect(existsSync(`public/${d}`), d).toBe(true);
      }
    }
  });

  it("ohne fertige Bilder gibt es keine Wahl", () => {
    for (const v of VEHICLES.filter((x) => x.kind === "car" && !LACK_DA.includes(x.id))) expect(lacke(v.id)).toEqual([]);
  });

  it.skipIf(!id)("beim Kauf ist die Farbe frei, danach kostet sie; Garage und Film zeigen sie", () => {
    const v = vehicleOf(id!)!;
    let s: ReturnType<typeof newGame> = { ...newGame(1), garage: [], cash: 5_000_000, reputation: 95 };
    s = applyAction(s, { type: "buyVehicle", vehicleId: v.id }).state;
    expect(lackVon(s, v.id)).toBe(abWerk(v.id));
    expect(mitLack(s, v.id)).toBe(v.id);
    const [, a, b] = lacke(v.id);
    let cash = s.cash;
    s = applyAction(s, { type: "fuhrpark", move: "lack", id: v.id, lack: a!.id }).state;
    expect(s.cash).toBe(cash);
    expect(wagenBild(s, v)).toBe(`${v.image}-${a!.id}`);
    expect(ohneLack(mitLack(s, v.id))).toBe(v.id);
    expect(vorfahrtBilder({ maschine: "g700", wagen: mitLack(s, v.id), tuer: "hinten" }).rollt).toBe(`/welt/rollt-${v.id}-${a!.id}-abend.mp4`);
    cash = s.cash;
    s = applyAction(s, { type: "fuhrpark", move: "lack", id: v.id, lack: b!.id }).state;
    expect(cash - s.cash).toBe(lackKosten(v.price));
    expect(() => applyAction(s, { type: "fuhrpark", move: "lack", id: v.id, lack: b!.id })).toThrow(/schon lackiert/);
  });
});
