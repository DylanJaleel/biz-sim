"use client";

import { HAUS } from "@/lib/haus";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Zahler } from "@/components/gipfel/Zahler";
import { Gesicht } from "@/components/runde/Gesicht";
import { monthLabel } from "@/lib/game/config";
import type { MarkenLogo, MarkeView } from "@/lib/game/marke";
import { MARKENFARBEN, NAME_ERLAUBT, ZEICHEN, type MarkenFarbe, type ZeichenId } from "@/lib/marke-zeichen";
import { MarkenHaus, MarkenJet } from "./MarkenBild";
import { MarkenSchild, Zeichen } from "./Zeichen";

type Da = Extract<MarkeView, { marke: { name: string } }>;
const pct = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })}\u00a0%`;
const plus = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
const WIE = [
  { id: "nicht", label: "Ohne" },
  { id: "zusatz", label: "Als Zusatz" },
  { id: "voll", label: "Ganz" },
] as const;

/** Name, Zeichen und Farbe wählen, mit Vorschau am Haus. */
function Entwurf({ start, zahler, revision, neu, sperre }: { start: MarkenLogo; zahler: Da["zahler"]; revision: number; neu: boolean; sperre?: string | null }) {
  const [name, setName] = useState(start.name);
  const [zeichen, setZeichen] = useState<ZeichenId>(start.zeichen);
  const [farbe, setFarbe] = useState<MarkenFarbe>(start.farbe);
  const [payer, setPayer] = useState(() => [...zahler].sort((a, b) => b.cash - a.cash)[0]?.id ?? "p");
  const sauber = name.trim().replace(/\s+/g, " ");
  const gut = NAME_ERLAUBT.test(sauber);
  // Nur das eigene Zeichen dazu, sonst alles wie bisher: kostet nichts (eigenesZeichen in lib/game/marke).
  const frei = !neu && farbe === start.farbe && ((zeichen === "dj" && start.zeichen !== "dj" && (sauber === start.name || sauber === HAUS)) || (sauber === HAUS && start.name !== HAUS && zeichen === start.zeichen));
  const kosten = neu ? 250_000 : frei ? 0 : 400_000;
  const logo: MarkenLogo = { name: gut ? sauber : "Dein Name", zeichen, farbe };
  return (
    <div className="marke__entwurf">
      <div className="marke__bild">
        <MarkenHaus logo={logo} />
      </div>
      <div className="marke__wahl">
        <div className="marke__feld">
          <label htmlFor="marke-name">Name</label>
          <input id="marke-name" value={name} maxLength={16} autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value)} />
          <small className={gut || !name ? "muted" : "is-schlecht"}>2 bis 16 Buchstaben oder Ziffern</small>
        </div>
        <div className="marke__feld" role="radiogroup" aria-label="Zeichen">
          <span>Zeichen</span>
          <div className="marke__knoepfe">
            {(Object.keys(ZEICHEN) as ZeichenId[]).map((z) => (
              <button key={z} type="button" role="radio" aria-checked={z === zeichen} aria-label={ZEICHEN[z].name} onClick={() => setZeichen(z)}>
                <Zeichen id={z} size={30} />
              </button>
            ))}
          </div>
        </div>
        <div className="marke__feld" role="radiogroup" aria-label="Farbe">
          <span>Farbe</span>
          <div className="marke__knoepfe">
            {(Object.keys(MARKENFARBEN) as MarkenFarbe[]).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={f === farbe} aria-label={MARKENFARBEN[f].name} onClick={() => setFarbe(f)}>
                <i style={{ background: MARKENFARBEN[f].wert }} />
              </button>
            ))}
          </div>
        </div>
        <Zahler id="marke-zahler" zahler={[...zahler]} payer={payer} setPayer={setPayer} betrag={kosten} />
        <ActionButton action={{ type: "marke", move: neu ? "gruenden" : "aendern", name: sauber, zeichen, farbe, payer }} revision={revision} days={neu ? 1 : undefined} variant="primary" disabled={!gut || Boolean(sperre)}>
          {neu ? "Marke gründen" : frei ? "Zeichen übernehmen" : "Auftritt ändern"}
          {frei ? "" : `, ${eur(kosten)}`}
        </ActionButton>
        {sperre ? <p className="muted">{sperre}</p> : <p className="muted">{neu ? "Danach entscheidest du für jede Firma, ob sie deinen Namen trägt." : frei ? "Dein eigenes Zeichen ersetzt das aus dem Katalog. Der Name bleibt, deshalb kostet es weder Geld noch Stärke." : "Viele müssen dich danach erst wiedererkennen, das kostet 8 Punkte Stärke."}</p>}
      </div>
    </div>
  );
}

export function Marke({ v, revision }: { v: MarkeView; revision: number }) {
  if (!v.marke)
    return (
      <section className="panel" aria-labelledby="marke-neu">
        <h2 id="marke-neu" className="panel__title">
          Wie soll deine Gruppe heißen?
        </h2>
        <Entwurf start={{ name: v.vorschlag, zeichen: "dj", farbe: "petrol" }} zahler={[...v.zahler]} revision={revision} neu sperre={v.sperre} />
      </section>
    );
  return <Gegruendet v={v} revision={revision} />;
}

function Gegruendet({ v, revision }: { v: Da; revision: number }) {
  const m = v.marke;
  const logo: MarkenLogo = m;
  const traeger = v.firmen.filter((f) => f.wie !== "nicht").length;
  return (
    <>
      {v.skandal && <Skandal k={v.skandal} revision={revision} />}
      {v.anfrage && <Anfrage a={v.anfrage} revision={revision} />}

      <section className="panel marke__kopf" aria-labelledby="marke-kraft">
        <div className="marke__bild">
          <MarkenHaus logo={logo} />
        </div>
        <div className="marke__kraft">
          <h2 id="marke-kraft" className="panel__title">
            Wie stark ist {m.name}?
          </h2>
          <p className="marke__zahl">
            <strong>{m.kraft}</strong>
            <span>von 100{m.ziel !== m.kraft ? `, auf dem Weg zu ${m.ziel}` : ""}</span>
          </p>
          <div className="marke__balken" aria-hidden="true">
            <i style={{ width: `${m.kraft}%` }} />
            <b style={{ left: `${m.ziel}%` }} />
          </div>
          <ul className="marke__teile">
            {v.teile.map((t) => (
              <li key={t.label}>
                <span>
                  {t.label}
                  <small>{t.text}</small>
                </span>
                <b className={t.wert < 0 ? "is-schlecht" : undefined}>{plus(t.wert)}</b>
              </li>
            ))}
          </ul>
          {v.schatten !== null && <p className="is-schlecht">Du hast einen Skandal ausgesessen. Bis {monthLabel(v.schatten)} verliert die Marke jeden Monat einen Punkt.</p>}
          {v.probe !== null && <p className="muted">Deine öffentliche Erklärung läuft. Im {monthLabel(v.probe)} zeigt sich, ob man dir glaubt.</p>}
        </div>
      </section>

      <section className="panel" aria-labelledby="marke-bringt">
        <h2 id="marke-bringt" className="panel__title">
          Was der Name gerade bringt
        </h2>
        <dl className="marke__bringt">
          <div>
            <dt>Firma mit ganzem Namen</dt>
            <dd>+{pct(v.wirkung.voll)}</dd>
            <dd className="muted">Wachstum im Jahr, als Zusatz +{pct(v.wirkung.zusatz)}</dd>
          </div>
          <div>
            <dt>Haus mit deinem Schild</dt>
            <dd>+{pct(v.wirkung.miete)}</dd>
            <dd className="muted">mehr Miete</dd>
          </div>
          <div>
            <dt>Bewerbungen</dt>
            <dd>{v.wirkung.bewerber ? "Gute Leute kommen" : "Noch nichts"}</dd>
            <dd className="muted">{v.wirkung.bewerber ? "Die Stimmung steigt in jeder Firma mit ganzem Namen" : "Ab Stärke 40 wollen gute Leute zu dir"}</dd>
          </div>
        </dl>
      </section>

      <section className="panel" aria-labelledby="marke-firmen">
        <h2 id="marke-firmen" className="panel__title">
          Welche Firmen tragen ihn?
        </h2>
        <p className="muted">
          {traeger === 0 ? "Noch keine. " : ""}Der ganze Name bringt am meisten, kostet anfangs aber etwas Stammkundschaft. Geht bei einer Firma etwas schief, trifft es alle, die ihn tragen. Der Zusatz bringt die Hälfte und trifft auch nur halb.
        </p>
        {v.firmen.length === 0 ? (
          <p>Du brauchst dafür eine Firma, in der du allein bestimmst (mehr als 50 % der Stimmen).</p>
        ) : (
          <ul className="marke__firmen">
            {v.firmen.map((f) => (
              <li key={f.id}>
                <div>
                  <b>{f.name}</b>
                  <small>{f.tagline}</small>
                  {f.wie !== "nicht" ? <MarkenSchild logo={logo} wie={f.wie} /> : <small className={f.guete < 48 ? "is-schlecht" : undefined}>{f.guete < 48 ? "Würde die Marke gerade schwächen: Kunden oder Team sind unzufrieden" : "Würde die Marke stärken"}</small>}
                </div>
                <div className="marke__stufen">
                  {WIE.map((w) =>
                    w.id === f.wie ? (
                      <span key={w.id} className="is-an" aria-current="true">
                        {w.label}
                      </span>
                    ) : (
                      <ActionButton key={w.id} action={{ type: "marke", move: "firma", startupId: f.id, wie: w.id }} revision={revision} disabled={f.kasse < f.kosten[w.id]}>
                        {w.label} <small>{eur(f.kosten[w.id])}</small>
                      </ActionButton>
                    ),
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="muted">Neue Schilder, Wagen und Verpackungen bezahlt die Firma selbst.</p>
      </section>

      {(v.haeuser.length > 0 || v.jet) && (
        <section className="panel" aria-labelledby="marke-orte">
          <h2 id="marke-orte" className="panel__title">
            Häuser und Jet
          </h2>
          <div className="marke__orte">
            {v.jet && <JetKarte jet={v.jet} logo={logo} zahler={[...v.zahler]} revision={revision} />}
            {v.haeuser.length > 0 && (
              <ul className="marke__haeuser">
                {v.haeuser.map((h) => (
                  <li key={h.id}>
                    <span>
                      <b>{h.name}</b>
                      <small>{h.an ? `Dein Schild hängt, bringt ${eur(h.plus)} im Jahr` : `Brächte heute ${eur(h.plus)} mehr Miete im Jahr`}</small>
                    </span>
                    <ActionButton action={{ type: "marke", move: "haus", id: h.id, an: !h.an }} revision={revision} variant={h.an ? "ghost" : undefined}>
                      {h.an ? "Abnehmen" : `Schild anbringen, ${eur(40_000)}`}
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {v.lizenzen.length > 0 && (
        <section className="panel" aria-labelledby="marke-lizenz">
          <h2 id="marke-lizenz" className="panel__title">
            Wer deinen Namen gemietet hat
          </h2>
          <ul className="marke__haeuser">
            {v.lizenzen.map((l) => (
              <li key={l.firma}>
                <span>
                  <b>{l.firma}</b>
                  <small>
                    {l.titel}. {l.ok ? "Läuft gut." : "Noch zeigt sich nicht, was daraus wird."} Vertrag bis {monthLabel(l.bis)}.
                  </small>
                </span>
                <b>{eur(l.gebuehr)} im Jahr</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel" aria-labelledby="marke-verlauf">
        <h2 id="marke-verlauf" className="panel__title">
          Was sie verändert hat
        </h2>
        <ul className="gip__log">
          {v.verlauf.slice(0, 6).map((l, i) => (
            <li key={i}>
              <small>{monthLabel(l.month)}</small>
              <span>
                <b className={l.plus < 0 ? "is-schlecht" : "is-gut"}>{plus(l.plus)}</b> {l.grund}
              </span>
            </li>
          ))}
        </ul>
        <details className="marke__neu">
          <summary>Name, Zeichen oder Farbe ändern</summary>
          <Entwurf start={logo} zahler={[...v.zahler]} revision={revision} neu={false} />
        </details>
      </section>
    </>
  );
}

function JetKarte({ jet, logo, zahler, revision }: { jet: NonNullable<Da["jet"]>; logo: MarkenLogo; zahler: Da["zahler"]; revision: number }) {
  const [payer, setPayer] = useState(() => [...zahler].sort((a, b) => b.cash - a.cash)[0]?.id ?? "p");
  return (
    <div className="marke__jet">
      <MarkenJet logo={logo} art={jet.art} />
      {jet.an ? (
        <>
          <p>Dein Zeichen ist am Leitwerk. Am Vorfeld erkennt man dich, das zählt 3 Punkte.</p>
          <ActionButton action={{ type: "marke", move: "jet", an: false, payer }} revision={revision} variant="ghost">
            Wieder abnehmen
          </ActionButton>
        </>
      ) : (
        <>
          <p>So sähe dein Zeichen am Leitwerk aus. Es bringt 3 Punkte Stärke.</p>
          <Zahler id="marke-jet" zahler={[...zahler]} payer={payer} setPayer={setPayer} betrag={90_000} />
          <ActionButton action={{ type: "marke", move: "jet", an: true, payer }} revision={revision}>
            Lackieren lassen, {eur(90_000)}
          </ActionButton>
        </>
      )}
    </div>
  );
}

function Anfrage({ a, revision }: { a: NonNullable<Da["anfrage"]>; revision: number }) {
  return (
    <section className="panel marke__anfrage" aria-labelledby="marke-anfrage">
      <header>
        <Gesicht figur={a.figur} gross={72} />
        <div>
          <p className="muted">
            {a.von}, {a.firma}
          </p>
          <h2 id="marke-anfrage" className="panel__title">
            {a.titel}
          </h2>
          <p>
            {a.text} Dafür zahlen sie {eur(a.gebuehr)} im Jahr, drei Jahre lang.
          </p>
        </div>
      </header>
      <p className="marke__zitat">{a.sagt}</p>
      {a.befund ? (
        <p className={a.befund.gut ? "is-gut" : "is-schlecht"}>Deine Prüfung: {a.befund.text}</p>
      ) : (
        <ActionButton action={{ type: "marke", move: "anfrage", wahl: "pruefen" }} revision={revision} days={1}>
          Erst prüfen lassen, {eur(20_000)}
        </ActionButton>
      )}
      <ul className="gip__wahl">
        <li>
          <div>
            <b>Name vermieten</b>
            <p>Volle {eur(a.gebuehr)} im Jahr. Was sie damit machen, erfährst du aus der Zeitung.</p>
          </div>
          <ActionButton action={{ type: "marke", move: "anfrage", wahl: "ja" }} revision={revision}>
            Zusagen
          </ActionButton>
        </li>
        <li>
          <div>
            <b>Nur mit Mitsprache</b>
            <p>{eur(a.mitsprache)} im Jahr. Du siehst alles vorher und kannst aussteigen, bevor es öffentlich wird.</p>
          </div>
          <ActionButton action={{ type: "marke", move: "anfrage", wahl: "mitsprache" }} revision={revision}>
            Mit Mitsprache zusagen
          </ActionButton>
        </li>
        <li>
          <div>
            <b>Ablehnen</b>
            <p>Kein Geld, aber dein Name bleibt selten. Das bringt 1 Punkt Stärke.</p>
          </div>
          <ActionButton action={{ type: "marke", move: "anfrage", wahl: "nein" }} revision={revision} variant="ghost">
            Absagen
          </ActionButton>
        </li>
      </ul>
    </section>
  );
}

function Skandal({ k, revision }: { k: NonNullable<Da["skandal"]>; revision: number }) {
  return (
    <section className="panel marke__skandal" aria-labelledby="marke-skandal">
      <p className="is-schlecht">Dein Name steht in den Schlagzeilen, bis {monthLabel(k.bis)} musst du antworten</p>
      <h2 id="marke-skandal" className="panel__title">
        {k.grund}
      </h2>
      <p>Die Marke hat {k.verlust} Punkte verloren, und jede Firma mit deinem Namen spürt es.</p>
      <ul className="gip__wahl">
        {k.firma && (
          <li>
            <div>
              <b>Namen dort abnehmen</b>
              <p>
                Die Hälfte kommt sofort zurück. {k.firma.name} zahlt {eur(k.firma.kosten)} für neue Schilder, und das Team fühlt sich fallen gelassen.
              </p>
            </div>
            <ActionButton action={{ type: "marke", move: "skandal", wahl: "abnehmen" }} revision={revision} disabled={k.firma.kasse < k.firma.kosten}>
              Schild abnehmen
            </ActionButton>
          </li>
        )}
        <li>
          <div>
            <b>Öffentlich geradestehen</b>
            <p>Du stellst dich den Fragen. Bei deinem Ruf glaubt man dir zu etwa {k.glaube} %. Dann kommen drei Viertel zurück, sonst wird es schlimmer.</p>
          </div>
          <ActionButton action={{ type: "marke", move: "skandal", wahl: "stellen" }} revision={revision} days={1}>
            Vor die Presse gehen
          </ActionButton>
        </li>
        <li>
          <div>
            <b>Aussitzen</b>
            <p>Kostet nichts und keinen Tag. Ein halbes Jahr lang verliert die Marke jeden Monat einen Punkt.</p>
          </div>
          <ActionButton action={{ type: "marke", move: "skandal", wahl: "aussitzen" }} revision={revision} variant="ghost">
            Nichts sagen
          </ActionButton>
        </li>
      </ul>
    </section>
  );
}
