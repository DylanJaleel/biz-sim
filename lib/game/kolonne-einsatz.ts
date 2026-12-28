import { KOLONNE, kolonneZuOft, type KolonneState, type KolonnenGroesse } from "./kolonne";
import type { Ctx } from "./mna-core";
import { bekannter } from "./ruhm";

const SPOTT = [
  ["Fünf Autos für einen Termin", "Unser Kolumnist hat gezählt: So oft war zuletzt nicht einmal der Bundespräsident mit Kolonne unterwegs."],
  ["Blaulicht fehlt noch", "Wieder schwarze Geländewagen vor der Tür, wieder kein Staatsgast. Nur ein Termin."],
  ["Wer hat hier eigentlich Angst?", "Drei Wagen für ein Gespräch über Quartalszahlen. Die Belegschaft hat Fotos gemacht und gelacht."],
] as const;

/** Die Kolonne war da: merken, gesehen werden, und wenn es zu oft wird, steht es in der Zeitung. */
export function kolonneWar(ctx: Ctx, n: KolonnenGroesse, titel: string): void {
  const { state } = ctx;
  const spott = kolonneZuOft(state);
  const k: KolonneState = { ...state.kolonne, einsaetze: [...(state.kolonne?.einsaetze ?? []).filter((m) => state.month - m < 12), state.month] };
  state.kolonne = k;
  if (KOLONNE.bekannt[n] > 0) bekannter(ctx, KOLONNE.bekannt[n], `Mit Kolonne vorgefahren: ${titel}`);
  if (!spott) return;
  k.spott = state.month;
  ctx.reputation(KOLONNE.spott.ruf);
  const [zeile, text] = SPOTT[state.month % SPOTT.length]!;
  state.news.unshift({ month: state.month, title: zeile, text, startupIds: [] });
  ctx.mail({ kind: "news", from: "Wirtschaftsblatt, Kolumne", subject: zeile, body: `${text} ${-KOLONNE.spott.ruf} Ruf weniger. Fährst du ein paar Monate ohne Kolonne vor, vergessen sie es wieder.` });
}
