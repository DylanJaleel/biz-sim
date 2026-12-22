"use client";

import { useEffect, useRef } from "react";

/** Echtes Vollbild über allem, auch über der Kopfleiste. Escape ruft `onEscape`. */
export function Vollbild({ label, onEscape, children }: { label: string; onEscape: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="vollbild"
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onEscape();
      }}
      // Chrome schließt beim zweiten Escape ohne „cancel“: dann ebenfalls aufräumen.
      onClose={onEscape}
    >
      {children}
    </dialog>
  );
}
