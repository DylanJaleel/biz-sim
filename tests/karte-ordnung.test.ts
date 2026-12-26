import { describe, expect, it } from "vitest";
import { ordne, schild, type Marke } from "@/lib/karte-ordnung";

const SICHT = [0, 0, 740, 560] as const;
const ueber = (a: readonly number[], b: readonly number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!;

describe("Nadeln auf der Karte", () => {
  // Köln, Frankfurt, Luxemburg, Paris und ein Haus dazwischen, wie auf dem iPad.
  const marken: Marke[] = [
    { x: 280, y: 86, d: 28, b: 46, h: 22 },
    { x: 330, y: 126, d: 28, b: 76, h: 22 },
    { x: 135, y: 172, d: 28, b: 46, h: 22 },
    { x: 252, y: 146, d: 28, b: 78, h: 22 },
    { x: 296, y: 95, d: 24, b: 98, h: 22 },
    { x: 8, y: 40, d: 16, b: 58, h: 22 },
  ];
  it("lässt weder Nadeln noch Schilder übereinanderliegen", () => {
    const p = ordne(marken, SICHT);
    const k = marken.flatMap((m, i) => [[m.x + p[i]!.dx - m.d / 2, m.y + p[i]!.dy - m.d / 2, m.x + p[i]!.dx + m.d / 2, m.y + p[i]!.dy + m.d / 2], schild(m, p[i]!)]);
    k.forEach((a, i) => k.slice(i + 1).forEach((b) => expect(ueber(a, b), `${a} | ${b}`).toBe(false)));
  });
  it("weicht auch einem Schild aus, das erst später kommt (Paris und Luxemburg auf dem Handy)", () => {
    const m: Marke[] = [{ x: 87, y: 145, d: 16, b: 46, h: 22 }, { x: 163, y: 128, d: 26, b: 78, h: 20 }, { x: 214, y: 114, d: 16, b: 76, h: 22 }, { x: 181, y: 88, d: 28, b: 46, h: 22 }];
    const s = ordne(m, [4, 4, 478, 232], [[14, 176, 170, 222]]).map((p, i) => schild(m[i]!, p));
    s.forEach((a, i) => s.slice(i + 1).forEach((b) => expect(ueber(a, b)).toBe(false)));
  });
  it("holt eine Nadel hervor, die unter dem Umschalter oder halb hinter dem Rand läge", () => {
    const [a, b] = ordne([{ x: 86, y: 172, d: 16, b: 46, h: 22 }, { x: 300, y: 6, d: 28, b: 70, h: 22 }], [4, 4, 478, 232], [[14, 176, 170, 222]]);
    expect(172 + a!.dy + 8).toBeLessThanOrEqual(177);
    expect(6 + b!.dy - 14).toBeGreaterThanOrEqual(3);
  });
  it("rückt frühere Nadeln nicht und schneidet am Rand kein Schild ab", () => {
    const p = ordne(marken, SICHT);
    expect(p[0]).toMatchObject({ dx: 0, dy: 0 });
    expect(p[5]!.seite).toBe("rechts");
    expect(ordne([{ x: 720, y: 200, d: 28, b: 60, h: 22 }], SICHT)[0]!.seite).toBe("links");
  });
});
