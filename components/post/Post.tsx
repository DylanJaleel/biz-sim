import { aufKonten, inDepots } from "@/lib/game/angebot";
import { currentGame } from "@/lib/current-game";
import { buyersOf } from "@/lib/game/holdco";
import { monthLabel } from "@/lib/game/config";
import { monthlyCashFlow, runwayMonths, valuation } from "@/lib/game/sim";
import { officeOf } from "@/lib/game/office";
import { BUYOUT_LOAN_SHARE, BUYOUT_REPUTATION, FUND_MATCH, FUND_MAX_DEAL } from "@/lib/game/config";
import { definitionIn } from "@/lib/game/engine";
import { postMails } from "@/lib/game/post-view";
import { Inbox, type DealView } from "./Inbox";
import { postNetwork } from "@/lib/game/network-views";
import { activeSeats, CORP, corporatesRead } from "@/lib/game/corporates";
import { coInvestOfferRead } from "@/lib/game/funds";
import { rang } from "@/lib/game/ruf";

export async function Post({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { state, revision } = await currentGame();
  const firma = typeof params.firma === "string" ? params.firma : undefined;
  const wanted = typeof params.mail === "string" ? params.mail : undefined;

  const mails = postMails(state);
  const deals: Record<string, DealView> = {};
  for (const s of state.startups) {
    if (!s.offer) continue;
    // Takeovers valued by EBITDA: the fund takes part of the equity, the majority stays with the player.
    const co = s.offer.ev ? coInvestOfferRead(state, { stake: s.offer.stake }) : null;
    deals[s.id] = {
      id: s.id,
      name: s.name,
      tagline: s.tagline,
      stage: s.stage,
      buyout: Boolean(s.offer.buyout),
      structured: Boolean(s.offer.ev),
      loan: s.offer.buyout ? Math.round((s.offer.ticket * BUYOUT_LOAN_SHARE) / 1000) * 1000 : 0,
      canBuyout: rang(state) >= BUYOUT_REPUTATION,
      fundMatch: s.offer.ev
        ? co
          ? Math.round(Math.min(co.cap, s.offer.ticket * co.share) / 1000) * 1000
          : 0
        : state.fund
          ? Math.min(state.fund.cash, state.fund.size * FUND_MAX_DEAL, s.offer.ticket * FUND_MATCH)
          : 0,
      sector: s.sector,
      status: s.status,
      ticket: s.offer.ticket,
      stake: s.offer.stake,
      valuation: valuation(s.metrics),
      expires: monthLabel(s.offer.expires),
      ddDone: s.offer.ddDone,
      diligence: s.offer.ddDone && s.status === "offered" ? definitionIn(state, s.id).diligence : [],
      revenue: s.metrics.revenue,
      growth: s.metrics.growth,
      konto: aufKonten(state),
      depot: inDepots(state),
      cashFlow: monthlyCashFlow(s.metrics),
      runway: runwayMonths(s.metrics),
      board: s.board.map((b) => `${b.name} (${b.title})`),
    };
  }
  const initial = (wanted && mails.find((m) => m.id === wanted)?.id) ?? (firma && mails.find((m) => m.startupId === firma && m.kind === "deal")?.id) ?? (mails.find((m) => m.task) ?? mails.find((m) => !m.read) ?? mails[0])?.id ?? null;
  const tasks = mails.filter((m) => m.task).length;
  const news = mails.filter((m) => !m.read && !m.task).length;

  return (
    <div className="page post">
      <header className="page__head">
        <p className="eyebrow">Post</p>
        <h1 className="page__title">Posteingang</h1>
        <p className="page__lead">
          {tasks === 0 ? "Nichts wartet auf deine Entscheidung" : tasks === 1 ? "Eine Sache wartet auf deine Entscheidung" : `${tasks} Dinge warten auf deine Entscheidung`}
          {news > 0 ? `, ${news === 1 ? "eine neue Nachricht ist" : `${news} neue Nachrichten sind`} nur zur Info.` : "."}
        </p>
      </header>
      <Inbox
        key={wanted ?? firma ?? "alle"}
        month={state.month}
        mails={mails}
        deals={deals}
        initial={initial}
        revision={revision}
        buyers={buyersOf(state)}
        ddDays={officeOf(state).ddDays}
        corporate={{
          offer: corporatesRead(state).offer?.id,
          seats: Object.fromEntries(activeSeats(state).map((x) => [x.id, state.startups.find((s) => s.id === x.id)?.name ?? x.id])),
          full: activeSeats(state).length >= CORP.maxSeats,
        }}
        network={postNetwork(state)}
      />
    </div>
  );
}
