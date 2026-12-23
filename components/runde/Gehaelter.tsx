import Link from "next/link";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { currentGame } from "@/lib/current-game";
import { gehaelterView } from "@/lib/runde-view";
import { Balken, Gesicht } from "./Gesicht";

// Alle, die du selbst jeden Monat bezahlst, deine Assistenz und die Quartalsrunde.

const GRUPPEN = [
  { id: "firmen", name: "Für deine Firmen" },
  { id: "buero", name: "Büro und Beratung" },
  { id: "privat", name: "Zuhause und unterwegs" },
] as const;

export async function Gehaelter() {
  const { state, revision } = await currentGame();
  const v = gehaelterView(state);
  const a = v.assistenz;
  return (
    <div className="page gehaelter">
      <header className="page__head">
        <p className="eyebrow">Holding · Team & Gehälter</p>
        <h1 className="page__title">Wer für dich arbeitet</h1>
        <p className="page__lead">Hier stehen alle, die du selbst bezahlst. Die Leute in deinen Firmen stehen in deren Büchern.</p>
      </header>

      <section className="kpis" aria-label="Gehälter in Zahlen">
        <div>
          <small>Im Monat</small>
          <b>{eur(v.summe)}</b>
          <span>{eur(v.summe * 12)} im Jahr</span>
        </div>
        <div>
          <small>Auf der Liste</small>
          <b>{v.koepfe}</b>
          <span>{v.koepfe === 1 ? "Stelle" : "Stellen"}</span>
        </div>
        <div>
          <small>Einnahmen im letzten Monat</small>
          <b>{eur(v.ein)}</b>
          <span>{v.ein > 0 ? `Gehälter sind ${Math.round((v.summe / v.ein) * 100)} % davon` : "noch kein Abschluss"}</span>
        </div>
      </section>

      <section className="panel gehaelter__runde" aria-labelledby="g-runde">
        <div>
          <h2 id="g-runde" className="panel__title">
            Quartalsrunde
          </h2>
          <p className="muted">
            {v.runde.offen
              ? "Alle sitzen am Tisch und warten auf dich. Die Runde gilt bis zum Monatsende."
              : v.runde.teilnehmer === 0
                ? "Sobald jemand für dich arbeitet und Firmen betreut, berichtet er dir einmal im Quartal."
                : `Die nächste steht im ${v.runde.naechste} an. ${v.runde.letzte ? `Zuletzt saßt ihr im ${v.runde.letzte} zusammen.` : "Du kannst sie auch vorziehen."}`}
          </p>
          {v.runde.ziele.length > 0 && (
            <ul className="gehaelter__ziele">
              {v.runde.ziele.map((z) => (
                <li key={z.firma + z.was}>
                  <b>{z.firma}</b> {z.ziel}
                  <small>{z.was}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
        {v.runde.offen ? (
          <Link href="/quartalsrunde" className="btn btn--primary">
            In den Sitzungssaal
          </Link>
        ) : (
          v.runde.teilnehmer > 0 && (
            <span className="action">
              <ActionButton action={{ type: "runde", move: "einberufen" }} revision={revision} disabled={v.runde.sperre !== null}>
                Jetzt einberufen
              </ActionButton>
              {v.runde.sperre && <span className="muted small">{v.runde.sperre}</span>}
            </span>
          )
        )}
      </section>

      <div className="gehaelter__zwei">
        <section className="panel" aria-labelledby="g-liste">
          <h2 id="g-liste" className="panel__title">
            Gehaltsliste
          </h2>
          {v.liste.length === 0 && <p className="muted">Noch bezahlst du niemanden.</p>}
          {GRUPPEN.map((g) => {
            const zeilen = v.liste.filter((z) => z.gruppe === g.id);
            return zeilen.length === 0 ? null : (
              <div key={g.id}>
                <h3>{g.name}</h3>
                <ul className="gehaelter__liste">
                  {zeilen.map((z) => (
                    <li key={z.id}>
                      <Link href={z.href}>
                        <b>{z.name}</b>
                        <small>{z.rolle}</small>
                      </Link>
                      <span>{eur(z.betrag)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>

        <section className="panel" aria-labelledby="g-auf">
          <h2 id="g-auf" className="panel__title">
            {a ? `Was ${a.name} auffällt` : "Deine Assistenz"}
          </h2>
          {a ? (
            <>
              <div className="gehaelter__person">
                <Gesicht figur={a.figur} gross={64} />
                <span>
                  <b>{a.name}</b>
                  <small>
                    {a.rolle}, seit {a.seit}
                  </small>
                  <small>
                    {a.tage === 0 ? "Lernt noch, spart dir noch keinen Tag" : `Spart dir ${a.tage === 1 ? "einen Tag" : `${a.tage} Tage`} im Monat`}
                    {a.buendelt ? ", plant deine Reisen gerade in Blöcken" : ""}
                  </small>
                </span>
              </div>
              <label className="gehaelter__trust">
                Vertrauen <b>{a.vertrauen}</b>
                <Balken wert={a.vertrauen} warn={a.vertrauen < 35} />
              </label>
              {v.auffaellig.length === 0 ? (
                <p className="muted">Nichts. Jeder hat zu tun, und niemand trägt zu viel.</p>
              ) : (
                <ul className="gehaelter__auf">
                  {v.auffaellig.map((x) => (
                    <li key={x.id}>{x.text}</li>
                  ))}
                </ul>
              )}
              <p className="muted small">{a.stufe === 0 ? "Wer lange gut mit dir arbeitet, übernimmt mehr: zuerst mit Vollmacht, später leitet er dein Büro." : a.stufe === 1 ? "Kleinigkeiten erledigt sie ohne dich." : "Führt dein Büro und ist am Zuwachs deines Vermögens beteiligt."}</p>
              <ActionButton action={{ type: "assistenz", move: "entlassen" }} revision={revision} size="sm" variant="ghost">
                Entlassen, ein Monatsgehalt Abfindung
              </ActionButton>
            </>
          ) : (
            <>
              <p className="muted">Hält dir den Rücken frei, legt nahe Termine auf eine Reise, führt diese Liste und sagt dir, was darin nicht stimmt.</p>
              <ul className="gehaelter__bewerber">
                {v.bewerber.map((b) => (
                  <li key={b.id}>
                    <Gesicht figur={b.figur} gross={56} />
                    <div>
                      <b>
                        {b.name}, {b.alter}
                      </b>
                      <p>{b.vita}</p>
                      <p>
                        <span className="is-plus">{b.kann}.</span> {b.aber}.
                      </p>
                      <small>
                        {eur(b.gehalt)} im Monat, {b.haus ? "Ablöse" : "Vermittlung"} {eur(b.kosten)}
                      </small>
                      <ActionButton action={{ type: "assistenz", move: "einstellen", id: b.id }} revision={revision} days={1} size="sm" variant="primary" disabled={b.sperre !== null}>
                        Einstellen
                      </ActionButton>
                      {b.sperre && <small>{b.sperre}</small>}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
