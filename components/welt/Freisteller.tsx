"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { WeltBild } from "@/lib/welt";

const ECKEN = "#version 300 es\nout vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);p=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0,1);}";
// Der Film trägt oben die Farbe (schon mit der Deckung verrechnet), unten die Deckung.
const MISCHEN =
  "#version 300 es\nprecision highp float;in vec2 p;out vec4 f;uniform sampler2D grund,film;uniform float da;void main(){vec3 g=texture(grund,p).rgb;float y=clamp(p.y,.002,.998)*.5;vec3 c=texture(film,vec2(p.x,y)).rgb;float a=texture(film,vec2(p.x,y+.5)).g;f=vec4(g*(1.-a*da)+c*da,1);}";

/** Null, wenn der Browser das nicht kann. */
function mischer(gl: WebGL2RenderingContext): { grund: (q: TexImageSource) => void; bild: (v: HTMLVideoElement | null) => void } | null {
  const prog = gl.createProgram();
  for (const [art, text] of [[gl.VERTEX_SHADER, ECKEN], [gl.FRAGMENT_SHADER, MISCHEN]] as const) {
    const s = gl.createShader(art)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const [a, b] = [0, 1].map((n) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  });
  gl.uniform1i(gl.getUniformLocation(prog, "grund"), 0);
  gl.uniform1i(gl.getUniformLocation(prog, "film"), 1);
  const da = gl.getUniformLocation(prog, "da");
  const lade = (n: number, t: WebGLTexture, q: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q);
  };
  return {
    grund: (q) => lade(0, a!, q),
    bild: (v) => {
      if (v) lade(1, b!, v);
      gl.uniform1f(da, v ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

/**
 * Ein freigestellter Film über einem Standbild. Läuft einmal, bleibt auf dem letzten Bild stehen und ruft `onEnde`.
 * `neben` rückt das Bild nach links, damit rechts eine Karte Platz hat. Bei „weniger Bewegung“ steht gleich das letzte Bild da. Lässt sich der Film nicht zeigen, geht es ohne ihn weiter.
 */
export function Freisteller({ bild, film, onEnde, neben }: { bild: WeltBild; film: string; onEnde: () => void; neben?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ende = useEffectEvent(onEnde);
  useEffect(() => {
    const gl = ref.current?.getContext("webgl2", { alpha: false, antialias: false });
    const m = gl && mischer(gl);
    let laeuft = true;
    let lauf = 0;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const fertig = (nach: number) => {
      clearTimeout(uhr);
      uhr = setTimeout(() => laeuft && ende(), nach);
    };
    const v = document.createElement("video");
    const grund = new Image();
    if (!m) fertig(900);
    else {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.src = film;
      v.onerror = () => fertig(900);
      v.onended = () => fertig(250);
      const zeichne = () => {
        if (!laeuft) return;
        m.bild(v.readyState >= 2 ? v : null);
        lauf = requestAnimationFrame(zeichne);
      };
      grund.onerror = () => fertig(0);
      grund.onload = () => {
        if (!laeuft) return;
        m.grund(grund);
        zeichne();
        if (still) {
          v.onloadedmetadata = () => (v.currentTime = Math.max(0, v.duration - 0.05));
          v.onseeked = () => fertig(1100);
          v.load();
        } else v.play().catch(() => fertig(900));
      };
      grund.src = bild.img;
      // Hängt das Netz, wartet niemand ewig vor einem leeren Vorfeld.
      fertig(12_000);
    }
    return () => {
      laeuft = false;
      cancelAnimationFrame(lauf);
      clearTimeout(uhr);
      v.onerror = v.onended = null;
      v.removeAttribute("src");
      v.load();
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [bild.img, film]);
  return (
    <div className={neben ? "szene is-neben" : "szene"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img className="szene__bild" src={bild.img} alt={bild.alt} />
      <canvas ref={ref} className="szene__clip is-da" width={1920} height={1080} aria-hidden="true" />
    </div>
  );
}
