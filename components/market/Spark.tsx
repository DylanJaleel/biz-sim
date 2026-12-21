// Kursverlauf als kleine Linie ohne Achsen: grün, wenn der letzte Kurs über dem ersten liegt.
export function Spark({ values, label }: { values: number[]; label?: string }) {
  const W = 300;
  const H = 70;
  if (values.length < 2) return <div className="asset__chart asset__chart--empty">Kurse ab dem nächsten Monat</div>;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = Math.max(1e-6, max - min);
  const d = values.map((v, i) => `${i === 0 ? "M" : "L"}${((i / (values.length - 1)) * W).toFixed(1)} ${(H - 4 - ((v - min) / span) * (H - 8)).toFixed(1)}`).join(" ");
  const up = values[values.length - 1]! >= values[0]!;
  return (
    <svg
      className={`asset__chart ${up ? "is-up" : "is-down"}`}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={d} />
    </svg>
  );
}
