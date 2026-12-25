"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Spark } from "@/components/market/Spark";
import { Balken, Gesicht } from "@/components/runde/Gesicht";
import type { TalenteView, TalentView } from "@/lib/talente-view";

const prozent = (n: number, stellen = 1) => `${(n * 100).toLocaleString("de-DE", { maximumFractionDigits: stellen })} %`;
const pct = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export function Talente({ v, revision }: { v: TalenteView; revision: number }) {
  const [wahl, setWahl] = useState(v.leute[0]?.id ?? "");
  const t = v.leute.find((x) => x.id === wahl) ?? v.leute[0];
  if (!t) return <p className="muted">Gerade fällt niemand auf. Schau nächsten Monat wieder vorbei.</p>;
  return (
    <div className="tal__raum">
      <div className="tal__links">
        <ol className="tal__liste" aria-label="Junge Talente">
          {v.leute.map((x) => (
            <li key={x.id}>
              <button type="button" aria-pressed={x.id === t.id} onClick={() => setWahl(x.id)}>
                <Gesicht figur={x.figur} gross={48} />
                <span>
                  <b>{x.name}</b>
                  <small>{x.sparte ? `leitet eine Sparte bei ${x.sparte.firma.name}` : `${x.firma}, ${x.alter} Jahre`}</small>
                  {x.sparte?.frage ? <small className="is-warn">wartet auf deine Antwort</small> : x.bieter ? <small className="is-warn">{x.bieter.wer} bietet</small> : x.dabei ? <small className="is-gut">du bist beteiligt</small> : null}
                </span>
                <span className="tal__zahl">
                  <b>{eur(x.sparte ? x.sparte.umsatz * 12 : x.wert)}</b>
                  <small className={(x.sparte?.tempo ?? x.tempo) >= 0 ? "is-gut" : "is-schlecht"}>
                    {(x.sparte?.tempo ?? x.tempo) >= 0 ? "+" : ""}
                    {prozent(x.sparte?.tempo ?? x.tempo)} im Monat
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {v.fertig.length > 0 && (
          <section className="panel" aria-labelledby="tal-fertig">
            <h2 id="tal-fertig" className="panel__title">
              Was aus deinem Geld wurde
            </h2>
            <ul className="tal__fertig">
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
      <Person key={t.id} t={t} v={v} revision={revision} />
    </div>
  );
}

function Person({ t, v, revision }: { t: TalentView; v: TalenteView; revision: number }) {
  return (
    <section className="panel tal__person" aria-label={t.name}>
      <header>
        <Gesicht figur={t.figur} gross={96} />
        <div>
          <h2>
            {t.name}, {t.alter}
          </h2>
          <p>
            <b style={{ color: t.farbe }}>{t.firma}</b> aus {t.ort}: {t.was}.
          </p>
          <p className="muted">
            {t.modell}. {t.gefahr}
          </p>
        </div>
        {!t.sparte && (
          <ActionButton action={{ type: "talent", move: "merken", id: t.id }} revision={revision} variant="ghost" size="sm">
            {t.gemerkt ? "Nicht mehr merken" : "Merken"}
          </ActionButton>
        )}
      </header>

      {t.sparte && <Sparte t={t} s={t.sparte} revision={revision} />}

      {(!t.sparte || t.dabei) && (
        <div className="tal__kurve">
          <Spark values={t.verlauf} label={`Wert von ${t.firma} über die Zeit`} />
          <dl>
            <div>
              <dt>Wert der Firma</dt>
              <dd>{eur(t.wert)}</dd>
            </div>
            <div>
              <dt>Umsatz im Monat</dt>
              <dd>{eur(t.umsatz)}</dd>
            </div>
            <div>
              <dt>Wachstum im Monat</dt>
              <dd>{prozent(t.tempo)}</dd>
            </div>
          </dl>
        </div>
      )}
      {t.anteile.length > 0 && (
        <p>
          {t.anteile.map((a) => (
            <span key={a.id} className="tal__anteil">
              {a.fonds ? "Deinem Fonds" : "Dir"} gehören <b>{pct(a.pct)}</b>, bezahlt {eur(a.kosten)}, heute etwa <b className={a.wert >= a.kosten ? "is-gut" : "is-schlecht"}>{eur(a.wert)}</b>.
            </span>
          ))}
        </p>
      )}
      {t.bieter && (
        <p className="notice">
          {t.bieter.wer} hat ein Angebot gemacht. {t.vorname} entscheidet bis Ende {t.bieter.bis}.
        </p>
      )}

      {t.holen && (
        <>
          <div className="tal__teil">
            <h3>Was treibt {t.vorname} an?</h3>
            <p className="muted">Nur ein Argument zieht wirklich. Welches, verraten dir diese Spuren.</p>
            <ul className="tal__spuren">
              {t.spuren.map((q) => (
                <li key={q.id} className={q.text ? "is-da" : undefined}>
                  <b>{q.name}</b>
                  {q.text ? (
                    <p>{q.text}</p>
                  ) : (
                    <>
                      {q.sperre && <p className="muted small">{q.sperre}</p>}
                      <ActionButton action={{ type: "talent", move: "spur", id: t.id, spur: q.id }} revision={revision} size="sm" disabled={Boolean(q.sperre)}>
                        Los, {q.kosten}
                      </ActionButton>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <Beteiligen t={t} v={v} revision={revision} />
          <Holen t={t} h={t.holen} v={v} revision={revision} />
        </>
      )}

      {t.log.length > 0 && (
        <details className="tal__log">
          <summary>Was bisher geschah</summary>
          <ol>
            {t.log.map((l, i) => (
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

function Beteiligen({ t, v, revision }: { t: TalentView; v: TalenteView; revision: number }) {
  const klein = t.geld.tickets[0]?.betrag ?? 0;
  const [von, setVon] = useState("");
  const z = v.zahler.find((x) => x.id === von) ?? v.zahler.find((x) => x.cash >= klein) ?? v.zahler[0]!;
  return (
    <div className="tal__teil">
      <h3>Früh beteiligen</h3>
      {t.geld.sperre ? (
        <p className="muted">{t.geld.sperre}</p>
      ) : (
        <>
          <p>Du gibst Geld für Anteile und wirst bezahlt, wenn jemand die Firma kauft oder sie an die Börse geht. Beim Überzeugen hilft es auch.</p>
          <label className="ruhm__wahl">
            Wer zahlt?
            <select value={z.id} onChange={(e) => setVon(e.target.value)}>
              {v.zahler.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}: {eur(x.cash)} frei
                </option>
              ))}
            </select>
          </label>
          <div className="tal__knoepfe">
            {t.geld.tickets.map((k) => (
              <ActionButton key={k.wahl} action={{ type: "talent", move: "beteiligen", id: t.id, wahl: k.wahl, payer: z.id }} revision={revision} days={1} disabled={z.cash < k.betrag}>
                {eur(k.betrag)} für {pct((k.betrag / t.wert) * 100)}
              </ActionButton>
            ))}
          </div>
          {z.cash < klein && (
            <p className="is-warn">
              Bei {z.name} fehlen {eur(klein - z.cash)}. Wähle eine andere Kasse, oder leih dir Geld <Link href="/boerse">auf dein Depot</Link>.
            </p>
          )}
        </>
      )}
    </div>
  );
}

type HolenView = NonNullable<TalentView["holen"]>;

function Holen({ t, h, v, revision }: { t: TalentView; h: HolenView; v: TalenteView; revision: number }) {
  const [weg, setWeg] = useState<HolenView["wege"][number]["id"]>("ganz");
  const [firmaWahl, setFirma] = useState("");
  const [arg, setArg] = useState<TalenteView["argumente"][number]["id"] | null>(null);
  const [zahltWahl, setZahlt] = useState("");
  if (h.sperre)
    return (
      <div className="tal__teil">
        <h3>In eine deiner Firmen holen</h3>
        <p className="muted">{h.sperre}</p>
      </div>
    );
  if (h.firmen.length === 0)
    return (
      <div className="tal__teil">
        <h3>In eine deiner Firmen holen</h3>
        <p className="muted">Dafür brauchst du eine Firma, die dir mehrheitlich gehört.</p>
      </div>
    );
  const f = h.firmen.find((x) => x.id === firmaWahl) ?? h.firmen.find((x) => !x.wege[weg].sperre) ?? h.firmen[0]!;
  const lage = f.wege[weg];
  const w = h.wege.find((x) => x.id === weg)!;
  const kassen = [
    ...(weg === "halb" ? [] : [{ id: "kasse", name: `Kasse von ${f.name}, ${eur(f.kasse)}`, sperre: lage.kasse }]),
    ...(weg === "ganz" ? [{ id: "anteile", name: `Mit neuen Anteilen an ${f.name}, ${pct(lage.anteil)}`, sperre: null }] : []),
    ...v.zahler.filter((z) => z.id !== v.fonds).map((z) => ({ id: z.id, name: `${z.name}, ${eur(z.cash)} frei`, sperre: z.cash < w.jetzt ? `Dort fehlen ${eur(w.jetzt - z.cash)}.` : null })),
  ];
  const kasse = kassen.find((k) => k.id === zahltWahl) ?? kassen.find((k) => !k.sperre && k.id !== "anteile") ?? kassen.find((k) => !k.sperre) ?? kassen[0]!;
  const zu = lage.sperre ?? kasse.sperre;
  return (
    <div className="tal__teil tal__holen">
      <h3>In eine deiner Firmen holen</h3>
      <div className="tal__felder">
        <label className="ruhm__wahl">
          Zu welcher Firma?
          <select value={f.id} onChange={(e) => setFirma(e.target.value)}>
            {h.firmen.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}, {eur(x.wert)}
              </option>
            ))}
          </select>
        </label>
        <label className="ruhm__wahl">
          Wer zahlt?
          <select value={kasse.id} onChange={(e) => setZahlt(e.target.value)}>
            {kassen.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="tal__wege" role="radiogroup" aria-label="Auf welchem Weg">
        {h.wege.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === weg} onClick={() => setWeg(x.id)}>
            <b>{x.name}</b>
            <strong>{eur(x.preis)}</strong>
            <span>{x.text}</span>
          </button>
        ))}
      </div>
      <h4>Was sagst du?</h4>
      <div className="tal__argumente" role="radiogroup" aria-label="Dein Argument">
        {v.argumente.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={a.id === arg} onClick={() => setArg(a.id)}>
            <b>{a.name}</b>
            <span>{a.text}</span>
          </button>
        ))}
      </div>
      <div className="tal__chance">
        <p>
          Trifft dein Argument, sagt {t.vorname} in <b>{lage.trifft}</b> von 100 Fällen Ja, sonst nur in <b>{lage.daneben}</b>. Nach einem Nein geht {v.versuch} Monate lang nichts.
        </p>
        <ul>
          {lage.gruende.map((g) => (
            <li key={g.text} className={g.punkte > 0 ? "is-gut" : "is-schlecht"}>
              {g.punkte > 0 ? "+" : "−"}
              {Math.abs(g.punkte)} {g.text}
            </li>
          ))}
        </ul>
      </div>
      {zu && <p className="is-warn">{zu}</p>}
      <ActionButton action={{ type: "talent", move: "holen", id: t.id, weg, firma: f.id, argument: arg ?? "bauen", payer: kasse.id }} revision={revision} days={2} variant="primary" disabled={!arg || Boolean(zu)}>
        {arg ? `${t.vorname} fragen, ${eur(w.jetzt)} bei einem Ja` : "Wähle erst dein Argument"}
      </ActionButton>
    </div>
  );
}

function Sparte({ t, s, revision }: { t: TalentView; s: NonNullable<TalentView["sparte"]>; revision: number }) {
  return (
    <>
      {s.frage && (
        <div className="tal__frage">
          <h3>{s.frage.titel}</h3>
          <p>{s.frage.text}</p>
          <ul>
            {s.frage.options.map((o, i) => (
              <li key={o.label}>
                <b>{o.label}</b>
                <span>{o.text}</span>
                <small>
                  {o.einmalig > 0 ? `${eur(o.einmalig)} aus der Kasse von ${s.firma.name}` : o.laufend > 0 ? `${eur(o.laufend)} mehr Kosten im Monat` : "Kostet kein Geld"}
                </small>
                {o.fehlt > 0 && <small className="is-warn">Dort fehlen {eur(o.fehlt)}.</small>}
                <ActionButton action={{ type: "talent", move: "antwort", id: t.id, wahl: i as 0 | 1 | 2 }} revision={revision} days={1} size="sm" disabled={o.fehlt > 0}>
                  So machen
                </ActionButton>
              </li>
            ))}
          </ul>
          <p className="muted small">Antworte bis Ende {s.frage.bis}. Danach entscheidet {s.firma.name} ohne dich, und {t.vorname} merkt sich das.</p>
        </div>
      )}
      <div className="tal__sparte">
        <h3>
          Leitet seit {s.seit} eine Sparte bei <Link href={`/firma/${s.firma.id}`}>{s.firma.name}</Link>
        </h3>
        <dl>
          <div>
            <dt>Umsatz der Sparte im Monat</dt>
            <dd>{eur(s.umsatz)}</dd>
            <small>
              am Anfang {eur(s.start)}, heute {prozent(s.anteil, 0)} der ganzen Firma
            </small>
          </div>
          <div>
            <dt>Wachstum im Monat</dt>
            <dd>{prozent(s.tempo)}</dd>
            <small>steigt mit Freiheit und Zufriedenheit</small>
          </div>
          <div>
            <dt>Freiheit</dt>
            <dd>
              <Balken wert={s.freiheit} />
            </dd>
            <small>{s.freiheitText}</small>
          </div>
          <div>
            <dt>Zufriedenheit</dt>
            <dd>
              <Balken wert={s.bindung} warn={s.bindung < 45} />
            </dd>
            <small>{s.bindungText}</small>
          </div>
        </dl>
        <p className="muted">
          {t.vorname} will vor allem {s.will}.{s.rest ? ` ${s.firma.name} zahlt im ${s.rest.faellig} noch ${eur(s.rest.betrag)} für den Kauf.` : ""}
        </p>
      </div>
    </>
  );
}
