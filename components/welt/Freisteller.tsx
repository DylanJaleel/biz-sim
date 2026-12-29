"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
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

/** Ein Stück der Folge: ein Standbild und der freigestellte Film darüber. */
export interface Stueck {
  bild: WeltBild;
  film: string;
  /** Ein ganzer Film ohne Freistellung, zum Beispiel die Kamerafahrt durchs Tor. */
  voll?: boolean;
  /** Nur die ersten Sekunden zeigen, dann kommt das nächste Stück. */
  bis?: number;
}

/**
 * Freigestellte Filme über Standbildern, einer nach dem anderen in derselben Fläche. Alle laden von Anfang an,
 * und das alte Bild bleibt stehen, bis das neue fertig ist: So springt zwischen zwei Stücken nichts.
 * `stelle` ist das laufende Stück. Jedes läuft einmal, bleibt auf dem letzten Bild stehen und ruft `onEnde`.
 * `neben` rückt das Bild nach links, damit rechts eine Karte Platz hat. Bei „weniger Bewegung“ steht gleich das letzte Bild da.
 * Lässt sich ein Film nicht zeigen, geht es ohne ihn weiter.
 */
export function Filmfolge({ folge, stelle, onEnde, neben, children }: { folge: Stueck[]; stelle: number; onEnde: () => void; neben?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const spiele = useRef<((n: number) => void) | null>(null);
  const ende = useEffectEvent(onEnde);
  const start = useEffectEvent(() => spiele.current?.(stelle));
  const kennung = folge.map((s) => `${s.bild.img} ${s.film} ${s.voll ? 1 : 0} ${s.bis ?? 0}`).join("|");
  useEffect(() => {
    const gl = ref.current?.getContext("webgl2", { alpha: false, antialias: false });
    const m = gl && mischer(gl);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let laeuft = true;
    let dran = -1;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const fertig = (nach: number) => {
      clearTimeout(uhr);
      uhr = setTimeout(() => laeuft && ende(), nach);
    };
    const stuecke = kennung.split("|").map((k) => {
      const [img, film, voll, bis] = k.split(" ");
      const grund = new Image();
      const v = document.createElement("video");
      if (m) {
        grund.src = img;
        v.muted = true;
        v.playsInline = true;
        v.preload = "auto";
        v.src = film;
      }
      return { grund, v, voll: voll === "1", bis: Number(bis) };
    });
    spiele.current = (n) => {
      if (n === dran || !stuecke[n]) return;
      stuecke[dran]?.v.pause();
      dran = n;
      if (!m) return fertig(900);
      const { grund, v, voll, bis } = stuecke[n];
      const male = () => {
        if (voll) m.grund(v);
        m.bild(voll ? null : v);
      };
      // Hängt das Netz, wartet niemand ewig vor einem leeren Vorfeld.
      fertig(12_000);
      const da = () => laeuft && dran === n;
      const bereit = new Promise<void>((ja, nein) => {
        if (v.readyState >= 2) return ja();
        v.onloadeddata = () => ja();
        v.onerror = () => nein(new Error("Film fehlt"));
      });
      // Nur ein neues Filmbild wird neu gezeichnet, das spart auf dem Tablet die Hälfte der Arbeit.
      const zeichne = () => {
        if (!da()) return;
        male();
        if (bis > 0 && v.currentTime >= bis) return ende();
        if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(zeichne);
        else requestAnimationFrame(zeichne);
      };
      Promise.all([grund.decode(), bereit])
        .then(async () => {
          if (!da()) return;
          if (!voll) m.grund(grund);
          male();
          ref.current?.classList.add("is-da");
          v.onended = () => da() && fertig(200);
          zeichne();
          if (still) {
            v.onseeked = () => {
              if (!da()) return;
              male();
              fertig(1100);
            };
            v.currentTime = Math.max(0, v.duration - 0.05);
          } else await v.play();
        })
        .catch(() => da() && fertig(900));
    };
    start();
    return () => {
      laeuft = false;
      spiele.current = null;
      clearTimeout(uhr);
      for (const { v } of stuecke) {
        v.onerror = v.onended = v.onloadeddata = v.onseeked = null;
        v.removeAttribute("src");
        v.load();
      }
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [kennung]);
  useEffect(() => spiele.current?.(stelle), [stelle]);
  const { bild } = folge[stelle];
  return (
    <div className={neben ? "szene is-neben" : "szene"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img className="szene__bild" src={bild.img} alt={bild.alt} />
      <canvas ref={ref} className="szene__clip" width={1920} height={1080} aria-hidden="true" />
      {children}
    </div>
  );
}

/** Ein einzelner freigestellter Film über einem Standbild. `vorher` ist die Fahrt dorthin, sie endet genau in diesem Bild. */
export function Freisteller({ bild, film, voll, vorher, onEnde, neben, children }: Stueck & { vorher?: Stueck; onEnde: () => void; neben?: boolean; children?: ReactNode }) {
  const stueck = { bild, film, voll };
  const folge = vorher ? [vorher, stueck] : [stueck];
  const [stelle, setStelle] = useState(0);
  // Wer schon ausgestiegen ist (`neben`), sieht den Wagen stehen.
  const dran = neben ? folge.length - 1 : stelle;
  return <Filmfolge folge={folge} stelle={dran} onEnde={() => (dran < folge.length - 1 ? setStelle(dran + 1) : onEnde())} neben={neben}>{dran === folge.length - 1 && children}</Filmfolge>;
}
