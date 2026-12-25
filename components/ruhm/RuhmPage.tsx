import Link from "next/link";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Balken } from "@/components/runde/Gesicht";
import { currentGame } from "@/lib/current-game";
import { ruhmView, type RuhmView } from "@/lib/ruhm-view";
import { Einfluss } from "./Einfluss";
import { Vorgang } from "./Vorgang";

// Bekanntheit: dein Titelblatt, was es dir bringt, was es dich kostet und wer gerade etwas von dir will.

function Titelblatt({ t, nr }: { t: RuhmView["titel"]; nr: number }) {
  return (
    <figure className={`titelblatt${nr === 0 ? " is-leer" : ""}`}>
      <div className="titelblatt__kopf">Kapital &amp; Köpfe</div>
      <figcaption>
        <strong>{t.zeile}</strong>
        {nr === 0 ? <span>Kaufe, verkaufe und zeig dich. Ab 10 Mio. € Vermögen wird man auf dich aufmerksam.</span> : t.unter.map((u) => <span key={u}>{u}</span>)}
        {t.platz !== null && <em>Platz {t.platz} der Reichsten im Land, geschätzt</em>}
      </figcaption>
    </figure>
  );
}

function Stand({ v }: { v: RuhmView }) {
  return (
    <section className="panel ruhm__stand" aria-labelledby="stand-title">
      <h2 id="stand-title" className="panel__title">
        {v.stufe.name}
      </h2>
      <p>{v.stufe.neu}</p>
      <dl className="ruhm__zahlen">
        <div>
          <dt>Bekanntheit</dt>
          <dd>{v.wert} von 100</dd>
        </div>
        <div>
          <dt>Einfluss</dt>
          <dd>
            {v.einfluss.hat}
            {v.einfluss.max > 0 && <small> {v.einfluss.hat >= v.einfluss.max ? "voll, nutze ihn" : `+${v.einfluss.monat.toLocaleString("de-DE")} im Monat bis ${v.einfluss.max}`}</small>}
          </dd>
        </div>
      </dl>
      {v.wirkung.length > 0 && (
        <ul className="taten">
          {v.wirkung.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {v.naechste && (
        <div className="ruhm__naechste">
          <h3>Als Nächstes: {v.naechste.name}</h3>
          <p className="muted small">{v.naechste.neu}</p>
          {v.naechste.bedingungen.map((b) => (
            <p key={b.text} className={b.da ? "is-da" : undefined}>
              <span>{b.text}</span>
              <Balken wert={b.anteil * 100} />
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

function Leben({ v, revision }: { v: RuhmView; revision: number }) {
  const { an, sperre } = v.still;
  return (
    <section className="panel" aria-labelledby="leben-title">
      <h2 id="leben-title" className="panel__title">
        Gesehen werden oder nicht
      </h2>
      <ul className="teil__wahl">
        <li className={an ? undefined : "is-an"}>
          <strong>In der Öffentlichkeit</strong>
          <span>Mehr Einfluss, mehr Anfragen</span>
          <small>Bekanntheit wächst schnell, Prominente und Politik melden sich. Dafür verlangen Inhaber mehr, und Artikel treffen härter.</small>
          {an ? (
            <ActionButton action={{ type: "ruhm", move: "still", still: false }} revision={revision} size="sm" disabled={sperre !== null}>
              Zurück ins Licht
            </ActionButton>
          ) : (
            <em>So lebst du gerade</em>
          )}
        </li>
        <li className={an ? "is-an" : undefined}>
          <strong>Unsichtbar</strong>
          <span>Billiger kaufen, Vertrauliches hören</span>
          <small>Neue Angebote sind 2 % günstiger, Verhandlungen beginnen freundlicher, und manchmal bietet man nur dir eine Firma an. Einfluss wächst halb so schnell.</small>
          {an ? (
            <em>So lebst du gerade</em>
          ) : (
            <ActionButton action={{ type: "ruhm", move: "still", still: true }} revision={revision} size="sm" disabled={sperre !== null}>
              Zurückziehen
            </ActionButton>
          )}
        </li>
      </ul>
      <p className="muted small">{sperre ?? "Nach einem Wechsel bleibt es sechs Monate dabei."}</p>
      <h3 className="ruhm__h">Personenschutz</h3>
      <ul className="teil__wahl">
        {(
          [
            ["Niemand", "Ab der Stufe „Öffentliche Person“ stehen manchmal Fremde vor deinem Haus."],
            ["Eine Begleitung", "Fährt mit und hat dein Haus im Blick. Belagerungen und Einbrüche hören auf."],
          ] as const
        ).map(([name, text], i) => (
            <li key={name} className={v.schutz.stufe === i ? "is-an" : undefined}>
              <strong>{name}</strong>
              <span>{v.schutz.kosten[i] ? `${eur(v.schutz.kosten[i]!)} im Monat` : "kostet nichts"}</span>
              <small>{text}</small>
              {v.schutz.stufe === i ? (
                <em>So ist es gerade</em>
              ) : (
                <ActionButton action={{ type: "ruhm", move: "schutz", schutz: i as 0 | 1 }} revision={revision} size="sm">
                  {i === 0 ? "Kündigen" : "Einstellen"}
                </ActionButton>
              )}
            </li>
          ))}
      </ul>
    </section>
  );
}

export async function RuhmPage() {
  const { state, revision } = await currentGame();
  const v = ruhmView(state);
  return (
    <div className="page ruhm">
      <header className="page__head">
        <p className="eyebrow">
          <Link href="/">Büro</Link> › Bekanntheit
        </p>
        <h1 className="page__title">Bekanntheit</h1>
        <p className="page__lead">Wer dich kennt, was du damit bewegst und was es dich kostet.</p>
      </header>
      {v.vorgang && <Vorgang v={v.vorgang} revision={revision} />}
      <div className="ruhm__oben">
        <Titelblatt t={v.titel} nr={v.stufe.nr} />
        <Stand v={v} />
      </div>
      <Einfluss v={v} revision={revision} />
      {(v.laeuft.length > 0 || v.ergebnisse.length > 0) && (
        <section className="panel" aria-labelledby="folgen-title">
          <h2 id="folgen-title" className="panel__title">
            Was daraus wird
          </h2>
          <ul className="ruhm__folgen">
            {v.laeuft.map((l) => (
              <li key={l.text}>
                <small>{l.monate === 1 ? "nächsten Monat" : `in ${l.monate} Monaten`}</small>
                <span>{l.text}</span>
              </li>
            ))}
            {v.ergebnisse.map((e, i) => (
              <li key={i} className={e.gut ? "is-gut" : "is-schlecht"}>
                <small>{e.month}</small>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="ruhm__unten">
        <Leben v={v} revision={revision} />
        <section className="panel" aria-labelledby="verlauf-title">
          <h2 id="verlauf-title" className="panel__title">
            Woher deine Bekanntheit kommt
          </h2>
          {v.verlauf.length > 0 ? (
            <ul className="ruhm__folgen">
              {v.verlauf.map((x, i) => (
                <li key={i} className={x.plus > 0 ? "is-gut" : "is-schlecht"}>
                  <small>{x.month}</small>
                  <span>
                    <b>{x.plus > 0 ? `+${x.plus}` : `−${Math.abs(x.plus)}`}</b> {x.grund}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Käufe und Verkäufe ab 5 Mio. €, Artikel, Zahlentage und Auftritte machen dich bekannter. Ein Monat ohne Schlagzeile kostet einen Punkt. Hier steht jeden Monat, was gezählt hat.</p>
          )}
        </section>
      </div>
    </div>
  );
}
