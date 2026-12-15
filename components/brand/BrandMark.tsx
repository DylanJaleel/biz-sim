/**
 * Boardroom-Zeichen: fünf Sitze im Halbkreis über dem Tisch.
 * Der mittlere Sitz ist deiner (Akzentfarbe). Erbt die Farbe über currentColor.
 */
export function BrandMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="8 18 48 36"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="currentColor">
        <circle cx="12.98" cy="36.82" r="4.3" />
        <circle cx="20.24" cy="26.82" r="4.3" />
        <circle cx="43.76" cy="26.82" r="4.3" />
        <circle cx="51.02" cy="36.82" r="4.3" />
        <rect x="15" y="44" width="34" height="6.5" rx="3.25" />
      </g>
      <circle cx="32" cy="23" r="4.3" fill="var(--brand-seat, currentColor)" opacity="0.72" />
    </svg>
  );
}
