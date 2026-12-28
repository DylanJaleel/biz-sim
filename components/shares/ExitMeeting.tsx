"use client";

import { HAUS } from "@/lib/haus";
import Link from "next/link";
import { useState } from "react";
import { VorOrt } from "@/components/game/VorOrt";
import type { AnreiseView } from "@/lib/anreise-view";
import { HOLDER_LABEL } from "@/lib/game/captable";
import { ACTION_DAYS, IPO_LOCKUP } from "@/lib/game/config";
import type { ExitChoice, GvBallot } from "@/lib/game/types";
import type { ExitView } from "@/lib/game/views";
import { DeinErloes, Kaufgespraech, Schritte } from "./Kaufgespraech";
import { TeilBoerse } from "@/components/company/Notiert";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { BallotSpeech, GvStage, useReveal, type Seat } from "./GvStage";
import { fmtPct, HOLDER_COLOR, initialsOf } from "./holders";

// Ein Käufer will die ganze Firma. Die Gesellschafterversammlung stimmt ab,
// das Geld fließt durch den Wasserfall: Präferenzen zuerst, dann nach Anteilen.

const STATUS_TEXT: Record<ExitView["offer"]["status"], string> = {
  open: "Offen",
  negotiating: "In Verhandlung",
  accepted: "Verkauft",
  rejected: "Abgelehnt",
  withdrawn: "Zurückgezogen",
};

export function ExitMeeting({ view, revision, anreise }: { view: ExitView; revision: number; anreise: AnreiseView }) {
  const { offer } = view;
  const open = offer.status === "open";
  const { play, pending, error } = usePlay(revision);
  const ballots: GvBallot[] = offer.ballots ?? [];
  const { revealed, start, voting, current, finished, yes, no } = useReveal(ballots, !open);
  const negotiated = offer.choice === "negotiate";
  // Erst reden und prüfen, dann stimmen die Gesellschafter ab.
  const gespraech = open && offer.phase === "gespraech";

  const [hin, setHin] = useState(anreise.sperre === null && (anreise.geplant || anreise.nah));
  const extra = hin ? anreise.tage : 0;
  const decide = (choice: ExitChoice) => play({ type: "exit", exitId: offer.id, choice, ...(hin ? { vorOrt: true } : {}) }, choice === "negotiate" ? undefined : start);

  const seats: Seat[] = voting
    ? ballots.map((b, i) => ({ ...b, vote: i < revealed ? b.vote : undefined }))
    : [
        { id: "you", name: HAUS, kind: "you", pct: view.stake },
        ...[...view.holders].sort((a, b) => b.pct - a.pct).map((h) => ({ id: h.id, name: h.name, kind: h.kind, pct: h.pct })),
      ];
  const mine = view.payouts.find((p) => p.id === "you")?.amount ?? 0;
  const team = view.teamCarry.reduce((sum, t) => sum + t.amount, 0);
  const net = mine + view.carry - team;
  const ratio = offer.price / Math.max(1, view.value);
  const tooBusy = open && view.daysLeft < ACTION_DAYS.exit;
  const payouts = [...view.payouts].sort((a, b) => b.amount - a.amount);

  return (
    <div className={offer.kaeufer && open && !voting ? "gv gv--kauf" : "gv"}>
      <header className="room__header">
        <nav className="crumbs" aria-label="Pfad">
          <Link href="/">Büro</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/firma/${view.startupId}`}>{view.startupName}</Link>
          <span aria-hidden="true">/</span>
          <span>Verkauf</span>
        </nav>
        <h1 className="room__title">{offer.ipo ? `${view.startupName} kann an die Börse` : offer.kaeufer && offer.kaeufer.length > 1 && open ? `${offer.kaeufer.length === 2 ? "Zwei" : "Drei"} wollen ${view.startupName} kaufen` : `${offer.buyer} will ${view.startupName} kaufen`}</h1>
        {offer.kaeufer && open && <Schritte view={view} />}
        <p className="room__motion">
          {offer.ipo
            ? `Die Banken trauen sich eine Bewertung von ${eur(offer.price)} zu. Die Hälfte deines Erlöses bekommst du sofort, die andere Hälfte deiner Aktien ist ${IPO_LOCKUP} Monate gesperrt und folgt bis dahin dem Markt.`
            : `Für die ganze Firma bietet ${offer.buyer} ${eur(offer.price)}. Das ist ${ratio >= 1 ? `${fmtPct((ratio - 1) * 100)} mehr` : `${fmtPct((1 - ratio) * 100)} weniger`} als der heutige Wert.`}{" "}
          {view.kontrolle >= 75 && !offer.ipo ? `Mit ${fmtPct(view.kontrolle)} der Stimmen nimmst du alle anderen mit.` : "Jedes Prozent der Firma hat eine Stimme."}
        </p>
        {offer.kaeufer && open ? null : offer.bids ? (
          <ol className="gebote" aria-label="Alle Gebote">
            {offer.bids.map((b, i) => (
              <li key={b.name} className={i === 0 ? "is-best" : undefined}>
                <b>{b.name}</b>
                <strong>{eur(b.price)}</strong>
                <span>„{b.reason}“</span>
              </li>
            ))}
          </ol>
        ) : (
          offer.reason && (
            <blockquote className="kaufgrund">
              „{offer.reason}“<cite>{offer.buyer}</cite>
            </blockquote>
          )
        )}
        <div className="gv__terms">
          <span>
            <small>{offer.ipo ? "Bewertung" : "Kaufpreis"}</small>
            <b>{eur(offer.price)}</b>
          </span>
          <span>
            <small>Heutiger Wert</small>
            <b>{eur(view.value)}</b>
          </span>
          <span>
            <small>Dein Anteil</small>
            <b>{fmtPct(view.stake)}</b>
          </span>
          <span>
            <small>Du bekämst vor Steuer</small>
            <b>{eur(net)}</b>
          </span>
          {view.tax && (
            <span>
              <small>{view.tax.holding ? "Nach Steuer (in der Holding)" : "Nach Steuer"}</small>
              <b>{eur(view.tax.net)}</b>
            </span>
          )}
          {!open && <span className={`tag ${offer.status === "accepted" ? "tag--go" : "tag--no"}`}>{STATUS_TEXT[offer.status]}</span>}
        </div>
      </header>

      <div className="room__body">
        <div className="room__stage">
          {gespraech && !voting && <Kaufgespraech view={view} revision={revision} anreise={anreise} />}
          {!(gespraech && !voting) && <GvStage
            seats={seats}
            voting={voting}
            finished={finished}
            approved={offer.status === "accepted"}
            current={current}
            yes={yes}
            no={no}
            idle={offer.ipo ? "Börsengang?" : "Verkaufen?"}
            label="Halbrund aus 100 Anteilen: wer dem Verkauf zustimmt"
          />}
          {open && !voting && offer.phase === "vertrag" && <Kaufgespraech view={view} revision={revision} anreise={anreise} />}
          {open && !voting && view.teilWege && <TeilBoerse wege={view.teilWege} startupId={view.startupId} revision={revision} daysLeft={view.daysLeft} />}
          {!(gespraech && !voting) && <section className="panel waterfall" aria-labelledby="wf-title">
            <p className="eyebrow">Wasserfall</p>
            <h2 id="wf-title" className="panel__title">
              Wer bekommt was?
            </h2>
            <p className="muted">
              Wer in Runden Geld gegeben hat, bekommt es zuerst zurück, oder nimmt seinen Anteil, wenn der mehr bringt. Der Rest wird nach Prozenten verteilt.
            </p>
            <ul className="waterfall__list">
              {payouts.map((p) => (
                <li key={p.id} className={p.id === "you" ? "is-you" : undefined} style={{ ["--member" as string]: HOLDER_COLOR[p.kind] }}>
                  <span className="gv__avatar">{initialsOf(p.name)}</span>
                  <span className="waterfall__name">
                    {p.name}
                    <small>
                      {HOLDER_LABEL[p.kind]} · {fmtPct(p.pct)}
                      {p.pref > 0 && ` · Präferenz ${eur(p.pref)}`}
                    </small>
                  </span>
                  <span className="waterfall__bar" aria-hidden="true">
                    <i style={{ width: `${Math.min(100, (p.amount / Math.max(1, offer.price)) * 100)}%` }} />
                  </span>
                  <b>{eur(p.amount)}</b>
                </li>
              ))}
            </ul>
            {view.carry > 0 && <p className="notice">Dazu kommt dein Carry aus dem Syndikat: {eur(view.carry)}.</p>}
            {team > 0 && (
              <p className="notice">
                Carry für dein Team, aus deinem Erlös: {view.teamCarry.map((t) => `${t.name} ${eur(t.amount)}`).join(", ")}. Operating Partner verdienen am Wertzuwachs der Firmen
                mit, die sie betreut haben.
              </p>
            )}
            {view.tax && view.tax.gain > 0 && (
              <p className={view.tax.holding ? "notice notice--good" : "notice"}>
                {view.tax.holding
                  ? `Steuer: Die ${view.tax.holding} zahlt nach § 8b KStG rund ${eur(view.tax.tax)} auf ${eur(view.tax.gain)} Gewinn, privat wären es rund ${eur(view.tax.privateTax)}. Das Geld bleibt in der Holding.`
                  : `Steuer: rund ${eur(view.tax.tax)} auf ${eur(view.tax.gain)} Gewinn (${view.tax.kind === "stake" ? "60 % zum persönlichen Satz" : "Abgeltungsteuer"}), fällig mit dem Steuerbescheid.`}
                {view.tax.lockTax > 0 ? ` Sperrfrist läuft noch: rund ${eur(view.tax.lockTax)} privat auf den Einbringungsgewinn.` : ""}{" "}
                <Link href="/steuern">Steuern</Link>
              </p>
            )}
            {view.dragAlong && <p className="notice notice--good">Mitverkaufspflicht (Drag-along): Alle Mitgesellschafter verkaufen mit, der Käufer bekommt 100 %.</p>}
            {view.holdout > 0 && (
              <p className="notice notice--warn">
                Ohne Mitverkaufspflicht hat der Käufer {Math.round(view.holdout * 100)} % abgezogen: Die Mitgesellschafter könnten ihre Anteile behalten. Eine Zwischenholding mit
                Gesellschaftervereinbarung hätte das verhindert.
              </p>
            )}
          </section>}
        </div>

        <aside className="room__side">
          {current && current.reason && !finished && <BallotSpeech ballot={current} />}

          {open && !voting && (
            <section className="panel choice" aria-labelledby="exit-choice">
              <p className="eyebrow">Deine Entscheidung</p>
              <h2 id="exit-choice" className="panel__title">
                Verkaufen?
              </h2>
              <p>
                Bei diesem Preis bekommst du {eur(net)} für deinen Anteil von {fmtPct(view.stake)}. {gespraech ? "Verhandelt und geprüft wird zuerst, dann unterschreibst du." : "Danach ist die Firma nicht mehr in deinem Portfolio."}
              </p>
              {offer.kaeufer && <DeinErloes view={view} />}
              {!tooBusy && !gespraech && <VorOrt revision={revision} v={anreise} frage="Wie nimmst du teil?" value={hin} onChange={setHin} />}
              {tooBusy ? (
                <p className="notice notice--warn">Die Versammlung kostet {ACTION_DAYS.exit} Tage. Ohne dich stimmen die anderen am Monatsende ab.</p>
              ) : (
                <div className="exit__buttons">
                  {!gespraech && <button type="button" className="btn btn--primary btn--lg" onClick={() => decide("accept")} disabled={pending}>
                    {offer.kaeufer ? "Unterschreiben" : "Zustimmen"} · {ACTION_DAYS.exit + extra} Tage
                  </button>}
                  {!negotiated && !offer.kaeufer && (
                    <button type="button" className="btn btn--lg" onClick={() => decide("negotiate")} disabled={pending || view.daysLeft < ACTION_DAYS.negotiate}>
                      Nachverhandeln · {ACTION_DAYS.negotiate + extra} {ACTION_DAYS.negotiate + extra === 1 ? "Tag" : "Tage"}
                    </button>
                  )}
                  <button type="button" className="btn btn--lg" onClick={() => decide("reject")} disabled={pending}>
                    Ablehnen · {ACTION_DAYS.exit + extra} Tage
                  </button>
                </div>
              )}
              {pending && <p className="muted">Die Versammlung tagt…</p>}
              {error && (
                <p className="action__error" role="alert">
                  {error}
                </p>
              )}
              <p className="choice__hint">
                {offer.kaeufer
                  ? "Antwortest du gar nicht, kaufen sie woanders und fragen dich beim nächsten Mal nicht mehr."
                  : negotiated
                  ? "Der Käufer hat nachgelegt. Ein zweites Mal verhandelt er nicht."
                  : "Nachverhandeln bringt vielleicht 15 % mehr. Manchmal steigt der Käufer aber aus, und die Gründung ist enttäuscht."}{" "}
                {view.kontrolle <= 50 && "Auch wenn du ablehnst, kann die Mehrheit der anderen verkaufen."}
              </p>
            </section>
          )}

          {finished && (
            <section className="panel" aria-labelledby="exit-result">
              <p className="eyebrow">Ergebnis</p>
              <h2 id="exit-result" className="panel__title panel__title--serif">
                {offer.status === "accepted" ? (offer.ipo ? `${view.startupName} ist an der Börse` : `${view.startupName} ist verkauft`) : "Die Firma bleibt eigenständig"}
              </h2>
              <p>
                {offer.status === "accepted"
                  ? `${eur(offer.kaeufer ? view.teile.jetzt : net)} gehen auf dein Konto.${view.teile.spaeter > 0 ? ` ${eur(view.teile.spaeter)} können in zwei Jahren folgen.` : ""}${view.teile.rest > 0 ? ` Ein Anteil im Wert von ${eur(view.teile.rest)} bleibt dir.` : ""} ${view.carry > 0 ? `Davon ${eur(view.carry)} Carry aus dem Syndikat.` : ""}${team > 0 ? ` Abzüglich ${eur(team)} Carry für dein Team.` : ""}`
                  : "Die Mehrheit der Anteile hat gegen den Verkauf gestimmt. Der Käufer zieht weiter."}
              </p>
              <div className="verdict__actions">
                <Link className="btn btn--primary" href="/portfolio">
                  Zum Portfolio
                </Link>
                <Link className="btn" href="/">
                  Ins Büro
                </Link>
              </div>
            </section>
          )}

          {offer.status === "withdrawn" && (
            <section className="panel">
              <p className="eyebrow">Ergebnis</p>
              <h2 className="panel__title panel__title--serif">{offer.buyer} ist ausgestiegen</h2>
              <p>Das Angebot ist vom Tisch. Die Firma bleibt in deinem Portfolio.</p>
              <Link className="btn" href={`/firma/${view.startupId}`}>
                Zur Firma
              </Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
