import { describe, expect, it } from "vitest";
import { flaechenkarte } from "@/lib/treemap";

describe("Flächenkarte", () => {
  const werte = [11.4, 9.2, 7.6, 4.3, 3.6, 3.1, 2.8, 2.4, 2.1, 1.7, 1.4, 0.9, 0];

  it("füllt die Fläche ganz und ohne Überlappung", () => {
    const f = flaechenkarte(werte, (v) => v, 150, 100, 0.09);
    expect(f).toHaveLength(werte.length);
    expect(f.reduce((s, r) => s + r.w * r.h, 0)).toBeCloseTo(15_000, 3);
    for (const a of f) {
      expect(a.x).toBeGreaterThanOrEqual(-1e-6);
      expect(a.x + a.w).toBeLessThanOrEqual(150 + 1e-6);
      expect(a.y + a.h).toBeLessThanOrEqual(100 + 1e-6);
      for (const b of f) if (a !== b) expect(Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6).toBe(false);
    }
  });

  it("macht doppelten Wert doppelt so groß und hält Kleines antippbar", () => {
    const f = flaechenkarte([10, 5, 0], (v) => v, 150, 100, 0.1);
    const groesse = (v: number) => f.filter((r) => r.item === v).reduce((s, r) => s + r.w * r.h, 0);
    expect(groesse(10) / groesse(5)).toBeCloseTo(2);
    expect(groesse(10) / groesse(0)).toBeCloseTo(10);
  });

  it("kommt mit einer Firma, nur wertlosen und gar keinen klar", () => {
    expect(flaechenkarte([], () => 1, 150, 100)).toEqual([]);
    expect(flaechenkarte([3], (v) => v, 150, 100)).toEqual([{ item: 3, x: 0, y: 0, w: 150, h: 100 }]);
    expect(flaechenkarte([0, 0], (v) => v, 150, 100).every((r) => r.w * r.h === 7500)).toBe(true);
  });
});
