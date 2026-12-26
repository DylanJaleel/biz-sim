import { eurShort } from "@/components/game/format";
import { buchVon, kgvVon } from "./game/boerse";
import { factsOf } from "./game/cockpit";
import { monthLabel } from "./game/config";
import { netWorth } from "./game/engine";
import { firmaSperre, frageSperre, hatRechenzentrum, KI, kiKaufpreis, kiKonten, kiMonatskosten, kiQuote, kiZiele, type KiAkte } from "./game/ki";
import { GEBIETE, GEBIET_IDS, KI_STUFEN, MODUL_NAME, type Gebiet } from "./game/ki-texte";
import { listedOf, listedPrice } from "./game/market";
import { DD_MODULES } from "./game/mna-config";
import { drehbuch, nachtFirma, nachtFirmen } from "./game/nachtboerse";
import type { GameState } from "./game/types";
import { eigenesHaus, wohnRead } from "./game/wohnen";
import { raumBasis, wohnsitzVon } from "./heim";

// Was die Seite der eigenen KI zeigt. Ob eine Antwort stimmt, steht nur dort, wo es sich geklärt hat.

export interface AntwortKarte {
  id: string;
  gebiet: Gebiet;
  bereich: string;
  monat: string;
  titel: string;
  text: string;
  /** Wie sicher sie war, in Prozent. */
  sicher: number;
  link?: { href: string; label: string };
  offen: string;
  urteil?: { richtig: boolean | null; text: string };
  /** Worauf sie sich stützt, mit den Zahlen von heute. */
  belege: { name: string; wert: string; zweifel?: boolean }[];
}

export interface KiView {
  bild: string;
  konten: { id: string; name: string; cash: number }[];
  /** Vor dem Bau. */
  start?: { sperre: string | null; preis: number; monat: number; quote: number };
  ki?: {
    name: string;
    konto: string;
    pause: boolean;
    kosten: number;
    stufe: { nr: number; name: string; text: string };
    ausbau: { name: string; text: string; preis: number; monat: number; dauer: number; reicht: boolean } | null;
    laeuft: { name: string; monate: number } | null;
    leiter: { name: string; quote: number }[];
    rechenzentrum: boolean;
    fragen: { id: Gebiet; bereich: string; frage: string; quote: number; faelle: number; sperre: string | null; liest: string[]; ziele: { id: string; name: string }[] }[];
    frei: boolean;
    akten: AntwortKarte[];
    treffer: number;
    urteile: number;
    firma: { sperre: string | null; startgeld: number; anteil: number; quote: number; id?: string; name?: string };
  };
}

const pct = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const euro = (v: number) => `${eurShort(v)} €`;

function belege(state: GameState, a: KiAkte): AntwortKarte["belege"] {
  if (a.gebiet === "aktie") {
    const d = listedOf(a.ziel!, state.market);
    if (!d) return [];
    const b = buchVon(state.market, d);
    const kgv = kgvVon(state.market, d);
    const kurs = listedPrice(state.market, d.id);
    return [
      { name: "Kurs heute", wert: `${kurs.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` },
      ...(state.month > a.month ? [{ name: "Seit der Antwort", wert: pct(kurs / a.mass!.preis! - 1) }] : []),
      { name: "Umsatz im Jahr", wert: euro(b.umsatz) },
      { name: "Marge", wert: pct(b.marge) },
      { name: "Kurs zu Gewinn", wert: kgv === null ? "kaum Gewinn" : kgv.toLocaleString("de-DE", { maximumFractionDigits: 1 }) },
      { name: "Erwartetes Wachstum im Jahr", wert: pct(b.wachstum) },
    ];
  }
  if (a.gebiet === "nacht") return drehbuch(state.seed, a.month, nachtFirma(a.ziel!)).hinweise.map((h, i) => ({ name: a.hinweis === i ? "Glaubt sie nicht" : "Passt für sie", wert: h.text, ...(a.hinweis === i ? { zweifel: true } : {}) }));
  const s = a.ziel ? state.startups.find((x) => x.id === a.ziel) : undefined;
  if (!s || (s.status !== "active" && s.status !== "offered")) return [];
  const f = factsOf(s);
  return [
    { name: "Umsatz im Monat", wert: euro(f.revenue) },
    { name: "Marge", wert: pct(f.margin) },
    { name: "Größter Kunde", wert: `${pct(s.metrics.topCustomer)} vom Umsatz` },
    ...(a.gebiet === "firma" && s.offer ? [{ name: "Schon geprüft", wert: `${(s.offer.dd ?? []).length} von ${DD_MODULES.length} Bereichen` }] : [{ name: "Kasse", wert: euro(s.metrics.cash) }]),
    ...(f.leverage !== null && Number.isFinite(f.leverage) && f.leverage > 0 ? [{ name: "Schulden", wert: `${f.leverage.toLocaleString("de-DE", { maximumFractionDigits: 1 })}-facher Jahresgewinn` }] : []),
  ];
}

function karte(state: GameState, a: KiAkte): AntwortKarte {
  const firma = a.ziel ? state.startups.find((s) => s.id === a.ziel) : undefined;
  const link =
    a.gebiet === "aktie"
      ? { href: `/boerse/${a.ziel}`, label: `${a.zielName} ansehen` }
      : a.gebiet === "nacht" && a.month === state.month
        ? { href: "/nachtboerse", label: "Zur Nachtbörse" }
        : a.gebiet === "firma" && firma?.status === "offered"
          ? { href: a.modul ? `/pruefung/${a.ziel}` : `/uebernahme/${a.ziel}`, label: a.modul ? `${MODUL_NAME[a.modul][0]!.toUpperCase()}${MODUL_NAME[a.modul].slice(1)} prüfen` : "Zur Übernahme" }
          : firma?.status === "active"
            ? { href: `/firma/${a.ziel}`, label: `Zu ${a.zielName}` }
            : undefined;
  return {
    id: a.id,
    gebiet: a.gebiet,
    bereich: a.gebiet === "firma" && a.zielName ? a.zielName : GEBIETE[a.gebiet].name,
    monat: monthLabel(a.month),
    titel: a.titel,
    text: a.text,
    sicher: Math.round(a.sicher * 100),
    ...(link ? { link } : {}),
    offen: GEBIETE[a.gebiet].urteil,
    belege: belege(state, a),
    ...(a.urteil ? { urteil: { richtig: a.urteil.richtig, text: a.urteil.text } } : {}),
  };
}

export function kiView(state: GameState): KiView {
  const wohnen = wohnRead(state);
  const k = state.ki;
  const konten = kiKonten(state);
  const basis = { bild: `${raumBasis("arbeiten", wohnsitzVon(wohnen.lives, eigenesHaus(wohnen, wohnen.lives)), true)}1.webp`, konten };
  if (!k) return { ...basis, start: { sperre: netWorth(state) < KI.ab ? `Ab ${KI.ab / 1e6} Mio. € Vermögen lohnt sich eine eigene KI.` : null, preis: kiKaufpreis(state, 0), monat: KI_STUFEN[0]!.monat, quote: Math.round(KI.basis * 100) } };
  const n = k.stufe + 1;
  const x = KI_STUFEN[n];
  const firma = k.firma ? state.startups.find((s) => s.id === k.firma) : undefined;
  const ziele = (g: Gebiet) => (g === "firma" ? kiZiele(state).map((s) => ({ id: s.id, name: s.name })) : g === "nacht" ? nachtFirmen(state).map((f) => ({ id: f.id, name: f.name })) : []);
  const preis = x ? kiKaufpreis(state, n) : 0;
  return {
    ...basis,
    ki: {
      name: k.name,
      konto: k.von,
      pause: !!k.pause,
      kosten: kiMonatskosten(state, k),
      stufe: { nr: n, name: KI_STUFEN[k.stufe]!.name, text: KI_STUFEN[k.stufe]!.text },
      ausbau: x && !k.ausbau && !k.firma ? { name: x.name, text: x.text, preis, monat: kiMonatskosten(state, { ...k, stufe: n, pause: false }), dauer: x.dauer, reicht: (konten.find((c) => c.id === k.von)?.cash ?? 0) >= preis } : null,
      laeuft: k.ausbau ? { name: KI_STUFEN[k.ausbau.stufe]!.name, monate: Math.max(1, k.ausbau.fertig - state.month) } : null,
      leiter: KI_STUFEN.map((y, i) => ({ name: y.name, quote: Math.round(kiQuote({ ...k, stufe: i, firma: undefined }, "firma") * 100) })),
      rechenzentrum: hatRechenzentrum(state),
      fragen: GEBIET_IDS.map((id) => ({ id, bereich: GEBIETE[id].name, frage: GEBIETE[id].frage, quote: Math.round(kiQuote(k, id) * 100), faelle: k.faelle[id] ?? 0, sperre: frageSperre(state, id), liest: GEBIETE[id].liest, ziele: ziele(id) })),
      frei: frageSperre(state) === null,
      akten: k.akten.map((a) => karte(state, a)),
      treffer: k.treffer,
      urteile: k.urteile,
      firma: { sperre: firmaSperre(k), startgeld: KI.firma.startgeld, anteil: KI.firma.anteil, quote: Math.round(KI.firma.quoteDanach * 100), ...(firma ? { id: firma.id, name: firma.name } : {}) },
    },
  };
}

/** Was sie zu diesem Kaufobjekt oder dieser Nacht gesagt hat, für die Seiten dort. */
export function kiHinweis(state: GameState, gebiet: "firma" | "nacht", ziel: string): { name: string; titel: string; sicher: number; hinweis?: number } | null {
  const a = state.ki?.akten.find((x) => x.gebiet === gebiet && x.ziel === ziel && (gebiet === "firma" || x.month === state.month));
  return a ? { name: state.ki!.name, titel: a.titel, sicher: Math.round(a.sicher * 100), ...(a.hinweis !== undefined ? { hinweis: a.hinweis } : {}) } : null;
}
