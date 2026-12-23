import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newGame, planAgenda } from "@/lib/game/engine";
import { ESTATE_KINDS, estateImage } from "@/lib/game/estate";
import { GIG_CITY, VEHICLES, vehicleOf } from "@/lib/game/travel";
import { besterWeg, etappen, kostenText, type Mittel } from "@/lib/reise";
import { einAus, fahrten, termine } from "@/lib/schreibtisch";
import { COCKPITS, modelliert, vorOrt, WELT, type WeltBild } from "@/lib/welt";

const own = (...ids: string[]) => ids.map((id) => vehicleOf(id)!);

describe("Welt: Bilder", () => {
  it("trägt nur Dateien ein, die es gibt", () => {
    for (const [name, bild] of Object.entries<WeltBild>({ ...WELT, ...COCKPITS })) {
      if (!bild.img) {
        expect(existsSync(`public/welt/${name}.webp`), `${name} liegt bereit, ist aber nicht eingetragen`).toBe(false);
        continue;
      }
      expect(existsSync(`public${bild.img}`), bild.img).toBe(true);
      if (bild.draussen) expect(existsSync(`public${bild.draussen.img}`), bild.draussen.img).toBe(true);
      if (bild.clip) expect(existsSync(`public${bild.clip}`), bild.clip).toBe(true);
    }
  });

  it("jedes Fahrzeug und jede Objektart hat ihr Bild", () => {
    for (const bild of [...VEHICLES.map((v) => v.image), ...ESTATE_KINDS.map(estateImage)]) expect(existsSync(`public/boardroom/${bild}.webp`), bild).toBe(true);
  });

  it("Zahlentag und Presse zeigen nie ein altes Bild", () => {
    const szenen = ["laptop-abend", "buehne-saal", "buehne-pult", "pruefer", "presse-pulk", "presse-teppich", "presse-oper", "presse-foyer"] as const;
    for (const name of szenen) expect(WELT[name].img === "" || modelliert(WELT[name]), name).toBe(true);
  });

  it("jede Etappe zu jedem Auftrag ist modelliert, auch der Raum beim Kunden", () => {
    for (const art of [...Object.keys(GIG_CITY), "unbekannt"]) {
      const { ankunft, raum } = vorOrt(art);
      expect(modelliert(raum), art).toBe(true);
      for (const mittel of ["train", "car", "chauffeur", "flight", "jet"] satisfies Mittel[])
        for (const e of etappen(mittel, { name: "Wien", bild: ankunft })) expect(modelliert(e.bild) && existsSync(`public${e.bild.img}`), e.bild.img).toBe(true);
    }
  });
});

describe("Welt: Reise", () => {
  const wien = { name: "Wien", bild: WELT["vor-konzern"] };

  it("zum Jet geht es erst im Wagen, dann Vorfeld, Einsteigen, Abheben, Kabine und Ankunft", () => {
    const flug = [WELT.vorfeld, WELT.einsteigen, WELT.abheben, WELT["kabine-jet"], wien.bild];
    expect(etappen("jet", wien).map((e) => e.bild)).toEqual([WELT["fahrt-fahrer"], ...flug]);
    expect(etappen("jet", wien, "car").map((e) => e.bild)).toEqual([WELT["fahrt-selbst"], ...flug]);
  });

  it("der G700 hat eigene Bilder, auf Fernflügen isst und schläfst du an Bord", () => {
    const kurz = etappen("jet", wien, "chauffeur", undefined, "g700");
    const fern = etappen("jet", wien, "chauffeur", undefined, "g700", true);
    expect(kurz.map((e) => e.bild)).toContain(WELT["g700-kabine"]);
    expect(fern.map((e) => e.bild).slice(-3)).toEqual([WELT["g700-tisch"], WELT["g700-suite"], wien.bild]);
    for (const e of fern) expect(existsSync(`public${e.bild.img}`), e.bild.img).toBe(true);
  });

  it("der Zubringer zum Jet folgt der Wahl in der Garage", () => {
    const jet = own("maybach", "fahrer", "jetkarte");
    expect(besterWeg(jet)).toMatchObject({ mittel: "jet", zubringer: "chauffeur" });
    expect(besterWeg(jet, { car: vehicleOf("maybach")!, driven: false })).toMatchObject({ zubringer: "car" });
    expect(besterWeg(own("super", "jetkarte"))).toMatchObject({ zubringer: "car" });
  });

  it("die Garage kennt zu jedem offenen Auftrag die Wege und sagt, was nicht geht", () => {
    const s = { ...newGame(5), garage: ["super", "jetkarte"], cash: 1_000 };
    const alle = fahrten(s);
    expect(alle.length).toBe(s.gigs.filter((g) => g.status === "offered" && g.month === s.month).length);
    for (const f of alle) {
      expect(f.wege.some((w) => w.id === "super")).toBe(true);
      if (f.fern) expect(f.wege.find((w) => w.mode === "jet")?.sperre).toMatch(/Konto/);
    }
  });

  it("beim Fahrer liegen die Unterlagen daneben, beim Selbstfahren nicht", () => {
    expect(etappen("chauffeur", wien).some((e) => e.unterlagen)).toBe(true);
    expect(etappen("car", wien).some((e) => e.unterlagen)).toBe(false);
  });

  it("wählt Jet vor Fahrer vor Wagen, sonst Zug", () => {
    expect(besterWeg([]).mittel).toBe("train");
    expect(besterWeg(own("kompakt", "super"))).toEqual({ mittel: "car", name: "Lamborghini Aventador SVJ", wagen: "super" });
    expect(besterWeg(own("super", "fahrer")).mittel).toBe("chauffeur");
    expect(besterWeg(own("fahrer", "jetkarte", "jet"))).toEqual({ mittel: "jet", jet: "jet", name: "Bombardier Challenger 650", zubringer: "chauffeur" });
    expect(besterWeg(own("jet", "g700", "jetkarte"))).toMatchObject({ jet: "g700", name: "Gulfstream G700" });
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
