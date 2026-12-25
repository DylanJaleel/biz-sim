import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { VorstandView } from "@/lib/game/vorstand";

export function VorstandPanel({ view: v, startupId, revision, daysLeft }: { view: VorstandView; startupId: string; revision: number; daysLeft: number }) {
  return (
    <section className="panel" aria-labelledby="vorstand-title" data-pane="zahlen">
      <h2 id="vorstand-title" className="panel__title">
        {v.heute ? `Vorstand: ${v.heute.name}` : "Ein eigener Vorstand"}
      </h2>
      {v.heute ? (
        <>
          <p>
            Richtung <b>{v.heute.label}</b> seit {monthLabel(v.heute.seit)}. {v.heute.text} Kostet die Firma {eur(v.heute.gehalt)} im Monat.
          </p>
          {v.heute.taten.length > 0 && (
            <ul className="taten">
              {v.heute.taten.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p>So große Firmen führt ein Vorstand, der selbst entscheidet und dir einmal im Jahr berichtet. Du gibst nur die Richtung vor. Kostet die Firma {eur(v.gehalt)} im Monat.</p>
      )}
      {v.sperre ? (
        <p className="muted small">{v.sperre}</p>
      ) : (
        <>
          {v.heute && <p className="muted small">Ein Wechsel kostet die Firma {eur(v.heute.abfindung)} Abfindung.</p>}
          <ul className="teil__wahl">
            {v.wahl.map((w) => (
              <li key={w.art}>
                <b>{w.label}</b>
                <span>
                  {w.name}, {w.vorher}
                </span>
                <small>
                  {w.text} {w.folge}
                </small>
                <ActionButton action={{ type: "vorstand", startupId, art: w.art }} revision={revision} days={1} size="sm" disabled={daysLeft < 1}>
                  {v.heute ? "Wechseln" : "Einsetzen"}
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
