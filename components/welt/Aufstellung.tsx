import { aufstellung, kulisse } from "@/lib/aufstellung";

interface Props {
  /** Flugzeug oder Ort (siehe KULISSE). */
  ort: string;
  wagen: readonly string[];
  /** Füllt den Bildschirm und fährt langsam zurück. */
  voll?: boolean;
  /** Für Vorleser: was zu sehen ist. */
  alt: string;
}

/** Deine Wagen vor der Kulisse, genau die, die dazugehören. */
export function Aufstellung({ ort, wagen, voll, alt }: Props) {
  const grund = kulisse(ort);
  if (!grund) return null;
  return (
    <div className={voll ? "aufst aufst--voll" : "aufst"} role="img" aria-label={alt}>
      <div className="aufst__bild">
        {/* eslint-disable @next/next/no-img-element -- static, pre-sized WebP */}
        <img src={grund} alt="" className="aufst__grund" loading={voll || wagen.length > 0 ? "eager" : "lazy"} fetchPriority={wagen.length > 0 ? "high" : "auto"} decoding={voll ? "sync" : "async"} />
        <div className="aufst__wagen">
          {aufstellung(wagen, ort).map((w) => (
            <img key={w.id} src={w.img} alt="" loading={voll ? "eager" : "lazy"} decoding={voll ? "sync" : "async"} style={{ left: `${w.lage[0]}%`, top: `${w.lage[1]}%`, width: `${w.lage[2]}%`, height: `${w.lage[3]}%` }} />
          ))}
        </div>
        {/* eslint-enable @next/next/no-img-element */}
      </div>
    </div>
  );
}
