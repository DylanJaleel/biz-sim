import { assistenzDef } from "./assistenz";
import { figurFuer } from "./faelle";
import type { Figur } from "./fall-regeln";
import { istFrau, OP_PROFILES } from "./team";
import type { GameState } from "./types";

// Wer dauerhaft für dich arbeitet, behält sein Gesicht: in der Quartalsrunde, auf der Teamseite
// und auf der Gehaltsliste. Es wird bei der Einstellung vergeben und gleicht niemandem im Team,
// solange die zwölf Figuren reichen.

const vergeben = (s: GameState) => [...s.team.map((m) => m.gesicht), s.assistenz?.gesicht].filter((g): g is Figur => g !== undefined);

/** Gibt allen, die noch keines haben, ein Gesicht. Nach jedem Spielzug und beim Laden. */
export function gesichterVergeben(s: GameState): void {
  for (const m of s.team) {
    const p = OP_PROFILES.find((x) => x.id === m.profile);
    m.gesicht ??= figurFuer(m.name, p ? istFrau(p) : false, vergeben(s));
  }
  const a = s.assistenz;
  const d = a && assistenzDef(a.id);
  if (a && d) a.gesicht ??= figurFuer(d.name, d.female, vergeben(s));
}

/** Das Gesicht zu einem Namen: das vergebene, sonst das, das die Person bei einer Einstellung bekäme. */
export function gesichtVon(s: GameState, name: string, female: boolean): Figur {
  const fest = s.team.find((m) => m.name === name)?.gesicht ?? (s.assistenz && assistenzDef(s.assistenz.id)?.name === name ? s.assistenz.gesicht : undefined);
  return (fest as Figur | undefined) ?? figurFuer(name, female, vergeben(s));
}
