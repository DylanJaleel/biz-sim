"use client";

import { useLayoutEffect, useState, type ReactNode } from "react";

/**
 * Next.js behält verlassene Seiten unsichtbar im Dokument (React Activity). Ihre offenen Vollbild-Fenster sperren dann
 * die sichtbare Seite, Regeln wie „hinter dem Zuhause wird nicht gescrollt“ gelten weiter, und Bilder und Filme bleiben im Speicher.
 * Deshalb baut sich eine verlassene Seite ganz ab. Kommt sie zurück, entsteht sie neu.
 */
export function NurSichtbar({ children }: { children: ReactNode }) {
  const [sichtbar, setSichtbar] = useState(true);
  useLayoutEffect(() => {
    // Läuft beim ersten Zeigen und jedes Mal, wenn die Seite aus dem Verlauf zurückkommt.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSichtbar(true);
    return () => setSichtbar(false);
  }, []);
  return sichtbar ? children : null;
}
