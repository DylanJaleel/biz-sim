"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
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
 * sobald er geladen ist. Er läuft einmal und bleibt stehen. Ohne Clip fährt
 * die Kamera langsam, bei „weniger Bewegung“ bleibt es beim Standbild.
 */
export function Szene({ bild, fahrt = true }: { bild: WeltBild; fahrt?: boolean }) {
  const still = useReducedMotion();
  const [geladen, setGeladen] = useState<string | null>(null);
  const [kaputt, setKaputt] = useState<string | null>(null);
  const clip = !still && bild.clip !== kaputt ? bild.clip : undefined;
  return (
    <div className="szene">
      {bild.draussen && <Draussen {...bild.draussen} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img className={fahrt && !clip && !bild.draussen ? "szene__bild szene__bild--fahrt" : "szene__bild"} src={bild.img} alt={bild.alt} />
      {clip && (
        <video
          key={clip}
          className={geladen === clip ? "szene__clip is-da" : "szene__clip"}
          src={clip}
          muted
          playsInline
          autoPlay
          aria-hidden="true"
          onCanPlay={() => setGeladen(clip)}
          onError={() => setKaputt(clip)}
        />
      )}
    </div>
  );
}

function Draussen({ img, sekunden, oben, hoehe, seiten }: Landschaft) {
  const lage = { top: `${oben}%`, height: `${hoehe}%`, backgroundImage: `url(${img})`, animationDuration: `${sekunden}s`, "--runde": `${-hoehe * seiten}vh` } as CSSProperties;
  return <div className="szene__draussen" style={lage} aria-hidden="true" />;
}
