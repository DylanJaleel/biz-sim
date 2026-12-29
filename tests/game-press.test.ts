import { describe, expect, it } from "vitest";
import { ctxOf, GameRuleError, newGame, upgradeState } from "../lib/game/engine";
import { attitude, companions, counterFacts, frontPage, galaTalks, handleChoices, impactOf, PRESS, pressMonth, pressOf, pressRead, pressTasks, raisePrice, threats, type Story } from "../lib/game/press";
import { galaView } from "../lib/game/press-views";
import { JOURNALISTS } from "../lib/game/press-people";
import { SHOUTS } from "../lib/game/press-texts";
import { resultsOf } from "../lib/game/results";
import type { GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { act, addDeal, close, company, ownedGame } from "./helpers/owned";

/** A game with a running purchase and a story about it. */
function withStory(over: Partial<Story> = {}): { state: GameState; dealId: string; story: Story; own: string } {
  const { state, id } = ownedGame(12);
  const deal = addDeal(state);
  const p = pressOf(state);
  const story: Story = {
    id: "s1",
    key: `ueb|${deal.id}`,
    kind: "uebernahme",
    ref: { kind: "firma", id: deal.id },
    title: `${deal.name} soll verkauft werden`,
    claim: "Du verhandelst.",
    truth: "Du verhandelst.",
    wrong: false,
    positive: false,
    started: 12,
    phase: "geruecht",
    heat: 50,
    lead: "fach",
    log: [],
    ...over,
  };
  p.stories.push(story);
  p.seen.push(story.key);
  return { state, dealId: deal.id, story, own: id };
}

const step = (state: GameState) => {
  const s = structuredClone(state);
  s.month += 1;
  s.daysUsed = 0;
  const notes: string[] = [];
  pressMonth(ctxOf(s), s.month - 1, notes);
  return { state: s, notes };
};
const storyOf = (state: GameState) => state.press!.stories.find((s) => s.id === "s1")!;

describe("Geschichten", () => {
  it("laufen Gerücht, Anfrage, Artikel, Nachspiel und machen den laufenden Kauf teurer", () => {
    const { state, dealId } = withStory();
    const ev = company(state, dealId).offer!.ev!;
    const a = step(state);
    expect(storyOf(a.state).phase).toBe("anfrage");
    const rumour = company(a.state, dealId).offer!;
    expect(rumour.ev!).toBeGreaterThan(ev);
    expect(rumour.ticket).toBeCloseTo((rumour.ev! * rumour.stake) / 100, -4);
    const b = step(a.state);
    expect(storyOf(b.state).phase).toBe("artikel");
    expect(company(b.state, dealId).offer!.ev!).toBeGreaterThan(rumour.ev!);
    expect(b.state.news[0]!.title).toBe(storyOf(b.state).headline);
    const c = step(b.state);
    expect(storyOf(c.state).phase).toBe("nachspiel");
    const d = step(c.state);
    expect(d.state.press!.stories.some((s) => s.id === "s1")).toBe(false);
    expect(d.state.press!.past[0]!.title).toBeTruthy();
    // Dearer, but never a different deal.
    expect(company(d.state, dealId).offer!.ev! / ev).toBeLessThan(1.15);
  });

  it("entstehen nur aus echten Ereignissen, nie mehr als zwei zugleich", () => {
    let quiet: GameState = { ...newGame(5), month: 10 };
    quiet = step(quiet).state;
    expect(pressRead(quiet).stories).toEqual([]);
    const { state } = ownedGame(12);
    for (let i = 0; i < 6; i++) addDeal(state, 6_000_000 + i * 1_000_000);
    let s = state;
    let most = 0;
    for (let i = 0; i < 12; i++) {
      s = step(s).state;
      most = Math.max(most, pressRead(s).stories.length);
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(PRESS.maxStories);
  });

  it("ein falsches Dementi fliegt beim Kauf auf und kostet Glaubwürdigkeit und die Haltung des Hauses", () => {
    const { state, dealId } = withStory();
    const lied = act(state, { type: "press", move: "handle", storyId: "s1", choice: "dementieren" });
    expect(storyOf(lied).heat).toBeLessThan(50);
    const target = company(lied, dealId);
    target.status = "active";
    target.stake = 100;
    const after = step(lied);
    expect(storyOf(after.state).exposed).toBe(true);
    expect(resultsOf(after.state).cred).toBe(38);
    expect(attitude(after.state, "fach")).toBeLessThan(attitude(state, "fach") - 20);
    expect(after.notes.join(" ")).toContain("Dementi");
  });

  it("ein Gerücht, das nicht stimmt, lässt sich ohne Risiko dementieren und erscheint nicht", () => {
    const { state } = withStory({ wrong: true, heat: 42 });
    expect(handleChoices(state, storyOf(state))).not.toContain("bestaetigen");
    let s = act(state, { type: "press", move: "handle", storyId: "s1", choice: "dementieren" });
    expect(resultsOf(s).cred).toBe(52);
    s = step(s).state;
    s = step(s).state;
    expect(s.press!.stories.some((x) => x.id === "s1")).toBe(false);
  });

  it("Schweigen tötet kleine Gerüchte und nährt große", () => {
    const run = (heat: number) => storyOf(act(withStory({ heat }).state, { type: "press", move: "handle", storyId: "s1", choice: "schweigen" })).heat;
    expect(run(30)).toBeLessThan(30);
    expect(run(60)).toBeGreaterThan(60);
  });

  it("exklusiv gibt einem Haus etwas und nimmt es den anderen", () => {
    const { state } = withStory();
    const s = act(state, { type: "press", move: "handle", storyId: "s1", choice: "exklusiv", to: "tv" });
    expect(attitude(s, "tv")).toBe(attitude(state, "tv") + 14);
    expect(attitude(s, "wirtschaft")).toBeLessThan(attitude(state, "wirtschaft"));
    expect(impactOf(s, storyOf(s))).toBeLessThan(impactOf(state, storyOf(state)));
    expect(() => act(state, { type: "press", move: "handle", storyId: "s1", choice: "exklusiv", to: "niemand" })).toThrow(GameRuleError);
  });

  it("eine Gegengeschichte braucht einen echten Fakt, kostet einen Tag und nutzt sich ab", () => {
    const { state } = withStory({ heat: 60 });
    const fact = counterFacts(state)[0]!;
    const s = act(state, { type: "press", move: "handle", storyId: "s1", choice: "gegen", to: fact.id });
    expect(s.daysUsed - state.daysUsed).toBe(1);
    expect(storyOf(s).heat).toBeLessThan(60);
    expect(counterFacts(s).some((f) => f.id === fact.id)).toBe(false);
    expect(() => act(s, { type: "press", move: "handle", storyId: "s1", choice: "schweigen" })).toThrow(GameRuleError);
  });

  it("verfehlte Prognosen aus dem Zahlentag werden zur Geschichte", () => {
    const { state, id } = ownedGame(11);
    resultsOf(state).events.push({ month: 12, kind: "prognose", ref: { kind: "firma", id }, name: "Test", fact: "+5 % angekündigt, +1 % geliefert" });
    let found = false;
    for (let seed = 1; seed < 8 && !found; seed++) found = pressRead(step({ ...structuredClone(state), seed }).state).stories.some((s) => s.kind === "prognose");
    expect(found).toBe(true);
  });
});

describe("Pressepulk", () => {
  function pulk(): { state: GameState; dealId: string } {
    const { state, dealId } = withStory({ heat: 70 });
    return { state: step(step(state).state).state, dealId };
  }

  it("ruft sechs Fragen aus sechs Häusern, drei Antworten passen hinein, der Rest wird Spekulation", () => {
    const { state } = pulk();
    const sc = storyOf(state).scrum!;
    expect(sc.shouts).toHaveLength(6);
    expect(new Set(sc.shouts.map((q) => q.by)).size).toBe(6);
    let s = act(state, { type: "press", move: "scrumOpen", storyId: "s1", at: 1_000 });
    for (const [i, answer] of (["fakt", "knapp", "konter"] as const).entries()) s = act(s, { type: "press", move: "shout", storyId: "s1", index: i, answer, at: 10_000 });
    const done = storyOf(s).scrum!;
    expect(done.status).toBe("done");
    expect(done.shouts.slice(0, 3).every((q) => q.print)).toBe(true);
    expect(done.shouts.slice(3).filter((q) => q.print)).toHaveLength(2);
    expect(() => act(s, { type: "press", move: "shout", storyId: "s1", index: 4, answer: "fakt" })).toThrow(GameRuleError);
  });

  it("zu spät heißt weitergehen, ohne Zeitdruck läuft keine Uhr", () => {
    const { state } = pulk();
    const open = act(state, { type: "press", move: "scrumOpen", storyId: "s1", at: 1_000 });
    const late = act(open, { type: "press", move: "shout", storyId: "s1", index: 0, answer: "fakt", at: 1_000 + 60_000 });
    expect(storyOf(late).scrum).toMatchObject({ status: "done" });
    expect(storyOf(late).scrum!.shouts.some((q) => q.answer)).toBe(false);
    const relaxed = structuredClone(state);
    relaxed.moments = { ...(relaxed.moments ?? { list: [], log: [] }), relaxed: true };
    const calm = act(act(relaxed, { type: "press", move: "scrumOpen", storyId: "s1", at: 1_000 }), { type: "press", move: "shout", storyId: "s1", index: 0, answer: "fakt", at: 9_000_000 });
    expect(storyOf(calm).scrum!.shouts[0]!.answer).toBe("fakt");
  });

  it("ein Haus, das dich mag, druckt den Satz; eines, das dich nicht mag, druckt die Hälfte", () => {
    const run = (att: number) => {
      const { state } = pulk();
      for (const j of JOURNALISTS) state.press!.people[j.id] = { att, memory: [] };
      const i = storyOf(state).scrum!.shouts.findIndex((q) => q.by !== "agentur");
      return storyOf(act(state, { type: "press", move: "shout", storyId: "s1", index: i, answer: "fakt" })).scrum!.shouts[i]!.fair;
    };
    expect(run(70)).toBe(true);
    expect(run(-70)).toBe(false);
  });

  it("hat genug Varianten, dass sich nichts wörtlich wiederholt", () => {
    for (const lines of Object.values(SHOUTS)) expect(new Set(lines.map(String)).size).toBeGreaterThanOrEqual(6);
  });
});

describe("Großer Auftritt", () => {
  function gala(): { state: GameState; dealId: string } {
    const { state } = ownedGame(14);
    const deal = addDeal(state);
    return { state: step(state).state, dealId: deal.id };
  }

  it("ein Foto mit dem Verkäufer verrät den Deal", () => {
    const { state, dealId } = gala();
    expect(state.press!.gala).toMatchObject({ status: "invited", month: 15 });
    state.press!.stories = [];
    state.press!.seen = [];
    const ev = company(state, dealId).offer!.ev!;
    const choice = companions(state).find((c) => c.id === `deal-${dealId}`)!;
    const s = act(state, { type: "press", move: "gala", choice: choice.id });
    expect(company(s, dealId).offer!.ev!).toBeGreaterThan(ev);
    expect(s.press!.stories.some((x) => x.kind === "uebernahme")).toBe(true);
    expect(s.press!.gala!.photo).toContain(company(s, dealId).name);
    expect(s.daysUsed - state.daysUsed).toBe(1);
  });

  it("lässt drinnen zwei Gespräche zu", () => {
    const { state } = gala();
    let s = act(state, { type: "press", move: "gala", choice: "allein" });
    const first = galaTalks(s)[0]!;
    s = act(s, { type: "press", move: "talk", choice: first.id });
    expect(galaTalks(s).some((t) => t.id === first.id)).toBe(false);
    s = act(s, { type: "press", move: "talk", choice: galaTalks(s)[0]!.id });
    expect(s.press!.gala!.status).toBe("done");
    expect(() => act(s, { type: "press", move: "talk", choice: first.id })).toThrow(GameRuleError);
  });

  it("an der Wand hilft das Foto genau der Firma, vor der du stehst", () => {
    const { state } = gala();
    state.press!.stories = [];
    let s = act(state, { type: "press", move: "gala", choice: "allein" });
    const vor = galaView(s)!;
    expect(vor.wand.offen).toBe(true);
    const firma = vor.wand.firmen[0]!;
    expect(vor.wand.wahl.map((w) => w.id)).toEqual(expect.arrayContaining(["haus", firma.id]));
    s = act(s, { type: "press", move: "wand", choice: firma.id });
    expect(company(s, firma.id).push!.some((p) => p.id === "wand" && p.growth > 0 && p.left === 4)).toBe(true);
    expect(galaView(s)!.wand).toMatchObject({ offen: false, ergebnis: { vor: firma.id } });
    expect(() => act(s, { type: "press", move: "wand", choice: "haus" })).toThrow(GameRuleError);
    // Vier Monate später ist der Schub vorbei.
    for (let i = 0; i < 4; i++) s = close(s);
    expect(company(s, firma.id).push?.some((p) => p.id === "wand" && p.left > 0) ?? false).toBe(false);
  });

  it("läuft eine schlechte Geschichte, füttert das Foto sie, und Vorbeigehen kühlt sie ab", () => {
    const { state } = gala();
    const s = act(state, { type: "press", move: "gala", choice: "allein" });
    const firma = galaView(s)!.wand.firmen[0]!;
    s.press!.stories = [{ id: "x1", key: "k", kind: "kosten", ref: { kind: "firma", id: firma.id }, title: "Streit um Löhne", claim: "", truth: "", wrong: false, positive: false, started: s.month, phase: "geruecht", heat: 40, lead: "boulevard", log: [] }];
    const heiss = act(s, { type: "press", move: "wand", choice: firma.id });
    expect(heiss.press!.stories[0]!.heat).toBe(52);
    expect(company(heiss, firma.id).push?.some((p) => p.id === "wand") ?? false).toBe(false);
    expect(act(s, { type: "press", move: "wand", choice: "vorbei" }).press!.stories[0]!.heat).toBe(34);
  });

  it("kommt höchstens zweimal im Jahr", () => {
    let { state } = ownedGame(12);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      state = step(state).state;
      if (state.press?.gala) seen.add(state.press.gala.id);
    }
    expect(seen.size).toBe(2);
  });
});

describe("Pressechefin", () => {
  it("kostet Gehalt, dämpft unbeantwortete Geschichten und sieht kommen, was droht", () => {
    const { state } = withStory();
    const hired = act(state, { type: "press", move: "hire" });
    expect(hired.cash).toBe(state.cash - PRESS.chiefFee);
    expect(storyOf(step(hired).state).heat).toBeLessThan(storyOf(step(state).state).heat);
    const pay = (s: GameState) => close(s).reports[0]!.income!.salaries ?? 0;
    expect(pay(state) - pay(hired)).toBe(PRESS.chiefSalary);
    hired.press!.seen = [];
    expect(threats(hired).length).toBeGreaterThan(0);
    expect(act(hired, { type: "press", move: "fire" }).press!.chief).toBeUndefined();
  });
});

describe("Verträglichkeit", () => {
  it("lädt alte Spielstände und schreibt beim Lesen nichts", () => {
    const old = upgradeState(structuredClone(newGame(9)));
    const before = JSON.stringify(old);
    pressRead(old);
    frontPage(old);
    pressTasks(old);
    threats(old);
    expect(JSON.stringify(old)).toBe(before);
    expect(frontPage(old).lead.title).toBeTruthy();
  });

  it("ein laufendes Bietgefecht gibt dem Rivalen mehr Luft statt den Preis zu ändern", () => {
    const { state, dealId } = withStory();
    const o = company(state, dealId).offer!;
    o.duel = { status: "open", max: 10_000_000 } as typeof o.duel;
    const ev = o.ev;
    raisePrice(state, dealId, 0.05);
    expect(company(state, dealId).offer!.ev).toBe(ev);
    expect(company(state, dealId).offer!.duel!.max).toBe(10_500_000);
  });

  it("prüft jede Eingabe und nimmt keine Uhrzeit vom Browser an", () => {
    const ok = [
      { type: "press", move: "handle", storyId: "prs1", choice: "exklusiv", to: "tv" },
      { type: "press", move: "scrumOpen", storyId: "prs1" },
      { type: "press", move: "shout", storyId: "prs1", index: 5, answer: "knapp" },
      { type: "press", move: "scrumLeave", storyId: "prs1" },
      { type: "press", move: "gala", choice: "allein" },
      { type: "press", move: "talk", choice: "fonds" },
      { type: "press", move: "galaLeave" },
      { type: "press", move: "hire" },
      { type: "press", move: "fire" },
    ];
    for (const a of ok) expect(parseAction(a)).toEqual(a);
    expect(parseAction({ type: "press", move: "shout", storyId: "prs1", index: 1, answer: "fakt", at: 5 })).not.toHaveProperty("at");
    const bad = [
      { type: "press", move: "handle", storyId: "prs1", choice: "bestechen" },
      { type: "press", move: "handle", storyId: "", choice: "schweigen" },
      { type: "press", move: "handle", storyId: "prs1", choice: "exklusiv", to: { x: 1 } },
      { type: "press", move: "shout", storyId: "prs1", index: 99, answer: "fakt" },
      { type: "press", move: "gala" },
      { type: "press", move: "x" },
    ];
    for (const a of bad) expect(parseAction(a)).toBeNull();
  });
});
