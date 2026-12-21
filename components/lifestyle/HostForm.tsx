"use client";

import { useId, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";

interface Guest {
  id: string;
  name: string;
  role: string;
  warmth: number;
}

/** Wen willst du einladen? Eine Auswahl der Bekannten, dann der Knopf. */
export function HostForm({ place, guests, revision, label, blocked }: { place: "yacht" | "winery"; guests: Guest[]; revision: number; label: string; blocked: string | null }) {
  const [id, setId] = useState(guests[0]?.id ?? "");
  const selectId = useId();
  if (guests.length === 0) return <p className="muted small">Du kennst noch niemanden gut genug für eine Einladung. Triff Kontakte im Netzwerk oder auf einer Gala.</p>;
  return (
    <div className="ls-host">
      <label htmlFor={selectId} className="small muted">
        Gast
      </label>
      <select id={selectId} value={id} onChange={(e) => setId(e.target.value)}>
        {guests.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}, {g.role} (Wärme {g.warmth})
          </option>
        ))}
      </select>
      <ActionButton action={{ type: "lifestyle", move: "host", place, contactId: id }} revision={revision} days={1} disabled={blocked !== null || id === ""}>
        {label}
      </ActionButton>
      {blocked && <span className="muted small">{blocked}</span>}
    </div>
  );
}
