import { ActionButton } from "@/components/game/ActionButton";
import type { GrowthLeverView } from "@/lib/game/growth-levers";
import { GROWTH_LEVER_MAX } from "@/lib/game/venture-config";

// Wachstumshebel einer jungen Firma: was er kostet, was er bringt, was schiefgehen
// kann. Gleiche Karten wie die Hebel der Mittelstandsfirmen (FamilyValue).

export function GrowthLevers({ levers, startupId, revision, daysLeft }: { levers: GrowthLeverView[]; startupId: string; revision: number; daysLeft: number }) {
  if (levers.length === 0) return null;
  const running = levers.filter((l) => l.running);
  return (
    <div className="venture__levers">
      <h3 className="venture__sub">
        Wachstumshebel{" "}
        <small className="muted">
          · {running.length} von {GROWTH_LEVER_MAX} laufen
        </small>
      </h3>
      <p className="small muted">
        Neues Land, neues Produkt und Zukauf machen den Markt auf Dauer größer. Vertrieb und neue Führung beschleunigen nur für eine Zeit. Alles kostet Geld aus der Kasse der
        Firma und kann misslingen.
      </p>
      <ul className="mna-cards">
        {levers.map((l) => (
          <li key={l.id} className="mna-card">
            <b>{l.title}</b>
            {l.oeffnet && <small className="tag tag--go">Macht den Markt größer</small>}
            <span className="muted">{l.text}</span>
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
    </div>
  );
}
