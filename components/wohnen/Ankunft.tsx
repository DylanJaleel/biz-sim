"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { GameAction } from "@/lib/game/types";
import type { HausId } from "@/lib/game/wohnen";
import { einfahrtBilder } from "@/lib/vorfeld";
import { usePlay } from "@/components/game/usePlay";
import { Freisteller } from "@/components/welt/Freisteller";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";

const NACH_HAUSE = "/schreibtisch?raum=eingang";

/** Zieht ein und fährt gleich hin. Die Adresse trägt die Ankunft, weil diese Seite nach dem Zug neu aufgebaut wird. */
export function Einziehen({ id, revision, tage }: { id: HausId; revision: number; tage: number }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const action: GameAction = { type: "lifestyle", move: "umzug", id };
  return (
    <span className="action">
      <button type="button" className="btn btn--primary" disabled={pending} aria-busy={pending} onClick={() => play(action, () => router.push(`${NACH_HAUSE}&an=1`))}>
        <span>Einziehen</span>
        {tage > 0 && <span className="btn__days">{tage} Tag Anreise</span>}
      </button>
      {error && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}

/** Dein Wagen rollt in die Einfahrt, danach stehst du in der Halle. */
export function Ankunft({ haus, name, wagen, bild }: { haus: HausId; name: string; wagen?: string; bild?: string }) {
  const [da, setDa] = useState(false);
  const b = einfahrtBilder(haus, name, wagen, bild);
  const fertig = () => {
    setDa(true);
    // Neu laden oder zurückgehen spielt die Ankunft nicht noch einmal.
    window.history.replaceState(null, "", NACH_HAUSE);
  };
  useEffect(() => {
    if (da || !b || b.rollt) return;
    const t = setTimeout(fertig, 3200);
    return () => clearTimeout(t);
  });
  if (da || !b) return null;
  return (
    <Vollbild label={`Ankunft in ${name}`} onEscape={fertig}>
      {b.rollt ? <Freisteller bild={b.platz} film={b.rollt} vorher={b.vorher} onEnde={() => setTimeout(fertig, 700)} /> : <Szene bild={b.platz} />}
      <button type="button" className="reise__weiter" onClick={fertig} tabIndex={-1} aria-hidden="true" />
      <div className="reise__leiste">
        <b>{name}</b>
        <button type="button" className="gbtn" onClick={fertig} autoFocus>
          Hineingehen
        </button>
      </div>
    </Vollbild>
  );
}
