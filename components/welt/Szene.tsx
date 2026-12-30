"use client";

import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { flugzeit, type Aussicht, type Landschaft, type WeltBild } from "@/lib/welt";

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
 * `seiten` füllt die beiden Bildschirme daneben, `flug` den kleinen in der Kabine.
 */
export function Szene({ bild, fahrt = true, schleife = false, wand, seiten, flug, schild }: { schild?: ReactNode; bild: WeltBild; fahrt?: boolean; schleife?: boolean; wand?: ReactNode; seiten?: readonly [ReactNode, ReactNode]; flug?: { text: string; km?: number } }) {
  const still = useReducedMotion();
  const [geladen, setGeladen] = useState<string | null>(null);
  const [kaputt, setKaputt] = useState<string | null>(null);
  const clip = !still && bild.clip !== kaputt ? bild.clip : undefined;
  // Sitzt jemand im Bild oder hängt eine Anzeige an der Wand, fährt alles zusammen. Sonst löst es sich vom Bild.
  const zusammen = Boolean(bild.sitz || bild.strecke || schild);
  return (
    <div className={fahrt && zusammen ? "szene szene--fahrt" : "szene"}>
      {bild.draussen && <Draussen {...bild.draussen} />}
      {bild.aussicht && <Fenster {...bild.aussicht} still={!!still} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img className={fahrt && !clip && !bild.draussen && !bild.aussicht && !zusammen ? "szene__bild szene__bild--fahrt" : "szene__bild"} src={bild.img} alt={bild.alt} />
      {clip && (
        <video
          key={clip}
          className={geladen === clip ? "szene__clip is-da" : "szene__clip"}
          src={clip}
          muted
          playsInline
          loop={schleife || bild.endlos}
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
      {schild}
      {bild.rahmen && (
        // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
        <img className="szene__rahmen" src={bild.rahmen} alt="" />
      )}
      {bild.strecke && (
        <div className="szene__flaeche" aria-hidden="true">
          <svg className="szene__strecke" viewBox="0 0 1920 1080">
            <polygon points={bild.strecke} />
            <g transform="rotate(1.2 1053 214)">
              <text x="1062" y="231" textLength={(flug?.text.length ?? 0) > 22 ? 124 : undefined}>
                {flug?.text ?? "Reiseflug"}
              </text>
              <text x="1062" y="250" className="is-gross">
                {flugzeit(flug?.km)}
              </text>
              <path d="M1066 289 Q1124 244 1182 281" />
              <path className="is-da" d="M1066 289 Q1094 267 1121 266" />
              <circle cx="1121" cy="266" r="3.6" />
              <circle className="is-ziel" cx="1182" cy="281" r="2.8" />
            </g>
          </svg>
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

/** Der Film liegt hinter dem Raumbild, dessen Fenster durchsichtig sind. */
function Fenster({ img, film, lage: [left, top, width, height], still }: Aussicht & { still: boolean }) {
  const style = { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` };
  return (
    <div className="szene__flaeche" aria-hidden="true">
      {still ? (
        // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
        <img className="szene__fenster" src={img} alt="" style={style} />
      ) : (
        <video className="szene__fenster" src={film} poster={img} style={style} muted playsInline loop autoPlay />
      )}
    </div>
  );
}

function Draussen({ img, sekunden, oben, hoehe, seiten }: Landschaft) {
  const lage = { top: `${oben}%`, height: `${hoehe}%`, backgroundImage: `url(${img})`, animationDuration: `${sekunden}s`, "--runde": `${-hoehe * seiten}vh` } as CSSProperties;
  return <div className="szene__draussen" style={lage} aria-hidden="true" />;
}
