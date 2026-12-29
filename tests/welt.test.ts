import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newGame, planAgenda } from "@/lib/game/engine";
import { ESTATE_KINDS, estateImage } from "@/lib/game/estate";
import { CITIES, GIG_CITY, HELI_DA, VEHICLES, vehicleOf } from "@/lib/game/travel";
import { unterwegsMs, besterWeg, etappen, kostenText, type Mittel } from "@/lib/reise";
import { einAus, fahrten, termine } from "@/lib/schreibtisch";
import { STAEDTE } from "@/lib/stadt-orte";
import { AUSSTIEG, ausstiegZu, BESETZT, flugzeit, JETFENSTER, landeanflug, mitBegleitung, modelliert, vorOrt, WELT, type WeltBild } from "@/lib/welt";
import { ABEND, ABEND_ORT, ANFAHRT, BEREIT, EINFAHRT, einfahrtBilder, ROLLT, vorDerTuer, vorfahrtBilder } from "@/lib/vorfeld";
import { deinWagen, vorfahrtFuer, wagenVorOrt } from "@/lib/vorfeld-view";

const own = (...ids: string[]) => ids.map((id) => vehicleOf(id)!);

const MITTEL: Mittel[] = ["train", "car", "chauffeur", "flight", "jet", ...(HELI_DA ? (["heli"] as const) : [])];

describe("Welt: Bilder", () => {
  it("wer mitfliegt, sitzt in der Kabine, und niemand liegt ungenutzt bereit", () => {
    const eingetragen = Object.entries(BESETZT).flatMap(([art, wer]) => wer.map((w) => `${art}-${w}.webp`));
    expect(readdirSync("public/welt/sitz").sort()).toEqual(eingetragen.sort());
    const wer = BESETZT.jet[0]!;
    const kabine = Object.values<WeltBild>(WELT).find((b) => b.img === "/welt/kabine-jet.webp")!;
    expect(mitBegleitung(kabine, wer, "Marlene").sitz?.img).toBe(`/welt/sitz/jet-${wer}.webp`);
    expect(mitBegleitung(kabine).sitz).toBeUndefined();
    expect(mitBegleitung(WELT["g700-tisch"]).img).toBe(WELT["g700-tisch"].img);
  });

  it("trägt nur Dateien ein, die es gibt", () => {
    for (const [name, bild] of Object.entries<WeltBild>(WELT)) {
      if (!HELI_DA && name.startsWith("heli")) continue;
      if (!bild.img) {
        expect(existsSync(`public/welt/${name}.webp`), `${name} liegt bereit, ist aber nicht eingetragen`).toBe(false);
        continue;
      }
      expect(existsSync(`public${bild.img}`), bild.img).toBe(true);
      if (bild.draussen) expect(existsSync(`public${bild.draussen.img}`), bild.draussen.img).toBe(true);
      if (bild.vorplatz) expect(existsSync(`public${bild.vorplatz}`), bild.vorplatz).toBe(true);
      if (bild.clip) expect(existsSync(`public${bild.clip}`), bild.clip).toBe(true);
    }
  });

  it("jedes Fahrzeug und jede Objektart hat ihr Bild", () => {
    for (const bild of [...VEHICLES.map((v) => v.image), ...ESTATE_KINDS.map(estateImage)]) expect(existsSync(`public/boardroom/${bild}.webp`), bild).toBe(true);
  });

  it("Zahlentag und Presse zeigen nie ein altes Bild", () => {
    const szenen = ["laptop-abend", "buehne-saal", "buehne-pult", "pruefer", "presse-pulk", "presse-teppich", "presse-gang", "presse-ziel", "presse-oper", "presse-foyer"] as const;
    for (const name of szenen) expect(WELT[name].img === "" || modelliert(WELT[name]), name).toBe(true);
  });

  it("jede Etappe zu jedem Auftrag ist modelliert, auch der Raum beim Kunden", () => {
    for (const art of [...Object.keys(GIG_CITY), "unbekannt"]) {
      const { ankunft, raum } = vorOrt(art);
      expect(modelliert(raum), art).toBe(true);
      for (const mittel of MITTEL)
        for (const e of etappen(mittel, { name: "Wien", bild: ankunft })) expect(modelliert(e.bild) && existsSync(`public${e.bild.img}`), e.bild.img).toBe(true);
    }
  });
});

describe("Welt: Reise", () => {
  const wien = { name: "Wien", bild: WELT["vor-konzern"] };

  it("keine Reise ist eine Bildergalerie: höchstens zwei Szenen bis zum Ziel", () => {
    const ziel = { name: "Wien" };
    for (const mittel of ["train", "car", "chauffeur", "flight", "heli", "jet"] satisfies Mittel[]) for (const fern of [false, true]) expect(etappen(mittel, ziel, "g700", fern).length, mittel).toBeLessThanOrEqual(2);
    expect(etappen("jet", ziel).map((e) => e.bild)).toEqual([WELT.abheben, WELT["kabine-jet"]]);
    expect(etappen("jet", ziel, "g700", true).map((e) => e.bild)).toEqual([WELT["g700-abheben"], WELT["g700-tisch"]]);
    expect(etappen("chauffeur", wien).at(-1)!.bild).toBe(wien.bild);
  });

  it("in jeder modellierten Stadt siehst du beim Landen die Stadt, sonst nirgends", () => {
    for (const c of Object.values(CITIES).filter((x) => x.fern)) {
      const landung = landeanflug(c.name)!;
      expect(modelliert(landung), c.name).toBe(true);
      for (const mittel of ["jet", "flight"] as const) expect(etappen(mittel, { ...wien, landung }, "g700", true).map((e) => e.bild).slice(-2)).toEqual([mittel === "jet" ? { ...landung, rahmen: JETFENSTER } : landung, wien.bild]);
      expect(etappen("train", { ...wien, landung }).some((e) => e.bild === landung)).toBe(false);
    }
    for (const s of STAEDTE) {
      const landung = landeanflug(s.name)!;
      expect(modelliert(landung), s.name).toBe(true);
      for (const mittel of ["jet", "heli"] as const) expect(etappen(mittel, { ...wien, landung }, "jet").map((e) => e.bild).slice(-2)).toEqual([mittel === "jet" ? { ...landung, rahmen: JETFENSTER } : landung, wien.bild]);
    }
    expect(landeanflug("Lyon")).toBeUndefined();
  });

  it("nach der Landung schaust du aus der Jettür, wenn der Wagen dort gerechnet ist", () => {
    for (const w of AUSSTIEG) {
      const ausstieg = ausstiegZu(w)!;
      expect(modelliert(ausstieg) && existsSync(`public${ausstieg.img}`) && existsSync(`public${ausstieg.clip}`), w).toBe(true);
      expect(etappen("jet", { ...wien, ausstieg }).map((e) => e.bild).slice(-2)).toEqual([ausstieg, wien.bild]);
      expect(etappen("heli", { ...wien, ausstieg }).some((e) => e.bild === ausstieg)).toBe(false);
    }
    expect(ausstiegZu("kolonne3")).toBeUndefined();
    expect(ausstiegZu()).toBeUndefined();
    expect(existsSync(`public${JETFENSTER}`)).toBe(true);
  });

  it("je weiter, desto länger bist du unterwegs", () => {
    const ms = [15, 575, 1745, 5_000, 9_400].map(unterwegsMs);
    expect([...ms].sort((a, b) => a - b)).toEqual(ms);
    expect(ms[0]).toBeLessThan(4_500);
    expect(ms.at(-1)).toBe(20_000);
    expect(etappen("jet", wien, "g700", true, 9_400).find((e) => e.unterlagen)!.ms).toBe(20_000);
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

  it("mit Fahrer hast du die Hände frei, beim Selbstfahren nicht", () => {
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
    expect(kostenText("jet", "Jet-Karte", 3500)).toMatch(/^Jet-Karte · −3\.500\s€$/);
    expect(kostenText("chauffeur", "Fahrer mit Limousine")).toBe("Fahrer im Monatslohn");
    expect(kostenText("train", "Zug")).toBe("Zug · ohne Zusatzkosten");
  });
});

describe("Welt: Vorfeld", () => {
  const mit = (garage: string[], ride?: { id: string; driven: boolean }) => ({ ...newGame(5), garage, ride });

  it("vor der Maschine steht der Wagen, in dem du wirklich sitzt", () => {
    const jet = { id: "g700", mode: "jet" } as const;
    expect(vorfahrtFuer(mit(["super", "g700"]), jet)).toEqual({ maschine: "g700", wagen: "super", tuer: "vorn" });
    expect(vorfahrtFuer(mit(["super", "ghost", "fahrer", "g700"], { id: "ghost", driven: true }), jet)).toEqual({ maschine: "g700", wagen: "ghost", tuer: "hinten" });
    expect(vorfahrtFuer(mit(["super", "ghost", "fahrer", "g700"], { id: "ghost", driven: false }), jet)).toMatchObject({ wagen: "ghost", tuer: "vorn" });
    expect(vorfahrtFuer(mit(["jetkarte"]), { id: "jetkarte", mode: "jet" })).toEqual({ maschine: "jet", wagen: "maybach", tuer: "hinten" });
    expect(vorfahrtFuer(mit(["m4", "heli"]), { id: "heli", mode: "heli" })).toEqual({ maschine: "heli", wagen: "m4", tuer: "vorn" });
    expect(vorfahrtFuer(mit(["m4"]), { id: "m4", mode: "car" })).toBeUndefined();
  });

  it("alle Bilder und Filme liegen bereit", () => {
    for (const maschine of BEREIT)
      for (const wagen of [...VEHICLES.filter((v) => v.kind === "car").map((v) => v.id)])
        for (const tuer of ["vorn", "hinten"] as const) {
          const b = vorfahrtBilder({ maschine, wagen, tuer });
          for (const f of [b.platz.img, b.blick.img, ...[b.tuerFilm, b.rollt].flatMap((x) => (x ? [x] : []))]) expect(existsSync(`public${f}`), f).toBe(true);
        }
    for (const id of ROLLT) expect(vehicleOf(id)?.kind, id).toBe("car");
  });

  it("Wagen und Kulisse haben immer dasselbe Licht", () => {
    for (const ort of ABEND_ORT) expect(existsSync(`public/welt/${ort}-abend.webp`), ort).toBe(true);
    for (const ort of ANFAHRT) {
      expect(ABEND_ORT, ort).toContain(ort);
      for (const art of ["webp", "mp4"]) expect(existsSync(`public/welt/anfahrt-${ort}.${art}`), ort).toBe(true);
    }
    for (const maschine of BEREIT)
      for (const wagen of ROLLT) {
        const b = vorfahrtBilder({ maschine, wagen, tuer: "hinten" });
        expect(new Set([b.platz.img, b.blick.img, b.rollt, b.tuerFilm].map((f) => f?.includes("-abend"))).size, `${wagen} vor ${maschine}`).toBe(1);
      }
    for (const haus of EINFAHRT)
      for (const wagen of ROLLT) {
        const b = einfahrtBilder(haus, haus, wagen)!;
        expect(b.platz.img.includes("-abend"), `${wagen} vor ${haus}`).toBe(b.rollt?.includes("-abend"));
      }
  });

  it("jeder Wagen, den man kaufen kann, rollt vor: am Jet, zuhause und beim Kunden", () => {
    // Die drei Hypercars steigen an der Tür ein, bis ihre Vorfahrt gerechnet ist.
    const ohneFilm = ["laferrari", "one1", "p918"];
    expect([...new Set([...ROLLT, ...ABEND, ...ohneFilm])].sort()).toEqual(VEHICLES.filter((v) => v.kind === "car").map((v) => v.id).sort());
    for (const haus of EINFAHRT) expect(existsSync(`public${einfahrtBilder(haus, haus)!.platz.img}`), haus).toBe(true);
    expect(vorDerTuer(WELT["vor-klein"], "golf-fehlt")).toBeNull();
    expect(vorDerTuer(WELT["presse-foyer"], "m4")).toBeNull();
    expect(vorDerTuer(WELT["vor-klein"], "m4")).toMatchObject({ rollt: "/welt/rollt-m4.mp4" });
  });

  it("beim Kunden steht der Wagen, mit dem du gekommen bist, mit Zug und Jet keiner", () => {
    expect(wagenVorOrt(mit(["m4"]), { id: "m4", mode: "car" })).toBe("m4");
    expect(wagenVorOrt(mit(["super", "ghost", "fahrer"], { id: "ghost", driven: true }), { id: "fahrer", mode: "chauffeur" })).toBe("ghost");
    expect(wagenVorOrt(mit(["fahrer"]), { id: "fahrer", mode: "chauffeur" })).toBeTruthy();
    expect(wagenVorOrt(mit(["m4"]), { id: "zug", mode: "train" })).toBeUndefined();
    expect(deinWagen(mit(["m4"]))).toEqual({ wagen: "m4", tuer: "vorn" });
    expect(deinWagen(mit([]))).toBeUndefined();
    expect(wagenVorOrt(mit(["m4", "jetkarte"]), { id: "jetkarte", mode: "jet" })).toBeUndefined();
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

  it("nennt die Flugzeit passend zur Strecke", () => {
    expect(flugzeit()).toBe("");
    expect(flugzeit(400)).toBe("55 min");
    expect(flugzeit(9_350)).toBe("12 h 55");
    expect(WELT["kabine-jet"].strecke.split(" ")).toHaveLength(4);
  });
});
