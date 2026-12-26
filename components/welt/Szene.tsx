"use client";

import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Landschaft, WeltBild } from "@/lib/welt";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const q = window.matchMedia(REDUCED);
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
}

/** Bewegung aus, bis der Browser sie erlaubt: auf dem Server gibt es nur das Standbild. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED).matches,
    () => true,
  );
}

/**
 * Ein Szenenbild, das seine Fläche füllt: das Bild sofort, der Clip darüber,
 * sobald er geladen ist. Er läuft einmal und bleibt stehen, mit `schleife` läuft er weiter. Ohne Clip fährt
 * die Kamera langsam, bei „weniger Bewegung“ bleibt es beim Standbild.
 * `wand` steht auf dem Bildschirm im Raum, wenn das Bild einen hat; dafür muss die Kamera stehen.
 * `seiten` füllt die beiden Bildschirme daneben.
 */
export function Szene({ bild, fahrt = true, schleife = false, wand, seiten }: { bild: WeltBild; fahrt?: boolean; schleife?: boolean; wand?: ReactNode; seiten?: readonly [ReactNode, ReactNode] }) {
  const still = useReducedMotion();
  const [geladen, setGeladen] = useState<string | null>(null);
  const [kaputt, setKaputt] = useState<string | null>(null);
  const clip = !still && bild.clip !== kaputt ? bild.clip : undefined;
  return (
    <div className={fahrt && bild.sitz ? "szene szene--fahrt" : "szene"}>
      {bild.draussen && <Draussen {...bild.draussen} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img className={fahrt && !clip && !bild.draussen && !bild.sitz ? "szene__bild szene__bild--fahrt" : "szene__bild"} src={bild.img} alt={bild.alt} />
      {clip && (
        <video
          key={clip}
          className={geladen === clip ? "szene__clip is-da" : "szene__clip"}
          src={clip}
          muted
          playsInline
          loop={schleife}
          autoPlay
          aria-hidden="true"
          onCanPlay={() => setGeladen(clip)}
          onError={() => setKaputt(clip)}
        />
      )}
      {bild.sitz && (
        <div className="szene__flaeche">
          {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
          <img className="szene__sitz" src={bild.sitz.img} alt="" style={{ left: `${bild.sitz.lage[0]}%`, top: `${bild.sitz.lage[1]}%`, width: `${bild.sitz.lage[2]}%`, height: `${bild.sitz.lage[3]}%` }} />
        </div>
      )}
      {wand && bild.wand && (
        <div className="szene__flaeche">
          <div className={bild.beamer ? "szene__wand szene__wand--beamer" : "szene__wand"} style={{ left: `${bild.wand[0]}%`, top: `${bild.wand[1]}%`, width: `${bild.wand[2]}%`, height: `${bild.wand[3]}%` }}>
            <div className="szene__inhalt">{wand}</div>
            {bild.glanz && <div className="szene__glanz" style={{ backgroundImage: `url(${bild.glanz})` }} />}
          </div>
          {seiten &&
            bild.seiten?.map((r, i) => r && (
              <div key={i} className="szene__wand szene__wand--seite" style={{ left: `${r[0]}%`, top: `${r[1]}%`, width: `${r[2]}%`, height: `${r[3]}%` }} aria-hidden="true">
                {seiten[i]}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function Draussen({ img, sekunden, oben, hoehe, seiten }: Landschaft) {
  const lage = { top: `${oben}%`, height: `${hoehe}%`, backgroundImage: `url(${img})`, animationDuration: `${sekunden}s`, "--runde": `${-hoehe * seiten}vh` } as CSSProperties;
  return <div className="szene__draussen" style={lage} aria-hidden="true" />;
}
