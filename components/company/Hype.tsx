import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { HypeView } from "@/lib/game/hyper";
import type { TeilView } from "@/lib/game/teilverkauf";

// Hype auf der Seite einer jungen Firma: wie lange der Trend noch läuft, was er kostet und was
// zu entscheiden ist. Darunter der Verkauf einzelner Anteile nach einer großen Runde.

export function Hype({ view: v, startupId, revision, daysLeft }: { view: HypeView; startupId: string; revision: number; daysLeft: number }) {
  return (
    <div className={`hype${v.laeuft ? "" : " hype--aus"}`}>
      <h3>{v.eigen ? (v.laeuft ? `Durchgestartet: ${v.trend}` : "Das große Tempo ist vorbei") : v.laeuft ? `Mitten im Trend: ${v.trend}` : `Der Hype um ${v.trend} ist vorbei`}</h3>
      {v.laeuft && (
        <>
          <p>
            Seit {v.seit === 1 ? "einem Monat" : `${v.seit} Monaten`} überrennen euch die Kunden. {v.brennt}
          </p>
          <p>
            {v.eigen ? (
              <>Kein Trend trägt die Firma, sondern ihr eigenes Geschäft. Das hält, solange der Markt Platz hat.</>
            ) : v.rest !== null ? (
              <>
                Der Trend <b>{v.phase}</b> und dauert höchstens noch {v.rest === 1 ? "einen Monat" : `${v.rest} Monate`}.
              </>
            ) : (
              <b>Der Trend ist weitergezogen, das kann jeden Monat enden.</b>
            )}{" "}
            Neue Runden kommen von allein, sobald der Umsatz den nächsten Preis trägt.
          </p>
        </>
      )}
      {v.frage && (
        <div className="hype__frage" role="group" aria-labelledby="hype-frage">
          <h4 id="hype-frage">{v.frage.titel}</h4>
          <p>
            {v.frage.text} Entscheide bis Ende {monthLabel(v.frage.bis)}.
          </p>
          <ul className="mna-cards">
            {v.frage.options.map((o) => (
              <li key={o.id} className="mna-card">
                <b>{o.label}</b>
                <span className="muted">{o.text}</span>
                <ActionButton action={{ type: "hype", startupId, wahl: o.id }} revision={revision} days={o.days || undefined} size="sm" disabled={daysLeft < o.days}>
                  So machen
                </ActionButton>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function TrendHinweis({ name, phase, text, produkt, wachstum }: { name: string; phase: string; text: string; produkt: number; wachstum: number }) {
  return (
    <div className="hype hype--chance">
      <h3>
        Der Trend {name} {phase}, und diese Firma passt dazu
      </h3>
      <p>
        {text} Mitgerissen wird, wer ein starkes Produkt hat (heute {produkt} von 100, nötig 52) und mindestens 2,2 % im Monat wächst (heute {pct(wachstum)}).
      </p>
    </div>
  );
}

export function Teilverkauf({ view: v, startupId, revision, daysLeft, boerse = false }: { view: TeilView; startupId: string; revision: number; daysLeft: number; boerse?: boolean }) {
  return (
    <div className="teil">
      <h3>{boerse ? "Eigene Aktien verkaufen" : "Einen Teil deiner Anteile verkaufen"}</h3>
      {v.sperre ? (
        <p className="muted small">{v.sperre}</p>
      ) : (
        <>
          <p className="small">
            {boerse
              ? `Ein größeres Paket geht 3 % unter dem Kurs weg, also zu ${eur(v.bewertung)} für die ganze Firma. Das Geld geht an: ${v.konto}.`
              : `${v.kaeufer} kauft zu ${eur(v.bewertung)} für die ganze Firma, 10 % unter dem Preis der letzten Runde. Das Angebot gilt bis ${monthLabel(v.bis!)}, das Geld geht an: ${v.konto}.`}
          </p>
          <ul className="teil__wahl">
            {v.wahl.map((w) => (
              <li key={w.teil}>
                <span>{w.teil === 50 ? "Die Hälfte" : w.teil === 25 ? "Ein Viertel" : "Ein Zehntel"}</span>
                <b>{eur(w.erloes)}</b>
                <small>
                  davon etwa {eur(w.steuer)} Steuer, dir bleiben {w.bleibt.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %
                </small>
                <ActionButton action={{ type: "teilverkauf", startupId, teil: w.teil }} revision={revision} days={1} size="sm" disabled={daysLeft < 1}>
                  Verkaufen
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
      {v.bisher > 0 && <p className="muted small">Bisher hast du mit einzelnen Anteilen {eur(v.bisher)} eingenommen.</p>}
    </div>
  );
}
