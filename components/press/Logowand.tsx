import { Archivo_Black, Jost, Montserrat, Oswald, Playfair_Display, Libre_Caslon_Text } from "next/font/google";
import type { GalaView } from "@/lib/game/press-views";
import { firmenLogo, ZEICHENBREITE, type FirmenLogo, type LogoSchrift } from "@/lib/firmen-logo";
import { felder, feldMatrix } from "@/lib/logowand";
import { ZEICHEN } from "@/lib/marke-zeichen";

// Die gespannte Wand in der 3D-Szene ist leer. Hier wird sie bedruckt: Jedes Logo liegt schräg auf ihr,
// bekommt das Licht, das dort auf die Wand fällt, und verschwindet hinter allem, was davor steht.

const edel = Playfair_Display({ weight: "700", subsets: ["latin"], preload: false });
const schmal = Oswald({ weight: "600", subsets: ["latin"], preload: false });
const breit = Montserrat({ weight: "700", subsets: ["latin"], preload: false });
const antiqua = Libre_Caslon_Text({ weight: "400", subsets: ["latin"], preload: false });
const wucht = Archivo_Black({ weight: "400", subsets: ["latin"], preload: false });
const weit = Jost({ weight: "500", subsets: ["latin"], preload: false });
const SCHRIFT: Record<LogoSchrift, string> = { edel: edel.className, schmal: schmal.className, breit: breit.className, antiqua: antiqua.className, wucht: wucht.className, weit: weit.className };

/** Breite eines Logos in Zentimetern. */
const BREIT = 60;
const FELDER = [1, 2, 3, 4, 5, 6, 7].map((n) => felder(n));

function Logo({ zeichen, initiale, schrift, gross, klein, groesse = 13 }: FirmenLogo & { groesse?: number }) {
  const spat = schrift === "weit" ? 0.16 : 0;
  const nurWort = !zeichen && !initiale;
  const px = Math.min(nurWort ? 17 : groesse, BREIT / (gross.length * (ZEICHENBREITE[schrift] + spat)));
  const y = nurWort ? (klein ? 2 : 5) : klein ? 9 : 13;
  const cy = klein ? -11 : -9;
  return (
    <>
      {zeichen && <path d={zeichen} fillRule="evenodd" transform={`translate(0 ${cy}) scale(${groesse > 13 ? 0.62 : 0.5})`} />}
      {initiale === "kreis" && <circle cy={cy} r={10} />}
      {initiale === "quadrat" && <rect x={-9.5} y={cy - 9.5} width={19} height={19} rx={2} />}
      {initiale && (
        <text y={cy + 4.8} textAnchor="middle" fontSize={14} fill="#0d0e10" className={SCHRIFT[schrift]}>
          {gross[0]}
        </text>
      )}
      <text y={y} textAnchor="middle" fontSize={px} letterSpacing={spat * px} className={SCHRIFT[schrift]}>
        {gross}
      </text>
      {klein && (
        <text y={y + 6.5} textAnchor="middle" fontSize={Math.min(4.6, BREIT / (klein.length * 0.86))} letterSpacing={0.7} className={SCHRIFT.breit}>
          {klein}
        </text>
      )}
    </>
  );
}

export function Logowand({ wand }: { wand: GalaView["wand"] }) {
  const eigen = ZEICHEN[wand.marke.zeichen].pfad;
  const logos = wand.firmen.map((f) => {
    const l = firmenLogo(f.name, f.sector);
    return f.marke ? { ...l, zeichen: eigen, initiale: undefined } : l;
  });
  return (
    <svg className="logowand" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Die Wand mit den Logos von ${[wand.marke.name, ...wand.firmen.map((f) => f.name)].join(", ")}`}>
      <mask id="wand-licht" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">
        <image href="/welt/presse-wand-licht.webp" width="1600" height="900" />
      </mask>
      <image className="logowand__a" href="/welt/presse-wand-blitz-a.webp" width="1600" height="900" />
      <image className="logowand__b" href="/welt/presse-wand-blitz-b.webp" width="1600" height="900" />
      <g mask="url(#wand-licht)" fill="#f4f1ea">
        {FELDER[Math.max(0, logos.length - 1)]!.map((f, i) => (
          <g key={i} transform={feldMatrix(f.y, f.z)}>
            {f.logo < 0 || !logos[f.logo] ? <Logo zeichen={eigen} schrift="weit" gross={wand.marke.name.toLocaleUpperCase("de-DE")} groesse={14} /> : <Logo {...logos[f.logo]!} />}
          </g>
        ))}
      </g>
    </svg>
  );
}
