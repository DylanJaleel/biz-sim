// Umsatzwachstum je Quartal gegen die Schätzung: ausgefüllter Balken ist, was kam, der Strich, was erwartet war.
export function Quartale({ q }: { q: { name: string; ist: number; erwartet: number; marge: number }[] }) {
  if (q.length === 0) return <p className="muted">Die ersten Quartalszahlen folgen in den nächsten Monaten.</p>;
  const max = Math.max(0.02, ...q.flatMap((x) => [Math.abs(x.ist), Math.abs(x.erwartet)]));
  const pz = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1, signDisplay: "exceptZero" })} %`;
  const y = (v: number) => 50 - (v / max) * 44;
  return (
    <figure className="quart">
      <figcaption className="muted small">Umsatz im Quartal. Der Strich zeigt die Schätzung der Analysten.</figcaption>
      <div className="quart__reihe">
        {q.map((x) => {
          const gut = x.ist - x.erwartet;
          return (
            <div key={x.name} className="quart__feld">
              <span className={gut > 0.002 ? "pos" : gut < -0.002 ? "neg" : ""}>{pz(x.ist)}</span>
              <svg viewBox="0 0 40 100" preserveAspectRatio="none" role="img" aria-label={`${x.name}: ${pz(x.ist)}, erwartet ${pz(x.erwartet)}`}>
                <line x1="0" x2="40" y1="50" y2="50" className="quart__null" />
                <rect x="8" width="24" y={Math.min(50, y(x.ist))} height={Math.max(1, Math.abs(50 - y(x.ist)))} className={gut >= 0 ? "is-up" : "is-down"} />
                <line x1="2" x2="38" y1={y(x.erwartet)} y2={y(x.erwartet)} className="quart__soll" />
              </svg>
              <small className="muted">{x.name}</small>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
