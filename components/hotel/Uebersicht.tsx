"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import type { HotelsView } from "@/lib/game/hotel-view";

const vz = (n: number) => `${n >= 0 ? "+" : "−"}${eur(Math.abs(n))}`;
type Figur = Parameters<typeof Gesicht>[0]["figur"];

export function Uebersicht({ v, revision, tage }: { v: HotelsView; revision: number; tage: number }) {
  return (
    <>
      {v.haeuser.length > 0 && (
        <section aria-labelledby="hot-meine">
          <header className="hot__kopf">
            <h2 id="hot-meine" className="hot__h">
              Deine Häuser
            </h2>
            <p className="hot__hell">
              {v.summe.zimmer.toLocaleString("de-DE")} Zimmer, letzter Monat {vz(v.summe.monat)}
            </p>
          </header>
          <ul className="hot__karten">
            {v.haeuser.map((h) => (
              <li key={h.id}>
                <Link href={`/hotels/${h.id}`} className="hot__karte">
                  <span className="hot__bild">
                    <Image src={`/boardroom/${h.bild}.webp`} alt="" fill sizes="(max-width: 700px) 100vw, 560px" />
                    <b className="hot__note" aria-label={`Bewertung ${h.ruf} von 10`}>
                      {h.ruf}
                    </b>
                  </span>
                  <span className="hot__text">
                    <span>
                      <b>{h.name}</b>
                      <small>
                        {h.stadt}, {h.zimmer} Zimmer{h.chef && `, ${h.chef}`}
                      </small>
                    </span>
                    <span className="hot__paar">
                      <span>
                        <small>Belegt</small>
                        {h.belegt === null ? "erster Monat" : `${Math.round(h.belegt * 100)} %`}
                      </span>
                      <span>
                        <small>{h.monate >= 12 ? "12 Monate" : h.monate > 0 ? `Seit ${h.monate} ${h.monate === 1 ? "Monat" : "Monaten"}` : "Ergebnis"}</small>
                        {h.monate > 0 ? eur(h.ergebnis) : "kommt am Monatsende"}
                      </span>
                      {h.monate > 0 && (
                        <span>
                          <small>statt Pacht</small>
                          <b className={h.ergebnis >= h.pacht ? "pos" : "neg"}>{vz(h.ergebnis - h.pacht)}</b>
                        </span>
                      )}
                    </span>
                    {h.offen && <span className="hot__offen">{h.offen}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {v.gruenden && v.haeuser.length > 0 && <Gruppe v={v} revision={revision} tage={tage} />}
      {v.gruppe && (
        <section className="panel hot__gruppe" aria-labelledby="hot-gruppe">
          <h2 id="hot-gruppe" className="panel__title">
            {v.gruppe.name}
          </h2>
          <p>Der Betrieb läuft als eigene Firma, die Häuser gehören weiter dir und bekommen Pacht.</p>
          <ul className="hot__zeilen">
            {v.inGruppe.map((h) => (
              <li key={h.id}>
                <span>
                  <b>{h.name}</b>
                  <small>{h.stadt}</small>
                </span>
                <span>{eur(h.pacht)} Pacht im Jahr</span>
              </li>
            ))}
            {v.dazu.map((h) => (
              <li key={h.id}>
                <span>
                  <b>{h.name}</b>
                  <small>{h.sperre ?? `Bringt der Gruppe rund ${eur(h.gewinn)} im Jahr`}</small>
                </span>
                {!h.sperre && (
                  <ActionButton action={{ type: "hotelgruppe", move: "dazu", id: h.id }} revision={revision} days={1} disabled={tage < 1}>
                    In die Gruppe
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
          <Link className="btn" href={`/firma/${v.gruppe.id}`}>
            Zur Firma
          </Link>
        </section>
      )}
      {v.bereit.length > 0 && (
        <section aria-labelledby="hot-bereit">
          <h2 id="hot-bereit" className="hot__h">
            {v.haeuser.length > 0 ? "Noch verpachtet" : "Diese Hotels gehören dir schon"}
          </h2>
          <div className="hot__bereit">
            {v.bereit.map((h) => (
              <Uebernahme key={h.id} h={h} revision={revision} tage={tage} />
            ))}
          </div>
        </section>
      )}
      <section className="panel" aria-labelledby="hot-markt">
        <h2 id="hot-markt" className="panel__title">
          So kommst du an ein Hotel
        </h2>
        <p className="muted">Du kaufst ein bestehendes Haus oder baust selbst eines. Danach steht es hier.</p>
        {v.markt.length > 0 && (
          <ul className="hot__zeilen">
            {v.markt.map((o) => (
              <li key={o.id}>
                <span>
                  <b>{o.name}</b>
                  <small>
                    {o.stadt}, {eur(o.pacht)} Pacht im Jahr
                  </small>
                </span>
                <b>{eur(o.preis)}</b>
              </li>
            ))}
          </ul>
        )}
        <div className="hot__knoepfe">
          <Link className="btn btn--primary" href="/immobilien">
            {v.markt.length > 0 ? "Angebote ansehen" : "Zum Marktplatz"}
          </Link>
          <Link className="btn" href="/bauen">
            Selbst bauen
          </Link>
        </div>
      </section>
    </>
  );
}

function Uebernahme({ h, revision, tage }: { h: HotelsView["bereit"][number]; revision: number; tage: number }) {
  const [chef, setChef] = useState(h.bewerber[0]?.id ?? "");
  const mehr = h.selbst - h.pacht;
  return (
    <article className="panel hot__ueber">
      <div className="hot__bild">
        <Image src={`/boardroom/${h.bild}.webp`} alt="" fill sizes="(max-width: 900px) 100vw, 420px" />
      </div>
      <div className="hot__tun">
        <header>
          <h3>{h.name}</h3>
          <p className="muted">
            {h.stadt}, {h.zimmer} Zimmer, gehört: {h.wem}
          </p>
          <p className="muted">{h.paechter ? `Verpachtet an ${h.paechter.name} bis ${h.paechter.bis}` : "Gerade ohne Pächter"}
          </p>
        </header>
        <p>{h.text}</p>
        <dl className="hot__zahlen">
          <div>
            <dt>Pacht im Jahr</dt>
            <dd>{eur(h.pacht)}</dd>
          </div>
          <div>
            <dt>Selbst geführt, normales Jahr</dt>
            <dd>
              {eur(h.selbst)} <small className={mehr >= 0 ? "pos" : "neg"}>{vz(mehr)}</small>
            </dd>
          </div>
          <div>
            <dt>Einmalig</dt>
            <dd>{eur(h.abloese + h.uebergang)}</dd>
          </div>
        </dl>
        <p className="muted">
          {h.abloese > 0 ? `${eur(h.abloese)} davon gehen an den Pächter, der vor Vertragsende gehen muss.` : "Eine Ablöse fällt nicht an."} Die ersten Monate laufen schwächer, und schlechte Jahre trägst du selbst.
        </p>
        {h.steuer && <p className="hot__hinweis">{h.steuer}</p>}
      </div>
      <div className="hot__leute">
        <fieldset className="hot__wahl hot__wahl--drei">
          <legend>Wer soll das Haus leiten?</legend>
          {h.bewerber.map((b) => (
            <Person key={b.id} b={b} name={`chef-${h.id}`} an={chef === b.id} waehle={() => setChef(b.id)} />
          ))}
        </fieldset>
        {h.sperre && <p className="hot__hinweis">{h.sperre}</p>}
        <div className="hot__knoepfe">
          <ActionButton action={{ type: "hotel", move: "uebernehmen", id: h.id, direktion: chef }} revision={revision} days={2} variant="primary" disabled={Boolean(h.sperre) || tage < 2 || !chef}>
            Selbst führen
          </ActionButton>
        </div>
      </div>
    </article>
  );
}

const plus = (n: number, gut: string, schlecht: string) => (Math.abs(n) < 0.004 ? null : n > 0 ? gut : schlecht);
export function Person({ b, name, an, waehle }: { b: HotelsView["bereit"][number]["bewerber"][number]; name: string; an: boolean; waehle: () => void }) {
  const kann = [plus(b.ruf / 100, `Bewertung ${b.ruf > 0 ? "+" : ""}${(b.ruf / 10).toLocaleString("de-DE")}`, `Bewertung −${(Math.abs(b.ruf) / 10).toLocaleString("de-DE")}`), plus(b.kosten, `Kosten +${(b.kosten * 100).toLocaleString("de-DE")} %`, `Kosten −${(Math.abs(b.kosten) * 100).toLocaleString("de-DE")} %`), b.ruhe >= 0.1 ? "ruhig in Krisen" : null].filter(Boolean);
  return (
    <label className={an ? "hot__person is-an" : "hot__person"}>
      <input type="radio" name={name} checked={an} onChange={waehle} />
      <Gesicht figur={b.figur as Figur} gross={56} />
      <span>
        <b>{b.name}</b> <small>{b.art}</small>
        <span>{b.text}</span>
        <small>{b.macke}</small>
        {kann.length > 0 && <small className="hot__kann">{kann.join(" · ")}</small>}
      </span>
    </label>
  );
}

function Gruppe({ v, revision, tage }: { v: HotelsView; revision: number; tage: number }) {
  const g = v.gruenden!;
  const reif = g.haeuser.filter((h) => !h.sperre);
  const [weg, setWeg] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [payer, setPayer] = useState(g.zahler[0]?.id ?? "p");
  const mit = reif.filter((h) => !weg.includes(h.id));
  const gewinn = mit.reduce((n, h) => n + h.gewinn, 0);
  if (g.haeuser.length < g.ab)
    return (
      <p className="hot__hinweis hot__ziel">
        Ab {g.ab} Häusern kannst du den Betrieb als Hotelgruppe gründen: eine eigene Firma, die zukauft, verkauft werden oder an die Börse gehen kann. Dir {g.ab - g.haeuser.length === 1 ? "fehlt noch eines, das du selbst führst" : `fehlen noch ${g.ab - g.haeuser.length}, die du selbst führst`}.
      </p>
    );
  return (
    <section className="panel hot__gruppe" aria-labelledby="hot-neu">
      <h2 id="hot-neu" className="panel__title">
        Hotelgruppe gründen
      </h2>
      <p>Du trennst Betrieb und Gebäude. Die Häuser bleiben dir und bekommen Pacht. Der Betrieb wird eine eigene Firma, um einzelne Häuser kümmert sich dann ihre Geschäftsführung.</p>
      <ul className="hot__zeilen">
        {g.haeuser.map((h) => (
          <li key={h.id}>
            <label className="hot__haken">
              <input type="checkbox" checked={!h.sperre && !weg.includes(h.id)} disabled={Boolean(h.sperre)} onChange={() => setWeg((w) => (w.includes(h.id) ? w.filter((x) => x !== h.id) : [...w, h.id]))} />
              <span>
                <b>{h.name}</b>
                <small>{h.sperre ?? `${eur(h.pacht)} Pacht für dich`}</small>
              </span>
            </label>
            {!h.sperre && <span className={h.gewinn >= 0 ? "pos" : "neg"}>{vz(h.gewinn)} für die Gruppe</span>}
          </li>
        ))}
      </ul>
      <div className="hot__formular">
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} placeholder="zum Beispiel Hansa Hotels" />
        </label>
        <label>
          Gehört
          <select value={payer} onChange={(e) => setPayer(e.target.value)}>
            {g.zahler.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
        <ActionButton action={{ type: "hotelgruppe", move: "gruenden", name, haeuser: mit.map((h) => h.id), payer }} revision={revision} days={g.tage} variant="primary" disabled={mit.length < g.ab || name.trim().length < 3 || gewinn <= 0 || tage < g.tage}>
          Gründen
        </ActionButton>
      </div>
      <p className="muted">
        {mit.length < g.ab ? `Es braucht ${g.ab} Häuser mit einem vollen Jahr an Zahlen, bereit sind ${mit.length}.` : gewinn <= 0 ? "Nach der Pacht bliebe der Gruppe nichts. Erst müssen die Häuser besser laufen." : `Die Gruppe startet mit rund ${eur(gewinn)} Gewinn im Jahr.`}
      </p>
    </section>
  );
}
