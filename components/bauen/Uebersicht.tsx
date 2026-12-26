"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Zahler } from "@/components/gipfel/Zahler";
import type { BauView } from "@/lib/game/bau-view";
import { monthLabel } from "@/lib/game/config";
import { Zeichnung } from "./Zeichnung";

const WIE = { einzeln: "einzeln verkauft", investor: "am Stück verkauft", behalten: "behalten", rohbau: "als Rohbau verkauft" } as const;
const mit = (n: number) => `${n >= 0 ? "+" : "−"}${eur(Math.abs(n))}`;

export function Uebersicht({ v, revision, tage }: { v: BauView; revision: number; tage: number }) {
  return (
    <>
      {v.projekte.length > 0 && (
        <section aria-labelledby="bau-laeuft">
          <h2 id="bau-laeuft" className="bau__h">
            Deine Projekte
          </h2>
          <ul className="bau__projekte">
            {v.projekte.map((p) => (
              <li key={p.id}>
                <Link href={`/bauen/${p.id}`}>
                  <span className={p.baustelle ? "bau__blatt bau__blatt--foto" : "bau__blatt"}>
                    {p.baustelle ? (
                      <Image src={`/boardroom/${p.baustelle.bild}.webp`} alt={p.baustelle.text} fill sizes="(max-width: 700px) 100vw, 420px" />
                    ) : (
                      <Zeichnung haus={p.haus} titel={`Zeichnung von ${p.name}`} klein />
                    )}
                  </span>
                  <span className="bau__karte">
                    <small>{p.phase}</small>
                    <b>{p.name}</b>
                    <span className={p.offen ? "bau__offen" : undefined}>{p.text}</span>
                    <small>
                      {eur(p.eigen)} von dir{p.kredit > 0 && `, ${eur(p.kredit)} Kredit`}
                    </small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="bau-land">
        <header className="bau__kopf">
          <h2 id="bau-land" className="bau__h">
            Grundstücke
          </h2>
          <p className="muted">Neue Angebote kommen im {monthLabel(v.neu)}.</p>
        </header>
        {v.sperre && <p className="bau__hinweis">{v.sperre}</p>}
        {v.angebote.length === 0 ? <p className="muted">{v.vermoegenFehlt ? "Sobald du so weit bist, meldet sich ein Makler." : "Gerade ist nichts Passendes auf dem Markt."}</p> : <Angebote key={v.angebote.map((a) => a.id).join()} v={v} revision={revision} tage={tage} />}
      </section>
      {v.fertig.length > 0 && (
        <section className="panel" aria-labelledby="bau-fertig">
          <h2 id="bau-fertig" className="panel__title">
            Gebaut
          </h2>
          <p className="bau__summe">
            <b>{v.summe.zahl}</b> {v.summe.zahl === 1 ? "Haus" : "Häuser"}, zusammen <b className={v.summe.gewinn >= 0 ? "pos" : "neg"}>{mit(v.summe.gewinn)}</b> gegenüber dem Einsatz
          </p>
          <ul className="bau__fertig">
            {v.fertig.map((f) => (
              <li key={f.id}>
                <span>
                  <b>{f.name}</b>
                  <small>
                    {f.etagen} Etagen, {f.was}, {WIE[f.wie]}, {monthLabel(f.month)}
                  </small>
                </span>
                <b className={f.gewinn >= 0 ? "pos" : "neg"}>{mit(f.gewinn)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Angebote({ v, revision, tage }: { v: BauView; revision: number; tage: number }) {
  const [id, setId] = useState(v.angebote[0]!.id);
  const [payer, setPayer] = useState(() => [...v.zahler].sort((a, b) => b.cash - a.cash)[0]?.id ?? "p");
  const g = v.angebote.find((x) => x.id === id)!;
  const da = v.zahler.find((z) => z.id === payer)?.cash ?? 0;
  return (
    <div className="bau__markt">
      <div className="bau__liste" role="radiogroup" aria-label="Grundstücke">
        {v.angebote.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={a.id === id} onClick={() => setId(a.id)}>
            <span>
              <b>{a.platz}</b>
              <small>
                {a.stadt}, {a.lage}
              </small>
            </span>
            <span>
              <b>{eur(a.preis)}</b>
              <small>{a.hoehe} Etagen</small>
            </span>
          </button>
        ))}
      </div>
      <article className="panel bau__angebot">
        <div className="bau__links">
        <div className="bau__blatt">
          <Zeichnung haus={g.haus} titel={`Das dürfte in ${g.platz} stehen: ${g.hoehe} Etagen`} />
        </div>
          <p className={g.befund ? "bau__boden is-schlecht" : g.geprueft ? "bau__boden is-gut" : "bau__boden"}>
            {g.befund ? `${g.befund.titel}: ${g.befund.text} Vorbereitet kostet das rund ${eur(g.befund.kosten)}.` : g.geprueft ? "Der Boden ist sauber." : "Niemand weiß, was im Boden steckt. Bei etwa jedem dritten Grundstück ist es etwas Teures."}
          </p>
          {g.begehrt && <p className="bau__boden">Ein anderer will es auch. Zum genannten Preis bekommst du es in etwa {Math.round(v.zuschlag * 100)} von 100 Fällen, mit 10 % mehr sicher.</p>}
        </div>
        <div className="bau__text">
          <h3>
            {g.platz}, {g.stadt}
          </h3>
          <p>{g.text}</p>
          <dl className="bau__zahlen">
            <div>
              <dt>Erlaubt sind</dt>
              <dd>
                {g.hoehe} Etagen, {g.flaeche.toLocaleString("de-DE")} m²
              </dd>
            </div>
            <div>
              <dt>Mit Notar und Steuer</dt>
              <dd>{eur(g.land)}</dd>
            </div>
            <div>
              <dt>Möglicher Gewinn heute</dt>
              <dd className={g.gewinn >= 0 ? "pos" : "neg"}>{mit(g.gewinn)}</dd>
            </div>
          </dl>
          <p className="muted">Gerechnet mit: {g.wofuer}. Höher bauen bringt mehr, Pannen auf der Baustelle kosten.</p>
          <Zahler id="bau-zahler" zahler={v.zahler} payer={payer} setPayer={setPayer} betrag={g.land} />
          <div className="bau__knoepfe">
            {!g.geprueft && (
              <ActionButton action={{ type: "bau", move: "pruefen", id: g.id, payer }} revision={revision} disabled={da < g.pruefen}>
                Boden prüfen, {eur(g.pruefen)}
              </ActionButton>
            )}
            <ActionButton action={{ type: "bau", move: "kaufen", id: g.id, payer, mehr: false }} revision={revision} days={2} variant="primary" disabled={Boolean(v.sperre) || tage < 2 || da < g.land}>
              {g.begehrt ? "Zum Preis bieten" : "Kaufen"}
            </ActionButton>
            {g.begehrt && (
              <ActionButton action={{ type: "bau", move: "kaufen", id: g.id, payer, mehr: true }} revision={revision} days={2} disabled={Boolean(v.sperre) || tage < 2 || da < g.mehr}>
                Für {eur(g.mehr)} sichern
              </ActionButton>
            )}
          </div>
          <p className="muted">{tage < 2 ? "Der Kauf braucht zwei freie Tage in diesem Monat." : `Das Angebot gilt bis ${monthLabel(g.bis)}.`}</p>
        </div>
      </article>
    </div>
  );
}
