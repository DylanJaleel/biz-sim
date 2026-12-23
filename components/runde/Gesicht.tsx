import type { Figur } from "@/lib/game/fall-regeln";

/** Das Gesicht einer Person, aus derselben Figur, die dir vor Ort gegenübersteht. */
export function Gesicht({ figur, gross = 44 }: { figur: Figur; gross?: number }) {
  return <span className="gesicht" aria-hidden="true" style={{ width: gross, height: gross, backgroundImage: `url(/welt/leute/${figur}-neutral.webp)` }} />;
}

/** Balken von 0 bis 100 in den Farben des Spiels. */
export function Balken({ wert, warn }: { wert: number; warn?: boolean }) {
  return (
    <span className={`balken${warn ? " is-warn" : ""}`} aria-hidden="true">
      <i style={{ width: `${Math.min(100, Math.max(0, wert))}%` }} />
    </span>
  );
}
