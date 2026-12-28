"use client";

import type { Buyers } from "@/lib/game/holdco";
import { BuyerSelect, buyerFunds } from "@/components/mna/BuyerSelect";
import Link from "next/link";
import { useState } from "react";
import { ACTION_DAYS, BUYOUT_REPUTATION } from "@/lib/game/config";
import { MAIL_GROUPS, type MailGroup, type PostMail } from "@/lib/game/post-view";
import type { StartupStatus } from "@/lib/game/types";
import { ActionButton } from "@/components/game/ActionButton";
import { annualGrowth, eur, pct, runwayText } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import type { EventCard, FavorCard } from "@/lib/game/network-views";
import { WomitWahl } from "@/components/game/WomitWahl";
import { EventButtons, EventFacts, GuestStack } from "@/components/network/EventParts";
import { FavorButtons, FavorDue, FavorFacts } from "@/components/network/FavorParts";
import { NetAvatar } from "@/components/network/NetAvatar";

export interface DealView {
  id: string;
  name: string;
  tagline: string;
  stage?: string;
  buyout: boolean;
  /** Valued by EBITDA: bought through the structuring page (bank, seller loan, earn-out). */
  structured?: boolean;
  loan: number;
  canBuyout: boolean;
  fundMatch: number;
  sector: string;
  status: StartupStatus;
  ticket: number;
  stake: number;
  valuation: number;
  expires: string;
  ddDone: boolean;
  diligence: { label: string; text: string; tone: "good" | "warn" | "bad" }[];
  revenue: number;
  growth: number;
  /** Auf allen Konten und in allen Depots, privat und in den Holdings. */
  konto: number;
  depot: number;
  cashFlow: number;
  runway: number;
  board: string[];
}

const GROUP_LABEL = Object.fromEntries(MAIL_GROUPS.map((g) => [g.id, g.label])) as Record<MailGroup, string>;

/** Eine Zeile der Liste: Absender, Betreff und der Anfang des Textes. */
function MailRow({ mail, active, onOpen, tag }: { mail: PostMail; active: boolean; onOpen: (m: PostMail) => void; tag?: string }) {
  return (
    <li>
      <button type="button" className={`inbox__item${active ? " is-active" : ""}${mail.read ? "" : " is-unread"}`} onClick={() => onOpen(mail)} aria-current={active}>
        <span className="inbox__from">
          {!mail.read && <span className="sr-only">Ungelesen: </span>}
          {mail.from}
        </span>
        <span className="inbox__subject">{mail.subject}</span>
        {!mail.task && <span className="inbox__teaser">{mail.teaser}</span>}
        <span className="inbox__meta">
          {mail.task && <span className={`tag${mail.task.urgent ? " tag--no" : ""}`}>{mail.task.due}</span>}
          {tag && <span className="inbox__when">{tag}</span>}
        </span>
      </button>
    </li>
  );
}

export function Inbox({
  mails,
  month,
  deals,
  initial,
  revision,
  buyers,
  ddDays,
  corporate,
  network,
}: {
  mails: PostMail[];
  /** Laufender Monat: Ältere, gelesene Post rückt nach unten. */
  month: number;
  deals: Record<string, DealView>;
  initial: string | null;
  revision: number;
  buyers: Buyers;
  ddDays: number;
  /** Open Konzern offer, active seats (id → name) and whether the maximum is reached. */
  corporate: { offer?: string; seats: Record<string, string>; full: boolean };
  network?: { favors: Record<string, FavorCard>; events: Record<string, EventCard> };
}) {
  const [selected, setSelected] = useState(initial);
  const [group, setGroup] = useState<MailGroup | null>(null);
  const { play, pending, error } = usePlay(revision);
  const mail = mails.find((m) => m.id === selected);

  const shown = group ? mails.filter((m) => m.group === group) : mails;
  const tasks = shown.filter((m) => m.task);
  const fresh = shown.filter((m) => !m.task && (m.month === month || !m.read));
  const older = shown.filter((m) => !m.task && m.month !== month && m.read);
  const sections = MAIL_GROUPS.map((g) => ({ ...g, mails: fresh.filter((m) => m.group === g.id) })).filter((g) => g.mails.length > 0);
  // „Weiter“ geht in der Reihenfolge der Liste zur nächsten ungelesenen Nachricht oder offenen Entscheidung.
  const order = [...tasks, ...sections.flatMap((g) => g.mails)];
  const at = order.findIndex((m) => m.id === selected);
  const next = [...order.slice(at + 1), ...order.slice(0, Math.max(0, at))].find((m) => !m.read || m.task);
  const unread = (list: PostMail[]) => list.filter((m) => !m.read);
  const info = unread(fresh);
  const readAll = (list: PostMail[]) => play({ type: "readMails", mailIds: unread(list).map((m) => m.id) });
  const deal = mail?.kind === "deal" && mail.startupId ? deals[mail.startupId] : undefined;

  const open = (m: PostMail) => {
    setSelected(m.id);
    if (!m.read) play({ type: "readMail", mailId: m.id });
  };

  if (mails.length === 0) return <p className="muted">Keine Post.</p>;

  return (
    <div className="inbox">
      <div className="inbox__side">
        <div className="inbox__filter" role="group" aria-label="Post nach Thema">
          <button type="button" aria-pressed={group === null} onClick={() => setGroup(null)}>
            Alle
          </button>
          {MAIL_GROUPS.filter((g) => mails.some((m) => m.group === g.id)).map((g) => {
            const n = mails.filter((m) => m.group === g.id && (!m.read || m.task)).length;
            return (
              <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
                {g.label}
                {n > 0 && <b>{n}</b>}
              </button>
            );
          })}
        </div>
        <div className="inbox__list">
          {tasks.length > 0 && (
            <section className="inbox__sec inbox__sec--task" aria-labelledby="post-tasks">
              <h2 id="post-tasks" className="inbox__h">
                Wartet auf dich <b>{tasks.length}</b>
              </h2>
              <ul>
                {tasks.map((m) => (
                  <MailRow key={m.id} mail={m} active={m.id === selected} onOpen={open} tag={m.weg ?? GROUP_LABEL[m.group]} />
                ))}
              </ul>
            </section>
          )}
          {info.length > 1 && (
            <button type="button" className="btn btn--sm btn--ghost inbox__all" disabled={pending} onClick={() => readAll(fresh)}>
              {`Alle ${info.length} Infos als gelesen markieren`}
            </button>
          )}
          {sections.map((g) => (
            <details key={g.id} className="inbox__sec" open={group !== null || g.mails.length <= 3 || g.mails.some((m) => m.id === initial)}>
              <summary className="inbox__h">
                <span>
                  {g.label}
                  <small>{g.hint}</small>
                </span>
                <b>{unread(g.mails).length > 0 ? `${unread(g.mails).length} neu` : g.mails.length}</b>
              </summary>
              <ul>
                {g.mails.map((m) => (
                  <MailRow key={m.id} mail={m} active={m.id === selected} onOpen={open} tag={m.weg ?? (m.month === month ? undefined : m.when)} />
                ))}
              </ul>
            </details>
          ))}
          {older.length > 0 && (
            <details className="inbox__sec" open={group !== null && order.length === 0}>
              <summary className="inbox__h">
                <span>Ältere Post</span>
                <b>{older.length}</b>
              </summary>
              <ul>
                {older.map((m) => (
                  <MailRow key={m.id} mail={m} active={m.id === selected} onOpen={open} tag={m.when} />
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>

      {mail && (
        <article className="inbox__read panel" aria-labelledby="mail-subject">
          <div className="inbox__top">
            <p className="eyebrow">
              {mail.weg ?? GROUP_LABEL[mail.group]} · {mail.from} · {mail.when}
            </p>
            {next && (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setSelected(next.id);
                  const done = [mail, next].filter((m) => !m.read).map((m) => m.id);
                  if (done.length > 0) play({ type: "readMails", mailIds: done });
                }}
              >
                {next.task ? "Nächste Entscheidung" : "Nächste Nachricht"}
              </button>
            )}
          </div>
          {error && (
            <p className="action__error" role="alert">
              {error}
            </p>
          )}
          <h2 id="mail-subject" className="panel__title panel__title--serif">
            {mail.subject}
          </h2>
          <p className="inbox__body">{mail.body}</p>
          {deal && <Deal deal={deal} revision={revision} buyers={buyers} ddDays={ddDays} />}
          {mail.exitId && (
            <Link className="btn btn--primary" href={`/verkauf/${mail.exitId}`}>
              Zum Verkauf
            </Link>
          )}
          {mail.action === "corporate" &&
            (() => {
              const id = mail.corporateOfferId ?? "nordhafen";
              if (corporate.offer === id)
                return (
                  <div className="deal__actions">
                    {corporate.full && <p className="notice">Du hast schon die Höchstzahl an Mandaten. Gib erst eines ab (Rücktritt auf der Seite des Konzerns).</p>}
                    <ActionButton action={{ type: "joinCorporate", accept: true }} revision={revision} days={ACTION_DAYS.joinCorporate} variant="primary" disabled={corporate.full}>
                      Mandat annehmen
                    </ActionButton>
                    <ActionButton action={{ type: "joinCorporate", accept: false }} revision={revision} variant="ghost">
                      Absagen
                    </ActionButton>
                  </div>
                );
              return (
                <p className="notice">
                  {corporate.seats[id] ? (
                    <>
                      Du sitzt im Aufsichtsrat. <Link href={`/firma/${id}`}>Zur {corporate.seats[id]}</Link>
                    </>
                  ) : (
                    "Die Anfrage ist beantwortet oder verfallen."
                  )}
                </p>
              );
            })()}
          {mail.action === "favor" && mail.favorId && <FavorAnswer favor={network?.favors[mail.favorId]} revision={revision} />}
          {mail.action === "event" && mail.eventId && <EventAnswer event={network?.events[mail.eventId]} revision={revision} />}
          {mail.kind === "gray" && (
            <Link className="btn btn--primary" href="/akte">
              Zur Akte
            </Link>
          )}
          {(mail.action === "vorstellung" || mail.action === "studio") && (
            <Link className="btn btn--primary" href="/studio">
              {mail.action === "studio" ? "Antwort geben" : "Zum Vorstellungstag"}
            </Link>
          )}
          {mail.action === "maulwurf" && (
            <Link className="btn btn--primary" href="/maulwurf">
              Herausfinden, wer es war
            </Link>
          )}
          {mail.action === "krise" && (
            <Link className="btn btn--primary" href="/krise">
              {mail.startupId ? "In den Krisenraum" : "Plan festlegen"}
            </Link>
          )}
          {(mail.action === "haus" || mail.action === "indizes") && mail.startupId && (
            <Link className="btn btn--primary" href={`/firma/${mail.startupId}#anteile`}>
              {mail.action === "haus" ? "Antworten" : "Zum Index"}
            </Link>
          )}
          {mail.action === "marke" && (
            <Link className="btn btn--primary" href="/marke">
              Zu deiner Marke
            </Link>
          )}
          {mail.action === "pe" && (
            <Link className="btn btn--primary" href="/private-equity">
              Zu Private Equity
            </Link>
          )}
          {mail.action === "villa" && (
            <Link className="btn btn--primary" href="/wohnen/bauen">
              Zu deinem Haus
            </Link>
          )}
          {mail.action === "hotel" && (
            <Link className="btn btn--primary" href="/hotels">
              Zu den Hotels
            </Link>
          )}
          {mail.action === "bau" && (
            <Link className="btn btn--primary" href="/bauen">
              Zu den Bauprojekten
            </Link>
          )}
          {(mail.action === "gipfel" || mail.action === "mond" || mail.action === "ehemalig") && (
            <Link className="btn btn--primary" href={mail.action === "gipfel" ? "/rangliste?liste=gipfel" : mail.action === "mond" ? "/mondprojekt" : "/rangliste?liste=talente"}>
              {mail.action === "mond" ? "Zum Mondprojekt" : "Antworten"}
            </Link>
          )}
          {mail.action === "kunden" && mail.startupId && (
            <Link className="btn btn--primary" href={`/firma/${mail.startupId}#kunden`}>
              Den Kunden antworten
            </Link>
          )}
          {mail.action === "engpass" && mail.startupId && (
            <Link className="btn btn--primary" href={`/firma/${mail.startupId}#wachstum`}>
              Zur Aufgabe
            </Link>
          )}
          {mail.action === "talent" && (
            <Link className="btn btn--primary" href="/rangliste?liste=talente">
              Im Blick ansehen
            </Link>
          )}
          {mail.action === "kreis" && (
            <Link className="btn btn--primary" href="/netzwerk#kreise">
              Antworten
            </Link>
          )}
          {mail.consortiumId && (
            <Link className="btn btn--primary" href={`/konsortium/${mail.consortiumId}`}>
              Zum Konsortium
            </Link>
          )}
          {mail.standortId && (
            <Link className="btn btn--primary" href={`/karte?ort=${mail.standortId}`}>
              Auf der Karte ansehen
            </Link>
          )}
          {mail.runde && (
            <Link className="btn btn--primary" href="/quartalsrunde">
              Zur Quartalsrunde
            </Link>
          )}
          {mail.listedId && (
            <Link className="btn btn--primary" href={`/boerse/${mail.listedId}`}>
              Zur Beteiligung
            </Link>
          )}
          {mail.roundId && (
            <Link className="btn btn--primary" href={`/gv/${mail.roundId}`}>
              Zur Gesellschafterversammlung
            </Link>
          )}
          {!mail.roundId &&
            mail.startupId &&
            (mail.kind === "shares" || mail.kind === "network") &&
            deals[mail.startupId]?.status === "offered" &&
            deals[mail.startupId]?.structured && (
              <Link className="btn" href={`/uebernahme/${mail.startupId}`}>
                Zur Übernahme
              </Link>
            )}
          {!mail.roundId && mail.startupId && (mail.kind === "shares" || mail.kind === "network") && deals[mail.startupId]?.status !== "offered" && (
            <Link className="btn" href={`/firma/${mail.startupId}#anteile`}>
              Zur Firma
            </Link>
          )}
        </article>
      )}
    </div>
  );
}

function Deal({ deal, revision, buyers }: { deal: DealView; revision: number; buyers: Buyers; ddDays: number }) {
  const [payer, setPayer] = useState(buyers.start);
  const cash = buyerFunds(buyers, payer);
  if (deal.status !== "offered") {
    const text: Record<StartupStatus, string> = {
      offered: "",
      active: "Du bist eingestiegen. Die Firma findest du im Portfolio.",
      declined: "Abgelehnt oder ausgelaufen.",
      dead: "Die Firma ist inzwischen insolvent.",
      exited: "Die Firma wurde verkauft.",
      sold: "Du hast deinen Anteil verkauft.",
      merged: "Die Firma ist in einer deiner anderen Firmen aufgegangen.",
    };
    return <p className="notice">{text[deal.status]}</p>;
  }
  return (
    <div className="deal">
      {deal.stage && (
        <p className="deal__stage">
          <span className="pill">{deal.stage}</span> <span className="muted small">{deal.sector}</span>
        </p>
      )}
      <div className="deal__terms">
        <span>
          <small>{deal.buyout ? "Kaufpreis" : "Ticket"}</small>
          <b>{eur(deal.ticket)}</b>
        </span>
        <span>
          <small>Anteil</small>
          <b>{deal.stake} %</b>
        </span>
        <span>
          <small>Bewertung (pre)</small>
          <b>{eur(deal.valuation)}</b>
        </span>
        <span>
          <small>Gültig bis</small>
          <b>{deal.expires}</b>
        </span>
      </div>
      <div className="deal__terms deal__terms--muted">
        <span>
          <small>Umsatz/Monat</small>
          <b>{eur(deal.revenue)}</b>
        </span>
        <span>
          <small>Wachstum im Jahr</small>
          <b>{pct(annualGrowth(deal.growth))}</b>
        </span>
        <span>
          <small>Cashflow/Monat</small>
          <b>{eur(deal.cashFlow)}</b>
        </span>
        <span>
          <small>Runway</small>
          <b>{runwayText(deal.runway)}</b>
        </span>
      </div>

      {deal.ddDone ? (
        <div className="dd">
          <p className="eyebrow">Ergebnis der Prüfung</p>
          <ul>
            {deal.diligence.map((d) => (
              <li key={d.label} className={`dd__fact dd__fact--${d.tone}`}>
                <b>{d.label}</b> {d.text}
              </li>
            ))}
          </ul>
          <p className="muted small">Im Beirat sitzen: {deal.board.join(", ")}.</p>
        </div>
      ) : (
        <p className="muted">Eine Prüfung (Due Diligence) zeigt, was hinter den Zahlen steckt: Kosten, Team, Wettbewerb. Wer blind investiert, erfährt es später im Beirat.</p>
      )}
      {deal.structured && (
        <p className="notice">
          Nachfolge: Bewertet nach EBITDA. Vor dem Kauf prüfst du Zahlen, Verträge, Steuern und Markt; finanziert wird mit Bankkredit in der Firma, Verkäuferdarlehen und Earn-out.
          {!deal.canBuyout && ` Firmen übernehmen kannst du ab ${BUYOUT_REPUTATION} Ruf.`}
        </p>
      )}
      {deal.structured && <Reicht preis={deal.ticket} konto={deal.konto} depot={deal.depot} />}
      {deal.buyout && !deal.structured && (
        <p className="notice">
          Nachfolge: Du kaufst die Mehrheit von der Inhaberfamilie. Mit der Mehrheit schüttet die Firma jedes Quartal aus, was sie nicht braucht. Ein Kaufkredit über 40 % läuft
          acht Jahre über dein Konto.
          {!deal.canBuyout && ` Firmen übernehmen kannst du ab ${BUYOUT_REPUTATION} Ruf.`}
        </p>
      )}
      {deal.fundMatch > 0 && <p className="notice">Dein Fonds investiert bis zu {eur(deal.fundMatch)} mit, zum selben Preis wie du.</p>}
      {!deal.structured && <BuyerSelect revision={revision} buyers={buyers} value={payer} onChange={setPayer} amount={deal.ticket - (deal.buyout ? deal.loan : 0)} />}

      <div className="deal__actions">
        {!deal.ddDone && !deal.structured && (
          <Link href={`/pruefung/${deal.id}`} className="btn">
            Due Diligence mit der CFO
          </Link>
        )}
        {deal.structured ? (
          <Link href={`/uebernahme/${deal.id}`} className="btn btn--primary">
            Prüfen und Übernahme strukturieren
          </Link>
        ) : deal.buyout ? (
          <>
            <ActionButton
              action={{ type: "buyout", startupId: deal.id, leverage: true, payer }}
              revision={revision}
              days={ACTION_DAYS.buyout}
              variant="primary"
              disabled={!deal.canBuyout || cash < deal.ticket - deal.loan}
            >
              {`Mit Kaufkredit: ${eur(deal.ticket - deal.loan)} selbst, ${eur(deal.loan)} Bank`}
            </ActionButton>
            <ActionButton
              action={{ type: "buyout", startupId: deal.id, leverage: false, payer }}
              revision={revision}
              days={ACTION_DAYS.buyout}
              disabled={!deal.canBuyout || cash < deal.ticket}
            >
              {`Ganz aus eigenem Geld: ${eur(deal.ticket)}`}
            </ActionButton>
          </>
        ) : (
          <>
            <ActionButton action={{ type: "invest", startupId: deal.id, payer }} revision={revision} days={ACTION_DAYS.invest} variant="primary" disabled={cash < deal.ticket}>
              {cash < deal.ticket ? "Kapital reicht nicht" : `Für ${eur(deal.ticket)} einsteigen`}
            </ActionButton>
            {cash >= Math.round(deal.ticket / 2 / 1000) * 1000 && (
              <ActionButton action={{ type: "invest", startupId: deal.id, size: "half", payer }} revision={revision} days={ACTION_DAYS.invest}>
                {`Halbes Ticket: ${eur(Math.round(deal.ticket / 2 / 1000) * 1000)} für ${(deal.stake / 2).toLocaleString("de-DE")} %`}
              </ActionButton>
            )}
          </>
        )}
        <ActionButton action={{ type: "decline", startupId: deal.id }} revision={revision} variant="ghost">
          Absagen
        </ActionButton>
      </div>
    </div>
  );
}

/** A contact asks for a favour: yes costs days, money or a little risk; no cools the relationship. */
function FavorAnswer({ favor, revision }: { favor?: FavorCard; revision: number }) {
  if (!favor) return <p className="notice">Diese Bitte ist erledigt oder verstrichen.</p>;
  return (
    <div className="net-answer">
      <div className="net-answer__head">
        <NetAvatar name={favor.contactName} ring={favor.ring} size="sm" />
        <b>{favor.contactName}</b>
        <FavorDue favor={favor} />
      </div>
      <FavorFacts favor={favor} />
      <FavorButtons favor={favor} revision={revision} />
    </div>
  );
}

/** An invitation: go (with or without a talk) or decline. */
function EventAnswer({ event, revision }: { event?: EventCard; revision: number }) {
  if (!event) return <p className="notice">Diese Veranstaltung ist vorbei.</p>;
  return (
    <div className="net-answer">
      {event.status === "invited" && (
        <>
          <div className="net-answer__head">
            <span className="nt-due">{event.month}</span>
          </div>
          <EventFacts event={event} />
          {event.womit && <WomitWahl v={event.womit} revision={revision} />}
          <GuestStack event={event} />
        </>
      )}
      <EventButtons event={event} revision={revision} />
    </div>
  );
}

/** Kannst du dir das leisten? Etwa 45 % des Preises zahlst du selbst, mit einem Fonds als Partner rund 28 %. */
function Reicht({ preis, konto, depot }: { preis: number; konto: number; depot: number }) {
  const selbst = preis * 0.45;
  const frei = konto + depot;
  return (
    <p className="notice">
      Du brauchst etwa {eur(selbst)} eigenes Geld. Auf deinen Konten liegen {eur(konto)}, in deinen Depots {eur(depot)}.{" "}
      {selbst <= konto
        ? "Das reicht mit Bank und Verkäuferdarlehen."
        : selbst <= frei
          ? "Das reicht, wenn du Wertpapiere verkaufst oder dir auf das Depot Geld leihst." : preis * 0.28 <= frei ? "Allein reicht das nicht. Mit einem Fonds als Partner geht es." : "Das ist im Moment zu groß für dich."}
    </p>
  );
}
