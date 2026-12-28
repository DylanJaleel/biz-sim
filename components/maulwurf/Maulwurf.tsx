"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { Zahler } from "@/components/gipfel/Zahler";
import { WandZeichen } from "@/components/marke/Zeichen";
import { SceneError, SceneFrame, SceneOptions } from "@/components/press/Scene";
import { Balken, Gesicht } from "@/components/runde/Gesicht";
import { KolonnenFilm } from "@/components/welt/KolonnenFilm";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import { formatCurrency } from "@/lib/format";
import type { KolonnenGroesse } from "@/lib/game/kolonne";
import type { Auftritt, MaulwurfView, Presse, Urteil } from "@/lib/game/maulwurf";
import { WELT } from "@/lib/welt";

// Die undichte Stelle: am Tisch die Spuren, dann stehst du der Person gegenüber, am Ende den Mikrofonen.

type Props = { view: MaulwurfView; revision: number };

export function Maulwurf(props: Props) {
  // Der Film gehört zur Ankunft, nicht zum Gespräch: Er läuft weiter, wenn die Seite schon beim Gespräch ist.
  const [film, setFilm] = useState<KolonnenGroesse | null>(null);
  const { view } = props;
  if (film) return <KolonnenFilm n={film} ort={view.wer ? `Bei ${view.wer.name}` : view.firma.name} zeichen={view.firma.zeichen} onEnde={() => setFilm(null)} />;
  if (view.phase === "spur") return <Spur {...props} onFilm={setFilm} />;
  if (view.phase === "gespraech" || view.phase === "urteil") return <Gegenueber {...props} />;
  return <Mikrofone {...props} />;
}

function Fehler({ text }: { text: string | null }) {
  return text ? (
    <p className="scene__error" role="alert">
      {text}
    </p>
  ) : null;
}

/** Am Tisch: vier Leute, drei Wege zu Beweisen, dann die Fahrt. */
function Spur({ view, revision, onFilm }: Props & { onFilm: (n: KolonnenGroesse) => void }) {
  const { play, pending, error } = usePlay(revision);
  const tisch = useRef<HTMLElement>(null);
  const [wer, setWer] = useState<string | null>(null);
  const [payer, setPayer] = useState("p");
  useLayoutEffect(() => {
    document.documentElement.dataset.szene = "";
    return () => {
      delete document.documentElement.dataset.szene;
    };
  }, []);
  useEffect(() => {
    if (tisch.current) tisch.current.scrollTop = 0;
  }, [wer]);
  const offen = view.leute.filter((p) => !p.raus);
  const p = offen.find((x) => x.id === wer);
  const keinTag = view.frei < 1;
  const hin = (auftritt: Auftritt) => p && play({ type: "maulwurf", move: "hin", wer: p.id, auftritt }, () => typeof auftritt === "number" && onFilm(auftritt));
  const konto = view.zahler.find((z) => z.id === payer)?.cash ?? 0;
  return (
    <div className="scene runde krise maulwurf">
      <div className="scene__bg">
        <Szene
          bild={view.firma.wert >= 100_000_000 ? WELT.konzern : WELT.sitzung}
          fahrt={false}
          wand={
            <div className="tafel krise__tafel">
              <div className="tafel__kopf">
                <WandZeichen />
                <b>{view.firma.name}</b>
                <span>{view.falle === "steht" ? "Die Falle steht" : "Presse in 48 Stunden"}</span>
              </div>
              <div className="tafel__zahl">
                <strong>{offen.length}</strong>
                <span>kommen infrage</span>
              </div>
              <ul className="krise__zeilen">
                <li>
                  <span>Protokoll</span>
                  <b>{view.protokoll.da ? "liegt vor" : "fehlt"}</b>
                </li>
                <li>
                  <span>Gründe</span>
                  <b>{view.gruende ? "bekannt" : "unbekannt"}</b>
                </li>
                <li>
                  <span>Verdächtigungen</span>
                  <b>{view.versuch} von 2</b>
                </li>
              </ul>
            </div>
          }
        />
      </div>
      <header className="scene__head">
        <Link href="/schreibtisch" className="btn btn--sm scene__back">
          <span aria-hidden="true">‹</span> Raus
        </Link>
      </header>
      <section className="runde__tisch" ref={tisch} aria-label={p ? `Zu ${p.name}` : "Wer war es?"}>
        {p ? (
          <>
            <div className="runde__rede">
              <h1>Wie kommst du zu {p.name}?</h1>
              <div className="maulwurf__person">
                <Gesicht figur={p.figur} gross={88} />
                <span>
                  <small>{p.rolle}</small>
                  <b>{p.wesen}</b>
                  <p>{p.hinweis}</p>
                </span>
              </div>
              <Spuren spuren={p.spuren} />
              {!p.spuren.some((x) => x.ja) && <p className="runde__klein">Gegen {p.name} hast du nichts in der Hand. Ohne Beweis gesteht niemand.</p>}
              <button type="button" className="runde__zurueck" onClick={() => setWer(null)}>
                Doch jemand anderes
              </button>
            </div>
            <div className="runde__wahl">
              <div className="runde__optionen">
                {view.kolonnen
                  .toReversed()
                  .map((k) => (
                    <button key={k.n} type="button" disabled={pending || keinTag || Boolean(k.sperre)} onClick={() => hin(k.n)}>
                      <b>
                        {k.name}, {formatCurrency(k.kosten)}
                      </b>
                      <small>{k.sperre ?? `${k.n === 5 ? "Sehr viel" : "Viel"} Druck von der ersten Sekunde an.${view.firma.familie ? ` Bei ${view.firma.name} erschrickt aber die ganze Belegschaft.` : " Fotografen stehen am Tor."} 1 Tag`}</small>
                    </button>
                  ))}
                <button type="button" disabled={pending || keinTag} onClick={() => hin("allein")}>
                  <b>Allein, im eigenen Wagen</b>
                  <small>Wenig Druck. {view.art === "maulwurf" ? "Dafür sagt dir die Person eher, wer dahintersteckt." : "Dafür redet ihr wie zwei Menschen."} 1 Tag</small>
                </button>
                {p.chef && (
                  <button type="button" disabled={pending} onClick={() => hin("chef")}>
                    <b>{p.chef.name} vorschicken</b>
                    <small>Spart dir den Tag. Der Vorgesetzte macht aber kaum Eindruck, du hörst am Telefon zu.</small>
                  </button>
                )}
              </div>
              {keinTag && <p className="runde__klein">Diesen Monat hast du keinen Tag mehr frei.{p.chef ? ` ${p.chef.name} kann trotzdem hinfahren.` : ""}</p>}
              <Fehler text={error} />
            </div>
          </>
        ) : (
          <>
            <div className="runde__rede maulwurf__reihe">
              <h1>{view.zeile}</h1>
              {view.falsch ? (
                <p className="runde__rueck is-schlecht">
                  <b>{view.falsch} war es nicht. </b>
                  Das Vertrauen ist angeknackst, und du hast noch einen Versuch.
                </p>
              ) : (
                <p className="runde__sagt">{view.lage}</p>
              )}
            </div>
            <div className="runde__wahl maulwurf__reihe">
              <h2>Beweise sammeln</h2>
              <div className="runde__optionen maulwurf__drei">
                {view.protokoll.da ? (
                  <p className="runde__rueck">
                    <b>Protokoll: </b>
                    {view.protokoll.text}
                  </p>
                ) : (
                  <button type="button" disabled={pending || konto < view.protokoll.preis} onClick={() => play({ type: "maulwurf", move: "protokoll", payer })}>
                    <b>IT-Protokoll auswerten, {formatCurrency(view.protokoll.preis)}</b>
                    <small>Zeigt, wer an den Unterlagen war. Meistens sind das zwei.</small>
                  </button>
                )}
                {view.gruende ? (
                  <p className="runde__rueck">
                    <b>Gespräche im Haus: </b>
                    Unten steht, wer einen Grund hätte. Nicht jeder Grund ist auch ein Beweis.
                  </p>
                ) : (
                  <button type="button" disabled={pending || keinTag} onClick={() => play({ type: "maulwurf", move: "gruende" })}>
                    <b>Mit den Kollegen reden, 1 Tag</b>
                    <small>Zeigt, wer einen Grund hätte.</small>
                  </button>
                )}
                {view.falle === "frei" && (
                  <button type="button" disabled={pending} onClick={() => play({ type: "maulwurf", move: "falle" })}>
                    <b>Eine Falle stellen, bis nächsten Monat</b>
                    <small>Jeder bekommt eine andere Zahl. Steht eine davon in der Zeitung, weißt du sicher, wer es war. Die Pressekonferenz verschiebt sich um einen Monat.</small>
                  </button>
                )}
                {view.falle === "steht" && (
                  <p className="runde__rueck">
                    <b>Die Falle steht: </b>
                    Jeder hat eine andere Zahl bekommen. Nächsten Monat weißt du, welche in der Zeitung steht.
                  </p>
                )}
              </div>
              {!view.protokoll.da && view.zahler.length > 1 && <Zahler zahler={view.zahler} payer={payer} setPayer={setPayer} betrag={view.protokoll.preis} id="leck-konto" />}
            </div>
            <div className={`runde__wahl maulwurf__reihe maulwurf__leute${view.protokoll.da && view.gruende ? " is-vorn" : ""}`}>
              <h2>Wen konfrontierst du?</h2>
              <div className="krise__fragen">
                {view.leute.map((x) => (
                  <button key={x.id} type="button" disabled={pending || x.raus} onClick={() => setWer(x.id)}>
                    <Gesicht figur={x.figur} gross={56} />
                    <span>
                      <small>{x.rolle}</small>
                      <b>{x.name}</b>
                      {x.raus ? <small>War es nicht</small> : <Spuren spuren={x.spuren} />}
                    </span>
                  </button>
                ))}
              </div>
              <Fehler text={error} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Spuren({ spuren }: { spuren: { ja: boolean; text: string }[] }) {
  return spuren.length === 0 ? null : (
    <ul className="maulwurf__spuren">
      {spuren.map((x) => (
        <li key={x.text} className={x.ja ? "is-ja" : undefined}>
          {x.text}
        </li>
      ))}
    </ul>
  );
}

/** Du stehst der Person gegenüber. Der direkte Vorgesetzte ist dabei. */
function Gegenueber({ view, revision }: Props) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [payer, setPayer] = useState("p");
  const [sicher, setSicher] = useState(false);
  const tafel = useRef<HTMLElement>(null);
  const g = view.gespraech;
  const p = view.wer!;
  const wer = view.leute.find((x) => x.id === p.id);
  const kostet = view.urteile.find((u) => u.zahlt === "konto" && u.betrag > 0);
  const konto = view.zahler.find((z) => z.id === payer)?.cash ?? 0;
  const zuege = g?.gespielt.length ?? 0;
  useEffect(() => {
    if (tafel.current) tafel.current.scrollTop = 0;
  }, [zuege, view.phase]);
  return (
    <Vollbild label={`Gespräch mit ${p.name}`} onEscape={() => router.push("/schreibtisch")}>
      <Szene bild={view.firma.familie ? WELT.halle : WELT["loft-leer"]} fahrt={false} />
      {p.chef && <Mensch id={p.chef.figur} laune={0} className="mensch maulwurf__chef" />}
      <Mensch id={p.figur} laune={g ? g.laune : view.antwort === "gestanden" ? 0 : -1} />
      <section className="gespraech maulwurf__gespraech" ref={tafel}>
        <header className="gespraech__kopf">
          <b>{p.name}</b>
          <span>{p.rolle}</span>
          {p.chef && <small>{view.auftritt === "chef" ? `${p.chef.name} führt das Gespräch, du bist am Telefon` : `${p.chef.name} steht daneben`}</small>}
        </header>
        {g ? (
          <>
            <h2 className="gespraech__sagt">{g.haltung}</h2>
            <div className="maulwurf__druck">
              <span>
                Druck <b>{g.druck}</b>
              </span>
              <Balken wert={g.druck} warn={g.laune < 0} />
              <small>
                {wer?.wesen}. {wer?.hinweis}
              </small>
            </div>
            {g.zuege.length > 0 && (
              <div className="gespraech__wege">
                {g.zuege.map((z) => (
                  <button key={z.id} type="button" className={z.beweis ? "is-wissen" : undefined} disabled={pending} onClick={() => play({ type: "maulwurf", move: "zug", zug: z.id })}>
                    {z.label}
                    <span className="gespraech__klein">{z.text}</span>
                    {z.beweis && <small>Beweis</small>}
                  </button>
                ))}
              </div>
            )}
            <p className="gespraech__klein">
              {g.rest === 0 ? "Alles ist gesagt. Jetzt die Frage." : `Noch ${g.rest === 1 ? "ein Zug" : `${g.rest} Züge`}. `}
              {!g.belegt && "Ohne Beweis auf dem Tisch gesteht niemand."}
            </p>
            <div className="maulwurf__ende">
              <button type="button" className="btn btn--primary" disabled={pending || zuege === 0} onClick={() => play({ type: "maulwurf", move: "fragen" })}>
                „Warst du es?“
              </button>
              <button type="button" className="btn" disabled={pending} onClick={() => play({ type: "maulwurf", move: "sorry" })}>
                Entschuldigen und gehen
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="gespraech__sagt">{view.antwort === "gestanden" ? `„${view.sagt}“` : view.sagt}</h2>
            {view.kern && (
              <p className="gespraech__notiz">
                <b>Was dahintersteckt</b>
                {view.kern}
              </p>
            )}
            {kostet && view.zahler.length > 1 && <Zahler zahler={view.zahler} payer={payer} setPayer={setPayer} betrag={kostet.betrag} id="leck-abfindung" />}
            <div className="gespraech__wege">
              {view.urteile.map((u) => {
                const fehlt = u.zahlt === "konto" && u.betrag > konto;
                return u.grau && !sicher ? (
                  <button key={u.id} type="button" className="is-heikel" disabled={pending} onClick={() => setSicher(true)}>
                    {u.label}
                    <span className="gespraech__klein">Das ist verboten. Tippe, um zu sehen, was passieren kann.</span>
                  </button>
                ) : (
                  <button key={u.id} type="button" className={u.grau ? "is-heikel" : undefined} disabled={pending || Boolean(u.sperre) || fehlt} onClick={() => play({ type: "maulwurf", move: "urteil", urteil: u.id as Urteil, payer })}>
                    {u.label}
                    {u.betrag > 0 && `, ${formatCurrency(u.betrag)}`}
                    <span className="gespraech__klein">{u.sperre ?? (fehlt ? `Auf diesem Konto fehlen ${formatCurrency(u.betrag - konto)}. Wähle oben ein anderes.` : u.zahlt === "firma" ? `${u.text} Bezahlt von ${view.firma.name}.` : u.text)}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        <Fehler text={error} />
      </section>
    </Vollbild>
  );
}

/** Die Pressekonferenz: allein, oder mit der Person neben dir. */
function Mikrofone({ view, revision }: Props) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const fertig = view.phase === "fertig";
  return (
    <SceneFrame
      img="presse-pulk"
      zurueck="/schreibtisch"
      eyebrow={`Pressekonferenz, ${view.firma.name}`}
      title={view.zeile}
      panelKey={view.phase}
      subtitle={
        fertig ? undefined : (
          <>
            <small>Aus der ersten Reihe</small>
            <p>{view.urteil ? "„Wer war es, und warum wussten Sie nichts davon?“" : "„Wissen Sie inzwischen, wer es war? Oder tappen Sie im Dunkeln?“"}</p>
          </>
        )
      }
      panel={
        fertig ? (
          <>
            <h2>{view.presseWahl === "person" ? `Die Fragen gingen an ${view.wer?.name}, nicht an dich` : "Die Kameras gehen aus"}</h2>
            <ul className="maulwurf__bilanz">
              {view.bilanz.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="runde__klein">Was du heute entschieden hast, meldet sich in ein paar Monaten wieder.</p>
            <div className="scene__foot">
              <button type="button" className="btn btn--primary" disabled={pending} onClick={() => play({ type: "maulwurf", move: "schliessen" }, () => router.push("/schreibtisch"))}>
                Zurück an den Schreibtisch
              </button>
            </div>
            <SceneError error={error} />
          </>
        ) : (
          <>
            <h2>Was sagst du?</h2>
            <SceneOptions options={view.presse.map((w) => ({ id: w.id, label: w.label, hint: w.text }))} pending={pending} onPick={(id) => play({ type: "maulwurf", move: "presse", presse: id as Presse })} />
            <SceneError error={error} />
          </>
        )
      }
    />
  );
}
