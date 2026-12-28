import { describe, expect, it } from "vitest";
import { ctxOf, applyAction } from "@/lib/game/engine";
import { LECK, abfindungVon, fenster, gruendeVon, imProtokoll, maulwurfMonat, maulwurfRead, maulwurfView, moeglicheZuege, personVon, urteile, type Auftritt, type LeckStand, type MaulwurfAction, type Presse, type Urteil } from "@/lib/game/maulwurf";
import { LECKS, WESEN, ZUG, type Zug } from "@/lib/game/maulwurf-texte";
import { mitbieter } from "@/lib/game/rivals";
import { OP_PROFILES, trustOf, type Stil } from "@/lib/game/team";
import type { GameState, Startup } from "@/lib/game/types";
import { mailTask } from "@/lib/game/post-view";
import { parseAction } from "@/lib/game/validate";
import { mitFirma } from "./helpers/hyper-spiel";

const ID = "pendelwerk";
const firma = (s: GameState): Startup => s.startups.find((x) => x.id === ID)!;
function spiel(): GameState {
  const s = mitFirma({ revenue: 3e6, cash: 10e6, growth: 0.02 }, { stage: 3, paper: 80e6 });
  const f = firma(s);
  const rest = f.capTable.reduce((n, h) => n + h.pct, 0);
  f.stake = 60;
  f.capTable = f.capTable.map((h) => ({ ...h, pct: (h.pct * 40) / rest }));
  s.cash = 5e6;
  s.reputation = 70;
  s.team = OP_PROFILES.slice(0, 4).map((p, i) => ({ id: p.id, role: "operating" as const, name: p.name, salary: 12_000, hired: 1, profile: p.id, trust: 40 + i * 5 }));
  return s;
}
/** Ein Spiel, in dem gerade dieser Fall offen ist. */
function mitFall(id = "marge", mehr: Partial<LeckStand> = {}): GameState {
  const s = spiel();
  const leute = [s.team[0]!.id, s.team[1]!.id, "firma0", "firma1"];
  s.maulwurf = { ...maulwurfRead(s), naechste: 999, offen: { id, firma: ID, rivale: "aurum", seit: s.month, bis: s.month, leute, taeter: s.team[0]!.id, phase: "spur", raus: [], versuche: 0, ...mehr } };
  return s;
}
type Zugwahl = MaulwurfAction extends infer A ? (A extends unknown ? Omit<A, "type"> : never) : never;
const tu = (s: GameState, a: Zugwahl): GameState => {
  const action = { type: "maulwurf", ...a } as MaulwurfAction;
  expect(parseAction(action)).toEqual(action);
  return applyAction(s, action).state;
};
const offen = (s: GameState) => s.maulwurf!.offen!;
/** Sucht eine Reihenfolge, die zum Geständnis führt. */
function weg(stil: Stil, auftritt: Auftritt, zuege: Zug[]): Zug[] | null {
  const [von, bis] = fenster({ stil }, false);
  const suche = (druck: number, rest: Zug[], bisher: Zug[]): Zug[] | null => {
    if (bisher.some((z) => ZUG[z].beweis) && druck >= von && druck <= bis) return bisher;
    if (bisher.length >= LECK.zuege) return null;
    for (const z of rest) {
      const r = suche(Math.min(100, Math.max(0, druck + ZUG[z].druck[stil])), rest.filter((x) => x !== z), [...bisher, z]);
      if (r) return r;
    }
    return null;
  };
  return suche(LECK.druck[auftritt], zuege, []);
}
/** Spielt bis zum Geständnis. */
function gestaendnis(id = "marge", auftritt: Auftritt = "allein"): GameState {
  let s = mitFall(id);
  s = tu(s, { move: "protokoll", payer: "p" });
  s = tu(s, { move: "gruende" });
  const o = offen(s);
  s = tu(s, { move: "hin", wer: o.taeter, auftritt });
  const p = personVon(s, offen(s), o.taeter);
  const z = weg(p.stil, auftritt, moeglicheZuege(s, offen(s)))!;
  expect(z).not.toBeNull();
  for (const zug of z) s = tu(s, { move: "zug", zug });
  return tu(s, { move: "fragen" });
}
const monate = (s: GameState, n: number): string[] => {
  const notes: string[] = [];
  s.month += n;
  maulwurfMonat(ctxOf(s), notes);
  return notes;
};

describe("Der Maulwurf: die Spur", () => {
  it("führt mit Protokoll und Gründen immer genau zu einer Person", () => {
    for (const l of LECKS)
      for (let seit = 1; seit < 40; seit++)
        for (const taeter of ["firma0", "firma1", "voss"]) {
          const s = mitFall(l.id, { seit, taeter, leute: ["voss", "x", "firma0", "firma1"] });
          const o = offen(s);
          const protokoll = imProtokoll(s, o);
          const gruende = Object.keys(gruendeVon(s, o));
          expect(protokoll).toHaveLength(2);
          expect(gruende.length).toBeGreaterThan(1);
          expect(protokoll.filter((x) => gruende.includes(x))).toEqual([taeter]);
        }
  });

  it("überführt mit der Falle, kostet dafür einen Monat, und bei einem Fehler hilft sie nicht", () => {
    let s = mitFall();
    s = tu(s, { move: "falle" });
    expect(maulwurfView(s, 10)!.falle).toBe("steht");
    monate(s, 1);
    const v = maulwurfView(s, 10)!;
    expect(v.falle).toBe("zu");
    expect(v.leute.find((x) => x.spuren.some((y) => y.ja && y.text.includes("Zeitung")))!.id).toBe(offen(s).taeter);
    expect(s.mails.some((m) => m.subject.includes("Falle"))).toBe(true);
    expect(() => tu(mitFall("mail"), { move: "falle" })).toThrow("hilft nicht");
  });

  it("nimmt das Geld für die IT von dem Konto, das du wählst", () => {
    const s = mitFall();
    expect(tu(s, { move: "protokoll", payer: "p" }).cash).toBe(s.cash - LECK.protokoll);
    expect(() => tu(s, { move: "protokoll", payer: "gibtsnicht" })).toThrow("Konto");
  });
});

describe("Der Maulwurf: das Gespräch", () => {
  it("lässt sich bei jedem Wesen und jedem Auftritt gewinnen, wenn du Beweise hast", () => {
    for (const stil of Object.keys(WESEN) as Stil[])
      for (const auftritt of ["allein", "chef", 3, 5] as Auftritt[]) {
        const z = weg(stil, auftritt, ["ruhig", "schweigen", "klartext", "chef", "grund", "protokoll"]);
        expect(z, `${stil} ${auftritt}`).not.toBeNull();
      }
  });

  it("bringt ohne Beweis kein Geständnis und mit zu viel Druck den Anwalt", () => {
    let s = mitFall();
    s = tu(s, { move: "hin", wer: offen(s).taeter, auftritt: "allein" });
    s = tu(s, { move: "zug", zug: "schweigen" });
    offen(s).druck = 50;
    expect(offen(tu(s, { move: "fragen" })).antwort).toBe("leugnet");
    offen(s).druck = 100;
    expect(offen(tu(s, { move: "fragen" })).antwort).toBe("anwalt");
    expect(offen(gestaendnis()).antwort).toBe("gestanden");
  });

  it("kostet Vertrauen, wenn du die falsche Person verdächtigst, und du kannst dich vorher entschuldigen", () => {
    let s = mitFall();
    const falsch = s.team[1]!.id;
    const vorher = trustOf(s.team[1]!);
    s = tu(s, { move: "hin", wer: falsch, auftritt: "allein" });
    s = tu(s, { move: "zug", zug: "ruhig" });
    expect(maulwurfView(s, 10)!.gespraech!.haltung).toMatch(/Enttäuschung|wirklich|Kopfschütteln/);
    const sorry = tu(s, { move: "sorry" });
    expect(trustOf(sorry.team.find((m) => m.id === falsch)!)).toBe(vorher + LECK.verdacht.sorry);
    expect(offen(sorry).raus).toEqual([falsch]);
    const hart = tu(s, { move: "fragen" });
    // Wer dir vorher schon kaum vertraut hat, geht.
    expect(hart.team.some((m) => m.id === falsch)).toBe(false);
    expect(hart.mails.some((m) => m.subject === "Ich gehe")).toBe(true);
    // Zwei Versuche, dann wartet die Presse.
    let z = tu(hart, { move: "hin", wer: "firma0", auftritt: "allein" });
    z = tu(z, { move: "zug", zug: "ruhig" });
    z = tu(z, { move: "sorry" });
    expect(offen(z).phase).toBe("presse");
  });

  it("nennt den Auftraggeber nur, wenn du allein kommst", () => {
    const umdrehen = (s: GameState) => urteile(s, offen(s), firma(s)).find((x) => x.id === "umdrehen")!;
    expect(umdrehen(gestaendnis("marge", "allein")).sperre).toBeNull();
    expect(umdrehen(gestaendnis("marge", 3)).sperre).toContain("allein");
  });
});

describe("Der Maulwurf: was daraus wird", () => {
  const ende = (s: GameState, urteil: Urteil, presse: Presse) => tu(tu(s, { move: "urteil", urteil, payer: "p" }), { move: "presse", presse });

  it("lässt die Person selbst reden und bringt nach einem Jahr etwas Gutes zurück", () => {
    const s = gestaendnis();
    s.reputation = 40;
    const danach = ende(s, "bleibt", "person");
    expect(danach.reputation).toBeGreaterThan(40);
    expect(danach.team).toHaveLength(4);
    const umsatz = firma(danach).metrics.revenue;
    expect(monate(danach, 12).join()).toContain("3 % mehr Umsatz");
    expect(firma(danach).metrics.revenue).toBeGreaterThan(umsatz);
  });

  it("rächt sich nach einem fristlosen Rauswurf, nicht aber mit Schweigevertrag", () => {
    const raus = ende(gestaendnis(), "raus", "verantwortung");
    expect(raus.team).toHaveLength(3);
    const ruf = raus.reputation;
    monate(raus, 3);
    expect(raus.reputation).toBeLessThan(ruf);
    const s = gestaendnis();
    const still = ende(s, "abfindung", "behaupten");
    expect(still.cash).toBe(s.cash - abfindungVon(personVon(s, offen(s), offen(s).taeter)));
    expect(still.maulwurf!.nach).toHaveLength(0);
  });

  it("holt eine Lüge vor den Mikrofonen später ein", () => {
    const s = ende(gestaendnis(), "bleibt", "schweigen");
    expect(s.maulwurf!.nach.some((n) => n.art === "luege")).toBe(false);
    let t = tu(mitFall("marge", { phase: "presse", versuche: 2 }), { move: "presse", presse: "behaupten" });
    t = structuredClone(t);
    const ruf = t.reputation;
    expect(monate(t, 4).join()).toContain("5 Ruf weniger");
    expect(t.reputation).toBe(ruf - 5);
  });

  it("dreht den Maulwurf um: Der Rivale kann im nächsten Bietgefecht nicht nachlegen", () => {
    const s = ende(gestaendnis(), "umdrehen", "behaupten");
    expect(s.maulwurf!.doppel).toMatchObject({ rivale: "aurum" });
    s.rivals = { since: 1, duels: {} };
    let gesehen = false;
    for (let i = 0; i < 400 && !gesehen; i++) {
      const t = structuredClone(s);
      t.seed = i;
      const ziel = t.startups.find((x) => x.status !== "active")!;
      Object.assign(ziel, { status: "offered", offer: { ...(ziel.offer ?? {}), ev: 10e6, ticket: 10e6, source: "market" } });
      delete ziel.offer!.duel;
      delete ziel.offer!.gesehen;
      mitbieter(ctxOf(t), ziel.id);
      const d = ziel.offer!.duel ?? t.startups.find((x) => x.id === ziel.id)!.offer!.duel;
      if (d?.rivalId !== "aurum") continue;
      gesehen = true;
      expect(d.max).toBe(d.rival);
      expect(d.log.join()).toContain("kein Geld zum Nachlegen");
      expect(t.maulwurf!.doppel).toBeUndefined();
    }
    expect(gesehen).toBe(true);
  });

  it("behebt, was ein Hinweisgeber meldet, oder zahlt später fast das Doppelte", () => {
    const s = gestaendnis("pruefung");
    const preis = urteile(s, offen(s), firma(s)).find((x) => x.id === "beheben")!.betrag;
    const gut = ende(s, "beheben", "person");
    expect(firma(gut).metrics.cash).toBe(firma(s).metrics.cash - preis);
    const still = ende(s, "abfindung", "schweigen");
    const kasse = firma(still).metrics.cash;
    monate(still, 8);
    expect(kasse - firma(still).metrics.cash).toBeGreaterThan(preis * 1.5);
  });

  it("hinterlässt beim Drohen eine Spur in der Grauzone", () => {
    const s = ende(gestaendnis(), "drohen", "schweigen");
    expect(s.gray!.traces).toEqual([expect.objectContaining({ kind: "druck", witness: true })]);
  });

  it("geht ohne dich schlecht aus", () => {
    const s = mitFall();
    const ruf = s.reputation;
    expect(monate(s, 1).join()).toContain("3 Ruf weniger");
    expect(s.reputation).toBe(ruf - 3);
    expect(s.maulwurf!.offen).toBeUndefined();
  });
});

describe("Der Maulwurf: wie oft", () => {
  it("kommt etwa alle zwölf bis achtzehn Monate, nie zweimal dieselbe Art, und wiederholt sich erst nach neun Fällen", () => {
    const s = spiel();
    const gesehen: string[] = [];
    const wann: number[] = [];
    for (let m = s.month; m < 170; m++) {
      s.month = m;
      maulwurfMonat(ctxOf(s), []);
      const o = s.maulwurf!.offen;
      if (!o) continue;
      gesehen.push(o.id);
      wann.push(m);
      expect(o.leute).toContain(o.taeter);
      expect(maulwurfView(s, 10)!.leute.length).toBeGreaterThanOrEqual(3);
      s.maulwurf!.offen = undefined;
    }
    expect(gesehen.length).toBeGreaterThanOrEqual(9);
    expect(new Set(gesehen.slice(0, 9)).size).toBe(9);
    for (let i = 1; i < wann.length; i++) {
      expect(wann[i]! - wann[i - 1]!).toBeGreaterThanOrEqual(12);
      expect(wann[i]! - wann[i - 1]!).toBeLessThanOrEqual(18);
    }
  });

  it("verdächtigt niemanden, der dir wirklich vertraut, als Verräter", () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = spiel();
      s.seed = seed;
      for (const m of s.team) m.trust = 90;
      s.month = 40;
      s.maulwurf = { ...maulwurfRead(s), naechste: 0 };
      maulwurfMonat(ctxOf(s), []);
      const o = offen(s);
      if (LECKS.find((l) => l.id === o.id)!.art === "maulwurf") expect(o.taeter).toMatch(/^firma/);
    }
  });

  it("lässt dir im echten Spiel den ganzen Monat Zeit und meldet sich in der Post", () => {
    let s = spiel();
    s.maulwurf = { ...maulwurfRead(s), naechste: 0 };
    s = applyAction(s, { type: "closeMonth" }).state;
    const o = offen(s);
    expect(o.bis).toBe(s.month);
    const mail = s.mails.find((m) => m.action === "maulwurf")!;
    expect(mailTask(s, mail)).toEqual({ until: s.month });
    s = applyAction(s, { type: "closeMonth" }).state;
    expect(s.maulwurf!.offen).toBeUndefined();
  });

  it("setzt jeden Platzhalter ein", () => {
    for (const l of LECKS) {
      const v = maulwurfView(mitFall(l.id), 10)!;
      expect(JSON.stringify(v)).not.toMatch(/\{(firma|rivale|team)\}/);
    }
  });
});
