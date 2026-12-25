import { ActionButton } from "@/components/game/ActionButton";
import { formatCurrency } from "@/lib/format";
import type { KundenView } from "@/lib/game/kunden";

// Kundenstimmen: vier Gründe, je ein Satz von draußen und der Grund dahinter. Kippt etwas, stehen hier drei Antworten.

export function Kunden({ view: v, revision, daysLeft, bis }: { view: KundenView; revision?: number; daysLeft?: number; bis?: string }) {
  return (
    <section className="panel kunden" id="kunden" data-pane="zahlen" aria-labelledby="kunden-titel">
      <p className="eyebrow">Kundenstimmen</p>
      <h2 id="kunden-titel" className="panel__title">
        {revision === undefined ? "Was Kunden über die Firma sagen" : v.fazit}
      </h2>
      <ul className="kunden__liste">
        {v.zeilen.map((z) => (
          <li key={z.k} className={`is-${z.stufe}`}>
            <div className="kunden__kopf">
              <b>{z.name}</b>
              <span>{z.wert}</span>
            </div>
            <span className="kunden__balken" aria-hidden="true">
              <i style={{ width: `${z.wert}%` }} />
            </span>
            <blockquote>„{z.stimme}“</blockquote>
            <small>{z.wer}</small>
            <p>{z.warum}</p>
          </li>
        ))}
      </ul>
      {v.offen && revision !== undefined && (
        <div className="kunden__frage">
          <h3>Kunden gehen wegen {v.offen.name}. Was tust du?</h3>
          <ul>
            {v.offen.wege.map((w, i) => (
              <li key={w.label}>
                <div>
                  <b>{w.label}</b>
                  <p>{w.text}</p>
                  <small>{w.sperre ?? (w.kosten > 0 ? `${formatCurrency(w.kosten)} aus der Kasse der Firma` : "Keine einmaligen Kosten")}</small>
                </div>
                <ActionButton action={{ type: "kunden", startupId: v.startupId, wahl: i as 0 | 1 | 2 }} revision={revision} days={w.tage || undefined} disabled={Boolean(w.sperre) || w.tage > (daysLeft ?? 0)}>
                  So machen wir es
                </ActionButton>
              </li>
            ))}
          </ul>
          <p className="muted">Zeit bis {bis}. In drei Monaten siehst du, was es gebracht hat.</p>
        </div>
      )}
    </section>
  );
}
