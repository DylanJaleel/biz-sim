import { ActionButton } from "@/components/game/ActionButton";
import type { GrowthLeverView } from "@/lib/game/growth-levers";
import { GROWTH_LEVER_MAX } from "@/lib/game/venture-config";

// Wachstumshebel einer jungen Firma: was er kostet, was er bringt, was schiefgehen
// kann. Gleiche Karten wie die Hebel der Mittelstandsfirmen (FamilyValue).

export function GrowthLevers({ levers, startupId, revision, daysLeft, bereit }: { /** Alle Ziele der nächsten Runde erreicht: Hebel treten zurück. */ bereit: boolean;  levers: GrowthLeverView[]; startupId: string; revision: number; daysLeft: number }) {
  if (levers.length === 0) return null;
  const running = levers.filter((l) => l.running);
  const helfen = levers.filter((l) => l.hilft && !l.running).length;
  return (
    <details className="venture__levers" open={!bereit && (helfen > 0 || running.length > 0)}>
      <summary>
        <b>Wachstumshebel</b>{" "}
        <small className="muted">
          {running.length > 0 ? `${running.length} von ${GROWTH_LEVER_MAX} laufen` : bereit ? "für die nächste Runde nicht nötig" : helfen > 0 ? `${helfen} helfen bei einem fehlenden Ziel` : "gerade fehlt nichts, was sie bewegen"}
        </small>
      </summary>
      <p className="small muted">
        Alles kostet Geld aus der Kasse der Firma und kann misslingen. Neues Land, neues Produkt und Zukauf machen den Markt auf Dauer größer, Vertrieb und neue Führung wirken nur für eine Zeit.
      </p>
      <ul className="mna-cards">
        {levers.map((l) => (
          <li key={l.id} className="mna-card">
            <b>{l.title}</b>
            {l.hilft && <small className="tag tag--go">{l.hilft}</small>}
            <span className="muted">
              {l.text}
              {!l.hilft && l.unnoetig ? ` ${l.unnoetig}` : ""}
            </span>
            <small>
              <b>Kosten:</b> {l.cost}
            </small>
            <small>
              <b>Wirkung:</b> {l.effect}
            </small>
            <small>
              <b>Risiko:</b> {l.risk}
            </small>
            {l.running ? (
              <small className="tag tag--go">
                Läuft noch {l.running.left} {l.running.left === 1 ? "Monat" : "Monate"}
              </small>
            ) : (
              l.blocker && <small className="muted">{l.blocker}</small>
            )}
            {!l.running && (
              <ActionButton
                action={{ type: "growthLever", startupId, lever: l.id }}
                revision={revision}
                days={l.days}
                size="sm"
                disabled={Boolean(l.blocker) || daysLeft < l.days}
              >
                Umsetzen
              </ActionButton>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
