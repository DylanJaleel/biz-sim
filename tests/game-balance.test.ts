import { describe, expect, it } from "vitest";
import { analystBot, conditionsBot, consultantBot, expertBot, mogulBot, passiveBot, proBot, runBot, yesBot, type Bot } from "../lib/game/bots";
import { START_CASH } from "../lib/game/config";

// Skript-Spieler über 24 Monate. Sie halten fest, wofür das Spiel steht:
// Wer nur zuschaut, verliert bei einem riskanten Startup Geld; wer vorbereitet
// entscheidet, schneidet klar besser ab als ein Ja-Sager.

const SEEDS = 30;
const MONTHS = 24;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

function play(bot: Bot) {
  const runs = Array.from({ length: SEEDS }, (_, i) => runBot(bot, i + 1, MONTHS));
  return {
    value: median(runs.map((r) => r.finalValue)),
    insolvency: runs.filter((r) => r.dead > 0).length / SEEDS,
    reputation: median(runs.map((r) => r.reputation)),
  };
}

describe("game balance", () => {
  const passive = play(passiveBot("pendelwerk"));
  const yes = play(yesBot("pendelwerk"));
  const analyst = play(analystBot("pendelwerk"));
  const consultant = play(consultantBot());
  const pro = play(proBot("pendelwerk"));
  const always = play(conditionsBot("pendelwerk"));

  it("only watching a risky startup loses money", () => {
    expect(passive.value).toBeLessThan(START_CASH);
    expect(passive.reputation).toBeLessThan(10);
  });

  it("careful preparation beats saying yes to everything", () => {
    expect(analyst.value).toBeGreaterThan(yes.value * 1.15);
    expect(analyst.value).toBeGreaterThan(START_CASH * 1.2);
    expect(analyst.insolvency).toBeLessThanOrEqual(0.15);
    expect(analyst.reputation).toBeGreaterThan(yes.reputation + 15);
  });

  it("always choosing conditions is no shortcut: knowing which one fits is", () => {
    expect(always.reputation).toBeLessThanOrEqual(80);
    expect(always.reputation).toBeLessThan(analyst.reputation - 20);
    expect(always.value).toBeLessThan(analyst.value * 0.6);
  });

  it("good players earn a high reputation without sticking at the top", () => {
    // Reputation grows slower the higher it is (REPUTATION_GAIN_STEPS): after two years a good player is past 45, not at the top.
    expect(analyst.reputation).toBeGreaterThanOrEqual(45);
    expect(pro.reputation).toBeLessThanOrEqual(93);
  });

  it("consulting pays the bills but does not replace investing well", () => {
    expect(consultant.value).toBeGreaterThan(START_CASH);
    expect(consultant.value).toBeLessThan(analyst.value * 0.75);
  });

  it("exits, syndicates and offices are options, not money printers", () => {
    // With a full agenda days are scarce: an office's rent has to earn its keep.
    // Käufer schauen in die Bücher und zahlen einen Teil erst später: Verkaufen allein macht nicht reicher.
    expect(pro.value).toBeGreaterThan(analyst.value * 0.8);
    expect(pro.value).toBeLessThan(analyst.value * 1.5);
  });

  it("startups can fail, but most survive two years", () => {
    expect(passive.insolvency).toBeGreaterThan(0);
    expect(passive.insolvency).toBeLessThan(0.5);
  });
}, 120_000);

describe("the long game", () => {
  // Four years with endless deal flow, family office, fund and IPOs.
  const LONG = 48;
  const run = (bot: Bot) => {
    const runs = Array.from({ length: 10 }, (_, i) => runBot(bot, i + 1, LONG));
    return { value: median(runs.map((r) => r.finalValue)), career: median(runs.map((r) => r.career)), mandates: median(runs.map((r) => r.mandates)) };
  };
  const passive = run(passiveBot("pendelwerk"));
  const yes = run(yesBot("pendelwerk"));
  const mogul = run(mogulBot("pendelwerk"));

  it("watching leads nowhere, building an investment house pays", () => {
    // Seit Firmen durchstarten dürfen, hat auch ein Zuschauer manchmal Glück. In der Mitte tritt er auf der Stelle.
    expect(passive.value).toBeLessThan(START_CASH * 2.5);
    expect(mogul.value).toBeGreaterThan(passive.value * 5);
    expect(mogul.value).toBeGreaterThan(yes.value * 1.5);
    expect(mogul.mandates).toBeGreaterThanOrEqual(5);
    // The family office needs real wealth now; after four years the mogul is on the board of a corporation (index 4, after the side goal "M&A-Berater").
    expect(mogul.career).toBeGreaterThanOrEqual(4);
  });
}, 240_000);

describe("the wealth curve", () => {
  // A player who uses every source of income: about 1 million after two to
  // three years, around 5 million after five. Fifty million used to be within
  // reach in five years; star companies now slow down as they grow. Since the last round of a
  // young company counts at 80 % (no more cap at 5 million), the middle of the field lies higher.
  const runs = Array.from({ length: 8 }, (_, i) => runBot(expertBot(), i + 1, 60));
  const at = (month: number) => median(runs.map((r) => r.worth[month - 1]!));

  it("the expert builds wealth step by step and stays below the old runaway curve", () => {
    expect(at(12)).toBeLessThan(600_000);
    expect(at(36)).toBeGreaterThan(700_000);
    // Über 28 Partien liegt die Mitte bei 4,2 Mio.; wer Anteile dazukauft, hängt etwas früher ab.
    expect(at(36)).toBeLessThan(7_000_000);
    expect(at(60)).toBeGreaterThan(2_000_000);
    // Seit Firmen wirklich durchstarten dürfen, wird die Mitte reicher, und einzelne Partien haben einen Volltreffer.
    expect(at(60)).toBeLessThan(35_000_000);
    expect(Math.max(...runs.map((r) => r.worth[59]!))).toBeLessThan(1_500_000_000);
  });

  it("the expert reaches the family office within five years", () => {
    expect(median(runs.map((r) => r.career))).toBeGreaterThanOrEqual(4);
  });
}, 240_000);
