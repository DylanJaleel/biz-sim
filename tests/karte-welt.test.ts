import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newGame } from "../lib/game/engine";
import { FERN_MONAT, FERN_RUF } from "../lib/game/gigs";
import { aufWelt, FERN_ORTE, flugweg, luftlinie, ortVon } from "../lib/game/orte";
import type { GameState } from "../lib/game/types";
import { karteView } from "../lib/karte-view";

const reif = (): GameState => ({ ...newGame(4), month: FERN_MONAT + 6, reputation: FERN_RUF + 5, garage: ["g700"] });

describe("Weltkarte", () => {
  it("setzt jede Stadt an die Stelle, an der sie auf dem Kartenbild liegt", () => {
    // Dieselbe Rechnung zeichnet das Bild; Werte aus dem Kartenprogramm.
    const soll: Record<string, [number, number]> = { newyork: [5.40, 20.03], dubai: [60.19, 31.62], singapur: [83.76, 50.89], tokio: [95.50, 23.65] };
    for (const [id, [x, y]] of Object.entries(soll)) {
      const p = aufWelt(FERN_ORTE[id]!);
      expect(p.x, id).toBeCloseTo(x, 1);
      expect(p.y, id).toBeCloseTo(y, 1);
    }
  });

  it("fliegt den kürzesten Weg: über Tokio weit in den Norden, Start und Ziel stimmen", () => {
    const koeln = ortVon("Köln");
    const weg = flugweg(koeln, FERN_ORTE.tokio!);
    expect(weg[0]!.lon).toBeCloseTo(koeln.lon, 4);
    expect(weg.at(-1)!.lat).toBeCloseTo(FERN_ORTE.tokio!.lat, 4);
    expect(Math.max(...weg.map((p) => p.lat))).toBeGreaterThan(65);
    const laenge = weg.slice(1).reduce((a, p, i) => a + luftlinie(weg[i]!, p), 0);
    expect(laenge).toBeCloseTo(luftlinie(koeln, FERN_ORTE.tokio!), -1);
  });

  it("zeigt die Einladung dieses Monats und sagt sonst, was noch fehlt", () => {
    const s = reif();
    expect(karteView(s).fernFehlt).toBeNull();
    expect(karteView(s).fern.some((f) => f.auftrag)).toBe(false);
    s.gigs.push({ id: "f1", month: s.month, kind: "talk", client: "Wirtschaftsforum Marunouchi", title: "Vortrag", text: "", days: 1, fee: 90_000, status: "offered", city: "tokio" });
    const tokio = karteView(s).fern.find((f) => f.id === "tokio")!;
    expect(tokio.auftrag).toMatchObject({ id: "f1", tage: 1, gebucht: false });
    expect(tokio.gastgeber).toBe("Wirtschaftsforum Marunouchi");
    expect(karteView({ ...s, reputation: 40 }).fernFehlt).toContain(`Ruf ${FERN_RUF}`);
    expect(karteView({ ...s, month: 3 }).fernFehlt).toContain("dritten Jahr");
    expect(karteView(s).flugzeug).toEqual({ name: "Gulfstream G700", nonstop: true });
  });

  it("wird dunkel, sobald alle Tage verplant sind, und hat für jeden Ausschnitt beide Bilder", () => {
    const s = reif();
    expect(karteView(s).abend).toBe(false);
    expect(karteView({ ...s, daysUsed: 99 }).abend).toBe(true);
    for (const b of ["karte-europa", "karte-europa-nacht", "karte-welt", "karte-welt-nacht"]) expect(existsSync(`public/welt/${b}.webp`), b).toBe(true);
  });
});
