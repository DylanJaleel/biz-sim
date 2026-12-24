import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "@/lib/game/engine";
import { mitkommen } from "@/lib/game/begleitung";
import { fallFuer } from "@/lib/game/faelle";
import { gibtZuSehen, spiele, zuZweit, type Fall, type Knoten } from "@/lib/game/fall-regeln";
import { OP_PROFILES, trustOf } from "@/lib/game/team";
import type { GameState, Gig } from "@/lib/game/types";

const team = OP_PROFILES.slice(0, 4).map((p) => ({ id: p.id, role: "operating" as const, name: p.name, salary: 1, hired: 1, profile: p.id }));
const gig = (kind: string, id = "g1"): Gig => ({ id, month: 1, kind, client: `Kunde ${id}`, title: "Probe", text: "", days: 1, fee: 5_000, status: "offered" });

function spielstand(...gigs: Gig[]): GameState {
  const s = newGame(5);
  s.cash = 500_000;
  s.team = structuredClone(team);
  s.gigs = gigs.map((g) => ({ ...g, month: s.month }));
  return s;
}

/** Spielt irgendeinen Weg bis zum Ende. */
function zuEnde(fall: Fall, vorab: boolean): number[] {
  const versuche = (z: number[]): number[] | null => {
    let k: Knoten | null;
    try {
      k = spiele(fall, z, vorab).knoten;
    } catch {
      return null;
    }
    if (!k) return z;
    const zuege = k.art === "wahl" ? k.wege.map((_, i) => i) : k.art === "umsehen" ? [-1] : k.art === "zahl" ? [k.start, k.von, k.bis] : [-1];
    for (const n of zuege) {
      const r = versuche([...z, n]);
      if (r) return r;
    }
    return null;
  };
  return versuche([])!;
}

describe("Begleitung zum Termin", () => {
  it("schlägt zuerst vor, wer sich auskennt, und jede Person hat ihr eigenes Gesicht", () => {
    const s = spielstand(gig("mentor"));
    const b = mitkommen(s, s.gigs[0]!);
    expect(b).toHaveLength(4);
    expect(b[0]!.passt).toBe(true);
    expect(b[0]!.warum).toContain("Startups");
    expect(new Set(b.map((x) => x.figur)).size).toBe(4);
  });

  it("holt die Pressechefin nur zu Auftritten", () => {
    const s = spielstand(gig("talk"), gig("mentor", "g2"));
    s.press = { ...(s.press ?? {}), chief: { name: "Cornelia Behr", salary: 1, hired: 1 } } as GameState["press"];
    expect(mitkommen(s, s.gigs[0]!)[0]!.name).toBe("Cornelia Behr");
    expect(mitkommen(s, s.gigs[1]!).some((x) => x.name === "Cornelia Behr")).toBe(false);
  });

  it("bringt dich vorbereitet ans Ziel, auch in der Bahn, und kostet die Person ihre Reisezeit im Monat", () => {
    const s = spielstand(gig("mentor"), gig("workshop", "g2"));
    const g = s.gigs[0]!;
    const wer = mitkommen(s, g)[0]!;
    const fall = fallFuer(s, g)!;
    const nach = applyAction(s, { type: "gig", gigId: g.id, mit: wer.id, zuege: zuEnde(zuZweit(fall), true) }).state;
    expect(nach.gigs[0]!.trip).toMatchObject({ mit: wer.id, mitName: wer.name });
    const m = nach.team.find((t) => t.id === wer.id)!;
    expect(trustOf(m)).not.toBe(trustOf(s.team.find((t) => t.id === wer.id)!));
    const zweite = mitkommen(nach, nach.gigs[1]!);
    expect(zweite.find((x) => x.id === wer.id)!.sperre).toContain(g.client);
    expect(zweite.at(-1)!.id).toBe(wer.id);
    const f2 = fallFuer(nach, nach.gigs[1]!)!;
    expect(() => applyAction(nach, { type: "gig", gigId: "g2", mit: wer.id, zuege: zuEnde(zuZweit(f2), true) })).toThrow(/schon mit dir/);
  });

  it("gibt zu zweit einen Blick mehr, die Assistenz nur die Unterlagen", () => {
    const s = spielstand(gig("mentor"));
    s.assistenz = { id: "sommer", gehalt: 1, seit: 1, vertrauen: 50, stufe: 0 };
    const a = mitkommen(s, s.gigs[0]!).find((x) => x.id === "assistenz")!;
    expect(a).toMatchObject({ passt: true, still: true });
    const fall = fallFuer(s, s.gigs[0]!)!;
    if (gibtZuSehen(fall)) {
      const zeit = (f: Fall) => Math.max(...Object.values(f.knoten).map((k) => (k.art === "umsehen" ? k.zeit : 0)));
      expect(zeit(zuZweit(fall))).toBeGreaterThanOrEqual(zeit(fall));
    }
    expect(() => applyAction(s, { type: "gig", gigId: "g1", mit: "niemand", zuege: zuEnde(fall, true) })).toThrow(/aus deinem Team/);
  });
});
