import { daysLeft } from "./engine";
import { committed, familyRead, investingFundRead, nextFundBlocker } from "./funds";
import { building, offeneFrage, studioBlocker, studioNeed, studioRead } from "./studio";
import { FUND_FIRST_CLOSE, STUDIO_MAX, STUDIO_TRANCHES } from "./venture-config";
import type { GameAction, GameState } from "./types";
import { prepBlocker } from "./round-prep";
import { leverOpen } from "./rounds";
import { fulfilment, ipoChance, ventureChecks, ventureEligible } from "./venture";
import { activePushes, growthLeverBlocker } from "./growth-levers";
import { marktView, OEFFNET } from "./markt";
import { valuation } from "./sim";
import { VENTURE_ENTRY } from "./venture-config";

// Skript-Spieler für Fondsfamilie, LPAC und Venture Studio: so, wie ein
// umsichtiger Mensch es spielen würde (faire Vorschläge an den LPAC,
// Zugeständnisse, die nicht zu teuer sind, Tranchen erst am Meilenstein).

export function ventureActions(s: GameState, money: number): GameAction[] {
  const out: GameAction[] = roundActions(s);
  const family = familyRead(s);
  for (const v of family.votes.filter((x) => x.status === "open")) {
    const choice = v.kind === "extension" ? "waive" : v.kind === "fee" ? "stepdown" : "fair";
    out.push({ type: "lpac", voteId: v.id, choice });
  }
  if (s.familyOffice !== undefined && nextFundBlocker(s) === null) out.push({ type: "fund", move: "launch" });
  const r = family.raising;
  if (r) {
    const partner = s.team.some((m) => m.role !== "associate");
    for (const lp of r.lps.filter((l) => l.status === "wants")) out.push({ type: "fund", move: lp.wish === "keyPerson" && !partner ? "refuse" : "concede", lpId: lp.id });
    for (const lp of r.lps.filter((l) => l.status === "open").slice(0, 3)) out.push({ type: "fund", move: "pitch", lpId: lp.id });
    const sum = committed(r);
    const open = r.lps.some((l) => l.status === "open" || l.status === "wants");
    if (sum >= r.target || (sum >= r.target * FUND_FIRST_CLOSE && (!open || s.month - r.started >= 6))) out.push({ type: "fund", move: "close" });
  }
  if (studioBlocker(s) === null) {
    const st = studioRead(s);
    if (building(s).length < STUDIO_MAX && daysLeft(s) >= 8) {
      const risk = { low: 0, mid: 8, high: 18 } as const;
      const idea = [...st.pool].sort((a, b) => b.market - risk[b.risk] + (b.problem ? 10 : 0) - (a.market - risk[a.risk] + (a.problem ? 10 : 0)))[0];
      if (idea) {
        const best = (k: "verkauf" | "produkt" | "fuehrung") => [...(st.leute ?? [])].sort((a, b) => b[k] - a[k])[0]?.id;
        const leute = [...new Set([best("verkauf"), best("produkt"), best("fuehrung")])].filter((x): x is string => Boolean(x));
        const seed = studioNeed(idea, 70) * STUDIO_TRANCHES[0].share;
        if (leute.length >= 2 && seed <= money * 0.25) out.push({ type: "studio", move: "found", ideaId: idea.id, leute, keep: 70, umfang: 1, zahlt: "p" });
      }
    }
    for (const c of building(s)) {
      // Rather pays for a real answer than leaves it to chance: the last one it can afford.
      const f = offeneFrage(s, c);
      const a = f?.antworten.filter((x) => x.id !== "schluss" && (x.kostet ?? 0) <= money * 0.1 && (x.tage ?? 0) <= daysLeft(s)).at(-1);
      if (a) out.push({ type: "studio", move: "antwort", startupId: c.id, wahl: a.id });
      if (!c.studio!.fundVote && investingFundRead(s)) out.push({ type: "studio", move: "fundAsk", startupId: c.id });
    }
  }
  return out;
}

/**
 * Growth rounds the way a careful board member plays them: prepare the round
 * half a year ahead (cautious price if the milestones are not all met), pitch
 * two investors, take the warm intro, push the price only with a second term
 * sheet in hand, prepare the listing once the banks are likely to say yes.
 */
export function roundActions(s: GameState): GameAction[] {
  const out: GameAction[] = growthLeverActions(s);
  for (const c of s.startups.filter((x) => x.status === "active" && x.venture && x.stake > 0)) {
    const path = c.venture!;
    const open = s.rounds.find((r) => r.startupId === c.id && r.status === "open");
    if (open?.terms) {
      if (open.terms.rivals > 0 && leverOpen(open.terms, "price")) out.push({ type: "ventureRound", startupId: c.id, move: "negotiate", lever: "price" });
      if (leverOpen(open.terms, "pref")) out.push({ type: "ventureRound", startupId: c.id, move: "negotiate", lever: "pref" });
      continue;
    }
    if (path.prep) {
      if (path.prep.pitched.length < 2) out.push({ type: "ventureRound", startupId: c.id, move: "pitch", investor: path.prep.pitched.length });
      if (!path.prep.intro) out.push({ type: "ventureRound", startupId: c.id, move: "intro" });
      continue;
    }
    // The listing once the private path is done: unicorn, or no further round in sight.
    if ((path.unicorn !== undefined || path.ended !== undefined) && prepBlocker(s, c, true) === null && ipoChance(s, c) >= 0.3) {
      out.push({ type: "ventureRound", startupId: c.id, move: "prepare", ipo: true, months: 3, ambition: "market" });
      continue;
    }
    if (prepBlocker(s, c, false) === null && path.next - s.month <= 6) {
      const f = fulfilment(ventureChecks(s, c));
      out.push({ type: "ventureRound", startupId: c.id, move: "prepare", months: f >= 0.9 ? 3 : 6, ambition: f >= 0.95 ? "market" : "cautious" });
    }
  }
  return out;
}

/**
 * Growth levers the way a careful board member pulls them: one at a time, only
 * when growth is what the next round (or the entry to the path) still lacks,
 * and only in companies close to the growth investors.
 */
export function growthLeverActions(s: GameState): GameAction[] {
  const out: GameAction[] = [];
  for (const c of s.startups.filter((x) => x.status === "active" && x.stake > 0 && ventureEligible(x))) {
    const path = c.venture;
    // A market that fills up is opened early, whatever the rounds do.
    if (marktView(c)?.eng && !activePushes(c).some((p) => (OEFFNET as readonly string[]).includes(p.id))) {
      const id = OEFFNET.find((x) => growthLeverBlocker(s, c, x) === null);
      if (id) {
        out.push({ type: "growthLever", startupId: c.id, lever: id });
        continue;
      }
    }
    if (path?.unicorn !== undefined || path?.ended !== undefined || path?.prep || activePushes(c).length > 0) continue;
    // Before the path only when the company is worth enough already; on the path only shortly before the next try.
    if (!path && valuation(c.metrics) < VENTURE_ENTRY.value) continue;
    if (path && path.next - s.month > 9) continue;
    const checks = ventureChecks(s, c);
    const growth = checks.find((x) => x.id === "growth");
    if (!growth || growth.score >= 0.999 || growth.score < 0.5) continue;
    // Only when growth is what is missing: the rest of the goals is (almost) there.
    if (checks.some((x) => x.id !== "growth" && x.score < 0.8)) continue;
    const lever = (["sales", "launch"] as const).find((id) => growthLeverBlocker(s, c, id) === null);
    if (lever) out.push({ type: "growthLever", startupId: c.id, lever });
  }
  return out;
}
