"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { monthLabel } from "@/lib/game/config";
import type { FestArt, RaumExtra, Stil } from "@/lib/game/villa-texte";
import type { BauplatzView, villaRechnung, VillaView } from "@/lib/game/villa-view";

const SCHRITTE = ["Bauplatz", "Entwurf", "Rohbau", "Rundgang", "Ausbau", "Einzug"];
const monate = (n: number) => `${n} ${n === 1 ? "Monat" : "Monate"}`;
const RATEN = ["30 % bei Baubeginn", "40 % nach dem Rundgang", "30 % beim Einzug"];

/** Drei Orte mit je zwei Grundstücken. */
export function Bauplaetze({ orte, revision }: { orte: BauplatzView[]; revision: number }) {
  return (
    <div className="villa__orte">
      {orte.map((o) => (
        <article key={o.id} className="villa__ort">
          <figure>
            <Image src={o.bild} alt={`So könnte dein Haus aussehen: ${o.ort}`} fill sizes="(max-width: 900px) 100vw, 1100px" />
            <figcaption>So könnte es aussehen</figcaption>
          </figure>
          <div className="villa__kopf">
            <h2>{o.ort}</h2>
            <p>{o.text}</p>
            <p>
              <b>{o.bringt}</b>
            </p>
          </div>
          <ul className="villa__plaetze">
            {o.plaetze.map((p, i) => (
              <li key={p.name}>
                <h3>{p.name}</h3>
                <p>{p.reiz}</p>
                <p className="villa__haken">{p.haken}</p>
                <dl>
                  <div>
                    <dt>Mit Notar und Steuer</dt>
                    <dd>{eur(p.preis)}</dd>
                  </div>
                  <div>
                    <dt>Platz für</dt>
                    <dd>{p.raeume} besondere Räume</dd>
                  </div>
                </dl>
                {o.sperre ? <p className="muted">{o.sperre}</p> : <PayerBuy action={{ type: "villa", move: "kaufen", haus: o.id, platz: i === 0 ? 0 : 1, payer: "p" }} payers={p.kassen} revision={revision} label="Bauplatz kaufen" />}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

type Rechnung = NonNullable<ReturnType<typeof villaRechnung>>;

function Entwurf({ v, rechnung, revision }: { v: VillaView; rechnung: Rechnung; revision: number }) {
  const e = v.entwurf!;
  const [stil, setStil] = useState<Stil>(e.stile[0]!.id);
  const [raeume, setRaeume] = useState<RaumExtra[]>([]);
  const r = rechnung[stil];
  const kosten = r.basis + raeume.reduce((n, x) => n + r.raum[x], 0);
  const erste = Math.round(kosten * 0.3);
  const voll = raeume.length >= v.max;
  const zuWenig = v.kontoStand < erste;
  return (
    <>
      <section className="panel" aria-labelledby="villa-stil">
        <h2 id="villa-stil" className="panel__title">
          Wie soll es aussehen?
        </h2>
        <div className="villa__stile" role="radiogroup" aria-labelledby="villa-stil">
          {e.stile.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={stil === s.id} className={stil === s.id ? "is-gewaehlt" : undefined} onClick={() => setStil(s.id)}>
              <span className="villa__bild">
                <Image src={s.bild} alt="" fill sizes="(max-width: 700px) 100vw, 380px" />
              </span>
              <b>{s.name}</b>
              <small>Entwurf von {s.von}</small>
              <span>{s.bringt}</span>
              <span className="villa__haken">{s.nachteil}</span>
              <small>{s.passt}</small>
            </button>
          ))}
        </div>
      </section>
      <div className="villa__zwei">
        <section className="panel" aria-labelledby="villa-raeume">
          <h2 id="villa-raeume" className="panel__title">
            Was kommt hinein?
          </h2>
          <p className="muted">
            {raeume.length} von {v.max} gewählt. {voll ? "Mehr passt nicht auf das Grundstück." : raeume.length < 2 ? "Mindestens zwei." : "Mehr Räume kosten mehr und dauern länger."}
          </p>
          <ul className="villa__raeume">
            {e.raeume.map((x) => {
              const an = raeume.includes(x.id);
              return (
                <li key={x.id}>
                  <button type="button" aria-pressed={an} disabled={!an && voll} onClick={() => setRaeume(an ? raeume.filter((y) => y !== x.id) : [...raeume, x.id])}>
                    <span>
                      <b>{x.name}</b>
                      <small>{x.text}</small>
                    </span>
                    <span className="villa__preis">{eur(r.raum[x.id])}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <div className="bau__links villa__summe">
        <section className="panel" aria-labelledby="villa-summe">
          <h2 id="villa-summe" className="panel__title">
            Dein Entwurf
          </h2>
          <dl>
            <div>
              <dt>Baukosten</dt>
              <dd>{eur(kosten)}</dd>
            </div>
            <div>
              <dt>Bauzeit</dt>
              <dd>etwa {monate(r.monate[raeume.length]!)}</dd>
            </div>
            <div>
              <dt>Wert, wenn alles glatt läuft</dt>
              <dd>{eur(Math.round(((v.gezahlt / 1.08 + kosten) * r.wert) / 100_000) * 100_000)}</dd>
            </div>
          </dl>
          <ol className="villa__raten">
            {RATEN.map((t, i) => (
              <li key={t}>
                <span>{t}</span>
                <b>{eur(Math.round(kosten * [0.3, 0.4, 0.3][i]!))}</b>
              </li>
            ))}
          </ol>
          <p className="muted">
            Es zahlt: {v.konto}, dort liegen {eur(v.kontoStand)}.
          </p>
          {zuWenig && <p className="villa__haken">Für die erste Rate fehlen {eur(erste - v.kontoStand)}.</p>}
          <ActionButton action={{ type: "villa", move: "planen", stil, raeume }} revision={revision} variant="primary" disabled={raeume.length < 2 || zuWenig}>
            Bauen lassen, {eur(erste)} zahlen
          </ActionButton>
        </section>
          <Tagebuch v={v} revision={revision} />
        </div>
      </div>
    </>
  );
}

function Rundgang({ v, revision, tage }: { v: VillaView; revision: number; tage: number }) {
  const g = v.rundgang!;
  const gesehen = g.stellen.filter((s) => s.befund);
  const start = gesehen.length === 0;
  return (
    <>
      <figure className="villa__szene">
        <Image src={v.bild} alt={`Dein Rohbau in ${v.ort}`} fill priority sizes="(max-width: 1200px) 100vw, 1180px" />
        {g.stellen.map((s) => (
          <div key={s.id} className={`villa__punkt${s.befund ? (s.befund.mangel ? " is-mangel" : " is-gut") : ""}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
            {s.befund ? (
              <span>
                <i aria-hidden="true">{s.befund.mangel ? "!" : "✓"}</i>
                {s.name}
              </span>
            ) : (
              <ActionButton action={{ type: "villa", move: "sehen", stelle: s.id }} revision={revision} size="sm" disabled={g.rest === 0 || (start && tage < 1)}>
                {s.name}
              </ActionButton>
            )}
          </div>
        ))}
      </figure>
      <div className="villa__zwei">
        <section className="panel" aria-labelledby="villa-befund">
          <h2 id="villa-befund" className="panel__title">
            Der Polier geht mit dir durch
          </h2>
          <p className="villa__zitat">{g.hinweis}</p>
          <p className="muted">
            {start ? "Der Rundgang kostet einen Tag. Bis es dunkel wird, schafft ihr drei von fünf Stellen." : g.rest > 0 ? `Noch ${g.rest === 1 ? "eine Stelle" : `${g.rest} Stellen`}, dann ist es dunkel.` : "Es ist dunkel. Mehr siehst du heute nicht."}
          </p>
          <ul className="villa__befund">
            {gesehen.map((s) => (
              <li key={s.id} className={s.befund!.mangel ? "is-mangel" : undefined}>
                <b>{s.name}</b>
                {s.befund!.text}
                {s.befund!.mangel && <small>Wird kostenlos ausgebessert.</small>}
              </li>
            ))}
          </ul>
        </section>
        <div className="bau__links">
        <section className="panel" aria-labelledby="villa-rate">
          <h2 id="villa-rate" className="panel__title">
            Die zweite Rate
          </h2>
          <p>Solange du nicht gezahlt hast, bessert die Firma auf eigene Kosten nach. Was du heute übersiehst, zahlst du später selbst.</p>
          <p className="villa__betrag">{eur(v.rate!)}</p>
          <Konto v={v} />
          <ActionButton action={{ type: "villa", move: "weiter" }} revision={revision} variant={g.rest === 0 ? "primary" : "ghost"} disabled={v.kontoStand < v.rate!}>
            {g.rest === 0 ? "Zahlen und weiterbauen" : start ? "Ohne Rundgang zahlen" : "Rundgang beenden und zahlen"}
          </ActionButton>
        </section>
          <Tagebuch v={v} revision={revision} />
        </div>
      </div>
    </>
  );
}

function Konto({ v }: { v: VillaView }) {
  const fehlt = (v.rate ?? 0) - v.kontoStand;
  return (
    <p className={fehlt > 0 ? "villa__haken" : "muted"}>
      {v.konto}: {eur(v.kontoStand)} auf dem Konto.{fehlt > 0 && ` Es fehlen ${eur(fehlt)}, die Baustelle wartet so lange.`}{" "}
      {fehlt > 0 && <Link href={v.konto === "Privat" ? "/finanzen" : "/holding"}>Geld verschieben</Link>}
    </p>
  );
}

function Einzug({ v, revision, tage }: { v: VillaView; revision: number; tage: number }) {
  const e = v.einzug!;
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [name, setName] = useState("");
  const [fest, setFest] = useState<FestArt>("nachbarn");
  const preis = e.feste.find((f) => f.id === fest)!.preis;
  const privat = v.konto === "Privat";
  const zuWenig = v.kontoStand < v.rate! + (privat ? preis : 0) || e.bar < preis;
  return (
    <section className="panel villa__einzug" aria-labelledby="villa-einzug">
      <h2 id="villa-einzug" className="panel__title">
        Dein Haus ist fertig
      </h2>
      <p>
        {e.stil}, mit {e.raeume.join(", ")}.
      </p>
      <label className="villa__name">
        <b>Wie soll es heißen?</b>
        <input id="villa-name" value={name} maxLength={32} onChange={(x) => setName(x.target.value)} placeholder="Zum Beispiel Haus Seeblick" autoComplete="off" />
      </label>
      <fieldset className="villa__feste">
        <legend>Wen lädst du zur Einweihung ein?</legend>
        {e.feste.map((f) => (
          <label key={f.id} className={fest === f.id ? "is-gewaehlt" : undefined}>
            <input type="radio" name="fest" checked={fest === f.id} onChange={() => setFest(f.id)} />
            <span>
              <b>{f.name}</b>
              <small>{f.text}</small>
            </span>
            <span className="villa__preis">{eur(f.preis)}</span>
          </label>
        ))}
      </fieldset>
      <p>
        Letzte Rate <b>{eur(v.rate!)}</b>, zahlt: {v.konto}. Das Fest zahlst du privat.
      </p>
      <Konto v={v} />
      <span className="action">
        <button type="button" className="btn btn--primary" disabled={pending || name.trim().length < 2 || zuWenig || tage < 1} aria-busy={pending} onClick={() => play({ type: "villa", move: "einziehen", name, fest }, () => router.push("/schreibtisch?raum=wohnen&an=1"))}>
          <span>Schlüssel nehmen und einziehen</span>
          <span className="btn__days">1 Tag</span>
        </button>
        {error && (
          <span className="action__error" role="alert">
            {error}
          </span>
        )}
      </span>
    </section>
  );
}

function Tagebuch({ v, revision }: { v: VillaView; revision: number }) {
  return (
    <section className="panel" aria-labelledby="villa-log">
      <h2 id="villa-log" className="panel__title">
        Bautagebuch
      </h2>
      <ul className="gip__log bau__log">
        {v.log.slice(0, 8).map((l, i) => (
          <li key={i} className={l.gut ? undefined : "is-schlecht"}>
            <small>{monthLabel(l.month)}</small>
            {l.text}
          </li>
        ))}
      </ul>
      <details className="bau__raus">
        <summary>Doch nicht bauen</summary>
        <p>
          Ein anderer Bauherr übernimmt alles für {eur(v.aufgeben)}. Gezahlt hast du bisher {eur(v.gezahlt)}.
        </p>
        <ActionButton action={{ type: "villa", move: "aufgeben" }} revision={revision} variant="danger" size="sm">
          Baustelle verkaufen
        </ActionButton>
      </details>
    </section>
  );
}

export function Baustelle({ v, rechnung, revision, tage }: { v: VillaView; rechnung: Rechnung | null; revision: number; tage: number }) {
  return (
    <>
      <ol className="bau__schritte villa__schritte">
        {SCHRITTE.map((s, i) => (
          <li key={s} className={i < v.schritt ? "is-fertig" : i === v.schritt ? "is-jetzt" : undefined} aria-current={i === v.schritt ? "step" : undefined}>
            {s}
          </li>
        ))}
      </ol>
      {v.entwurf && rechnung ? (
        <Entwurf v={v} rechnung={rechnung} revision={revision} />
      ) : v.rundgang ? (
        <Rundgang v={v} revision={revision} tage={tage} />
      ) : (
        <div className="bau__buehne">
          <div className="bau__links">
          <figure className="bau__foto">
            <span>
              <Image src={v.bild} alt={`${v.name}: ${v.bildText}`} fill priority sizes="(max-width: 1000px) 100vw, 620px" />
            </span>
            <figcaption>
              <b>{v.bildText}</b>
              {v.fertigIn !== undefined && <small>{v.fall ? "Steht still, bis du entscheidest" : `Weiter in etwa ${monate(v.fertigIn)}`}</small>}
            </figcaption>
          </figure>
            <Tagebuch v={v} revision={revision} />
          </div>
          {v.fall ? (
            <section className="panel villa__fall" aria-labelledby="villa-fall">
              <h2 id="villa-fall" className="panel__title">
                {v.fall.titel}
              </h2>
              <p>
                <b>{v.fall.wer}</b>
              </p>
              <p>{v.fall.text}</p>
              <ul>
                {v.fall.wahl.map((w, i) => (
                  <li key={w.label}>
                    <span>
                      <b>{w.label}</b>
                      <small>{w.text}</small>
                    </span>
                    <ActionButton action={{ type: "villa", move: "fall", wahl: i as 0 | 1 | 2 }} revision={revision} size="sm">
                      Entscheiden
                    </ActionButton>
                  </li>
                ))}
              </ul>
              <p className="muted">Prozente beziehen sich auf die Baukosten. Mehrkosten stehen in der nächsten Rate.</p>
            </section>
          ) : v.einzug ? (
            <Einzug v={v} revision={revision} tage={tage} />
          ) : (
            <section className="panel" aria-labelledby="villa-laeuft">
              <h2 id="villa-laeuft" className="panel__title">
                Gerade wird gearbeitet
              </h2>
              <p>{v.phase === "roh" ? "Steht der Rohbau, ruft der Polier an und geht mit dir durch. Erst danach ist die zweite Rate fällig." : "Glas, Stein und Holz kommen jetzt ins Haus. Danach liegt der Schlüssel bereit."}</p>
              <p className="muted">Braucht jemand eine Entscheidung, bekommst du Post.</p>
            </section>
          )}
        </div>
      )}
    </>
  );
}
