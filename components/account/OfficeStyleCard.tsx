"use client";

import { useTransition } from "react";
import { setOfficeStyleAction, setWeltAction } from "@/app/(app)/konto/actions";
import { Disclosure } from "@/components/ui/Disclosure";
import type { OfficeStyle } from "@/lib/office-style";

/** Switch between the new glass cockpit and the classic desk from above. */
export function OfficeStyleCard({ current, welt }: { current: OfficeStyle; welt: boolean }) {
  const [pending, startTransition] = useTransition();
  const choose = (style: OfficeStyle) => startTransition(() => setOfficeStyleAction(style));
  return (
    <section className="panel" aria-labelledby="ansicht-title">
      <p className="eyebrow">Ansicht</p>
      <Disclosure as="h2" headingId="ansicht-title" headingClass="panel__title" title="Wie dein Büro aussieht">
        <p className="muted">
          Das Dashboard zeigt dein Büro als Finanzübersicht mit Vermögen, Verlauf und Handlungsbedarf. Der klassische Schreibtisch ist die bisherige Ansicht von oben. Am Spielstand ändert das
          nichts.
        </p>
        <div className="panel__actions">
          <button type="button" className={current === "glas" ? "btn btn--primary" : "btn"} aria-pressed={current === "glas"} disabled={pending} onClick={() => choose("glas")}>
            Dashboard
          </button>
          <button
            type="button"
            className={current === "klassisch" ? "btn btn--primary" : "btn"}
            aria-pressed={current === "klassisch"}
            disabled={pending}
            onClick={() => choose("klassisch")}
          >
            Klassischer Schreibtisch
          </button>
        </div>
        <p className="muted">
          „Welt“: Nach dem Login und nach dem Monatsabschluss sitzt du am Schreibtisch, und zum Signing reist du an. Aus heißt: direkt ins Dashboard, Verträge sofort.
        </p>
        <div className="panel__actions">
          <button type="button" className={welt ? "btn btn--primary" : "btn"} aria-pressed={welt} disabled={pending} onClick={() => startTransition(() => setWeltAction(true))}>
            Welt an
          </button>
          <button type="button" className={welt ? "btn" : "btn btn--primary"} aria-pressed={!welt} disabled={pending} onClick={() => startTransition(() => setWeltAction(false))}>
            Welt aus
          </button>
        </div>
      </Disclosure>
    </section>
  );
}
