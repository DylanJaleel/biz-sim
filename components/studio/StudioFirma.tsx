import Link from "next/link";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import { familyRead, investingFundRead, LPAC_TITLE } from "@/lib/game/funds";
import { kasseVon } from "@/lib/game/scout";
import { milestone, nextTranche, offeneFrage, trancheAmount, zahlerVon } from "@/lib/game/studio";
import { MACKE } from "@/lib/game/studio-team";
import type { GameState, Startup } from "@/lib/game/types";

const ZULETZT = 3;

/** Eine Firma im Aufbau: erst die offene Frage, dann Schritte, Team und was bisher war. */
export function StudioFirma({ s, state, revision, daysLeft }: { s: Startup; state: GameState; revision: number; daysLeft: number }) {
  const st = s.studio!;
  const frage = offeneFrage(state, s);
  const i = nextTranche(s);
  const ms = i > 0 ? milestone(s, i) : null;
  const kasse = kasseVon(state, zahlerVon(state, s));
  const pilot = state.startups.find((x) => x.id === st.pilot?.firma && x.status === "active");
  const fund = investingFundRead(state);
  const vote = st.fundVote ? familyRead(state).votes.find((v) => v.id === st.fundVote) : undefined;
  const verlauf = [...(st.verlauf ?? [])].reverse();
  const zeile = (v: (typeof verlauf)[number], k: number) => (
    <li key={`${v.month}-${k}`}>
      <small>{monthLabel(v.month)}</small> {v.text}
    </li>
  );
  return (
    <li className="studio-firm">
      <div className="studio-firm__head">
        <Link href={`/firma/${s.id}`}>
          <b>{s.name}</b>
        </Link>
        <span className="muted small">
          {s.tagline} · seit {monthLabel(st.founded)} · dein Anteil {pct(s.stake / 100, 1)}
        </span>
      </div>

      {frage && (
        <div className="weiche">
          <p className="eyebrow">Das Team wartet · bis {monthLabel(frage.bis)}</p>
          <h3>{frage.titel}</h3>
          <p>{frage.text}</p>
          <ul>
            {frage.antworten.map((a) => (
              <li key={a.id}>
                <span>
                  <b>{a.label}</b>
                  <small>
                    {a.text}
                    {a.kostet ? ` Kostet ${eur(a.kostet)}.` : ""}
                    {a.kostet && kasse < a.kostet ? " So viel ist gerade nicht da." : ""}
                  </small>
                </span>
                <ActionButton
                  action={{ type: "studio", move: "antwort", startupId: s.id, wahl: a.id }}
                  revision={revision}
                  size="sm"
                  days={a.tage}
                  disabled={(a.kostet ?? 0) > kasse || (a.tage ?? 0) > daysLeft}
                >
                  So machen
                </ActionButton>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ol className="tranches">
        {st.tranches.map((t, k) => {
          const m = milestone(s, k);
          return (
            <li key={m.label} className={t.released !== undefined ? "is-done" : k === i ? "is-next" : undefined}>
              <b>{m.label}</b>
              <small>{t.released !== undefined ? `${eur(t.amount ?? 0)} · ${monthLabel(t.released)}` : `dann ${eur(trancheAmount(s, k))}`}</small>
              {t.released === undefined && (
                <span className="meter" aria-label={m.text}>
                  <i style={{ width: `${Math.round(m.progress * 100)}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {ms && (
        <p className="small">
          Nächster Schritt „{ms.label}“: {ms.text}.{" "}
          {st.stopp ? "Du hast den Geldhahn zugedreht, es fließt nichts mehr." : ms.done && kasse < trancheAmount(s, i) ? "Erreicht, aber dort fehlt das Geld." : "Ist er erreicht, fließt das Geld von selbst."}{" "}
          <ActionButton action={{ type: "studio", move: "hahn", startupId: s.id }} revision={revision} size="sm" variant="ghost">
            {st.stopp ? "Geldhahn wieder öffnen" : "Geldhahn zudrehen"}
          </ActionButton>
        </p>
      )}
      <dl className="zuk__werte">
        <div>
          <dt>Umsatz im Monat</dt>
          <dd>{eur(s.metrics.revenue)}</dd>
        </div>
        <div>
          <dt>Kasse</dt>
          <dd>{eur(s.metrics.cash)}</dd>
        </div>
        <div>
          <dt>Stimmung</dt>
          <dd>{Math.round(s.metrics.morale)} von 100</dd>
        </div>
        <div>
          <dt>Erster Kunde</dt>
          <dd>
            {pilot ? pilot.name : "keiner"}
            {pilot && <small> {st.pilot!.spart ? `spart ${eur(st.pilot!.spart)} im Monat` : "testet noch"}</small>}
          </dd>
        </div>
      </dl>
      {st.team && (
        <p className="small muted">
          {st.team.map((p) => `${p.name}: ${MACKE[p.macke].label}`).join(" · ")}
        </p>
      )}
      {verlauf.length > 0 && (
        <div className="studio-firm__verlauf">
          <ul>{verlauf.slice(0, ZULETZT).map(zeile)}</ul>
          {verlauf.length > ZULETZT && (
            <details className="more-past">
              <summary>{verlauf.length - ZULETZT} ältere Entscheidungen</summary>
              <ul>{verlauf.slice(ZULETZT).map(zeile)}</ul>
            </details>
          )}
        </div>
      )}
      {(vote || fund) && (
        <p className="small muted studio-firm__fund">
          {vote ? (
            <>
              {LPAC_TITLE.studio}: {vote.status === "open" ? <Link href="/fonds">liegt beim Investorenbeirat</Link> : vote.result}
            </>
          ) : (
            <>
              {fund!.name} könnte mitfinanzieren. Weil das deine eigene Firma ist, muss der Investorenbeirat (LPAC) zustimmen.{" "}
              <ActionButton action={{ type: "studio", move: "fundAsk", startupId: s.id }} revision={revision} size="sm" variant="ghost">
                Fonds fragen
              </ActionButton>
            </>
          )}
        </p>
      )}
    </li>
  );
}
