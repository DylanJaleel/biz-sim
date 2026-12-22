import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newGame, planAgenda } from "@/lib/game/engine";
import { vehicleOf } from "@/lib/game/travel";
import { besterWeg, etappen, kostenText, type Mittel } from "@/lib/reise";
import { einAus, termine } from "@/lib/schreibtisch";
import { WELT, type WeltBild } from "@/lib/welt";

const own = (...ids: string[]) => ids.map((id) => vehicleOf(id)!);

describe("Welt: Bilder", () => {
  it("trägt nur Dateien ein, die es gibt", () => {
    for (const bild of Object.values<WeltBild>(WELT)) {
      expect(existsSync(`public${bild.img}`), bild.img).toBe(true);
      if (bild.clip) expect(existsSync(`public${bild.clip}`), bild.clip).toBe(true);
    }
  });

  it("jede Etappe jeder Reise hat ein vorhandenes Bild", () => {
    for (const mittel of ["train", "car", "chauffeur", "flight", "jet"] satisfies Mittel[])
      for (const e of etappen(mittel, { name: "Wien" })) expect(existsSync(`public${e.bild.img}`), e.bild.img).toBe(true);
  });
});

describe("Welt: Reise", () => {
  it("der Jet fliegt Vorfeld, Einsteigen, Abheben, Kabine, Ankunft", () => {
    const bilder = etappen("jet", { name: "Wien" }).map((e) => e.bild);
    expect(bilder).toEqual([WELT.vorfeld, WELT.einsteigen, WELT.abheben, WELT["kabine-jet"], WELT["ankunft-stadt"]]);
  });

  it("bekannte Strecken haben nur noch zwei Szenen", () => {
    for (const mittel of ["train", "car", "chauffeur", "flight", "jet"] satisfies Mittel[])
      expect(etappen(mittel, { name: "Wien", bild: WELT.notar }, true)).toHaveLength(2);
  });

  it("beim Fahrer liegen die Unterlagen daneben, beim Selbstfahren nicht", () => {
    expect(etappen("chauffeur", { name: "Wien" }).some((e) => e.unterlagen)).toBe(true);
    expect(etappen("car", { name: "Wien" }).some((e) => e.unterlagen)).toBe(false);
  });

  it("wählt Jet vor Fahrer vor Wagen, sonst Zug", () => {
    expect(besterWeg([]).mittel).toBe("train");
    expect(besterWeg(own("kompakt", "super"))).toEqual({ mittel: "car", name: "Supersportwagen" });
    expect(besterWeg(own("super", "fahrer")).mittel).toBe("chauffeur");
    expect(besterWeg(own("fahrer", "jetkarte", "jet"))).toEqual({ mittel: "jet", name: "Eigener Jet" });
  });

  it("nennt die Kosten", () => {
    expect(kostenText("jet", "Jet-Karte", 3500)).toMatch(/^Jet-Karte −3\.500\s€$/);
    expect(kostenText("chauffeur", "Fahrer mit Limousine")).toBe("Fahrer im Monatslohn");
    expect(kostenText("train", "Zug")).toBe("Zug · ohne Zusatzkosten");
  });
});

describe("Welt: Schreibtisch", () => {
  it("teilt den Monatsbericht in Einnahmen und Ausgaben", () => {
    expect(einAus({ consulting: 100, boardFees: 50, payouts: 0, living: -30, interest: 0, rent: -20 })).toEqual({ ein: 150, aus: -50 });
  });

  it("zeigt die offenen Aufträge des Monats mit Reisekosten", () => {
    const state = newGame(3);
    planAgenda(state);
    const offen = state.gigs.filter((g) => g.month === state.month && g.status === "offered");
    const liste = termine(state);
    expect(liste.filter((t) => t.href.startsWith("/auftrag/"))).toHaveLength(offen.length);
    for (const t of liste.filter((x) => x.href.startsWith("/auftrag/"))) expect(t.wo).toContain("Reise ab");
  });
});
