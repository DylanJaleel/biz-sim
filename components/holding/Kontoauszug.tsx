"use client";

import Link from "next/link";
import { useState } from "react";
import { eur } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { AuszugView, KontoLage } from "@/lib/game/konto";

const plus = (v: number) => `${v < 0 ? "−" : "+"}${eur(Math.abs(v))}`;
const ton = (v: number) => (v < 0 ? "neg" : v > 0 ? "pos" : undefined);

/** Ein Konto im Monat: jede Bewegung mit Grund, darunter das Depot mit Kursen für sich. */
export function Kontoauszug({ auszuege, titel }: { auszuege: AuszugView[]; titel: string }) {
  const [i, setI] = useState(0);
  const a = auszuege[Math.min(i, auszuege.length - 1)];
  return (
    <section className="auszug" aria-label={titel}>
      <header>
        <h3>{titel}</h3>
        {auszuege.length > 1 && (
          <div className="auszug__monate" role="group" aria-label="Monat">
            {auszuege.map((x, n) => (
              <button key={x.month} type="button" aria-pressed={x === a} onClick={() => setI(n)}>
                {monthLabel(x.month).split(" · ")[0]}
              </button>
            ))}
          </div>
        )}
      </header>
      {!a ? (
        <p className="muted">Nach dem nächsten Monatsabschluss steht hier jede Bewegung mit ihrem Grund.</p>
      ) : (
        <dl>
          <div className="auszug__stand">
            <dt>Konto vorher</dt>
            <dd>{eur(a.geld[0])}</dd>
          </div>
          {a.buch.length === 0 && (
            <div>
              <dt className="muted">Keine Bewegung</dt>
              <dd />
            </div>
          )}
          {a.buch.map((b) => (
            <div key={b.was}>
              <dt>{b.was}</dt>
              <dd className={ton(b.betrag)}>{plus(b.betrag)}</dd>
            </div>
          ))}
          <div className="auszug__stand">
            <dt>Konto nachher</dt>
            <dd>{eur(a.geld[1])}</dd>
          </div>
          {(a.depot[0] > 0 || a.depot[1] > 0) && (
            <>
              <div className="auszug__depot">
                <dt>Depot vorher</dt>
                <dd>{eur(a.depot[0])}</dd>
              </div>
              {Math.abs(a.gekauft) >= 1 && (
                <div>
                  <dt>{a.gekauft > 0 ? "Wertpapiere gekauft" : "Wertpapiere verkauft"}</dt>
                  <dd>{plus(a.gekauft)}</dd>
                </div>
              )}
              {a.kredit && a.kredit[1] !== a.kredit[0] && (
                <div>
                  <dt>{a.kredit[1] > a.kredit[0] ? "Kredit auf das Depot aufgenommen" : "Kredit auf das Depot getilgt"}</dt>
                  <dd>{plus(a.kredit[0] - a.kredit[1])}</dd>
                </div>
              )}
              <div>
                <dt>
                  {a.kurse < 0 ? "Kurse gefallen" : "Kurse gestiegen"} <small>Kein Geld geflossen</small>
                </dt>
                <dd className={ton(a.kurse)}>{plus(a.kurse)}</dd>
              </div>
              <div className="auszug__stand">
                <dt>
                  Depot nachher {a.kredit && a.kredit[1] > 0 && <small>Kredit von {eur(a.kredit[1])} schon abgezogen</small>}
                </dt>
                <dd>{eur(a.depot[1])}</dd>
              </div>
            </>
          )}
        </dl>
      )}
    </section>
  );
}

/** Was das Geld auf dem Konto einer Holding ist, und ob zu viel davon herumliegt. */
export function Kontolage({ l, geld, geliehen, verliehen, luft }: { l: KontoLage; geld: number; geliehen: number; verliehen: number; luft: string }) {
  const teile = [
    { id: "einlage", name: "Deine Einlagen", wert: l.einlage, text: "Kommen steuerfrei zu dir zurück, aber erst nach den Gewinnen." },
    { id: "gewinn", name: "Gewinne", wert: l.gewinn, text: `Kannst du dir auszahlen, ${luft}.` },
    { id: "gebunden", name: "Gebunden", wert: l.gebunden, text: geliehen > 0 ? "Stammkapital und Geliehenes. Damit darf die Holding kaufen, es aber nicht an dich auszahlen." : "Stammkapital. Bleibt in der Holding." },
  ].filter((t) => t.wert > 0);
  return (
    <section className="lage" aria-label="Woraus das Geld besteht">
      <h3>Auf dem Konto: {eur(geld)}</h3>
      {teile.length > 0 && (
        <div className="lage__balken" aria-hidden="true">
          {teile.map((t) => (
            <i key={t.id} data-t={t.id} style={{ flexGrow: t.wert }} />
          ))}
        </div>
      )}
      <ul>
        {teile.map((t) => (
          <li key={t.id} data-t={t.id}>
            <b>
              {t.name} <span>{eur(t.wert)}</span>
            </b>
            <small>{t.text}</small>
          </li>
        ))}
      </ul>
      {l.steckt > 0 && (
        <p className="muted small">
          Weitere {eur(l.steckt)} aus Gewinnen und Einlagen liegen nicht hier. Sie stecken in Firmen, Depot, Immobilien und Darlehen. Gewinnrücklage und Einlagen sind also kein zweites Geld, sie sagen nur, wie
          eine Auszahlung besteuert wird.
        </p>
      )}
      {(geliehen > 0 || verliehen > 0) && (
        <p className="muted small">
          {geliehen > 0 && `Von deinen anderen Holdings geliehen: ${eur(geliehen)}. Überweist du zurück, sinkt zuerst diese Schuld. `}
          {verliehen > 0 && `An deine anderen Holdings verliehen: ${eur(verliehen)}. Das gehört weiter dieser Holding und kommt steuerfrei zurück.`}
        </p>
      )}
      <p className="lage__rat">
        {l.zuviel > 0 ? (
          <>
            <b>{eur(l.reserve)} reichen als Reserve.</b> Das sind zwölf Monate laufende Kosten ({eur(l.fix)} im Monat){l.steuern > 0 ? " und die offenen Steuern" : ""}. Die übrigen {eur(l.zuviel)} verdienen gerade nichts.{" "}
            {l.kredit > 0 ? (
              <>
                Gleichzeitig zahlst du Zinsen auf {eur(l.kredit)} Depotkredit: <Link href="/boerse">Tilgen</Link> spart sofort Geld.
              </>
            ) : (
              <>
                <Link href="/boerse">Anlegen</Link> oder für den nächsten <Link href="/nachfolge">Kauf</Link> bereithalten.
              </>
            )}
          </>
        ) : (
          <>
            <b>Knapp:</b> Für zwölf Monate laufende Kosten{l.steuern > 0 ? " und die offenen Steuern" : ""} sollten {eur(l.reserve)} hier liegen.
          </>
        )}
      </p>
    </section>
  );
}
