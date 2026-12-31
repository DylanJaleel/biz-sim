"use client";

import { useOffline } from "next/offline";

/** Sagt, dass es am Netz liegt und nicht am Spiel. Was du getippt hast, läuft weiter, sobald die Verbindung wieder da ist. */
export function Verbindung() {
  const weg = useOffline();
  return (
    <p className="verbindung" role="status" hidden={!weg}>
      {weg && "Keine Verbindung. Es geht von selbst weiter."}
    </p>
  );
}
