import Link from "next/link";
import type { KreiseView, KreisKarte } from "@/lib/kreise-view";
import { WomitWahl } from "@/components/game/WomitWahl";
import { WELT } from "@/lib/welt";
import { ActionButton } from "@/components/game/ActionButton";
import { Gesicht } from "@/components/runde/Gesicht";
import { KREIS_BILD } from "./kreis-bild";
import { Verbinden } from "./Verbinden";

/** Vier Kreise an echten Orten, die Leute darin und wen du zusammenbringen kannst. */
export function Kreise({ view, revision }: { view: KreiseView; revision: number }) {
  const { krise } = view;
  return (
    <section className="kreise" aria-labelledby="kreise-title">
      <header className="kreise__kopf">
        <h2 id="kreise-title" className="net-col__t">
          Kreise
        </h2>
        <p className="muted small">Vier Runden, in denen man sich kennt. Du fährst einen Abend hin, hörst zu und erfährst, wer was sucht.</p>
      </header>

      {krise && (
        <article className="kreis-ruf">
          <Gesicht figur={krise.figur} gross={64} />
          <div>
            <h3>{krise.name} braucht dich</h3>
            <p>
              {krise.text}. Wer jetzt hilft, wird nicht vergessen, wer schweigt auch nicht. Antwort bis Ende {krise.bis}.
            </p>
            <div className="kreis-ruf__wahl">
              <ActionButton action={{ type: "kreis", move: "helfen", person: krise.id, wie: "geld" }} revision={revision} size="sm" variant="primary" disabled={!!krise.geld.fehlt}>
                {krise.geld.betrag} leihen
              </ActionButton>
              <ActionButton action={{ type: "kreis", move: "helfen", person: krise.id, wie: "tag" }} revision={revision} size="sm" days={1}>
                Öffentlich einstehen
              </ActionButton>
              <ActionButton action={{ type: "kreis", move: "helfen", person: krise.id, wie: "nein" }} revision={revision} size="sm" variant="ghost">
                Absagen
              </ActionButton>
            </div>
            <p className="muted small">{krise.geld.fehlt ? `${krise.geld.fehlt}.` : "Geld hilft am meisten. Klappt die Rückkehr nicht, bekommst du nur die Hälfte wieder."}</p>
          </div>
        </article>
      )}

      <div className="kreise__karten">
        {view.karten.map((k) => (
          <Karte key={k.id} k={k} revision={revision} />
        ))}
      </div>

      <Verbinden view={view} revision={revision} />
    </section>
  );
}

function Karte({ k, revision }: { k: KreisKarte; revision: number }) {
  return (
    <article className={`kreis${k.offen ? "" : " is-zu"}`} aria-label={`${k.name}, ${k.ort}`}>
      <div className="kreis__bild" style={{ backgroundImage: `url(${WELT[KREIS_BILD[k.id]].img})` }}>
        <h3>{k.name}</h3>
        <span>
          {k.ort}
          {k.eigen && " · bei dir"}
        </span>
      </div>
      <div className="kreis__text">
        <p>{k.text}</p>
        <p className="kreis__bringt">
          <b>Bringt</b> {k.bringt}
        </p>
        {k.leute.length > 0 && (
          <ul className="kreis__leute">
            {k.leute.map((p) => (
              <li key={p.id}>
                <Gesicht figur={p.figur} gross={40} />
                <span>
                  <b>{p.name}</b>
                  <small className={p.ton === "warn" ? "is-warn" : undefined}>{p.zeile}</small>
                </span>
                <i role="img" aria-label={`Nähe ${p.naehe} von 100`} className={p.ton === "gut" ? "is-gut" : undefined}>
                  <u style={{ width: `${p.naehe}%` }} />
                </i>
              </li>
            ))}
          </ul>
        )}
        {k.offen && k.unbekannt > 0 && <p className="muted small">{k.unbekannt === 1 ? "Eine Person kennst du dort noch nicht." : `${k.unbekannt} Leute kennst du dort noch nicht.`}</p>}
        {k.hin ? (
          <div className="kreis__hin">
            <ActionButton action={{ type: "kreis", move: "hin", kreis: k.id }} revision={revision} days={k.hin.tage} variant="primary" size="sm" disabled={!!k.hin.sperre}>
              {k.eigen ? "Einladen" : "Hinfahren"}
            </ActionButton>
            <span className="muted small">{k.hin.sperre ? `${k.hin.sperre}.` : `${k.hin.geld} mit ${k.hin.wie}`}</span>
            {k.hin.womit && <WomitWahl v={k.hin.womit} revision={revision} />}
          </div>
        ) : (
          <div className="kreis__tueren">
            <b>So kommst du hinein, eins genügt:</b>
            <ul>
              {k.tueren.map((t) => (
                <li key={t.text}>{t.href ? <Link href={t.href}>{t.text}</Link> : t.text}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
