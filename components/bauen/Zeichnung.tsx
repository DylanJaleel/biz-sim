import type { Haus } from "@/lib/game/bau-view";

// Die Zeichnung des Architekten: Sie wächst mit der Baustelle. Alle Maße in Metern, eine Etage ist 3,4 m hoch.

const C = Math.cos(Math.PI / 6);
const ETAGE = 3.4;
type P3 = [number, number, number];
const p2 = ([x, y, z]: P3): [number, number] => [(x - y) * C, (x + y) * 0.5 - z];
const pfad = (pts: P3[]) => `M${pts.map((p) => p2(p).map((v) => v.toFixed(2)).join(" ")).join("L")}Z`;

interface Kasten {
  x: number;
  y: number;
  w: number;
  d: number;
}
const links = (k: Kasten, z0: number, z1: number) => pfad([[k.x, k.y + k.d, z0], [k.x + k.w, k.y + k.d, z0], [k.x + k.w, k.y + k.d, z1], [k.x, k.y + k.d, z1]]);
const rechts = (k: Kasten, z0: number, z1: number) => pfad([[k.x + k.w, k.y + k.d, z0], [k.x + k.w, k.y, z0], [k.x + k.w, k.y, z1], [k.x + k.w, k.y + k.d, z1]]);
const oben = (k: Kasten, z: number) => pfad([[k.x, k.y, z], [k.x + k.w, k.y, z], [k.x + k.w, k.y + k.d, z], [k.x, k.y + k.d, z]]);

/** Fenster einer Etage auf beiden sichtbaren Seiten; das dritte Stück sind die, in denen Licht brennt. */
function fenster(k: Kasten, z: number, achse: number, breit: number, von: number, bis: number): [string, string, string] {
  const n = Math.max(2, Math.round(k.w / achse));
  const m = Math.max(2, Math.round(k.d / achse));
  let l = "";
  let r = "";
  let licht = "";
  const an = (i: number) => ((Math.round(z * 10) * 31 + i * 57) % 97) % 6 === 0;
  for (let i = 0; i < n; i++) {
    const a = k.x + (k.w / n) * (i + (1 - breit) / 2);
    const b = a + (k.w / n) * breit;
    const f = pfad([[a, k.y + k.d, z + von], [b, k.y + k.d, z + von], [b, k.y + k.d, z + bis], [a, k.y + k.d, z + bis]]);
    if (an(i)) licht += f;
    else l += f;
  }
  for (let i = 0; i < m; i++) {
    const a = k.y + (k.d / m) * (i + (1 - breit) / 2);
    const b = a + (k.d / m) * breit;
    const f = pfad([[k.x + k.w, b, z + von], [k.x + k.w, a, z + von], [k.x + k.w, a, z + bis], [k.x + k.w, b, z + bis]]);
    if (an(i + 40)) licht += f;
    else r += f;
  }
  return [l, r, licht];
}

const STIL = {
  solide: { achse: 3.6, breit: 0.46, von: 0.95, bis: 2.75, l: "#e9e4da", r: "#c6bfb1" },
  gehoben: { achse: 3.4, breit: 0.64, von: 0.35, bis: 2.9, l: "#f3eee4", r: "#cfc6b5" },
  spitze: { achse: 3, breit: 0.86, von: 0.12, bis: 3.15, l: "#d9cdb8", r: "#a99a80" },
} as const;

export function Zeichnung({ haus, erlaubt, titel, klein }: { haus: Haus; erlaubt?: number; titel: string; klein?: boolean }) {
  const { etagen, stand, etage } = haus;
  const w = Math.sqrt(etage * 1.7);
  const d = etage / w;
  const hoch = etagen * ETAGE;
  const stil = STIL[haus.klasse ?? "gehoben"];
  // Ines Aumont baut mit Rücksprüngen, die anderen gerade hoch.
  const stufe = (e: number): Kasten => {
    const zurueck = haus.architekt === "aumont" ? Math.floor((e / etagen) * 3) * 2.6 : 0;
    return { x: 0, y: 0, w: w - zurueck * 1.3, d: d - zurueck };
  };
  const roh = stand >= 1 ? etagen : stand < 0.1 ? 0 : Math.min(etagen, Math.floor(((stand - 0.1) / 0.55) * etagen) + 1);
  const huelle = stand >= 1 ? etagen : Math.max(0, Math.min(etagen, Math.floor(((stand - 0.45) / 0.45) * etagen)));
  const kran = stand > 0 && stand < 0.82;
  const kranHoch = Math.max(hoch + 9, 26);
  const rand = klein ? 8 : 11;
  const boden: Kasten = { x: -rand, y: -rand, w: w + rand * 2, d: d + rand * 2 };
  const nachbarn: (Kasten & { h: number })[] = klein
    ? []
    : [
        { x: -rand - 23, y: -6, w: 17, d: 15, h: 4 * ETAGE },
        { x: -rand - 25, y: 14, w: 19, d: 13, h: 3 * ETAGE },
        { x: w * 0.1, y: -rand - 21, w: 19, d: 15, h: 5 * ETAGE },
        { x: w * 0.1 + 24, y: -rand - 19, w: 15, d: 13, h: 3 * ETAGE },
      ];
  const xs = [...[[boden.x, boden.y + boden.d, 0], [boden.x + boden.w, boden.y, 0]].map((p) => p2(p as P3)[0]), ...nachbarn.flatMap((n) => [p2([n.x, n.y + n.d, 0])[0], p2([n.x + n.w, n.y, 0])[0]])];
  const spitze = Math.min(p2([0, 0, kran ? kranHoch + 4 : hoch])[1], ...nachbarn.map((n) => p2([n.x, n.y, n.h])[1]));
  const unten = p2([boden.x + boden.w, boden.y + boden.d, 0])[1];
  const x0 = Math.min(...xs) - 6;
  const x1 = Math.max(...xs) + (klein ? 6 : 12);
  const y0 = spitze - 6;
  const y1 = unten + 5;
  const teile: React.ReactNode[] = [];
  for (let e = 0; e < roh; e++) {
    const k = stufe(e);
    const z = e * ETAGE;
    if (e < huelle) {
      const [fl, fr, licht] = fenster(k, z, stil.achse, stil.breit, e === 0 ? 0.1 : stil.von, e === 0 ? 3 : stil.bis);
      teile.push(
        <g key={e}>
          <path d={links(k, z, z + ETAGE)} fill={stil.l} />
          <path d={rechts(k, z, z + ETAGE)} fill={stil.r} />
          <path d={fl} fill="#5f93a3" />
          <path d={fr} fill="#33616f" />
          <path d={licht} fill={stand >= 1 ? "#f6d592" : "#4a7a89"} />
          <path d={links(k, z + ETAGE - 0.22, z + ETAGE)} fill="#fff" opacity="0.5" />
          <path d={oben(k, z + ETAGE)} fill="#ddd6c8" />
        </g>,
      );
    } else {
      // Rohbau: Decken und Stützen, dazwischen Schatten.
      const [a, sr, b] = fenster(k, z, 6, 0.88, 0, ETAGE - 0.5);
      const sl = a + b;
      teile.push(
        <g key={e}>
          <path d={links(k, z, z + ETAGE)} fill="#b4b6b1" />
          <path d={rechts(k, z, z + ETAGE)} fill="#8c908c" />
          <path d={sl} fill="#4c5a5c" />
          <path d={sr} fill="#374446" />
          <path d={oben(k, z + ETAGE)} fill="#c9cbc6" />
        </g>,
      );
    }
  }
  const dach = stufe(etagen - 1);
  const mast: P3 = [w + 5, 2, 0];
  const strich = (a: P3, b: P3) => {
    const [ax, ay] = p2(a);
    const [bx, by] = p2(b);
    return { x1: ax, y1: ay, x2: bx, y2: by };
  };
  const mass = p2([w + rand + 2, -rand, 0]);
  const baeume: [number, number][] = [[-5, d + 6], [w * 0.3, d + 6.5], [w * 0.62, d + 6.5], [w + 6, d + 6], [w + 6.5, d * 0.45], [w + 6, -5]];
  const erlaubtZ = (erlaubt ?? etagen) * ETAGE;
  return (
    <svg className="bauz" viewBox={`${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}`} role="img" aria-label={titel}>
      <path d={oben(boden, 0)} fill={stand >= 1 ? "#5d8a72" : "#7a6f5e"} opacity={stand > 0 ? 0.95 : 0.35} />
      <path d={oben(boden, 0)} fill="none" stroke="#cfe2e6" strokeWidth="0.35" strokeDasharray="2 1.4" />
      {nachbarn.map((n, i) => (
        <g key={i} opacity="0.55">
          <path d={links(n, 0, n.h)} fill="#3f7382" />
          <path d={rechts(n, 0, n.h)} fill="#2a5a68" />
          <path d={oben(n, n.h)} fill="#568a98" />
        </g>
      ))}
      {roh > 0 && <path d={pfad([[w, d, 0], [w + rand, d - rand * 0.45, 0], [w + rand, -rand, 0], [w * 0.35, -rand, 0], [w, 0, 0]])} fill="#06232a" opacity="0.28" />}
      {stand > 0 && stand < 0.1 && <path d={oben({ x: 0, y: 0, w, d }, -0.01)} fill="#4a4034" />}
      {teile}
      {stand >= 1 && haus.klasse === "spitze" && (
        <>
          <path d={oben({ x: dach.w * 0.1, y: dach.d * 0.12, w: dach.w * 0.8, d: dach.d * 0.76 }, hoch + 0.1)} fill="#6d9a7c" />
          <path d={oben({ x: dach.w * 0.5, y: dach.d * 0.2, w: dach.w * 0.3, d: dach.d * 0.3 }, hoch + 0.2)} fill="#4f9fb3" />
        </>
      )}
      {(stand >= 1 || stand === 0) &&
        baeume.map(([x, y], i) => {
          const [cx, cy] = p2([x, y, 0]);
          return (
            <g key={i} opacity={stand >= 1 ? 1 : 0.35}>
              <ellipse cx={cx + 1.2} cy={cy} rx="2.4" ry="1" fill="#06232a" opacity="0.3" />
              <ellipse cx={cx} cy={cy - 3.4} rx="2.2" ry="3" fill="#3f7d5b" />
              <ellipse cx={cx - 0.6} cy={cy - 4.2} rx="1.3" ry="1.8" fill="#69a57e" />
            </g>
          );
        })}
      {roh < etagen && (
        <g fill={stand > 0 ? "none" : "rgba(207,226,230,0.1)"} stroke="#cfe2e6" strokeWidth="0.35" strokeDasharray="1.6 1.1">
          {Array.from({ length: etagen - roh }, (_, i) => roh + i).map((e) => (
            <g key={e}>
              <path d={links(stufe(e), e * ETAGE, (e + 1) * ETAGE)} />
              <path d={rechts(stufe(e), e * ETAGE, (e + 1) * ETAGE)} />
            </g>
          ))}
          <path d={oben(dach, hoch)} />
        </g>
      )}
      {erlaubt !== undefined && etagen > erlaubt && (
        <g stroke="#ffb27a" strokeWidth="0.7" fill="none">
          <path d={`${links(stufe(erlaubt - 1), erlaubtZ, erlaubtZ)}${rechts(stufe(erlaubt - 1), erlaubtZ, erlaubtZ)}`} />
        </g>
      )}
      {kran && (
        <g stroke="#f0a63c" strokeLinecap="round" fill="none">
          <line {...strich(mast, [mast[0], mast[1], kranHoch])} strokeWidth="0.9" />
          <line {...strich([mast[0] + 9, mast[1] + 3, kranHoch - 3], [mast[0] - 30, mast[1] + 6, kranHoch - 3])} strokeWidth="0.75" />
          <line {...strich([mast[0], mast[1], kranHoch], [mast[0] - 22, mast[1] + 5.4, kranHoch - 3])} strokeWidth="0.3" />
          <line {...strich([mast[0] - 24, mast[1] + 5.5, kranHoch - 3], [mast[0] - 24, mast[1] + 5.5, roh * ETAGE + 3])} strokeWidth="0.3" />
        </g>
      )}
      {!klein && (
        <g stroke="#cfe2e6" strokeWidth="0.3" fill="#e8f3f5">
          <line x1={mass[0]} y1={mass[1]} x2={mass[0]} y2={mass[1] - hoch} />
          <line x1={mass[0] - 1.4} y1={mass[1]} x2={mass[0] + 1.4} y2={mass[1]} />
          <line x1={mass[0] - 1.4} y1={mass[1] - hoch} x2={mass[0] + 1.4} y2={mass[1] - hoch} />
          <text x={mass[0] + 2.4} y={mass[1] - hoch / 2} fontSize={Math.max(3.4, (y1 - y0) / 28)} stroke="none">
            {Math.round(hoch)} m
          </text>
        </g>
      )}
    </svg>
  );
}
