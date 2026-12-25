"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Spark } from "@/components/market/Spark";
import type { SzeneFirmaView, SzeneView } from "@/lib/szene-view";

const pct = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: n < 1 ? 2 : 1 })} %`;

function Zeichen({ f }: { f: SzeneFirmaView }) {
  return (
    <span className="gst__zeichen" style={{ background: f.farbe }} aria-hidden="true">
      {f.name[0]}
    </span>
  );
}

/** Links alle Firmen, rechts die gewählte mit allem, was du dort tun kannst. */
export function Szene({ v, revision }: { v: SzeneView; revision: number }) {
  const [wahl, setWahl] = useState(v.firmen[0]?.id ?? "");
  const f = v.firmen.find((x) => x.id === wahl) ?? v.firmen[0];
  if (!f) return null;
  return (
    <div className="gst__raum">
      <div className="gst__links">
      <ul className="gst__liste" aria-label="Firmen">
        {v.firmen.map((x) => (
          <li key={x.id}>
            <button type="button" aria-pressed={x.id === f.id} onClick={() => setWahl(x.id)}>
              <Zeichen f={x} />
              <span>
                <b>{x.name}</b>
                <small className={x.runde && x.runde.platz > 0 ? "is-gut" : x.status === "stern" ? "is-schlecht" : undefined}>{x.stand}</small>
              </span>
              <span className="gst__wert">
                <b>{x.status === "stern" ? "–" : eur(x.wert)}</b>
                {x.dabei ? <small className="is-gut">du bist dabei</small> : x.gemerkt ? <small>gemerkt</small> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {v.fertig.length > 0 && (
        <section className="panel" aria-labelledby="gst-fertig">
          <h2 id="gst-fertig" className="panel__title">
            Was daraus wurde
          </h2>
          <ul className="gst__fertig">
            {v.fertig.map((x, i) => (
              <li key={i}>
                <b>{x.name}</b>
                <small>
                  {x.wie}, {x.monat}
                </small>
                <span className={x.erloes >= x.kosten ? "is-gut" : "is-schlecht"}>
                  {eur(x.kosten)} wurden {eur(x.erloes)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
      <Firma key={f.id} f={f} v={v} revision={revision} />
    </div>
  );
}

function Firma({ f, v, revision }: { f: SzeneFirmaView; v: SzeneView; revision: number }) {
  const [zahlerWahl, setZahler] = useState("");
  const tickets = f.runde?.platz ? f.runde.tickets : (f.belegschaft?.tickets ?? []);
  const klein = tickets[0]?.betrag ?? 0;
  const zahler = v.zahler.find((z) => z.id === zahlerWahl) ?? v.zahler.find((z) => z.id !== "p" && z.id !== "fonds" && z.cash >= klein) ?? v.zahler[0]!;
  const kaufbar = f.status === "da" && !f.sperre && (Boolean(f.runde?.platz && !f.runde.schon) || !f.belegschaft?.sperre || f.fragen.some((q) => !q.antwort));
  return (
    <section className="panel gst__firma" aria-label={f.name}>
      <header>
        <Zeichen f={f} />
        <div>
          <h2>{f.name}</h2>
          <p>
            {f.was}. {f.ort}, geführt von {f.spitze}.
          </p>
          <p className="muted">{f.ruf}</p>
        </div>
        {f.status !== "stern" && (
          <ActionButton action={{ type: "szene", move: "merken", firma: f.id }} revision={revision} variant="ghost" size="sm">
            {f.gemerkt ? "Nicht mehr merken" : "Merken"}
          </ActionButton>
        )}
      </header>

      <div className="gst__kurve">
        <Spark values={f.verlauf} label={`Bewertung von ${f.name} über die Zeit`} />
        <dl>
          <div>
            <dt>{f.status === "stern" ? "In der Spitze wert" : "Bewertung"}</dt>
            <dd>{eur(f.status === "stern" ? f.hoechst : f.wert)}</dd>
          </div>
          {f.status !== "stern" && (
            <>
              <div>
                <dt>Umsatz im Jahr</dt>
                <dd>{eur(Math.round(f.umsatz / 1e5) * 1e5)}</dd>
              </div>
              <div>
                <dt>Wachstum im Jahr</dt>
                <dd>{f.wachstum} %</dd>
              </div>
            </>
          )}
        </dl>
      </div>

      {f.kern && (
        <div className="gst__teil">
          <h3>Der gesunde Kern</h3>
          <p>Was ohne Werbung übrig bleibt, verdient Geld. Der Verwalter verkauft die ganze Firma für etwa {eur(f.kern.preis)}. In der Spitze war sie {eur(f.hoechst)} wert.</p>
          {f.kern.href ? (
            <Link className="btn btn--primary" href={f.kern.href}>
              Zur Übernahme
            </Link>
          ) : f.kern.weg ? (
            <p className="muted">Das Angebot ist abgelaufen oder abgelehnt.</p>
          ) : (
            <ActionButton action={{ type: "szene", move: "uebernehmen", firma: f.id }} revision={revision} days={1} variant="primary">
              Mit dem Verwalter sprechen
            </ActionButton>
          )}
        </div>
      )}

      {f.anteile.length > 0 && (
        <div className="gst__teil">
          <h3>Das gehört dir</h3>
          <ul className="gst__anteile">
            {f.anteile.map((a) => (
              <li key={a.id}>
                <p>
                  <b>{pct(a.pct)}</b> {a.art} · {a.besitzer}
                  <br />
                  Bezahlt {eur(a.kosten)}, heute etwa <b className={a.wert >= a.kosten ? "is-gut" : "is-schlecht"}>{eur(a.wert)}</b>.
                </p>
                {!f.verkauf && !a.neu && (
                  <div className="gst__knoepfe">
                    {a.erloes.map((e) => (
                      <ActionButton key={e.teil} action={{ type: "szene", move: "verkaufen", anteil: a.id, teil: e.teil }} revision={revision} days={v.tage.klein} size="sm">
                        {e.teil === 100 ? "Alles" : `${e.teil} %`} verkaufen, {eur(e.betrag)}
                      </ActionButton>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {f.verkauf && <p className="muted">{f.verkauf}</p>}
          {f.rat && (
            <div className="gst__rat">
              <p>{f.rat.sperre ?? `Du kannst ${f.spitze} einen Rat geben. Mit ${pct(f.rat.pct)} hört man in ${f.rat.chance} von 100 Fällen auf dich.`}</p>
              {!f.rat.sperre && (
                <div className="gst__knoepfe">
                  <ActionButton action={{ type: "szene", move: "rat", firma: f.id, wahl: "sparen" }} revision={revision} days={1} size="sm">
                    Weniger verbrennen, langsamer wachsen
                  </ActionButton>
                  <ActionButton action={{ type: "szene", move: "rat", firma: f.id, wahl: "tempo" }} revision={revision} days={1} size="sm">
                    Mehr ausgeben, schneller wachsen
                  </ActionButton>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {kaufbar && (
        <label className="ruhm__wahl gst__zahler">
          Wer zahlt?
          <select value={zahler.id} onChange={(e) => setZahler(e.target.value)}>
            {v.zahler.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}: {eur(z.cash)} frei
              </option>
            ))}
          </select>
          {zahler.id === "fonds" && v.fondsHinweis}
        </label>
      )}

      {f.runde && (
        <div className="gst__teil gst__runde">
          <h3>
            {f.runde.name}, offen bis Ende {f.runde.bis}
          </h3>
          <p>
            {eur(f.runde.betrag)} zu einer Bewertung von {eur(f.runde.pre)}, angeführt von {f.runde.lead}.
          </p>
          {f.runde.schon ? (
            <p className="is-gut">Du bist in dieser Runde dabei.</p>
          ) : f.runde.platz === 0 ? (
            <p className="is-warn">
              Überzeichnet. Für einen Platz brauchst du {f.runde.noetig} {f.runde.noetig === 1 ? "Punkt" : "Punkte"}, du hast {f.runde.punkte}. Unten steht, was dir die Tür öffnet.
            </p>
          ) : (
            <>
              <p className="is-gut">{f.runde.platzText === "Du führst an" ? "Du darfst die Runde anführen." : `${f.runde.platzText} für dich.`}</p>
              {!f.sperre && <Tickets f={f} v={v} revision={revision} zahler={zahler} move="zeichnen" />}
            </>
          )}
        </div>
      )}

      {f.status === "da" && (
        <div className="gst__zwei">
          <div className="gst__teil">
            <h3>Prüfen</h3>
            <ul className="gst__fragen">
              {f.fragen.map((q) => (
                <li key={q.id}>
                  <b>{q.text}</b>
                  {q.antwort ? (
                    <p className={q.antwort.gut ? "is-gut" : "is-warn"}>{q.antwort.text}</p>
                  ) : (
                    <ActionButton action={{ type: "szene", move: "pruefen", firma: f.id, frage: q.id, payer: zahler.id }} revision={revision} days={v.tage.klein} size="sm" disabled={Boolean(f.sperre) || zahler.cash < v.pruefung}>
                      Klären, {eur(v.pruefung)}
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="gst__rechts">
          {f.belegschaft && (
            <div className="gst__teil">
              <h3>Mitarbeitern Anteile abkaufen</h3>
              <p>20 % billiger als die letzte Runde und ohne Platzkarte. Dafür hast du kein Mitspracherecht, und bei einem Verkauf wirst du zuletzt bezahlt.</p>
              {f.belegschaft.sperre ? <p className="muted">{f.belegschaft.sperre}</p> : !f.sperre && <Tickets f={f} v={v} revision={revision} zahler={zahler} move="mitarbeiter" />}
            </div>
          )}

          <details className="gst__tueren" open={f.runde?.platz === 0 || Boolean(f.belegschaft?.sperre)}>
            <summary>
              Was dir die Tür öffnet: {f.tueren.filter((t) => t.da).length} von {f.tueren.length}
            </summary>
            <ul>
              {f.tueren.map((t) => (
                <li key={t.text} className={t.da ? "is-da" : undefined}>
                  <b>
                    {t.da ? "✓ " : ""}
                    {t.text}
                  </b>
                  <span>
                    {t.punkte} {t.punkte === 1 ? "Punkt" : "Punkte"}
                  </span>
                  {!t.da && <small>{t.weg}</small>}
                </li>
              ))}
            </ul>
          </details>
          </div>
        </div>
      )}

      {f.log.length > 0 && (
        <details className="gst__tueren">
          <summary>Was bisher geschah</summary>
          <ol>
            {f.log.map((l, i) => (
              <li key={i}>
                <small>{l.monat}</small>
                <span>{l.text}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

function Tickets({ f, v, revision, zahler, move }: { f: SzeneFirmaView; v: SzeneView; revision: number; zahler: SzeneView["zahler"][number]; move: "zeichnen" | "mitarbeiter" }) {
  const liste = move === "zeichnen" ? f.runde!.tickets : f.belegschaft!.tickets;
  const fehlt = (liste[0]?.betrag ?? 0) - zahler.cash;
  return (
    <>
      <div className="gst__knoepfe">
        {liste.map((t) => (
          <ActionButton key={t.wahl} action={{ type: "szene", move, firma: f.id, wahl: t.wahl, payer: zahler.id }} revision={revision} days={move === "zeichnen" ? v.tage.zeichnen : v.tage.klein} variant={move === "zeichnen" ? "primary" : undefined} disabled={zahler.cash < t.betrag}>
            {eur(t.betrag)} für {pct(t.pct)}
          </ActionButton>
        ))}
      </div>
      {fehlt > 0 && (
        <p className="is-warn">
          Bei {zahler.name} fehlen {eur(fehlt)}. Wähle oben eine andere Kasse, oder leih dir Geld <Link href="/boerse">auf dein Depot</Link>.
        </p>
      )}
    </>
  );
}
