import { SCALE_DRAG, SCALE_REVENUE } from "./config";
import { eur, mio, type Ctx } from "./mna-core";
import { potentialGrowth } from "./sim";
import { modellPlus, modellVon, raumVon } from "./modell";
import type { GameState, GrowthLeverId, Startup } from "./types";
import { jung } from "./venture";

// Der Markt einer jungen Firma. Jede Firma beginnt im Heimatmarkt, und je voller er wird, desto
// langsamer wächst sie. Diese Decke ist kein Schicksal: Ein neues Produkt, ein neues Land, ein
// Zukauf oder neue Investoren machen den Markt dauerhaft größer (`raum`). Hier steht, wo die Decke
// liegt, und die Geschäftsführung meldet sich, bevor die Firma daran stößt.

/** Diese Hebel vergrößern den Markt, die übrigen beschleunigen nur. */
export const OEFFNET: readonly GrowthLeverId[] = ["international", "launch", "acquihire"];
/** Ab diesem Füllstand wird es eng: Das Wachstum läuft dann auf rund 2 % im Monat zu. */
export const ENG = 0.25;
/** So lange schweigt die Geschäftsführung nach einem Hinweis. */
const RUF_PAUSE = 12;

export interface MarktView {
  /** Umsatz im Monat, bei dem das Wachstum mit heutiger Stärke stehen bleibt. */
  decke: number;
  /** 0..1 */
  voll: number;
  eng: boolean;
  /** Wie viel größer der Markt heute ist als am Anfang. */
  raum: number;
  /** Wohin das Wachstum ohne neue Hebel läuft, pro Monat. */
  trend: number;
}

export function marktView(s: Startup): MarktView | null {
  if (s.status !== "active" || !jung(s)) return null;
  const raum = raumVon(s);
  const frei = potentialGrowth(s.metrics, Infinity) + modellPlus(s);
  const decke = SCALE_REVENUE * raum * Math.pow(2, Math.max(0, frei) / SCALE_DRAG);
  const voll = Math.min(1, s.metrics.revenue / decke);
  return { decke, voll, eng: voll >= ENG, raum: s.raum ?? 1, trend: potentialGrowth(s.metrics, raum) + modellPlus(s) };
}

/** Ältere Spielstände: Wer schon groß ist, hat seinen Markt offenbar gefunden. Einmal beim Laden. */
export function mitRaum(state: GameState): GameState {
  if (!state.startups.some((s) => s.raum === undefined && s.status === "active" && s.metrics.revenue > SCALE_REVENUE * 4 && jung(s))) return state;
  return {
    ...state,
    startups: state.startups.map((s) =>
      s.raum === undefined && s.status === "active" && s.metrics.revenue > SCALE_REVENUE * 4 && jung(s) ? { ...s, raum: s.metrics.revenue / (SCALE_REVENUE * 4 * modellVon(s).raum) } : s,
    ),
  };
}

/** Einmal im Monat: Wird der Markt eng und läuft nichts dagegen, kommt eine Nachricht mit dem Weg hinaus. */
export function marktMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const s of state.startups) {
    if (s.status !== "active" || s.stake <= 0 || (s.engRuf ?? -99) + RUF_PAUSE > state.month) continue;
    if (s.push?.some((p) => p.left > 0 && OEFFNET.includes(p.id as GrowthLeverId))) continue;
    const v = marktView(s);
    if (!v?.eng) continue;
    ctx.replace({ ...s, engRuf: state.month });
    notes.push(`${s.name}: Der Markt wird eng. Ohne neues Produkt oder neues Land läuft das Wachstum aus.`);
    ctx.mail({
      kind: "founder",
      from: `${s.name}, Geschäftsführung`,
      subject: `${s.name}: Unser Markt wird zu klein`,
      body: `Wir machen ${eur(s.metrics.revenue)} im Monat. In dem Markt, den wir heute bedienen, ist bei etwa ${mio(v.decke)} im Monat Schluss, und je näher wir kommen, desto zäher wird es.\n\nMehr Werbung hilft da nicht. Wir brauchen etwas Neues: ein zweites Produkt, ein weiteres Land oder ein Team, das wir dazukaufen. Jeder dieser Schritte macht unseren Markt auf Dauer größer, kostet aber Geld und kann schiefgehen. Du findest sie bei uns unter „Wachstum“.`,
      startupId: s.id,
    });
  }
}
