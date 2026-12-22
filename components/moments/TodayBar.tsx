import Link from "next/link";
import { ActionButton } from "@/components/game/ActionButton";
import type { TodayView } from "@/lib/game/moments-views";

// Die „Heute“-Leiste im Büro: was gerade klingelt, brennt oder wartet.
// Alles ist freiwillig; wer nichts tut, bekommt am Monatsende die Standardfolge.

const ICON: Record<string, string> = { call: "☎", market: "€", crisis: "!", pitch: "★", talk: "✦", duel: "⚔", results: "▤", press: "¶" };

export function TodayBar({ today, revision }: { today: TodayView; revision: number }) {
  const open = today.moments;
  return (
    <section className={`card mb today${open.some((m) => m.urgent) ? " is-hot" : ""}`} aria-labelledby="today-title">
      <div className="today__head">
        <div>
          <p className="eyebrow">Heute</p>
          <h2 id="today-title">{open.length === 0 ? "Das Telefon bleibt still" : open.length === 1 ? "Ein Moment wartet auf dich" : `${open.length} Momente warten auf dich`}</h2>
        </div>
        <ActionButton action={{ type: "moment", move: "relax", on: !today.relaxed }} revision={revision} variant="ghost" size="sm">
          {today.relaxed ? "Zeitdruck einschalten" : "Zeitdruck aus"}
        </ActionButton>
      </div>
      {open.length > 0 ? (
        <ul className="today__list">
          {open.map((m) => (
            <li key={m.id}>
              <Link href={m.href} className={`today__item is-${m.kind}${m.urgent ? " is-urgent" : ""}`}>
                <span className="today__icon" aria-hidden="true">
                  {ICON[m.kind]}
                </span>
                <span className="today__text">
                  <small>{m.label}</small>
                  <b>{m.title}</b>
                </span>
                <span className="today__go" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Anrufe, Krisen, Pitch Days und Gelegenheiten an der Börse kommen ein- bis dreimal im Monat, öfter mit mehr Ruf und Vermögen.</p>
      )}
      {today.done.length > 0 && (
        <details className="today__done">
          <summary>Diesen Monat erledigt: {today.done.length}</summary>
          <ul>
            {today.done.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </details>
      )}
      {today.relaxed && <p className="muted small">Zeitdruck ist aus: Anrufe warten, bis du antwortest.</p>}
    </section>
  );
}
