"use client";

import { useCallback, useMemo, useState } from "react";
import type { KolonnenGroesse } from "@/lib/game/kolonne";
import { vorDerTuer } from "@/lib/vorfeld";
import { WELT } from "@/lib/welt";
import { Freisteller } from "./Freisteller";
import { Vollbild } from "./Vollbild";

/** Die Kolonne rollt vor ein großes Haus. Danach geht es drinnen weiter. */
export function KolonnenFilm({ n, ort, zeichen, onEnde }: { n: KolonnenGroesse; ort: string; /** Dein Haus mit deinem Zeichen an der Fassade. */ zeichen?: boolean; onEnde: () => void }) {
  const vor = useMemo(() => vorDerTuer({ ...WELT.konzern, alt: ort, vorplatz: `/welt/vorplatz-konzern${zeichen ? "-dj" : ""}.webp` }, `kolonne${n}`), [n, ort, zeichen]);
  const [steht, setSteht] = useState(false);
  const da = useCallback(() => setSteht(true), []);
  if (!vor) return null;
  return (
    <Vollbild label={ort} onEscape={onEnde}>
      <Freisteller bild={vor.platz} film={vor.rollt} voll={vor.voll} vorher={vor.vorher} onEnde={da} />
      <div className="reise__leiste">
        <b aria-live="polite">{ort}</b>
        <button type="button" className="gbtn" onClick={onEnde} autoFocus>
          {steht ? "Aussteigen" : "Überspringen"}
        </button>
      </div>
    </Vollbild>
  );
}
