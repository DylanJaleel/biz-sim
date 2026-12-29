"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Szene } from "@/components/welt/Szene";
import { modelliert, WELT } from "@/lib/welt";

// Rahmen für die erlebten Szenen: Bild über den ganzen Schirm, kleine Tafel am
// Rand, Untertitel unten. Der Blick auf die Menschen bleibt frei.

export type WeltName = keyof typeof WELT;

const QUERY = "(prefers-reduced-motion: reduce)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => true);
}

/** Nur modellierte Bilder; bis eins da ist, bleibt der Hintergrund dunkel. */
function Backdrop({ name }: { name: WeltName }) {
  return (
    <div className="scene__bg" key={name}>
      {modelliert(WELT[name]) && <Szene bild={WELT[name]} fahrt={false} schleife={name === "presse-pulk"} />}
    </div>
  );
}

export interface IntroStep {
  img: WeltName;
  text: string;
  /** So lange steht der Schritt, etwa bis ein Film durch ist. */
  ms?: number;
  /** Text in die obere Hälfte, wenn unten im Bild das Wichtige liegt. */
  oben?: boolean;
}

const STEP_MS = 2400;

/** Ein paar Sekunden Weg dorthin, jederzeit zu überspringen; ohne Bewegung entfällt er. */
export function useIntro(first: IntroStep[] | null): { step: IntroStep | null; start: (steps: IntroStep[]) => void; skip: () => void } {
  const [steps, setSteps] = useState<IntroStep[]>(first ?? []);
  const calm = useReducedMotion();
  const skip = useCallback(() => setSteps([]), []);
  useEffect(() => {
    if (steps.length === 0) return;
    const t = window.setTimeout(() => setSteps((s) => s.slice(1)), calm ? 0 : (steps[0].ms ?? STEP_MS));
    return () => window.clearTimeout(t);
  }, [steps, calm]);
  return { step: steps[0] ?? null, start: setSteps, skip };
}

export function IntroScene({ step, skip }: { step: IntroStep; skip: () => void }) {
  return (
    <SceneFrame img={step.img} eyebrow="" title="" bare>
      <p className={step.oben ? "scene__caption is-oben" : "scene__caption"} role="status">
        {step.text}
      </p>
      <button type="button" className="btn scene__skip" onClick={skip}>
        Überspringen
      </button>
    </SceneFrame>
  );
}

export function SceneFrame({
  img,
  eyebrow,
  title,
  chips,
  subtitle,
  panel,
  children,
  bare,
  tone,
  panelKey,
  zurueck = "/presse",
}: {
  img: WeltName;
  eyebrow: string;
  title: string;
  chips?: React.ReactNode;
  subtitle?: React.ReactNode;
  panel?: React.ReactNode;
  children?: React.ReactNode;
  bare?: boolean;
  /** "cold" when the hall turns away. */
  tone?: "warm" | "cold";
  /** Changes when the panel shows something new: it scrolls back up. */
  panelKey?: string;
  zurueck?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  // Beim Verlassen räumt React auf, auch wenn Next die Seite nur versteckt.
  useLayoutEffect(() => {
    document.documentElement.dataset.szene = "";
    return () => {
      delete document.documentElement.dataset.szene;
    };
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [panelKey]);
  return (
    <div className={`scene${tone ? ` is-${tone}` : ""}`}>
      <Backdrop name={img} />
      {!bare && (
        <header className="scene__head">
          <Link href={zurueck} className="btn btn--sm scene__back">
            <span aria-hidden="true">‹</span> Raus
          </Link>
          <div className="scene__title">
            <p>{eyebrow}</p>
            <h1>{title}</h1>
          </div>
        </header>
      )}
      {chips && <div className="scene__chips">{chips}</div>}
      {children}
      {subtitle && <div className="scene__subtitle">{subtitle}</div>}
      {panel && (
        <section className="scene__panel" ref={ref} aria-label={title}>
          {panel}
        </section>
      )}
    </div>
  );
}

export interface SceneOption {
  id: string;
  label: string;
  hint: string;
  blocked?: string;
}

export function SceneOptions({ options, onPick, pending }: { options: SceneOption[]; onPick: (id: string) => void; pending: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pending || e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      const o = options[Number(e.key) - 1];
      if (o && !o.blocked) onPick(o.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, onPick, pending]);
  return (
    <ol className="scene__options" role="list">
      {options.map((o, i) => (
        <li key={o.id}>
          <button type="button" className="scene__option" disabled={pending || Boolean(o.blocked)} onClick={() => onPick(o.id)}>
            <kbd aria-hidden="true">{i + 1}</kbd>
            <span>
              <b>{o.label}</b>
              <small>{o.blocked ?? o.hint}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function SceneError({ error }: { error: string | null }) {
  return error ? (
    <p className="scene__error" role="alert">
      {error}
    </p>
  ) : null;
}

const signed = (v: number) => `${v > 0.0004 ? "+" : v < -0.0004 ? "−" : "±"}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
export const deltaText = signed;
export const deltaClass = (v: number) => (v > 0.0004 ? "is-up" : v < -0.0004 ? "is-down" : "");
