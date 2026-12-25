"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

// Die Firmenseite zeigt auf jedem Gerät immer nur einen Bereich.
// Jeder Block im Inhalt trägt data-pane="…"; das CSS blendet die anderen aus.
// Nur die Kennzahlen bleiben auf breiten Bildschirmen immer oben stehen.

export type CompanyPane = { id: string; label: string; /** Offene Punkte in diesem Bereich. */ count?: number };

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function CompanyTabs({ panes, start, children }: { panes: CompanyPane[]; start: string; children: ReactNode }) {
  const [chosen, setChosen] = useState<string | null>(null);
  // Links wie /firma/x#anteile sollen den passenden Bereich öffnen.
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );
  const fromHash = ["#agenda", "#zahlen", "#wachstum", "#zukaeufe", "#anteile"].includes(hash) ? hash.slice(1) : hash === "#kunden" ? "zahlen" : hash === "#auflagen" || hash === "#folgetermine" || hash.startsWith("#top-") ? "agenda" : null;
  // Ein Link in einen anderen Bereich gilt auch, wenn vorher ein Reiter gewählt war.
  useEffect(() => subscribeHash(() => setChosen(null)), []);
  const known = (id: string | null) => (id && panes.some((p) => p.id === id) ? id : null);
  const active = known(chosen) ?? known(fromHash) ?? known(start) ?? panes[0]?.id ?? "";

  return (
    <div className="ctabs" data-active={active}>
      <div className="ctabs__bar segmented" role="group" aria-label="Bereich der Firmenseite">
        {panes.map((p) => (
          <button key={p.id} type="button" aria-pressed={active === p.id} onClick={() => setChosen(p.id)}>
            {p.label}
            {p.count ? <b className="ctabs__n">{p.count}</b> : null}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
