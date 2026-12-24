import Link from "next/link";
import { notFound } from "next/navigation";
import { aktieView } from "@/lib/boerse-view";
import { currentGame } from "@/lib/current-game";
import { listedOf } from "@/lib/game/market";
import { holdingsOf } from "@/lib/game/tax";
import { eur } from "@/components/game/format";
import { Gebot, Gefecht } from "./Bieten";
import { Einfluss } from "./Einfluss";
import { Handel, Merken } from "./Handel";
import { Kurschart } from "./Kurschart";
import { Quartale } from "./Quartale";

// Eine Aktie auf einer Seite: Kurs mit Ereignissen, Geschäftszahlen, Kaufen, Einfluss.

const pz = (v: number | null, d = 1) => (v === null ? "–" : `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: d, signDisplay: "exceptZero" })} %`);
const ton = (v: number | null) => (v === null ? "" : v >= 0 ? "pos" : "neg");

export async function Aktie({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const v = aktieView(state, id);
  if (!v) notFound();
  const c = v.card;
  const payers = [{ id: "p", name: "Privat", cash: Math.round(state.cash) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))];
  const kennzahlen: { name: string; wert: string; zusatz: string }[] = [
    v.kgv !== null
      ? { name: "Kurs zu Gewinn", wert: `${Math.round(v.kgv)}-fach`, zusatz: v.kgvUeblich !== null ? `üblich ${Math.round(v.kgvUeblich)}-fach` : "" }
      : { name: "Kurs zu Umsatz", wert: `${v.kuv.toLocaleString("de-DE", { maximumFractionDigits: 1 })}-fach`, zusatz: "noch kaum Gewinn" },
    { name: "Umsatz im Jahr", wert: eur(v.umsatz), zusatz: `wächst sonst ${pz(v.wachstum, 0)}` },
    { name: "Marge", wert: pz(v.marge).replace("+", ""), zusatz: "Gewinn je Euro Umsatz" },
    { name: "Dividende", wert: c.yield > 0 ? pz(c.yield).replace("+", "") : "keine", zusatz: c.yield > 0 ? "vom Kurs, einmal im Jahr" : "Gewinn bleibt in der Firma" },
  ];
  return (
    <div className="page">
      <header className="page__head aktie__kopf">
        <div>
          <p className="eyebrow">
            <Link href="/boerse">Börse</Link> · {c.sector}
          </p>
          <h1 className="page__title">{c.name}</h1>
          <p className="page__lead">
            {c.note} An der Spitze: {v.ceo}. Börsenwert {eur(c.cap)}.
          </p>
        </div>
        <div className="aktie__kurs">
          <b>{c.price.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</b>
          <span>
            {pz(v.monat)} im Monat{v.jahr !== null ? `, ${pz(v.jahr, 0)} in 12 Monaten` : ""}
          </span>
          <Merken id={c.id} gemerkt={c.watched} revision={revision} />
        </div>
      </header>

      {v.gefecht && <Gefecht v={v} revision={revision} konto={payers.find((p) => p.id === c.owner)?.cash ?? 0} />}
      {v.gebot && <Gebot v={v} revision={revision} />}

      <div className="aktie__raster">
        <div className="aktie__links">
          <section className="card" aria-labelledby="kurs-t">
            <div className="ch">
              <div>
                <h2 id="kurs-t">Kurs</h2>
                <small>Jeder Punkt ist eine Meldung. Tipp ihn an.</small>
              </div>
            </div>
            <Kurschart punkte={v.verlauf} einstand={v.einstand} name={c.name} />
          </section>
          <section className="card" aria-labelledby="zahlen-t">
            <div className="ch">
              <div>
                <h2 id="zahlen-t">Geschäftszahlen</h2>
                <small>{v.naechste === 0 ? "Neue Zahlen kommen mit diesem Monatsabschluss" : `Neue Zahlen in ${v.naechste} Monat${v.naechste === 1 ? "" : "en"}`}</small>
              </div>
            </div>
            <div className="aktie__kenn">
              {kennzahlen.map((k) => (
                <div key={k.name}>
                  <small>{k.name}</small>
                  <b>{k.wert}</b>
                  <small className="muted">{k.zusatz}</small>
                </div>
              ))}
            </div>
            <Quartale q={v.quartale} />
          </section>
          {c.shares === 0 && <Einfluss c={c} revision={revision} />}
        </div>
        <div className="aktie__rechts">
          {c.shares > 0 && (
            <section className="card" aria-labelledby="dein-t">
              <div className="ch">
                <div>
                  <h2 id="dein-t">Dein Paket</h2>
                  <small>{c.ownerName}</small>
                </div>
              </div>
              <div className="trio">
                <div>
                  <small>Wert</small>
                  <b>{eur(c.value)}</b>
                </div>
                <div>
                  <small>Anteil</small>
                  <b>{c.pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %</b>
                </div>
                <div>
                  <small>Gewinn</small>
                  <b className={ton(c.value - c.cost)}>{eur(c.value - c.cost)}</b>
                </div>
              </div>
              {v.these && (
                <p className="aktie__these">
                  <b>Deine These: {v.these.these}.</b> {v.these.stand} Urteil in {v.these.noch} Monat{v.these.noch === 1 ? "" : "en"}.
                </p>
              )}
            </section>
          )}
          <Handel key={`${c.id}-${c.shares}`} v={v} payers={payers} revision={revision} gesperrtDurch={state.market.tender?.listedId === c.id ? "Solange dein Übernahmeangebot läuft, handelst du nicht am Markt." : null} />
          {c.shares > 0 && <Einfluss c={c} revision={revision} />}
        </div>
      </div>
      {listedOf(id, state.market)?.startupId && (
        <p className="muted small">
          Diese Firma hast du selbst an die Börse gebracht.{" "}
          <Link href={`/firma/${listedOf(id, state.market)!.startupId}`}>Zur Geschichte der Firma</Link>
        </p>
      )}
    </div>
  );
}
