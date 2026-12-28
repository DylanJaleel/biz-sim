"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trophyOf } from "@/lib/game/trophies";
import { usePlay } from "@/components/game/usePlay";
import { Tomb } from "@/components/glass/Tomb";

/** Up to this many further tombstones are named; beyond that the popup only counts them (old games can earn many at once). */
const SHOW_TITLES = 2;

/** Hier läuft eine Szene: Der Pokal wartet, bis du wieder draußen bist. */
const SZENEN = ["/auftrag/", "/quartalsrunde", "/krise", "/maulwurf", "/zahlentag", "/pulk", "/auftritt", "/moment"];

/** Announces a new tombstone once; afterwards it waits in the cabinet. */
export function AwardPopup({ ids, details, revision }: { ids: string[]; details: Record<string, string | undefined>; revision: number }) {
  const { play, pending } = usePlay(revision);
  const button = useRef<HTMLAnchorElement>(null);
  const path = usePathname();
  const defs = ids.map((id) => trophyOf(id)).filter((d) => d !== undefined);
  useEffect(() => {
    button.current?.focus();
  }, []);
  if (defs.length === 0 || SZENEN.some((x) => path.startsWith(x))) return null;
  // The unicorn is the rare moment: it goes first and gets its own staging.
  defs.sort((a, b) => Number(b.id === "unicorn") - Number(a.id === "unicorn"));
  const first = defs[0]!;
  const unicorn = first.id === "unicorn";
  const more = defs.length - 1;
  const seen = () => play({ type: "seenTrophies" });
  return (
    <div
      className={`glass-page award${unicorn ? " award--unicorn" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="award-title"
      onKeyDown={(e) => e.key === "Escape" && seen()}
    >
      <div className="gwin award__card">
        {unicorn && <div className="award__burst" aria-hidden="true" />}
        <div className="glbl">{unicorn ? "Titelseite · Unicorn" : "Neuer Tombstone"}</div>
        <Tomb id={first.id} fresh eager />
        <h2 id="award-title">{first.title}</h2>
        {details[first.id] && <b>{details[first.id]}</b>}
        <p>{first.story}</p>
        <p>
          Ab jetzt steht er in deiner Vitrine
          {more === 0
            ? ""
            : more <= SHOW_TITLES
              ? `, zusammen mit ${defs
                  .slice(1)
                  .map((d) => d.title)
                  .join(", ")}`
              : `, und ${more} weitere warten dort ebenfalls auf dich`}
          .
        </p>
        <div className="award__actions">
          <Link ref={button} href="/schreibtisch?wand=1" className="gbtn gbtn--go" onClick={seen}>
            Zur Vitrine
          </Link>
          <button type="button" className="gbtn" onClick={seen} disabled={pending}>
            Weiter
          </button>
        </div>
      </div>
    </div>
  );
}
