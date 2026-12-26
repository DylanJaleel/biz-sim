"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import type { Haus, ProjektView } from "@/lib/game/bau-view";
import { monthLabel } from "@/lib/game/config";
import { Zeichnung } from "./Zeichnung";

const mit = (n: number) => `${n >= 0 ? "+" : "−"}${eur(Math.abs(n))}`;
const prozent = (n: number, stellen = 0) => `${(n * 100).toLocaleString("de-DE", { maximumFractionDigits: stellen })} %`;
const monate = (n: number) => `${n} ${Math.abs(n) === 1 ? "Monat" : "Monate"}`;
const SCHRITTE = ["Grundstück", "Baurecht", "Entwurf und Geld", "Baustelle", "Eröffnung"];
type P = { v: ProjektView; revision: number; tage: number };

export function Projekt({ v, revision, tage }: P) {
  const [haus, setHaus] = useState<Haus>(v.haus);
  const erlaubt = v.antrag?.erlaubt ?? v.anhoerung?.erlaubt;
  return (
    <>
      <ol className="bau__schritte">
        {SCHRITTE.map((s, i) => (
          <li key={s} className={i < v.schritt ? "is-fertig" : i === v.schritt ? "is-jetzt" : undefined} aria-current={i === v.schritt ? "step" : undefined}>
            {s}
          </li>
        ))}
      </ol>
      <div className="bau__buehne">
        <div className="bau__links">
        {v.baustelle ? (
          <figure className="bau__foto">
            <span>
              <Image src={`/boardroom/${v.baustelle.bild}.webp`} alt={`${v.name}: ${v.baustelle.text}`} fill priority sizes="(max-width: 1000px) 100vw, 680px" />
            </span>
            <figcaption>
              <b>{v.baustelle.text}</b>
              <small>{haus.etagen} Etagen geplant</small>
            </figcaption>
            <details>
              <summary>Entwurf ansehen</summary>
              <Zeichnung haus={haus} titel={`Entwurf: ${v.name}, ${haus.etagen} Etagen`} />
            </details>
          </figure>
        ) : (
          <div className="bau__blatt bau__blatt--gross">
            <Zeichnung haus={haus} erlaubt={erlaubt} titel={`${v.name}: ${haus.etagen} Etagen`} />
            <p>
              <b>{haus.etagen} Etagen</b>
              {erlaubt !== undefined && haus.etagen > erlaubt && <small>Die orange Linie zeigt, was heute erlaubt ist.</small>}
            </p>
          </div>
        )}
      <section className="panel" aria-labelledby="bau-log">
        <h2 id="bau-log" className="panel__title">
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
        {v.aufgeben !== null && (
          <details className="bau__raus">
            <summary>Doch nicht bauen</summary>
            <p>
              Ein anderer Bauherr nimmt das Grundstück für {eur(v.aufgeben)}. Eingesetzt hast du {eur(v.eigen)}.
            </p>
            <ActionButton action={{ type: "bau", move: "aufgeben", id: v.id }} revision={revision} variant="danger" size="sm">
              Grundstück verkaufen
            </ActionButton>
          </details>
        )}
        <p>
          <Link href="/bauen">Zu allen Projekten</Link>
        </p>
      </section>
        </div>
        <section className="panel bau__tun" aria-label={v.text}>
          {v.antrag && <Antrag v={v} a={v.antrag} revision={revision} tage={tage} zeige={(etagen) => setHaus({ ...v.haus, etagen })} />}
          {v.phase === "recht" && (
            <>
              <h2 className="panel__title">Der Antrag liegt beim Amt</h2>
              <p>{v.text}. Du bekommst Post, sobald es weitergeht.</p>
            </>
          )}
          {v.anhoerung && <Anhoerung v={v} a={v.anhoerung} revision={revision} tage={tage} />}
          {v.entwurf && <Entwurf v={v} e={v.entwurf} revision={revision} tage={tage} zeige={(x) => setHaus({ ...v.haus, ...x })} />}
          {v.bau && <Baustelle v={v} b={v.bau} revision={revision} />}
          {v.fertig && <Eroeffnung v={v} f={v.fertig} revision={revision} tage={tage} />}
          {v.verkauf && (
            <>
              <h2 className="panel__title">Die Wohnungen gehen weg</h2>
              <Fortschritt wert={1 - v.verkauf.rest} text={`${prozent(1 - v.verkauf.rest)} verkauft`} />
              <dl className="bau__zahlen">
                <div>
                  <dt>Eingenommen</dt>
                  <dd>{eur(v.verkauf.erloes)}</dd>
                </div>
                <div>
                  <dt>Kredit noch offen</dt>
                  <dd>{eur(v.verkauf.kredit)}</dd>
                </div>
                <div>
                  <dt>Bei dir angekommen</dt>
                  <dd>{eur(v.verkauf.bekommen)}</dd>
                </div>
              </dl>
              <p className="muted">Zuerst bekommt die Bank ihr Geld, danach fließt alles auf dein Konto „{v.konto}“. Fallen die Preise am Markt, fällt auch der Erlös.</p>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function Fortschritt({ wert, text }: { wert: number; text: string }) {
  return (
    <div className="bau__balken">
      <span>
        <i style={{ width: `${Math.round(wert * 100)}%` }} />
      </span>
      <small>{text}</small>
    </div>
  );
}

function Antrag({ v, a, revision, tage, zeige }: P & { a: NonNullable<ProjektView["antrag"]>; zeige: (n: number) => void }) {
  const [n, setN] = useState(a.erlaubt);
  const mehr = n > a.erlaubt;
  const g = a.stufen.find((s) => s.etagen === n)!.gewinn;
  const basis = a.stufen.find((s) => s.etagen === a.erlaubt)!.gewinn;
  return (
    <>
      <h2 className="panel__title">Wie hoch willst du bauen?</h2>
      <p>{v.text === "Bauantrag stellen" && `Erlaubt sind ${a.erlaubt} Etagen. Mehr geht nur, wenn die Nachbarn mitspielen.`}</p>
      <label className="bau__regler">
        <span>
          <b>{n}</b> Etagen
        </span>
        <input
          type="range"
          min={a.min}
          max={a.max}
          value={n}
          onChange={(e) => {
            const x = Number(e.target.value);
            setN(x);
            zeige(x);
          }}
        />
      </label>
      <dl className="bau__zahlen">
        <div>
          <dt>Möglicher Gewinn</dt>
          <dd className={g >= 0 ? "pos" : "neg"}>{mit(g)}</dd>
        </div>
        <div>
          <dt>Gegen {a.erlaubt} Etagen</dt>
          <dd>{n === a.erlaubt ? "gleich" : mit(g - basis)}</dd>
        </div>
        <div>
          <dt>Bis zum Bescheid</dt>
          <dd>{mehr ? `${monate(a.dauerMehr)} plus Anhörung` : monate(a.dauer)}</dd>
        </div>
      </dl>
      <p className="muted">{mehr ? "Lehnt die Stadt ab, darfst du trotzdem die erlaubte Höhe bauen. Verloren ist dann nur Zeit und etwas Ruf." : "Das Amt genehmigt es ohne Anhörung."}</p>
      <ActionButton action={{ type: "bau", move: "antrag", id: v.id, etagen: n }} revision={revision} days={1} variant="primary" disabled={tage < 1}>
        {n} Etagen beantragen
      </ActionButton>
    </>
  );
}

function Anhoerung({ v, a, revision, tage }: P & { a: NonNullable<ProjektView["anhoerung"]> }) {
  const [wahl, setWahl] = useState<(typeof a.zusagen)[number]["id"][]>([]);
  const chance = a.chancen[[...wahl].sort().join("+")] ?? 0;
  const kosten = a.zusagen.filter((z) => wahl.includes(z.id)).reduce((n, z) => n + z.kosten, 0);
  return (
    <>
      <h2 className="panel__title">Bürgeranhörung im Gemeindesaal</h2>
      <p>
        Du willst {a.etagen} statt {a.erlaubt} Etagen. Das bringt dir bis zu {eur(Math.max(0, a.mehrGewinn))} mehr. Drei Nachbarn melden sich.
      </p>
      <ul className="bau__nachbarn">
        {a.nachbarn.map((n) => (
          <li key={n.id} className={wahl.includes(n.will) ? "is-gut" : undefined}>
            <Gesicht figur={n.figur as Parameters<typeof Gesicht>[0]["figur"]} gross={56} />
            <div>
              <b>{n.name}</b> <small>{n.wer}</small>
              <p>„{n.sagt}“</p>
              {wahl.includes(n.will) && <small className="pos">Nickt.</small>}
            </div>
          </li>
        ))}
      </ul>
      <h3>Was versprichst du? Höchstens zwei Dinge.</h3>
      <div className="bau__zusagen">
        {a.zusagen.map((z) => {
          const an = wahl.includes(z.id);
          return (
            <button key={z.id} type="button" aria-pressed={an} disabled={!an && wahl.length >= 2} onClick={() => setWahl(an ? wahl.filter((x) => x !== z.id) : [...wahl, z.id])}>
              <b>{z.name}</b>
              <span>{z.text}</span>
              <small>{[z.kosten > 0 ? `rund ${eur(z.kosten)}` : null, z.wert < 0 ? `Haus ${prozent(-z.wert)} weniger wert` : null, z.monate > 0 ? `${monate(z.monate)} länger` : null].filter(Boolean).join(", ")}</small>
            </button>
          );
        })}
      </div>
      <Fortschritt wert={chance} text={`Der Saal: ${prozent(chance)} Chance auf ein Ja${kosten > 0 ? `, deine Zusagen kosten rund ${eur(kosten)}` : ""}`} />
      <div className="bau__knoepfe">
        <ActionButton action={{ type: "bau", move: "anhoerung", id: v.id, zusagen: wahl }} revision={revision} days={1} variant="primary" disabled={tage < 1}>
          Abstimmen lassen
        </ActionButton>
        <ActionButton action={{ type: "bau", move: "erlaubt", id: v.id }} revision={revision}>
          Bei {a.erlaubt} Etagen bleiben
        </ActionButton>
      </div>
    </>
  );
}

function Entwurf({ v, e, revision, tage, zeige }: P & { e: NonNullable<ProjektView["entwurf"]>; zeige: (x: Partial<Haus>) => void }) {
  const [p, setP] = useState({ nutzung: e.start.nutzung, klasse: e.start.klasse, architekt: e.start.architekt, vorverkauf: e.start.vorverkauf as 0 | 30 | 60, firma: e.firmen[0]?.id ?? "" });
  const setze = (x: Partial<typeof p>) => {
    const neu = { ...p, ...x };
    if (neu.nutzung !== "wohnen") neu.vorverkauf = 0;
    setP(neu);
    zeige({ nutzung: neu.nutzung, klasse: neu.klasse, architekt: neu.architekt });
  };
  const r = e.plaene[[p.nutzung, p.klasse, p.architekt, p.vorverkauf, p.firma ? 1 : 0].join("|")]!;
  const fehlt = r.eigen - v.kasse;
  return (
    <>
      <h2 className="panel__title">Was baust du auf {e.etagen} Etagen?</h2>
      {e.abgelehnt && <p className="is-schlecht">Die Stadt hat mehr Etagen abgelehnt.</p>}
      {e.zusagen.length > 0 && <p>Versprochen hast du: {e.zusagen.join(" und ")}. Das ist schon eingerechnet.</p>}
      <Wahl titel="Nutzung" liste={e.nutzungen} wert={p.nutzung} setze={(nutzung) => setze({ nutzung })} />
      <Wahl titel="Ausstattung" liste={e.klassen} wert={p.klasse} setze={(klasse) => setze({ klasse })} />
      <Wahl titel="Architekt" liste={e.architekten.map((a) => ({ ...a, name: `${a.name}, ${a.art}` }))} wert={p.architekt} setze={(architekt) => setze({ architekt })} />
      {p.nutzung === "wohnen" && <Wahl titel="Verkauf" liste={e.vorverkauf} wert={p.vorverkauf} setze={(vorverkauf) => setze({ vorverkauf })} />}
      {e.firmen.length > 0 && (
        <label className="bau__firma">
          Wer baut?
          <select value={p.firma} onChange={(ev) => setze({ firma: ev.target.value })}>
            {e.firmen.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}, deine Firma: 4 % günstiger, und sie verdient mit
              </option>
            ))}
            <option value="">Eine fremde Firma</option>
          </select>
        </label>
      )}
      <table className="bau__rechnung">
        <tbody>
          <tr>
            <th scope="row">Grundstück, schon bezahlt</th>
            <td>{eur(r.land)}</td>
          </tr>
          <tr>
            <th scope="row">Bauen, Planung, Gebühren</th>
            <td>{eur(r.bau)}</td>
          </tr>
          <tr>
            <th scope="row">Zinsen, {monate(r.monate)} zu {prozent(r.zins, 1)}, und Verkauf</th>
            <td>{eur(r.gesamt - r.land - r.bau)}</td>
          </tr>
          <tr className="is-summe">
            <th scope="row">Kosten zusammen</th>
            <td>{eur(r.gesamt)}</td>
          </tr>
          <tr>
            <th scope="row">Wert nach heutigen Preisen</th>
            <td>{eur(r.wert)}</td>
          </tr>
          <tr className="is-summe">
            <th scope="row">Gewinn, wenn nichts schiefgeht</th>
            <td className={r.gewinn >= 0 ? "pos" : "neg"}>
              {mit(r.gewinn)} ({prozent(r.gewinn / r.gesamt)})
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        Du zahlst jetzt <b>{eur(r.eigen)}</b> aus: {v.konto} (dort liegen {eur(v.kasse)}). Die Bank leiht bis zu <b>{eur(r.kredit)}</b> und zahlt nach Baufortschritt.{p.nutzung !== "wohnen" || p.vorverkauf === 0 ? ` Vermietet bringt das Haus rund ${eur(r.miete)} im Jahr.` : ""}
      </p>
      {fehlt > 0 && (
        <p className="is-schlecht">
          Es fehlen {eur(fehlt)}. {p.nutzung === "wohnen" && p.vorverkauf < 60 ? "Mit Vorverkauf brauchst du weniger eigenes Geld. Oder du überweist" : "Überweise"} Geld auf dieses Konto unter <Link href="/holding">Holding</Link>.
        </p>
      )}
      {v.befund && <p className="muted">{v.befund} im Boden kommt noch dazu, das weißt du aus der Prüfung.</p>}
      {v.bodenOffen && <p className="muted">Den Boden hast du nicht prüfen lassen. Was darin steckt, zeigt sich beim Graben.</p>}
      <ActionButton action={{ type: "bau", move: "starten", id: v.id, nutzung: p.nutzung, klasse: p.klasse, architekt: p.architekt, vorverkauf: p.vorverkauf, ...(p.firma ? { firma: p.firma } : {}) }} revision={revision} days={2} variant="primary" disabled={fehlt > 0 || tage < 2}>
        Bagger bestellen
      </ActionButton>
    </>
  );
}

function Wahl<T extends string | number>({ titel, liste, wert, setze }: { titel: string; liste: { id: T; name: string; text: string }[]; wert: T; setze: (id: T) => void }) {
  return (
    <fieldset className="bau__wahl">
      <legend>{titel}</legend>
      <div>
        {liste.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === wert} onClick={() => setze(x.id)}>
            <b>{x.name}</b>
            <small>{x.text}</small>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Baustelle({ v, b, revision }: { v: ProjektView; b: NonNullable<ProjektView["bau"]>; revision: number }) {
  return (
    <>
      <h2 className="panel__title">{b.vorfall ? b.vorfall.titel : b.ausbau ? "Der Rohbau steht. Wie wird es innen?" : "Es wird gebaut"}</h2>
      {b.vorfall && (
        <>
          <p>
            {b.vorfall.text} {b.vorfall.grund}
          </p>
          <ul className="bau__optionen">
            {b.vorfall.wahl.map((w, i) => (
              <li key={w.label}>
                <div>
                  <b>{w.label}</b>
                  <p>{w.text}</p>
                  <small>
                    {[
                      w.aussteigen !== null ? `${eur(w.aussteigen)} für dich, ${mit(w.aussteigen - v.eigen)} gegen deinen Einsatz` : null,
                      w.geld > 0 ? `kostet ${eur(w.geld)}` : w.geld < 0 ? `bringt ${eur(-w.geld)}` : null,
                      w.monate !== 0 ? `${monate(Math.abs(w.monate))} ${w.monate > 0 ? "länger" : "schneller"}` : null,
                      w.guete !== 0 ? (w.guete > 0 ? "bessere Qualität" : "schlechtere Qualität") : null,
                      w.wert !== 0 ? `Wert ${mit(w.wert)}` : null,
                      w.risiko > 0 ? `geht in ${Math.round(w.risiko * 100)} von 100 Fällen schief` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "ändert nichts"}
                  </small>
                </div>
                <ActionButton action={{ type: "bau", move: "vorfall", id: v.id, wahl: i as 0 | 1 | 2 }} revision={revision} disabled={w.geld > v.kasse}>
                  {w.aussteigen !== null ? "Verkaufen" : w.geld > 0 ? `${eur(w.geld)} zahlen` : "So machen"}
                </ActionButton>
                {w.geld > v.kasse && <small className="is-schlecht">Auf „{v.konto}“ fehlen {eur(w.geld - v.kasse)}.</small>}
              </li>
            ))}
          </ul>
          <p className="muted">Bis du entscheidest, geht es nur langsam weiter. Ab {monthLabel(b.vorfall.bis + 1)} wählt die Bauleitung den billigsten Weg.</p>
        </>
      )}
      {b.ausbau && (
        <>
          <p>Jetzt kommen Böden, Bäder und Küchen. Was du hier sparst, merkt man oft erst Jahre später.</p>
          <ul className="bau__optionen">
            {b.ausbau.wahl.map((w) => (
              <li key={w.id}>
                <div>
                  <b>{w.name}</b>
                  <p>{w.text}</p>
                  <small>{[w.geld > 0 ? `kostet ${eur(w.geld)}` : w.geld < 0 ? `spart ${eur(-w.geld)}` : "kostet nichts extra", w.wert !== 0 ? `Wert ${mit(w.wert)}` : null, w.id === "sparen" ? "später drohen Mängel" : null].filter(Boolean).join(" · ")}</small>
                </div>
                <ActionButton action={{ type: "bau", move: "ausbau", id: v.id, wahl: w.id }} revision={revision} disabled={w.geld > v.kasse}>
                  {w.geld > 0 ? `${eur(w.geld)} zahlen` : "So machen"}
                </ActionButton>
                {w.geld > v.kasse && <small className="is-schlecht">Auf „{v.konto}“ fehlen {eur(w.geld - v.kasse)}.</small>}
              </li>
            ))}
          </ul>
        </>
      )}
      <Fortschritt wert={b.stand} text={`${prozent(b.stand)} gebaut, noch rund ${monate(b.rest)}`} />
      <dl className="bau__zahlen">
        <div>
          <dt>Verbaut</dt>
          <dd>
            {eur(b.verbaut)} von {eur(b.plan)}
          </dd>
        </div>
        <div>
          <dt>Kredit</dt>
          <dd>
            {eur(b.kredit)} zu {prozent(b.zins, 1)}
          </dd>
        </div>
        <div>
          <dt>Gewinn nach heutigem Stand</dt>
          <dd className={b.gewinn >= 0 ? "pos" : "neg"}>{mit(b.gewinn)}</dd>
        </div>
        <div>
          <dt>Qualität</dt>
          <dd>{b.guete >= 75 ? "sehr gut" : b.guete >= 58 ? "gut" : b.guete >= 45 ? "mittel" : "schwach"}</dd>
        </div>
      </dl>
      <p className="muted">
        {b.nutzung}, {b.klasse.toLowerCase()}, Entwurf {b.architekt}. {b.firma ? `${b.firma} baut und verdient mit.` : "Eine fremde Firma baut."}
        {b.zins100 !== 0 && ` Der Zins hat sich seit dem Grundstückskauf gedreht: Käufer zahlen ${Math.abs(b.zins100)} % ${b.zins100 > 0 ? "mehr" : "weniger"}.`}
        {b.topf > 0 && ` Zuerst wird dein eigenes Geld verbaut, davon sind noch ${eur(b.topf)} da.`}
      </p>
    </>
  );
}

const WEG = {
  einzeln: { name: "Wohnungen einzeln verkaufen", text: "Der beste Preis. Dauert etwa sechs Monate, in denen der Markt sich drehen kann." },
  investor: { name: "Am Stück verkaufen", text: "Ein Fonds nimmt das ganze Haus. Das Geld ist sofort da." },
  behalten: { name: "Behalten und vermieten", text: "Das Haus kommt in deinen Bestand, aus dem Baukredit wird eine Hypothek. Ein Hotel kannst du danach unter „Hotels“ selbst führen." },
} as const;

function Eroeffnung({ v, f, revision, tage }: P & { f: NonNullable<ProjektView["fertig"]> }) {
  const [name, setName] = useState(f.namen[0]!);
  return (
    <>
      <h2 className="panel__title">Die Gerüste sind weg</h2>
      <p>
        Das Haus ist heute <b>{eur(f.wert)}</b> wert. Der Kredit steht bei {eur(f.kredit)} und kostet {eur(f.monat)} im Monat, bis du entscheidest.
      </p>
      <label className="bau__name">
        Wie heißt es?
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="bau__namen">
        {f.namen.map((n) => (
          <button key={n} type="button" aria-pressed={n === name} onClick={() => setName(n)}>
            {n}
          </button>
        ))}
      </div>
      <ul className="bau__optionen">
        {f.wege.map((w) => (
          <li key={w.wie}>
            <div>
              <b>{WEG[w.wie].name}</b>
              <p>{WEG[w.wie].text}</p>
              <small>
                {w.wie === "behalten" ? `${eur(w.kredit ?? 0)} Kredit bleiben, ${w.geld < 0 ? `${eur(-w.geld)} zahlst du jetzt zurück` : "kein weiteres Geld nötig"}. Im Monat ${(w.monat ?? 0) >= 0 ? "bleiben" : "fehlen"} ${eur(Math.abs(w.monat ?? 0))} nach Kosten und Rate` : `${eur(w.brutto)} Erlös, ${eur(w.geld)} nach Kredit und Kosten`}
                {" · "}
                {w.wie === "behalten" ? "Wert" : "Gewinn"} <b className={w.gewinn >= 0 ? "pos" : "neg"}>{mit(w.gewinn)}</b> gegen deinen Einsatz
              </small>
            </div>
            <ActionButton action={{ type: "bau", move: "abschluss", id: v.id, wie: w.wie, ...(name.trim() ? { name: name.trim() } : {}) }} revision={revision} days={1} disabled={Boolean(w.sperre) || tage < 1}>
              {w.wie === "behalten" ? "Behalten" : "Verkaufen"}
            </ActionButton>
            {w.sperre && <small className="is-schlecht">{w.sperre}</small>}
          </li>
        ))}
      </ul>
      <p className="muted">Auf den Gewinn fällt Steuer an, in der Holding deutlich weniger als privat.</p>
    </>
  );
}
