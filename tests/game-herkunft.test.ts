import { describe, expect, it } from "vitest";
import { ctxOf } from "@/lib/game/engine";
import { angeboteOrdnen, gefallenSchulden, HERKUNFT, herkunftView, WEGE, warumDu, wegVon } from "@/lib/game/herkunft";
import { mnaRandom, targetDeal } from "@/lib/game/lbo";
import { balOf, contactRead, personOf } from "@/lib/game/network";
import type { GameState } from "@/lib/game/types";
import { close, ownedGame } from "./helpers/owned";

const ziel = (state: GameState, i: number, mehr: Partial<Parameters<typeof targetDeal>[2]> = {}) =>
  targetDeal(ctxOf(state), mnaRandom(state, `t|${i}`), { ev: 6_000_000, source: "market", ...mehr });

describe("Angebote nach Herkunft", () => {
  it("lässt im Monat höchstens drei übrig und räumt Post und Firma mit weg", () => {
    const { state } = ownedGame(40);
    state.cash = 60_000_000;
    const vorher = state.startups.length;
    for (let i = 0; i < 6; i++) ziel(state, i);
    angeboteOrdnen(ctxOf(state));
    const da = state.startups.filter((s) => s.status === "offered" && s.offer?.ev);
    expect(state.startups.length - vorher).toBe(HERKUNFT.imMonat);
    expect(state.mails.filter((m) => m.kind === "deal" && m.startupId && !state.startups.some((s) => s.id === m.startupId))).toEqual([]);
    expect(state.herkunft!.log.map((x) => x.name)).toEqual(expect.arrayContaining(da.map((s) => s.name)));
  });

  it("hält nichts zurück, was du selbst angestoßen hast", () => {
    const { state } = ownedGame(40);
    state.cash = 60_000_000;
    const team = ziel(state, 20, { source: "team", from: "Alex" });
    for (let i = 0; i < 5; i++) ziel(state, i);
    angeboteOrdnen(ctxOf(state));
    expect(state.startups.some((s) => s.id === team.id)).toBe(true);
  });

  it("behält in der Krise das Notangebot, das nur bis Monatsende gilt", () => {
    const { state } = ownedGame(40);
    state.cash = 60_000_000;
    for (let i = 0; i < 5; i++) ziel(state, i);
    const not = ziel(state, 9, { weg: "krise" });
    angeboteOrdnen(ctxOf(state));
    const s = state.startups.find((x) => x.id === not.id)!;
    expect(s.offer!.expires).toBe(state.month);
    expect(s.offer!.rush).toBe(true);
    expect(wegVon(s)).toBe("krise");
  });

  it("macht dich nach dem Kauf zum Schuldner deines Kontakts", () => {
    const { state } = ownedGame(40);
    const c = state.contacts[0]!;
    const name = personOf(state, contactRead(state, c.id)).name;
    const s = ziel(state, 3, { source: "referral", from: name });
    angeboteOrdnen(ctxOf(state));
    const da = state.startups.find((x) => x.id === s.id)!;
    expect(da.offer!.kontakt).toBe(c.id);
    expect(warumDu(state, da)).toContain(name);
    const vorher = balOf(contactRead(state, c.id));
    gefallenSchulden(ctxOf(state), da);
    expect(balOf(contactRead(state, c.id))).toBe(vorher - 1);
    expect(state.mails.some((m) => m.from === name && m.subject.includes(s.name))).toBe(true);
  });

  it("zeigt alle acht Wege mit einem wahren Stand und hält sich über drei Jahre an die Grenze", () => {
    let { state } = ownedGame(40);
    state.cash = 80_000_000;
    for (let i = 0; i < 36; i++) {
      state = close(state);
      const neu = state.deals.filter((d) => d.arrives === state.month).map((d) => state.startups.find((s) => s.id === d.id)!).filter((s) => s?.status === "offered");
      const eigene = neu.filter((s) => ["team", "search", "fonds", "sparte"].includes(s.offer?.source ?? "") || s.offer?.gerufen);
      expect(neu.length - eigene.length).toBeLessThanOrEqual(HERKUNFT.imMonat);
    }
    const v = herkunftView(state, 100_000_000);
    expect(v.wege.map((w) => w.id)).toEqual(Object.keys(WEGE));
    expect(v.wege.every((w) => w.stand.length > 5)).toBe(true);
  });
});

describe("Nach einem großen Verkauf", () => {
  it("meldet sich die CFO einmal, und das Größere setzt sich durch", () => {
    const { state, id } = ownedGame(40);
    state.cash = 60_000_000;
    state.exits.push({ id: "e1", startupId: id, month: 39, buyer: "Test", price: 40_000_000, status: "accepted", payouts: [{ id: "you", amount: 40_000_000 } as never] });
    for (let i = 0; i < 5; i++) ziel(state, i, { ev: i === 0 ? 40_000_000 : 2_000_000 });
    angeboteOrdnen(ctxOf(state));
    expect(state.mails.filter((m) => m.subject.includes("rufen andere an"))).toHaveLength(1);
    expect(state.startups.some((s) => s.status === "offered" && (s.offer?.ev ?? 0) > 30_000_000)).toBe(true);
    state.month += 1;
    angeboteOrdnen(ctxOf(state));
    expect(state.mails.filter((m) => m.subject.includes("rufen andere an"))).toHaveLength(1);
  });
});
