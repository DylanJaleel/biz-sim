import { monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import { companyValue } from "./game/venture";
import { MODELLE } from "./game/modell";
import { szeneZahler } from "./game/szene";
import { FONDS } from "./game/scout";
import {
  anliegenDef, anteilWertT, bindungText, chancen, einmaligBetrag, freiheitText, geldSperre, gruende, holPreis, imFonds, laufendBetrag, sofort, spartenTempo, spurSperre, spurText,
  talentDef, TALENTE, talenteRead, ticketsT, versuchSperre, willText, wirte, wirtSperre, zahlSperre, type Weg,
} from "./game/talente";
import { MOTIVE } from "./game/talente-texte";
import type { GameState } from "./game/types";

// Was die Liste „Im Blick“ zeigt: fertige Sätze und Zahlen, ohne Spielregeln.

const WEGE: { id: Weg; name: string; text: string }[] = [
  { id: "ganz", name: "Ganze Firma kaufen", text: "Alles kommt mit: Kunden, Team und Umsatz. Ein Viertel des Preises fließt erst nach vier Jahren." },
  { id: "halb", name: "49 % und den Kopf", text: "Die Firma bleibt selbstständig, du hältst fast die Hälfte. Die Person wechselt mit einem kleinen Team." },
  { id: "kopf", name: "Nur abwerben", text: "Am billigsten. Die alten Investoren sind wütend, das kostet 2 Punkte Ruf." },
];
const SPUR = [
  { id: 0 as const, name: "Zusammen essen", kosten: "1 Tag" },
  { id: 1 as const, name: "Alle Interviews lesen lassen", kosten: "15.000 €" },
  { id: 2 as const, name: "Im Umfeld umhören", kosten: "1 Tag" },
];

export function talenteView(state: GameState) {
  const z = talenteRead(state);
  const worth = netWorth(state);
  const firmen = wirte(state).slice(0, 12);
  const zahler = szeneZahler(state);
  const leute = z.leute
    .filter((t) => t.status !== "weg")
    .map((t) => {
      const d = talentDef(state, t);
      const meine = z.anteile.filter((a) => a.talent === t.id);
      const sp = t.sparte;
      const s = sp ? state.startups.find((x) => x.id === sp.firma) : undefined;
      const a = sp?.frage ? anliegenDef(sp.frage.id) : undefined;
      const fuell = (text: string) => text.replaceAll("{name}", d.name).replaceAll("{firma}", s?.name ?? "");
      const versuch = versuchSperre(state, t);
      return {
        id: t.id,
        name: d.name,
        vorname: d.vorname,
        alter: d.alter,
        figur: d.figur,
        firma: d.firma,
        was: d.was,
        ort: d.ort,
        farbe: d.farbe,
        modell: MODELLE[d.modell].name,
        gefahr: MODELLE[d.modell].gefahr,
        wert: t.wert,
        umsatz: t.umsatz,
        tempo: t.tempo,
        verlauf: t.verlauf,
        gemerkt: Boolean(t.merken),
        bieter: t.bieter ? { wer: t.bieter.wer, bis: monthLabel(t.bieter.bis) } : null,
        dabei: meine.length > 0,
        anteile: meine.map((x) => ({ id: x.id, pct: x.pct, kosten: x.kosten, wert: anteilWertT(z, x), fonds: imFonds(x) })),
        spuren: SPUR.map((q) => ({ ...q, text: t.spuren.includes(q.id) ? spurText(d, q.id) : null, sperre: t.spuren.includes(q.id) ? null : spurSperre(state, t, q.id) })),
        geld: { sperre: geldSperre(state, t, worth), tickets: ticketsT(t).map((k, wahl) => ({ ...k, wahl: wahl as 0 | 1 | 2 })).filter((k, i, l) => l.findIndex((x) => x.betrag === k.betrag) === i) },
        holen: sp
          ? null
          : {
              sperre: versuch,
              wege: WEGE.map((w) => ({ ...w, preis: holPreis(t, w.id), jetzt: sofort(t, w.id) })),
              firmen: firmen.map((f) => ({
                id: f.id,
                name: f.name,
                wert: companyValue(f),
                kasse: f.metrics.cash,
                wege: Object.fromEntries(
                  WEGE.map((w) => {
                    const c = chancen(state, z, t, f, w.id);
                    return [w.id, { sperre: wirtSperre(state, f, t, w.id), trifft: Math.round(c.trifft), daneben: Math.round(c.daneben), gruende: gruende(state, z, t, f, w.id), kasse: zahlSperre(state, f, t, w.id, "kasse"), anteil: (100 * holPreis(t, w.id)) / (companyValue(f) + holPreis(t, w.id)) }];
                  }),
                ) as Record<Weg, { sperre: string | null; trifft: number; daneben: number; gruende: { text: string; punkte: number }[]; kasse: string | null; anteil: number }>,
              })),
            },
        sparte:
          sp && s
            ? {
                firma: { id: s.id, name: s.name },
                seit: monthLabel(sp.seit),
                umsatz: sp.umsatz,
                start: sp.start,
                anteil: Math.min(1, sp.umsatz / Math.max(1, s.metrics.revenue)),
                tempo: spartenTempo(state, t),
                freiheit: sp.freiheit,
                freiheitText: freiheitText(sp.freiheit),
                bindung: sp.bindung,
                bindungText: bindungText(sp.bindung),
                will: willText(d),
                rest: sp.rest ? { betrag: sp.rest.betrag, faellig: monthLabel(sp.rest.faellig) } : null,
                frage: a
                  ? {
                      titel: fuell(a.titel),
                      text: fuell(a.text),
                      bis: monthLabel(sp.frage!.bis),
                      options: a.options.map((o) => {
                        const einmalig = einmaligBetrag(sp, o);
                        return { label: fuell(o.label), text: fuell(o.text), einmalig, laufend: laufendBetrag(sp, o), fehlt: Math.max(0, einmalig - s.metrics.cash) };
                      }),
                    }
                  : null,
              }
            : null,
        log: t.log.map((l) => ({ monat: monthLabel(l.month), text: l.text })),
      };
    })
    .sort((a, b) => rang(b) - rang(a) || b.wert - a.wert);
  return {
    leute,
    zahler,
    argumente: MOTIVE.map((m) => ({ id: m.id, name: m.argument, text: m.argumentText })),
    fonds: FONDS,
    versuch: TALENTE.versuch,
    fertig: z.fertig.slice(0, 6).map((x) => ({ ...x, monat: monthLabel(x.month) })),
  };
}
const rang = (t: { sparte: { frage: unknown } | null; bieter: unknown; gemerkt: boolean }) => (t.sparte?.frage ? 8 : 0) + (t.sparte ? 4 : 0) + (t.bieter && t.gemerkt ? 2 : 0) + (t.gemerkt ? 1 : 0);

export type TalenteView = ReturnType<typeof talenteView>;
export type TalentView = TalenteView["leute"][number];
