"use client";

import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { playAction, type PlayResult } from "@/app/(app)/actions";
import type { GameAction } from "@/lib/game/types";

/**
 * Sends a move with the revision the player is looking at. After each answer the
 * newest revision is remembered, so quick moves in a row do not trip over the
 * stale-tab check.
 */
export function usePlay(revision: number) {
  const returned = useRef(-1);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const play = useCallback((action: GameAction, onDone?: (result: PlayResult) => void) => {
    setError(null);
    startTransition(async () => {
      let response;
      try {
        response = await playAction(action, Math.max(revision, returned.current));
      } catch (e) {
        unstable_rethrow(e);
        // Während du spielst, ist eine neue Version live gegangen: Die alte Seite kennt den Server nicht mehr.
        if (unstable_isUnrecognizedActionError(e)) return window.location.reload();
        // Ein Zug, der nicht durchkommt, darf nicht das ganze Spiel mitreißen.
        return setError("Das hat gerade nicht geklappt. Dein Spielstand ist sicher, versuch es noch einmal.");
      }
      if (response.ok) {
        returned.current = Math.max(returned.current, response.data.revision);
        onDone?.(response.data);
      } else {
        setError(response.error);
      }
    });
  }, [revision]);

  return { play, pending, error, clearError: () => setError(null) };
}
