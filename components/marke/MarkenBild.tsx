import type { MarkenLogo } from "@/lib/game/marke";
import { MARKENFARBEN, ZEICHEN } from "@/lib/marke-zeichen";

// Dein Name dort, wo er in echt hängen würde: als Leuchtbuchstaben auf dem Dach und als Zeichen am Leitwerk.
// Die Buchstaben folgen der Dachkante und werden nach hinten kleiner, so wie das Haus selbst.

const DACH = { x: 236, y: 28, steigung: 0.2478, hoehe: 40, breite: 780 };

export function MarkenHaus({ logo, className }: { logo: MarkenLogo; className?: string }) {
  // Mit dem DJ-Zeichen gibt es ein echtes Bild: die Zentrale, an der es leuchtet.
  if (logo.zeichen === "dj")
    return (
      <svg className={className} viewBox="150 0 1000 563" role="img" aria-label="Deine Zentrale mit deinem leuchtenden Zeichen an der Fassade" preserveAspectRatio="xMidYMid slice">
        <image href="/welt/vorplatz-konzern-dj-abend.webp" width={1600} height={900} />
      </svg>
    );
  const farbe = MARKENFARBEN[logo.farbe].wert;
  const zeichen = [...logo.name];
  const gross = (i: number) => DACH.hoehe * (1 - 0.011 * i);
  const schrift = (dx: number, dy: number, fill: string) => (
    <text x={52 + dx} y={-7 + dy} fill={fill} fontWeight={700} style={{ fontFamily: "var(--font-body)" }} xmlSpace="preserve">
      {zeichen.map((z, i) => (
        <tspan key={i} fontSize={gross(i)}>
          {z}
        </tspan>
      ))}
    </text>
  );
  const lang = 52 + zeichen.length * 22;
  return (
    <svg className={className} viewBox="150 -46 700 394" role="img" aria-label={`Bürohaus mit dem Schriftzug ${logo.name} auf dem Dach`}>
      {/* Der Himmel geht über dem Bild weiter, damit der Schriftzug Luft hat. */}
      <svg x={0} y={-48} width={1120} height={49} viewBox="0 0 1120 1" preserveAspectRatio="none">
        <image href="/boardroom/immo-buero.webp" width={1120} height={630} />
      </svg>
      <image href="/boardroom/immo-buero.webp" width={1120} height={630} />
      <g transform={`matrix(1 ${DACH.steigung} 0 1 ${DACH.x} ${DACH.y + (DACH.x - 207) * DACH.steigung})`}>
        {Array.from({ length: Math.max(3, Math.round(lang / 44)) }, (_, i) => (
          <path key={i} d={`M${10 + i * 42} -10v12`} stroke="#141c22" strokeWidth={1.6} />
        ))}
        <path d={`M-2 -5H${lang}`} stroke="#141c22" strokeWidth={2} />
        <g transform="translate(21.4 -20.2) scale(1.02)">
          <path d={ZEICHEN[logo.zeichen].pfad} fill="#0d1317" fillRule="evenodd" transform="translate(1.8 0.6)" />
          <path d={ZEICHEN[logo.zeichen].pfad} fill={farbe} fillRule="evenodd" />
        </g>
        {schrift(1.8, 0.6, "#0d1317")}
        {schrift(0, 0, farbe)}
      </g>
    </svg>
  );
}

const LEITWERK = {
  jet: { bild: "jet-eigen", box: "560 118 328 185", platz: "matrix(0.62 0.02 -0.2 0.72 752 190)", farbe: "#f3efe6" },
  g700: { bild: "jet-g700", box: "560 160 328 185", platz: "matrix(0.31 0 -0.08 0.36 746 252)", farbe: null },
} as const;

/** Der Jet von der Seite, mit deinem Zeichen am Leitwerk. */
export function MarkenJet({ logo, art, ganz, className }: { logo: MarkenLogo; art: "jet" | "g700"; ganz?: boolean; className?: string }) {
  // Mit dem DJ-Zeichen gibt es echte Bilder: das erste aus dem Startfilm.
  if (logo.zeichen === "dj")
    return (
      <svg className={className} viewBox={ganz ? "0 0 1514 900" : "820 210 780 439"} role="img" aria-label="Dein Jet mit deinem Zeichen am Leitwerk" preserveAspectRatio="xMidYMid slice">
        <image href={`/welt/${art === "g700" ? "g700" : "challenger"}-abheben-dj.webp`} x={ganz ? -86 : 0} width={1600} height={900} />
      </svg>
    );
  const l = LEITWERK[art];
  return (
    <svg className={className} viewBox={ganz ? "0 0 888 528" : l.box} role="img" aria-label="Dein Jet mit deinem Zeichen am Leitwerk" preserveAspectRatio="xMidYMid slice">
      <image href={`/boardroom/${l.bild}.webp`} width={888} height={528} />
      <path d={ZEICHEN[logo.zeichen].pfad} fillRule="evenodd" fill={l.farbe ?? MARKENFARBEN[logo.farbe].wert} opacity={0.94} transform={l.platz} />
    </svg>
  );
}
