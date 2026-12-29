import { HAUS } from "@/lib/haus";
import { logoVon, markeZeigen, type MarkenLogo } from "./marke";
import { bekannter } from "./ruhm";
import { applyDelta } from "./sim";
import type { GameState, Startup } from "./types";
import type { Ctx } from "./mna-core";
import { companyValue, jung } from "./venture";

// Die Wand am Ende des Teppichs: dein Zeichen und deine stärksten Firmen. Vor welchem Logo du
// stehen bleibst, steht am nächsten Morgen in der Zeitung.

export const WAND = { firmen: 7, wahl: 3, monate: 4, schub: 0.004, schubReif: 0.0015, moral: 4, bekannt: 3, marke: 3, hitze: 12, ruhe: 6 } as const;

/** Deine besten Firmen nach dem Wert deines Anteils. Verkaufte und aufgegangene stehen nicht mehr da. */
export const wandFirmen = (state: Pick<GameState, "startups">): Startup[] =>
  state.startups
    .filter((s) => s.status === "active" && !s.corporate && s.stake > 0)
    .sort((a, b) => companyValue(b) * b.stake - companyValue(a) * a.stake)
    .slice(0, WAND.firmen);

export const wandMarke = (state: Pick<GameState, "marke">): MarkenLogo => logoVon(state) ?? { name: HAUS, zeichen: "dj", farbe: "nacht" };

const pz = (n: number) => `${(n * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`;
const schub = (s: Startup) => (jung(s) ? WAND.schub : WAND.schubReif);
/** Läuft über diese Firma gerade eine schlechte Geschichte? Dann füttert das Foto sie. */
const schlechte = (state: GameState, id: string) => state.press?.stories.find((s) => !s.positive && s.ref?.id === id);

export interface WandWahl {
  id: string;
  label: string;
  hint: string;
}

export function wandWahl(state: GameState): WandWahl[] {
  const marke = wandMarke(state);
  const out: WandWahl[] = [
    { id: "haus", label: marke.name, hint: `Dein eigener Name. Macht dich bekannter${state.marke ? ` und die Marke stärker (Kraft +${WAND.marke})` : ""}, hilft aber keiner einzelnen Firma.` },
  ];
  for (const s of wandFirmen(state).slice(0, WAND.wahl)) {
    const st = schlechte(state, s.id);
    out.push({
      id: s.id,
      label: s.name,
      hint: st ? `Achtung, „${st.title}“ läuft noch. Das Foto heizt die Geschichte an (+${WAND.hitze}) und bringt sonst nichts.` : `${WAND.monate} Monate lang ${pz(schub(s))} mehr Wachstum im Monat, Moral +${WAND.moral}.`,
    });
  }
  if (state.press?.stories.some((s) => !s.positive)) out.push({ id: "vorbei", label: "Wortlos vorbeigehen", hint: `Kein Bild, keine Vorlage: Jede offene Geschichte kühlt um ${WAND.ruhe} ab.` });
  return out;
}

/** Was am nächsten Morgen über dem Foto steht und was es bewirkt. */
export function vorDerWand(ctx: Ctx, wahl: string): { foto: string; wirkung: string } {
  const { state } = ctx;
  const w = wandWahl(state).find((x) => x.id === wahl);
  if (!w) return ctx.fail("Dieses Logo hängt heute nicht an der Wand.");
  if (wahl === "haus") {
    bekannter(ctx, WAND.bekannt, "Vor der eigenen Wand fotografiert");
    markeZeigen(state, WAND.marke, "Die Wand am roten Teppich");
    return { foto: `${w.label} überall: Wem gehört eigentlich dieser Abend?`, wirkung: state.marke ? `Du wirst bekannter. Kraft der Marke +${WAND.marke}.` : "Du wirst bekannter." };
  }
  if (wahl === "vorbei") {
    for (const s of state.press!.stories) if (!s.positive) s.heat = Math.max(0, s.heat - WAND.ruhe);
    return { foto: "Kein Halt, kein Wort: Investor lässt die Fotografen stehen", wirkung: `Offene Geschichten −${WAND.ruhe}.` };
  }
  const s = state.startups.find((x) => x.id === wahl)!;
  const st = schlechte(state, s.id);
  if (st) {
    st.heat = Math.min(100, st.heat + WAND.hitze);
    return { foto: `Ausgerechnet vor dem Logo von ${s.name}`, wirkung: `„${st.title}“ wird heißer: +${WAND.hitze}.` };
  }
  ctx.replace({ ...applyDelta(s, { morale: WAND.moral }), push: [...(s.push ?? []).filter((p) => p.id !== "wand"), { id: "wand", month: state.month, left: WAND.monate, growth: schub(s) }] });
  return { foto: `Alle Kameras auf ${s.name}: Hier steht ein stolzer Eigentümer`, wirkung: `${s.name}: ${WAND.monate} Monate lang ${pz(schub(s))} mehr Wachstum im Monat, Moral +${WAND.moral}.` };
}
