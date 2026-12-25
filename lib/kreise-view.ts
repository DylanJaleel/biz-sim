import { eur } from "@/components/game/format";
import type { Figur } from "./game/fall-regeln";
import { womitView, type WomitView } from "./anreise-view";
import { abendKosten, abendSperre, bitteSperre, eigenerOrt, hilfeBetrag, istOffen, KREIS, kreisPerson, kreiseRead, rolleVon, tueren, verbindenSperre, vorstellbar } from "./game/kreise";
import type { Mensch } from "./game/kreis-passung";
import { GUT, KREIS_LEUTE, KREISE, type KreisId } from "./game/kreise-texte";
import { monthName } from "./game/config";
import { contactRead, isContact, personOf } from "./game/network";
import { netWorth } from "./game/engine";
import type { GameState } from "./game/types";

export interface KreisKarte {
  id: KreisId;
  name: string;
  ort: string;
  abend: string;
  text: string;
  bringt: string;
  offen: boolean;
  eigen: boolean;
  tueren: { text: string; da: boolean; href?: string }[];
  leute: { id: string; name: string; rolle: string; figur: Figur; naehe: number; zeile: string; ton: "gut" | "warn" | "ruhig" }[];
  unbekannt: number;
  hin?: { tage: number; geld: string; wie: string; sperre: string | null; womit: WomitView | null };
}

export interface KreisKrise {
  id: string;
  name: string;
  rolle: string;
  figur: Figur;
  text: string;
  bis: string;
  geld: { betrag: string; fehlt: string | null };
}

export interface AbendGast {
  id: string;
  name: string;
  rolle: string;
  figur: Figur;
  naehe: number;
  hat: string;
  sucht?: string;
  bitte: string | null;
  /** Mit wem du sie heute bekannt machen könntest. */
  mit: { id: string; name: string; sperre: string | null }[];
}

export interface KreiseView {
  karten: KreisKarte[];
  krise?: KreisKrise;
  menschen: Mensch[];
  sperren: Record<string, string>;
  verbindungen: { id: string; paar: string; wann: string; text: string; ton: "gut" | "schlecht" | "offen" }[];
  mehr: number;
  verdient: string | null;
  abend?: { kreis: KreisId; titel: string; zeit: number; zeiten: number; log: string[]; bringt: string; gaeste: AbendGast[] };
}

/** Von Hand besetzt: Gründer im Pullover, Bankiers im Anzug, und an einem Abend nie zwei gleiche Gesichter. */
const GESICHT: Record<string, Figur> = {
  wintgen: "f3", delvaux: "m1", harff: "f6", reuland: "m3",
  soenmez: "f5", linde: "m4", rau: "f4", petri: "m5",
  schiefer: "m2", thelen: "f1", kasper: "m5", moog: "f2",
  stahlberg: "m6", esch: "f3", holtkamp: "m2", falk: "f1",
};
export const kreisFigur = (id: string): Figur => GESICHT[id]!;

export function kreiseView(state: GameState): KreiseView {
  const ks = kreiseRead(state);
  const name = (id: string) => kreisPerson(id)?.name ?? (isContact(id) ? personOf(state, contactRead(state, id)).name : id);
  const menschen = vorstellbar(state);
  const sperren: Record<string, string> = {};
  for (let i = 0; i < menschen.length; i++)
    for (let j = i + 1; j < menschen.length; j++) {
      const nein = verbindenSperre(state, menschen[i]!.id, menschen[j]!.id);
      if (nein) sperren[[menschen[i]!.id, menschen[j]!.id].sort().join("~")] = nein;
    }
  const krisenId = Object.keys(ks.leute).find((id) => ks.leute[id]!.krise);
  const kp = krisenId ? kreisPerson(krisenId)! : undefined;
  const betrag = kp ? hilfeBetrag(netWorth(state)) : 0;
  return {
    karten: KREISE.map((def) => {
      const offen = istOffen(state, def.id);
      const alle = KREIS_LEUTE.filter((p) => p.kreis === def.id);
      const kosten = offen ? abendKosten(state, def) : undefined;
      return {
        id: def.id,
        name: def.name,
        ort: def.ort,
        abend: def.abend,
        text: def.text,
        bringt: def.bringt,
        offen,
        eigen: eigenerOrt(state, def.id),
        tueren: tueren(state, def.id),
        leute: alle
          .filter((p) => ks.leute[p.id])
          .map((p) => {
            const k = ks.leute[p.id]!;
            const grollt = !!k.groll && k.groll > state.month;
            return {
              id: p.id,
              name: p.name,
              rolle: rolleVon(state, p),
              figur: kreisFigur(p.id),
              naehe: k.naehe,
              zeile: k.krise ? "Wartet auf deine Antwort" : grollt ? "Trägt dir etwas nach" : k.danach ? "Baut sich gerade neu auf" : k.gehoert > 0 ? `Hat ${GUT[p.hat]}, sucht ${GUT[p.sucht]}` : `Hat ${GUT[p.hat]}. Was ${p.female ? "sie" : "er"} sucht, weißt du noch nicht`,
              ton: k.krise || grollt ? ("warn" as const) : k.naehe >= KREIS.sicher ? ("gut" as const) : ("ruhig" as const),
            };
          }),
        unbekannt: alle.filter((p) => !ks.leute[p.id]).length,
        ...(kosten ? { hin: { tage: kosten.tage, geld: eur(kosten.geld), wie: kosten.wie, womit: kosten.weg.km > 60 ? womitView(state, `kreis|${def.id}|${state.month}`, kosten.ort.name) : null, sperre: abendSperre(state, def.id) } } : {}),
      };
    }),
    ...(kp
      ? {
          krise: {
            id: kp.id,
            name: kp.name,
            rolle: kp.rolle,
            figur: kreisFigur(kp.id),
            text: kp.sturz,
            bis: monthName(ks.leute[kp.id]!.krise!.bis),
            geld: { betrag: eur(betrag), fehlt: betrag > state.cash ? `Dafür fehlen dir privat ${eur(betrag - state.cash)}` : null },
          },
        }
      : {}),
    menschen,
    sperren,
    verbindungen: ks.verbindungen.slice(0, 4).map((v) => ({
      id: `${v.a}-${v.b}-${v.month}`,
      paar: `${name(v.a)} und ${name(v.b)}`,
      wann: monthName(v.month),
      text: v.text ?? `Sie reden. Bis ${monthName(v.faellig)} weißt du mehr`,
      ton: v.ausgang === "geschaeft" ? ("gut" as const) : v.ausgang === "streit" ? ("schlecht" as const) : ("offen" as const),
    })),
    mehr: Math.max(0, ks.verbindungen.length - 4),
    verdient: ks.verdient > 0 ? eur(ks.verdient) : null,
    ...(ks.abend
      ? {
          abend: {
            kreis: ks.abend.kreis,
            titel: KREISE.find((k) => k.id === ks.abend!.kreis)!.abend,
            zeit: ks.abend.zeit,
            zeiten: ks.abend.zeiten,
            log: ks.abend.log,
            bringt: KREISE.find((k) => k.id === ks.abend!.kreis)!.bringt,
            gaeste: ks.abend.gaeste.map((id) => {
              const p = kreisPerson(id)!;
              const k = ks.leute[id]!;
              return {
                id,
                name: p.name,
                rolle: rolleVon(state, p),
                figur: kreisFigur(id),
                naehe: k.naehe,
                hat: GUT[p.hat],
                ...(k.gehoert > 0 ? { sucht: GUT[p.sucht] } : {}),
                bitte: bitteSperre(state, id),
                mit: ks.abend!.gaeste.filter((x) => x !== id).map((x) => ({ id: x, name: name(x), sperre: verbindenSperre(state, id, x, true) })),
              };
            }),
          },
        }
      : {}),
  };
}
