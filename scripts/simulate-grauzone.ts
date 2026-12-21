// Lohnt sich Kriminalität? Ein „Grauzonen-Bot“ spielt wie ein sauberer Bot und nimmt
// zusätzlich alles an: jedes Angebot (Insider groß), jede Bestechung in der Politik,
// die er bezahlen kann, die Offshore-Gesellschaft und jedes Dossier. Er wählt die
// teuerste Verteidigung. Dazu ein „Gelegenheits-Bot“: Er nimmt nur ein Angebot an, wenn
// gerade keine Spur offen ist, und lässt Politik, Offshore und Dossiers aus.
// Vergleich mit dem sauberen Zwilling auf denselben Seeds.
//   npm run simulate:grauzone             (12 Seeds, 120 Monate)
//   npm run simulate:grauzone -- 20 120
import { expertBot, mogulBot, peBot, runBot, type Bot } from "../lib/game/bots";
import { GRAY, grayRead, politicsOptions, traceSum } from "../lib/game/grauzone";
import type { GameAction, GameState } from "../lib/game/types";

const seeds = Number(process.argv[2] ?? 12);
const months = Number(process.argv[3] ?? 120);

function grayActions(s: GameState): GameAction[] {
  const g = grayRead(s);
  const out: GameAction[] = [];
  if (g.case && !g.case.lawyer) out.push({ type: "gray", move: "lawyer", lawyer: "top" });
  for (const o of g.offers.filter((x) => x.month >= s.month)) out.push({ type: "gray", move: "accept", offerId: o.id, size: "large" });
  // Only what he can pay without running dry: a third of the account at most.
  for (const p of politicsOptions(s).filter((x) => !x.blocked && x.bribe <= s.cash / 3)) out.push({ type: "gray", move: "politics", target: p.target, ref: p.ref });
  if (!g.offshore && s.cash >= 3 * GRAY.offshore.setup) out.push({ type: "gray", move: "offshore" });
  for (const x of s.startups.filter((y) => y.status === "offered" && y.offer?.duel?.status === "open")) out.push({ type: "gray", move: "dossier", targetId: x.id });
  return out;
}

function sometimes(s: GameState): GameAction[] {
  const g = grayRead(s);
  if (g.case) return g.case.lawyer ? [] : [{ type: "gray", move: "lawyer", lawyer: "top" }];
  if (traceSum(g) > 0) return [];
  return g.offers.filter((x) => x.month >= s.month).slice(0, 1).map((o) => ({ type: "gray", move: "accept", offerId: o.id, size: "small" }));
}

function grayBot(bot: Bot, tag: string, extra: (s: GameState) => GameAction[]): Bot {
  return { ...bot, name: `${bot.name} (${tag})`, month: (s, r) => [...extra(s), ...bot.month(s, r)] };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const mio = (v: number) => `${(v / 1_000_000).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mio.`.padStart(11);

console.log(`Grauzone: ${seeds} Seeds à ${months} Monate, Vermögen am Ende\n`);
console.log("Spieler".padEnd(22) + "Median".padStart(11) + "Mittel".padStart(11) + "   besser als sauber   Verfahren  Bußgelder (Summe)   Vorteile (Summe)  Sperre");
for (const base of [expertBot(), mogulBot("pendelwerk"), peBot("pendelwerk")]) {
  const clean = Array.from({ length: seeds }, (_, i) => runBot(base, i + 1, months));
  const end = (r: (typeof clean)[number]) => r.worth[months - 1]!;
  console.log(base.name.padEnd(22) + mio(median(clean.map(end))) + mio(mean(clean.map(end))));
  for (const [tag, extra] of [["grau", grayActions], ["gelegentlich", sometimes]] as const) {
    const dark = Array.from({ length: seeds }, (_, i) => runBot(grayBot(base, tag, extra), i + 1, months));
    const wins = dark.filter((r, i) => end(r) > end(clean[i]!)).length;
    const verdicts = dark.flatMap((r) => r.gray?.verdicts ?? []);
    const gains = dark.reduce((a, r) => a + (r.gray?.gains ?? 0), 0);
    console.log(
      `${base.name} (${tag})`.padEnd(22) +
        mio(median(dark.map(end))) +
        mio(mean(dark.map(end))) +
        `${wins} von ${seeds}`.padStart(20) +
        String(verdicts.length).padStart(12) +
        mio(verdicts.reduce((a, v) => a + v.fine, 0)).padStart(19) +
        mio(gains).padStart(19) +
        `${verdicts.reduce((a, v) => a + v.ban, 0)} M`.padStart(8),
    );
    console.log(`  je Seed (sauber → ${tag}): ${clean.map((r, i) => `${(end(r) / 1e6).toFixed(1)}→${(end(dark[i]!) / 1e6).toFixed(1)}`).join("  ")}`);
  }
  console.log("");
}
