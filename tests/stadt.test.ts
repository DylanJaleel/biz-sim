import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newGame } from "@/lib/game/engine";
import { halte } from "@/lib/game/route";
import { imBild, STAEDTE, stadtMitName, verteile } from "@/lib/stadt-orte";
import { stadtView, stadtZahl } from "@/lib/stadt-view";
import { karteView } from "@/lib/karte-view";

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
});
