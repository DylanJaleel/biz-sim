import { describe, expect, it } from "vitest";
import { applyAction, daysLeft, newGame, unterwegs } from "@/lib/game/engine";
import { besuche, fallFuer } from "@/lib/game/faelle";
import { FAELLE } from "@/lib/game/faelle-texte";
import { bilanz, gibtZuSehen, offen, spiele, zuZweit, type Fall, type Stand } from "@/lib/game/fall-regeln";
import { travelOptions } from "@/lib/game/travel";
import { FERN_STAEDTE, GIG_KINDS } from "@/lib/game/gigs";
import { parseAction } from "@/lib/game/validate";
import type { GameState } from "@/lib/game/types";

/** Jeder mögliche Zug an dieser Stelle. */
function zuege(s: Stand): number[] {
  const k = s.knoten!;
  if (k.art === "wahl") return k.wege.flatMap((w, i) => (offen(w, s.merkt) ? [i] : []));
  if (k.art === "umsehen") return k.blicke.flatMap((_, i) => (s.gesehen.includes(i) ? [] : [i]));
  if (k.art === "zahl") return k.stufen.map((x) => Math.min(x.bis, k.bis));
  return [-1, ...k.zeilen.map((_, i) => i)];
}

function alleEnden(fall: Fall, vorab: boolean): { zuege: number[]; stand: Stand }[] {
  const enden: { zuege: number[]; stand: Stand }[] = [];
  const geh = (z: number[]) => {
    const stand = spiele(fall, z, vorab);
    if (!stand.knoten) return void enden.push({ zuege: z, stand });
    const offene = zuege(stand);
    expect(offene.length, `${fall.id} hängt nach ${z.join(",")}`).toBeGreaterThan(0);
    for (const x of offene) geh([...z, x]);
  };
  geh([]);
  return enden;
}

const wert = (s: Stand) => {
  const b = bilanz(s.wirkungen);
  return b.honorar * 10 + b.ruf + b.waerme / 10 + s.wirkungen.reduce((a, w) => a + (w.spaeter ? (w.spaeter.ruf ?? 0) + (w.spaeter.geld ?? 0) * 3 + (w.spaeter.auftrag ? 2 : 0) + (w.spaeter.firma ? ((w.spaeter.firma.revenuePct ?? 0) < 0 ? -2 : 2) : 0) : 0), 0);
};

describe("Fälle vor Ort", () => {
  it("gibt es für jede Auftragsart mindestens zweimal und für jedes Fernziel", () => {
    for (const kind of GIG_KINDS) expect(FAELLE.filter((f) => f.kind === kind && !f.stadt).length, kind).toBeGreaterThanOrEqual(2);
    for (const stadt of FERN_STAEDTE) expect(FAELLE.some((f) => f.stadt === stadt), stadt).toBe(true);
    expect(new Set(FAELLE.map((f) => f.id)).size).toBe(FAELLE.length);
  });

  it.each(FAELLE.map((f) => [f.id, f] as const))("%s: jeder Weg führt zu einem Ende, und die Wahl zählt", (_id, fall) => {
    for (const k of Object.values(fall.knoten)) {
      const ziele = k.art === "wahl" ? k.wege.map((w) => w.dann) : k.art === "umsehen" ? [k.dann] : k.art === "zahl" ? k.stufen.map((x) => x.dann) : [k.richtig.dann, k.daneben.dann];
      for (const z of ziele) if (z) expect(fall.knoten[z], z).toBeDefined();
      if (k.art === "zahl") {
        expect(k.stufen.at(-1)!.bis).toBe(k.bis);
        expect(k.start).toBeGreaterThanOrEqual(k.von);
      }
      if (k.art === "pruefen") expect(k.zeilen[k.falsch]).toBeTruthy();
    }
    for (const vorab of [false, true]) {
      const werte = alleEnden(fall, vorab).map((e) => wert(e.stand));
      expect(Math.max(...werte) - Math.min(...werte)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...werte)).toBeGreaterThan(0);
    }
  });

  it("alles, was man wissen kann, öffnet auch einen Weg", () => {
    for (const f of FAELLE) {
      const noetig = new Set(Object.values(f.knoten).flatMap((k) => (k.art === "wahl" ? k.wege.map((w) => w.nur) : [])).filter(Boolean));
      const quellen = new Set(["vorab", ...Object.values(f.knoten).flatMap((k) => (k.art === "wahl" ? k.wege.map((w) => w.merkt) : k.art === "umsehen" ? k.blicke.map((b) => b.merkt) : k.art === "zahl" ? k.stufen.map((x) => x.merkt) : [k.richtig.merkt, k.daneben.merkt]))]);
      for (const n of noetig) expect(quellen.has(n), `${f.id}: ${n}`).toBe(true);
    }
  });
});

describe("Ein Termin im Spiel", () => {
  const start = (): GameState => {
    const s = newGame(7);
    s.gigs[0] = { ...s.gigs[0]!, kind: "bank", client: "Stadtsparkasse", contactId: undefined, city: "koeln", days: 2, fee: 4_000, status: "offered" };
    return s;
  };

  it("rechnet Honorar und Ruf aus dem Gespräch ab und schickt Monate später die Folge", () => {
    const s = start();
    const gig = s.gigs[0]!;
    const fall = fallFuer(s, gig)!;
    const ende = alleEnden(fall, true).filter((e) => e.stand.wirkungen.some((w) => w.spaeter)).sort((a, b) => wert(b.stand) - wert(a.stand))[0]!;
    const action = parseAction({ type: "gig", gigId: gig.id, travel: "bahn2", zuege: ende.zuege });
    expect(action).not.toBeNull();
    let { state } = applyAction(s, action!);
    const fertig = state.gigs.find((g) => g.id === gig.id)!;
    expect(fertig.status).toBe("booked");
    expect(fertig.trip!.fall).toBe(fall.id);
    expect(fertig.fee).toBeGreaterThan(4_000);
    const folge = state.faelle!.nach[0]!;
    while (state.month < folge.month) state = applyAction(state, { type: "closeMonth" }).state;
    expect(state.mails.some((m) => m.subject === folge.betreff)).toBe(true);
    expect(state.faelle!.nach).toHaveLength(0);
  });

  it("weist unfertige und unmögliche Gespräche zurück", () => {
    const s = start();
    const gigId = s.gigs[0]!.id;
    expect(() => applyAction(s, { type: "gig", gigId, travel: "bahn2", zuege: [] })).toThrow(/nicht zu Ende/);
    expect(() => applyAction(s, { type: "gig", gigId, travel: "bahn2", zuege: [99] })).toThrow();
    expect(parseAction({ type: "gig", gigId, zuege: ["x"] })).toBeNull();
    expect(daysLeft(s)).toBe(daysLeft(start()));
  });

  it("bringt beim nächsten Mal den anderen Fall", () => {
    const s = start();
    const eins = fallFuer(s, s.gigs[0]!)!;
    s.faelle = { log: [{ id: eins.id, month: 1 }], nach: [] };
    expect(fallFuer(s, { ...s.gigs[0]!, id: "neu" })!.id).not.toBe(eins.id);
  });
});

describe("Unterwegs", () => {
  it("meldet sich jemand mit echten Zahlen, und die Antwort wirkt sofort auf die Firma", () => {
    const gesehen = new Set<string>();
    let geprueft = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = newGame(seed);
      for (const c of s.contacts) Object.assign(c, { met: true, warmth: 50 });
      const vorlage = s.startups[0];
      if (vorlage) Object.assign(vorlage, { status: "active", stake: 0.3 });
      s.garage = ["fahrer"];
      const gig = s.gigs[0]!;
      const u = unterwegs(s, gig);
      if (!u) continue;
      gesehen.add(u.id);
      expect(JSON.stringify(u), u.id).not.toMatch(/\{(firma|kasse|monate|kunde|team|kontakt|person)\}|\{[^}"]*\|/);
      expect(unterwegs(s, gig)!.id).toBe(u.id);
      const enden = alleEnden(u, false);
      expect(enden.length).toBeGreaterThan(1);
      const mitWirkung = enden.find((e) => e.stand.wirkungen.some((w) => w.jetzt));
      if (!mitWirkung || !vorlage) continue;
      const fall = fallFuer(s, gig)!;
      const vorOrt = alleEnden(fall, false)[0]!;
      const nach = applyAction(s, parseAction({ type: "gig", gigId: gig.id, travel: "bahn2", zuege: vorOrt.zuege, unterwegs: mitWirkung.zuege })!).state;
      expect(nach.startups.some((x, i) => JSON.stringify(x.metrics) !== JSON.stringify(s.startups[i]!.metrics)), u.id).toBe(true);
      expect(nach.faelle!.log.map((l) => l.id)).toContain(u.id);
      geprueft++;
    }
    expect(gesehen.size).toBeGreaterThan(8);
    expect(geprueft).toBeGreaterThan(5);
  });

  it("lässt den Fahrer nur im Wagen mit ihm sprechen, nie in Zug oder Jet", () => {
    const mit = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      const s = newGame(seed);
      s.garage = ["fahrer", "jetkarte"];
      for (const gig of s.gigs) {
        for (const weg of ["bahn2", "jetkarte"]) expect(unterwegs(s, gig, weg)?.medium).not.toBe("persoenlich");
        mit.add(unterwegs(s, gig, "fahrer")?.medium ?? "");
      }
    }
    expect(mit).toContain("persoenlich");
  });
});

describe("Zu zweit im Jet", () => {
  const weg = { days: 0, impress: 0, prep: true };
  const gig = { fee: 1_000, days: 2 } as GameState["gigs"][number];

  it("bringt vor Ort einen Blick mehr oder 1 Ruf, wenn es gut läuft", () => {
    const sehen = FAELLE.filter(gibtZuSehen);
    expect(sehen.length).toBeGreaterThan(0);
    for (const fall of sehen) {
      expect(alleEnden(zuZweit(fall), true).length, fall.id).toBeGreaterThan(0);
      const zeit = (f: Fall) => Object.values(f.knoten).reduce((n, k) => n + (k.art === "umsehen" ? k.zeit : 0), 0);
      expect(zeit(zuZweit(fall)), fall.id).toBeGreaterThan(zeit(fall));
    }
    for (const fall of FAELLE.filter((f) => !gibtZuSehen(f)))
      for (const { zuege: z } of alleEnden(fall, true)) {
        const [allein, begleitet] = [besuche(fall, z, gig, weg), besuche(fall, z, gig, weg, Infinity, true)];
        expect(begleitet.reputation - allein.reputation, fall.id).toBe(allein.success ? 1 : 0);
      }
  });

  it("setzt mit und ohne Netzwerkkontakt überall einen Namen ein", () => {
    const s = newGame(1);
    for (const c of s.contacts) for (const kind of new Set(FAELLE.map((f) => f.kind))) expect(JSON.stringify(fallFuer(s, { ...s.gigs[0]!, kind, contactId: c.id })), kind).not.toContain("{person}");
    for (const kind of new Set(FAELLE.map((f) => f.kind))) expect(JSON.stringify(fallFuer(s, { ...s.gigs[0]!, kind, contactId: undefined })), kind).not.toMatch(/\{(?!firma)[a-z]+\}|\[[^\]"{]*\|[^\]"{]*\]/);
  });

  it("geht nur mit jemandem aus dem Team, aber mit jeder Anreise", () => {
    const s = newGame(1);
    s.garage = ["jetkarte"];
    s.cash = 200_000;
    s.team = [{ id: "t1", role: "operating", name: "Test", salary: 0, hired: 1 }];
    const fern = s.gigs.map((g) => ({ g, jet: travelOptions(s, g).find((o) => o.mode === "jet" && !o.locked) })).find((x) => x.jet)!;
    const fall = fallFuer(s, fern.g)!;
    const spiel = (travel: string, mit: string) => applyAction(s, parseAction({ type: "gig", gigId: fern.g.id, travel, zuege: alleEnden(gibtZuSehen(fall) ? zuZweit(fall) : fall, true)[0]!.zuege, mit })!);
    expect(() => spiel(fern.jet!.id, "fremd")).toThrow("nur jemand aus deinem Team");
    for (const weg of ["bahn2", fern.jet!.id]) expect(spiel(weg, "t1").state.gigs.find((g) => g.id === fern.g.id)!.trip?.mitName).toBe("Test");
  });
});
