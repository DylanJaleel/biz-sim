"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import { monthLabel } from "@/lib/game/config";
import type { PeView } from "@/lib/game/pe";

const gross = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd. €` : v >= 1e6 ? `${(v / 1e6).toLocaleString("de-DE", { maximumFractionDigits: v >= 1e8 ? 0 : 1 })} Mio. €` : eur(v));
const pz = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export function PrivateEquity({ v, revision, tage, monat }: { v: PeView; revision: number; tage: number; monat: number }) {
  // Zuerst der Fonds, bei dem gerade etwas zu holen ist.
  const [wahl, setWahl] = useState(() => (v.haeuser.find((h) => h.firmen.some((f) => f.druck && !f.sperre)) ?? v.haeuser.find((h) => h.firmen.some((f) => !f.sperre)) ?? v.haeuser[0]!).id);
  const h = v.haeuser.find((x) => x.id === wahl) ?? v.haeuser[0]!;
  return (
    <>
      {v.sperre && <p className="notice">{v.sperre}</p>}
      {v.fragen.map((f) => (
        <section key={f.id} className="panel gip__vorfall" aria-labelledby={`pe-${f.id}`}>
          <header className={f.figur ? undefined : "pe__ohne"}>
            {f.figur && <Gesicht figur={f.figur} gross={72} />}
            <div>
              <p className="eyebrow">
                {f.von}, Antwort bis {monthLabel(f.bis)}
              </p>
              <h2 id={`pe-${f.id}`} className="panel__title">
                {f.titel}
              </h2>
              <p>{f.text}</p>
              <p className="muted">
                Es geht um <Link href={`/firma/${f.firma.id}`}>{f.firma.name}</Link>.
              </p>
            </div>
          </header>
          <ul className="gip__wahl">
            {f.wahl.map((w, i) => (
              <li key={w.label}>
                <div>
                  <b>{w.label}</b>
                  <p>{w.text}</p>
                  {w.folgen.map((t) => (
                    <small key={t}>{t}</small>
                  ))}
                  {w.sperre && <small className="is-schlecht">{w.sperre}</small>}
                </div>
                <ActionButton action={{ type: "pe", move: "antwort", frage: f.id, wahl: i as 0 | 1 | 2 }} revision={revision} disabled={Boolean(w.sperre)}>
                  So machen
                </ActionButton>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="tal__raum">
        <ol className="tal__liste" aria-label="Fonds">
          {v.haeuser.map((x) => {
            const bald = x.firmen.filter((f) => f.druck).length;
            return (
              <li key={x.id}>
                <button type="button" aria-pressed={x.id === h.id} onClick={() => setWahl(x.id)}>
                  <Gesicht figur={x.figur} gross={48} />
                  <span>
                    <b>{x.name}</b>
                    <small className={bald > 0 ? "is-warn" : undefined}>{bald > 0 ? `${bald === 1 ? "Eine Firma muss" : `${bald} Firmen müssen`} bald weg` : `${x.stadt}, ${x.naehe}`}</small>
                  </span>
                  <span className="tal__zahl">
                    <b>{gross(x.volumen)}</b>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="pe__rechts">
          <section className="panel tal__person" aria-label={h.name} key={h.id}>
            <header>
              <Gesicht figur={h.figur} gross={96} />
              <div>
                <h2>{h.kopf}</h2>
                <p>
                  {h.name}, {h.stadt}
                </p>
                <p className="muted">{h.art}</p>
              </div>
            </header>
            <div className="gip__treffen">
              <ActionButton action={{ type: "pe", move: "treffen", haus: h.id }} revision={revision} days={1} disabled={tage < 1 || h.nah >= 50 || Boolean(v.sperre)}>
                {h.vorname} zum Essen treffen
              </ActionButton>
              <p className="muted">
                {h.vorname} {h.naehe === "neutral" ? "kennt dich kaum" : h.naehe}. Wer dir vertraut, ruft dich zuerst an und verkauft etwas günstiger.
              </p>
            </div>
            {h.dabei.length > 0 && (
              <p>
                Miteigentümer bei{" "}
                {h.dabei.map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && ", "}
                    <Link href={`/firma/${d.id}`}>{d.name}</Link> ({pz(d.pct)}, bis {monthLabel(d.bis)})
                  </span>
                ))}
              </p>
            )}
            <h3>Diese Firmen gehören dem Fonds</h3>
            <ul className="pe__firmen">
              {h.firmen.map((f) => (
                <li key={f.id}>
                  <div className="pe__firma">
                    <b>{f.name}</b>
                    <small>
                      {f.sector}, wächst {pz(f.wachstum * 100)} im Jahr{f.ehemals && ", früher deine Firma"}
                    </small>
                    <span className="pe__zeit" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, Math.max(4, ((monat - f.seit) / Math.max(1, f.muss - f.seit)) * 100))}%` }} className={f.druck ? "is-druck" : undefined} />
                    </span>
                    <small className={f.druck ? "is-warn" : undefined}>{monat >= f.muss ? "Muss jetzt verkauft werden" : `Muss bis ${monthLabel(f.muss)} verkauft werden`}</small>
                  </div>
                  <div className="pe__preis">
                    <b>{gross(f.preis)}</b>
                    <small>wert etwa {gross(f.ev)}</small>
                  </div>
                  <div className="pe__tun">
                    {f.deal ? (
                      <Link className="btn btn--primary" href={`/uebernahme/${f.deal}`}>
                        Angebot ansehen
                      </Link>
                    ) : f.sperre ? (
                      <small>{f.sperre}</small>
                    ) : (
                      <ActionButton action={{ type: "pe", move: "anfragen", haus: h.id, firma: f.id }} revision={revision} days={1} disabled={tage < 1 || Boolean(v.sperre)}>
                        Anfragen
                      </ActionButton>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {v.log.length > 0 && (
            <section className="panel" aria-labelledby="pe-log">
              <h2 id="pe-log" className="panel__title">
                Was zuletzt passiert ist
              </h2>
              <ul className="gip__log">
                {v.log.map((l, i) => (
                  <li key={i}>
                    <small>{monthLabel(l.month)}</small>
                    {l.text}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <Boerse v={v} revision={revision} tage={tage} />

      <section className="panel pe__teil" aria-labelledby="pe-sparten">
        <h2 id="pe-sparten" className="panel__title">
          Sparten aus Konzernen
        </h2>
        <p className="muted">Ungefähr einmal im Jahr trennt sich ein Konzern von einer Sparte, rund ein Fünftel unter Wert. Dafür musst du sie in drei Schritten selbstständig machen.</p>
        {v.sparten.length === 0 ? (
          <p>Gerade steht keine zum Verkauf. Du bekommst Post, sobald es so weit ist.</p>
        ) : (
          <ul className="pe__firmen">
            {v.sparten.map((s) => (
              <li key={s.firma}>
                <div className="pe__firma">
                  <b>{s.name}</b>
                  <small>{s.tisch ? `${s.konzern} verkauft, das Angebot gilt bis ${monthLabel(s.bis!)}` : `Löst sich von ${s.konzern}, ${s.schritt} von ${s.von} Schritten geschafft`}</small>
                  {!s.tisch && (
                    <span className="pe__zeit" aria-hidden="true">
                      <i style={{ width: `${Math.max(4, (s.schritt / s.von) * 100)}%` }} />
                    </span>
                  )}
                </div>
                <div className="pe__preis">{s.preis && <b>{gross(s.preis)}</b>}</div>
                <div className="pe__tun">
                  <Link className={`btn${s.tisch ? " btn--primary" : ""}`} href={s.tisch ? `/uebernahme/${s.firma}` : `/firma/${s.firma}`}>
                    {s.tisch ? "Angebot ansehen" : "Zur Firma"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Boerse({ v, revision, tage }: { v: PeView; revision: number; tage: number }) {
  const b = v.boerse;
  const [id, setId] = useState(b.firmen[0]?.id);
  const f = b.firmen.find((x) => x.id === id) ?? b.firmen[0];
  const [wer, setWer] = useState<string | null>(null);
  const [plus, setPlus] = useState<0 | 1 | 2>(1);
  const partner = f && (wer !== null && (wer === "allein" ? f.allein : f.partner.some((p) => p.id === wer)) ? wer : f.allein ? "allein" : f.partner[0]?.id);
  const plan = f && partner ? f.plaene[partner]?.[plus] : undefined;
  const fehlt = f && plan ? plan.eigen - f.da : 0;
  return (
    <section className="panel pe__teil" aria-labelledby="pe-boerse">
      <h2 id="pe-boerse" className="panel__title">
        Eine Firma von der Börse nehmen
      </h2>
      <p className="muted">Du kaufst allen Aktionären ihre Aktien ab. Danach steht die Firma ganz normal in deinem Portfolio, und du kannst sie später wieder an die Börse bringen.</p>
      {b.laeuft ? (
        <p>
          Dein Angebot für <b>{b.laeuft.name}</b> läuft. {eur(b.laeuft.eigen)} liegen bei der Bank bereit, die Aktionäre entscheiden bis zum Monatsende. Die Chance liegt bei {Math.round(b.laeuft.chance * 100)} %.
        </p>
      ) : !f || !plan ? (
        <p>
          Dafür brauchst du zuerst {b.ab} % einer Aktiengesellschaft. Am günstigsten sind gerade {b.kleinste.map((k) => `${k.name} (${gross(k.zehn)})`).join(", ")}. <Link href="/boerse">Zur Börse</Link>
        </p>
      ) : (
        <>
          {b.firmen.length > 1 && (
            <div className="tal__knoepfe" role="radiogroup" aria-label="Firma">
              {b.firmen.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={x.id === f.id} className="btn pe__chip" onClick={() => setId(x.id)}>
                  {x.name}, {pz(x.pct)}
                </button>
              ))}
            </div>
          )}
          <p>
            <b>{f.name}</b> ist {gross(f.wert)} wert, dir gehören {pz(f.pct)}. {f.sperre && f.sperre}
          </p>
          <div className="pe__plan">
            <div>
              <h3>Wer kauft mit?</h3>
              <div className="pe__wahl" role="radiogroup" aria-label="Wer kauft mit?">
                <button type="button" role="radio" aria-checked={partner === "allein"} disabled={!f.allein} onClick={() => setWer("allein")}>
                  <b>Allein</b>
                  <span>{f.allein ? "Alles gehört danach dir." : "Geht erst ab 50 % der Aktien."}</span>
                </button>
                {f.partner.map((p) => (
                  <button key={p.id} type="button" role="radio" aria-checked={partner === p.id} onClick={() => setWer(p.id)}>
                    <b>{p.name}</b>
                    <span>{p.art}</span>
                  </button>
                ))}
              </div>
              <h3>Was bietest du über dem Kurs?</h3>
              <div className="tal__knoepfe" role="radiogroup" aria-label="Aufschlag">
                {[25, 40, 60].map((x, i) => (
                  <button key={x} type="button" role="radio" aria-checked={plus === i} className="btn pe__chip" onClick={() => setPlus(i as 0 | 1 | 2)}>
                    {x} %
                  </button>
                ))}
              </div>
            </div>
            <dl className="pe__rechnung">
              <div>
                <dt>Aktien der anderen</dt>
                <dd>{gross(plan.rest)}</dd>
              </div>
              <div>
                <dt>Kredit, den die Firma trägt</dt>
                <dd>−{gross(plan.kredit)}</dd>
              </div>
              {plan.partner > 0 && (
                <div>
                  <dt>Der Fonds zahlt</dt>
                  <dd>−{gross(plan.partner)}</dd>
                </div>
              )}
              <div className="is-summe">
                <dt>Du zahlst aus {f.konto}</dt>
                <dd>{gross(plan.eigen)}</dd>
              </div>
              <div>
                <dt>Danach gehören dir</dt>
                <dd>{pz(plan.anteil)}</dd>
              </div>
              <div>
                <dt>Chance, dass die Aktionäre zustimmen</dt>
                <dd>{Math.round(plan.chance * 100)} %</dd>
              </div>
            </dl>
          </div>
          <p className="muted">{plan.gruende.join(". ")}. Scheitert es, bekommst du dein Geld zurück und kannst es in einem Jahr wieder versuchen.</p>
          <div className="gip__treffen">
            <ActionButton
              action={{ type: "pe", move: "boerse", listedId: f.id, aufschlag: plus, ...(partner !== "allein" ? { haus: partner } : {}) }}
              revision={revision}
              days={3}
              variant="primary"
              disabled={tage < 3 || fehlt > 0 || (Boolean(f.sperre) && !(f.allein && partner === "allein"))}
            >
              Angebot machen
            </ActionButton>
            {fehlt > 0 && (
              <p className="is-schlecht">
                Dort fehlen {gross(fehlt)}. <Link href="/holding">Geld in die Holding legen</Link>
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
