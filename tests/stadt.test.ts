import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newGame } from "@/lib/game/engine";
import { halte } from "@/lib/game/route";
import { imBild, STAEDTE, stadtMitName, verteile } from "@/lib/stadt-orte";
import { stadtView, stadtZahl } from "@/lib/stadt-view";
import { karteView } from "@/lib/karte-view";
import { SKYLINE } from "@/lib/stadt-skyline";
import { ORTE } from "@/lib/game/bau-texte";
import { landeanflug } from "@/lib/welt";
import { estateRead } from "@/lib/game/estate";
import type { GameState } from "@/lib/game/types";
import type { Property } from "@/lib/game/wealth-types";

describe("Städte von oben", () => {
  it("hat für jede Stadt ein Bild am Tag und am Abend", () => {
    for (const s of STAEDTE) for (const t of ["", "-abend"]) expect(existsSync(`public/welt/stadt/${s.id}${t}.webp`), `${s.id}${t}`).toBe(true);
  });

  it("setzt das Blickziel der Kamera genau in die Bildmitte", () => {
    for (const s of STAEDTE) {
      const lon = s.mitte[0] + s.ziel[0] / (111_320 * Math.cos((s.mitte[1] * Math.PI) / 180));
      const p = imBild(s, { name: "Mitte", lon, lat: s.mitte[1] + s.ziel[1] / 110_850 }, s.ziel[2]);
      expect(p.x).toBeCloseTo(50, 1);
      expect(p.y).toBeCloseTo(50, 1);
    }
  });

  it("zeigt die meisten Büros und den ersten Bauplatz im Bild", () => {
    for (const s of STAEDTE) {
      expect(s.buero.filter((p) => !imBild(s, p).rand).length, s.id).toBeGreaterThanOrEqual(6);
      expect(imBild(s, s.bau[0]!).rand, `${s.id} Bauplatz`).toBe(false);
    }
  });

  it("gibt jeder Firma ihre eigene Adresse, auch wenn es eng wird", () => {
    const ids = Array.from({ length: 14 }, (_, i) => `firma-${i}`);
    const v = verteile(ids, STAEDTE[0]!.buero);
    expect(new Set([...v.values()].map((p) => `${p.lon}|${p.lat}`)).size).toBe(14);
    expect(verteile(ids.slice(0, 1), STAEDTE[0]!.buero).get("firma-0")).toEqual(v.get("firma-0"));
  });

  it("zeigt jeden Termin des Monats genau einmal in seiner Stadt", () => {
    const state = newGame(7);
    for (const s of STAEDTE) {
      const v = stadtView(state, s.id)!;
      const da = halte(state).filter((h) => h.ort === s.name).map((h) => h.id).sort();
      expect(v.pins.flatMap((p) => p.termine.map((t) => t.id)).sort()).toEqual(da);
      expect(v.pins.filter((p) => p.art !== "termin").length).toBe(stadtZahl(state, s.name));
    }
  });

  it("kennt keine unbekannten Städte und verlinkt alle auf der Europakarte", () => {
    const state = newGame(7);
    expect(stadtView(state, "atlantis")).toBeNull();
    expect(karteView(state).staedte.map((s) => stadtMitName(s.name)?.id)).toEqual(STAEDTE.map((s) => s.id));
  });

  it("stellt deinen höchsten Bau ins Stadtbild und die Nadel genau davor", () => {
    const state = newGame(7);
    const haus = (id: string, etagen: number): Property => ({ id, kind: "buero", name: id, city: "muenchen", district: "Schwabing", price: 9e6, costs: 0, basis: 9e6, gebaut: { etagen, architekt: "Test" }, bought: 1, rent: 4e5, rent0: 4e5, condition: 5, condition0: 5, units: 9, area: 4000, rate0: 3, worn: 1 }) as unknown as Property;
    const mit = (owned: Property[]) => stadtView({ ...state, wealth: { ...state.wealth, estate: { ...estateRead(state), owned } } } as GameState, "muenchen")!;
    expect(mit([]).skyline).toBe("");
    expect(mit([haus("klein", 8)]).skyline).toBe("haus");
    expect(landeanflug("München")!.sitz).toBeUndefined();
    const v = mit([haus("klein", 8), haus("hoch", 22)]);
    expect(v.skyline).toBe("turm");
    const s = STAEDTE.find((x) => x.id === "muenchen")!;
    const platz = imBild(s, s.bau[0]!);
    const pin = v.pins.find((p) => p.id === "hoch")!;
    expect(Math.hypot(pin.x - platz.x, pin.y - platz.y)).toBeLessThan(0.5);
    expect(v.pins.find((p) => p.id === "klein")!.adresse).toBe("Schwabing");
  });

  it("zeigt den eigenen Bau beim Landen in jeder Stadt, in der man bauen kann", () => {
    const städte = STAEDTE.filter((s) => ORTE.some((o) => o.id === s.id));
    expect(städte.map((s) => s.id).sort()).toEqual(["berlin", "frankfurt", "hamburg", "muenchen", "wien"]);
    for (const s of städte)
      for (const b of ["haus", "turm"] as const) {
        const sitz = landeanflug(s.name, b)!.sitz!;
        expect(existsSync(`public${sitz.img}`), sitz.img).toBe(true);
        expect(sitz.lage[0] + sitz.lage[2], `${s.id} ${b}`).toBeLessThan(97);
      }
    expect(landeanflug("Paris", "turm")!.sitz).toBeUndefined();
  });

  it("hat für jede Stadt, in der man bauen kann, Baustelle, Haus und Turm, am Tag und am Abend", () => {
    for (const s of STAEDTE.filter((x) => ORTE.some((o) => o.id === x.id)))
      for (const b of ["baustelle", "haus", "turm"] as const) {
        expect(SKYLINE[s.id]?.[b], `${s.id} ${b}`).toHaveLength(4);
        for (const t of ["", "-abend"]) expect(existsSync(`public/welt/stadt/${s.id}-${b}${t}.webp`), `${s.id}-${b}${t}`).toBe(true);
      }
  });
});
