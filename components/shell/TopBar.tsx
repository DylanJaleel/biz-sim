import Link from "next/link";
import { monthLabel, monthName } from "@/lib/game/config";
import { monthDays } from "@/lib/game/office";
import { daysLeft, netWorth, openItems } from "@/lib/game/engine";
import { currentGame } from "@/lib/current-game";
import { eur } from "@/components/game/format";
import { CloseMonth } from "./CloseMonth";
import { NavLinks } from "./NavLinks";
import { TopBarStats } from "./TopBarStats";
import { monthOutlook } from "@/lib/game/month-view";
import { networkTasks } from "@/lib/game/network-views";
import type { NavState } from "@/lib/navigation";
import { AwardPopup } from "@/components/vitrine/AwardPopup";
import { Onboarding } from "./Onboarding";
import { pendingUnlocks, shouldAutoStartTour } from "@/lib/game/onboarding";
import { pendingRelease, releaseViews } from "@/lib/changelog";
import { BrandMark } from "@/components/brand/BrandMark";
import { taxTasks } from "@/lib/game/tax";
import { grayTasks } from "@/lib/game/grauzone";
import { pressTasks } from "@/lib/game/press";
import { weltAn } from "@/lib/welt-an";
import { rang } from "@/lib/game/ruf";
import { szeneAufgaben } from "@/lib/game/szene";
import { gipfelAufgaben } from "@/lib/game/gipfel";
import { ehemaligeAufgaben } from "@/lib/game/ehemalige";
import { markeAufgaben } from "@/lib/game/marke";
import { bauAufgaben } from "@/lib/game/bau";
import { hotelAufgaben } from "@/lib/game/hotel";
import { villaAufgaben } from "@/lib/game/villa";
import { mondAufgaben } from "@/lib/game/mond";
import { peAufgaben } from "@/lib/game/pe";
import { talentAufgaben } from "@/lib/game/talente";

export async function TopBar() {
  const { state, revision, updatedAt } = await currentGame();
  const saved = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }).format(updatedAt);
  const free = daysLeft(state);
  const total = monthDays(state);
  const unread = state.mails.filter((m) => !m.read).length;
  const open = openItems(state).map((i) => {
    const s = state.startups.find((x) => x.id === i.startupId);
    return s?.name ?? "";
  });
  const nav: NavState = {
    reputation: rang(state),
    unread,
    openItems: open.length,
    networkTasks: networkTasks(state).filter((t) => t.hurry).length,
    familyOffice: state.familyOffice !== undefined,
    funds: (state.fund ? 1 : 0) + (state.funds?.later.length ?? 0),
    exits: state.exits.filter((e) => e.status === "accepted").length,
    taxTasks: taxTasks(state),
    grayTasks: grayTasks(state),
    pressTasks: pressTasks(state),
    reiseTasks: state.grossreise?.reise || state.grossreise?.einladung ? 1 : 0,
    talentTasks: talentAufgaben(state) + gipfelAufgaben(state) + ehemaligeAufgaben(state),
    mondTasks: mondAufgaben(state),
    bauTasks: bauAufgaben(state),
    hotelTasks: hotelAufgaben(state),
    villaTasks: villaAufgaben(state),
    markeTasks: markeAufgaben(state),
    peTasks: peAufgaben(state),
    szeneTasks: szeneAufgaben(state, netWorth(state)),
    ruhmTasks: state.ruhm?.vorgang ? 1 : 0,
    runde: state.runde?.offen !== undefined,
  };
  const pendingNews = pendingRelease(state);
  const news = pendingNews ? { latest: pendingNews.latest, releases: releaseViews(pendingNews.releases, state) } : null;
  const fresh = state.trophies.filter((t) => !t.seen);
  const welt = await weltAn();
  return (
    <>
      <header className="topbar">
        <div className="topbar__brand">
          <BrandMark className="topbar__logo" size={26} />
          <span className="topbar__name">Boardroom</span>
        </div>
        {welt && (
          <Link href="/schreibtisch" className="topbar__lid" aria-label="Laptop zuklappen" title="Laptop zuklappen und zurück ins Zimmer">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 5h14v9H5zM2.5 18.5h19M12 7.5v4M10.2 9.9L12 11.7l1.8-1.8" />
            </svg>
            <span>Zuklappen</span>
          </Link>
        )}
        <NavLinks state={nav} />
        <TopBarStats
          data={{
            monthLong: monthLabel(state.month),
            monthShort: `${monthName(state.month).slice(0, 3)} · J${Math.floor((state.month + 8) / 12) + 1}`,
            free,
            total,
            cash: eur(state.cash),
            worth: eur(netWorth(state)),
            reputation: state.reputation,
            rang: rang(state),
          }}
        />
        <Link href="/konto#spielstand" className="topbar__saved" title={`Gespeichert am ${saved}`} aria-label={`Spielstand gespeichert am ${saved}`}>
          <span className="saves__dot" aria-hidden="true" />
        </Link>
        <CloseMonth revision={revision} month={state.month} openItems={open} daysLeft={free} outlook={monthOutlook(state)} welt={welt} />
      </header>
      <Onboarding autoStart={shouldAutoStartTour(state)} reputation={state.reputation} rang={rang(state)} pending={pendingUnlocks(state).map((u) => u.id)} news={news} />
      {fresh.length > 0 && <AwardPopup ids={fresh.map((t) => t.id)} details={Object.fromEntries(fresh.map((t) => [t.id, t.detail]))} revision={revision} />}
    </>
  );
}

export function TopBarSkeleton() {
  return (
    <header className="topbar" aria-busy="true">
      <div className="topbar__brand">
        <BrandMark className="topbar__logo" size={26} />
        <span className="topbar__name">Boardroom</span>
      </div>
    </header>
  );
}
