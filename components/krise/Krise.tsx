"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { usePlay } from "@/components/game/usePlay";
import { Gesicht } from "@/components/runde/Gesicht";
import { Szene } from "@/components/welt/Szene";
import { formatCurrency } from "@/lib/format";
import type { Figur } from "@/lib/game/fall-regeln";
import type { KriseView, TiefView } from "@/lib/game/krise";
import { WELT } from "@/lib/welt";

// Der Krisenraum: An der Wand stehen die Lage und was auf dem Spiel steht, unten fragst du eine Person und entscheidest.

const prozent = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

function Raum({ gross, wand, schluessel, children }: { gross: boolean; wand: ReactNode; schluessel: string; children: ReactNode }) {
  const tisch = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    document.documentElement.dataset.szene = "";
    return () => {
      delete document.documentElement.dataset.szene;
    };
  }, []);
  useEffect(() => {
    if (tisch.current) tisch.current.scrollTop = 0;
  }, [schluessel]);
  return (
    <div className="scene runde krise">
      <div className="scene__bg">
        <Szene bild={gross ? WELT.konzern : WELT.sitzung} fahrt={false} wand={wand} />
      </div>
      <header className="scene__head">
        <Link href="/schreibtisch" className="btn btn--sm scene__back">
          <span aria-hidden="true">‹</span> Raus
        </Link>
      </header>
      <section className="runde__tisch" ref={tisch} aria-label="Krisenraum">
        {children}
      </section>
    </div>
  );
}

function Wand({ kopf, neben, zahl, dazu, zeilen }: { kopf: string; neben: string; zahl: string; dazu: string; zeilen: [string, string][] }) {
  return (
    <div className="tafel krise__tafel">
      <div className="tafel__kopf">
        <BrandMark size={26} />
        <b>{kopf}</b>
        <span>{neben}</span>
      </div>
      <div className="tafel__zahl">
        <strong>{zahl}</strong>
        <span>{dazu}</span>
      </div>
      <ul className="krise__zeilen">
        {zeilen.map(([a, b]) => (
          <li key={a}>
            <span>{a}</span>
            <b>{b}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Krisensitzung({ view, revision }: { view: KriseView; revision: number }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const letzte = view.bisher.at(-1);
  const e = view.ergebnis;
  const fehler = error && (
    <p className="scene__error" role="alert">
      {error}
    </p>
  );
  const ausgegeben = view.bisher.reduce((n, b) => n + b.kosten, 0);
  const wand = e ? (
    <Wand
      kopf={view.firma.name}
      neben="Bilanz des Tages"
      zahl={e.umsatz === 0 ? "0 %" : `−${prozent(-e.umsatz)}`}
      dazu="Umsatz im Monat"
      zeilen={[
        ["Kosten", formatCurrency(e.kosten)],
        ["Kasse jetzt", formatCurrency(view.firma.kasse)],
        ["Dein Ruf", e.ruf === 0 ? "unverändert" : e.ruf > 0 ? `+${e.ruf}` : `−${-e.ruf}`],
      ]}
    />
  ) : (
    <Wand
      kopf={view.firma.name}
      neben={view.da ? `${view.runde + 1} von 3 · ${view.uhr}` : view.uhr}
      zahl={`−${prozent(view.schaden)}`}
      dazu="Umsatz, wenn alles schiefgeht"
      zeilen={[
        ["Umsatz im Monat", formatCurrency(view.firma.umsatz)],
        ["Kasse", formatCurrency(view.firma.kasse)],
        ["Bisher ausgegeben", formatCurrency(ausgegeben)],
      ]}
    />
  );
  return (
    <Raum gross={view.firma.wert >= 100_000_000} wand={wand} schluessel={`${view.runde}-${view.da}`}>
      {e ? (
        <>
          <div className="runde__rede">
            <h1>{e.titel}</h1>
            <ol className="krise__verlauf">
              {view.bisher.map((b) => (
                <li key={b.uhr} className={b.gut ? "is-gut" : "is-schlecht"}>
                  <small>{b.uhr}</small>
                  <b>{b.label}</b>
                  <p>{b.folge}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="runde__wahl">
            <p className="runde__sagt">{e.text}</p>
            <dl className="runde__folgen">
              <div>
                <dt>Umsatz</dt>
                <dd>{e.umsatz === 0 ? "kein Verlust" : `${prozent(-e.umsatz)} weniger im Monat`}</dd>
              </div>
              <div>
                <dt>Kosten</dt>
                <dd>{formatCurrency(e.kosten)} aus der Kasse der Firma</dd>
              </div>
              <div>
                <dt>Später</dt>
                <dd>In drei Monaten zeigt sich, was hängen bleibt.</dd>
              </div>
            </dl>
            <button type="button" className="btn btn--primary" disabled={pending} onClick={() => play({ type: "krise", move: "schliessen" }, () => router.push("/schreibtisch"))}>
              Sitzung beenden
            </button>
            {fehler}
          </div>
        </>
      ) : !view.da ? (
        <>
          <div className="runde__rede">
            <h1>{view.titel}</h1>
            <p className="runde__sagt">{view.lage}</p>
          </div>
          <div className="runde__wahl">
            <p>Drei Entscheidungen, eine nach der anderen. Vor jeder kannst du genau eine Person fragen, dann läuft die Zeit weiter.</p>
            <button type="button" className="btn btn--primary" disabled={pending || view.frei < view.tage} onClick={() => play({ type: "krise", move: "beginnen" })}>
              <span>Sitzung beginnen</span>
              <span className="btn__days">1 Tag</span>
            </button>
            <p className="runde__klein">{view.frei < view.tage ? "Diesen Monat hast du keinen Tag mehr frei. Die Firma entscheidet dann allein." : "Kommst du bis Monatsende nicht, entscheidet die Firma allein."}</p>
            {fehler}
          </div>
        </>
      ) : (
        <>
          <div className="runde__rede">
            {letzte && (
              <p className={`runde__rueck ${letzte.gut ? "is-gut" : "is-schlecht"}`}>
                <b>{letzte.label}: </b>
                {letzte.folge}
              </p>
            )}
            <p className="runde__sagt">{view.lage}</p>
            <div className="krise__fragen">
              {view.fragen.map((f, i) =>
                f.antwort ? (
                  <div key={i} className="krise__antwort" role="status">
                    <Gesicht figur={f.figur as Figur} />
                    <span>
                      <small>
                        {f.an}
                        {f.an === f.rolle ? "" : `, ${f.rolle}`}
                      </small>
                      <p>„{f.antwort}“</p>
                    </span>
                  </div>
                ) : view.gefragt ? null : (
                  <button key={i} type="button" disabled={pending} onClick={() => play({ type: "krise", move: "fragen", frage: i as 0 | 1 })}>
                    <Gesicht figur={f.figur as Figur} />
                    <span>
                      <small>
                        {f.an}
                        {f.an === f.rolle ? "" : `, ${f.rolle}`}
                      </small>
                      <b>{f.frage}</b>
                    </span>
                  </button>
                ),
              )}
            </div>
          </div>
          <div className="runde__wahl">
            <h2>Was tust du?</h2>
            <div className="runde__optionen">
              {view.wege.map((w) => (
                <button key={w.i} type="button" disabled={pending} onClick={() => play({ type: "krise", move: "entscheiden", weg: w.i })}>
                  <b>{w.label}</b>
                  <small>
                    {w.text} {w.kosten > 0 ? `Kostet ${formatCurrency(w.kosten)}.` : "Kostet nichts."}
                  </small>
                </button>
              ))}
            </div>
            {fehler}
          </div>
        </>
      )}
    </Raum>
  );
}

export function Krisenplan({ view, frei, revision }: { view: TiefView; frei: number; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  return (
    <Raum
      gross
      schluessel={view.plan ?? "offen"}
      wand={
        <Wand
          kopf="Die große Krise"
          neben={view.rest === 1 ? "noch 1 Monat" : `noch ${view.rest} Monate`}
          zahl="−40 %"
          dazu="kosten Familienfirmen gerade"
          zeilen={[
            ["Umsatz deiner Firmen", "−5 %"],
            ["Börse", "fällt"],
            ["Bankkredite", "knapp und teuer"],
          ]}
        />
      }
    >
      <div className="runde__rede">
        <h1>{view.plan ? `Der Plan steht: ${view.plan}` : "Wie kommen deine Firmen durch?"}</h1>
        <p className="runde__sagt">
          {view.plan ? "Deine Firmen wissen Bescheid. Jetzt ist die Zeit, in der andere verkaufen müssen." : `Der Plan gilt für ${view.firmen === 1 ? "die eine Firma" : `alle ${view.firmen} Firmen`}, bei denen du das Sagen hast. Ändern kannst du ihn danach nicht mehr.`}
        </p>
        {view.guenstig.length > 0 && (
          <>
            <h2>Müssen gerade verkaufen</h2>
            <div className="runde__optionen">
              {view.guenstig.map((f) => (
                <Link key={f.id} href={`/uebernahme/${f.id}`}>
                  <b>
                    {f.name} · {formatCurrency(f.preis)}
                  </b>
                  <small>{f.was}</small>
                </Link>
              ))}
            </div>
          </>
        )}
        <p className="runde__klein">Runden mit Investoren und Verkäufe verschiebst du jetzt besser.</p>
      </div>
      <div className="runde__wahl">
        {view.plan || view.firmen === 0 ? (
          <Link className="btn btn--primary" href="/nachfolge">
            Günstige Firmen ansehen
          </Link>
        ) : (
          <>
            <h2>Ein Tag, ein Plan</h2>
            <div className="runde__optionen">
              {view.optionen.map((o) => (
                <button key={o.id} type="button" disabled={pending || frei < 1} onClick={() => play({ type: "krise", move: "plan", plan: o.id })}>
                  <b>{o.label}</b>
                  <small>{o.text}</small>
                </button>
              ))}
            </div>
            {frei < 1 && <p className="runde__klein">Diesen Monat hast du keinen Tag mehr frei. Der Plan geht auch noch im nächsten.</p>}
          </>
        )}
        {error && (
          <p className="scene__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Raum>
  );
}
