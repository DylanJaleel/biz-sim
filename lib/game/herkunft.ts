import { freiesGeld, hoechstpreis } from "./angebot";
import { clubRead, clubUnlocked, CONSORTIUM } from "./consortium";
import { CFO_NAME } from "./diligence";
import { eur, mio, type Ctx } from "./mna-core";
import { addBal, contactRead, personOf } from "./network";
import { PE } from "./pe";
import { passtZu } from "./suchauftrag";
import { SZENE } from "./szene";
import { TALENTE } from "./talente";
import type { GameState, Startup } from "./types";

// Woher ein Angebot kommt. Jeder Weg hat seinen eigenen Reiz und seinen eigenen Haken, und im Monat bleiben
// höchstens drei übrig, die zu dir passen. Was du selbst angestoßen hast, zählt nicht mit: Das kommt immer an.

export type Weg = "nachfolge" | "pe" | "sparte" | "startup" | "talent" | "konsortium" | "netzwerk" | "krise";

export const WEGE: Record<Weg, { name: string; bringt: string; besonders: string; haken: string; href: string }> = {
  nachfolge: { name: "Nachfolge", bringt: "Familienfirmen, die jemanden suchen", besonders: "Langsamer, dafür sicher. Der Preis hängt auch daran, was du versprichst.", haken: "Alles hängt am alten Inhaber.", href: "/nachfolge" },
  pe: { name: "Private Equity", bringt: "Firmen, die ein Fonds bald verkaufen muss", besonders: "Je näher seine Frist, desto billiger.", haken: "Es wurde gespart, wo man es nicht sieht.", href: "/private-equity" },
  sparte: { name: "Konzernsparte", bringt: "Ganze Bereiche, rund ein Fünftel unter Wert", besonders: "Sofort viel Umsatz.", haken: "Ohne den Konzern fehlen IT, Einkauf und Buchhaltung.", href: "/private-equity" },
  startup: { name: "Startups", bringt: "Wachstumsrunden, ab der Series C bis in die Milliarden", besonders: "Wächst schnell, dir gehören nur wenige Prozent.", haken: "Gute Runden sind überzeichnet, leichte sind verdächtig.", href: "/startups" },
  talent: { name: "Junge Talente", bringt: "Kleine Firmen mit jemandem, den alle wollen", besonders: "Du kaufst vor allem den Menschen.", haken: "Geht die Person, bleibt wenig.", href: "/rangliste" },
  konsortium: { name: "Konsortium", bringt: "Zu groß für dich allein", besonders: "Mit Partnern kommst du an Milliardenfirmen.", haken: "Du entscheidest nicht allein.", href: "/nachfolge" },
  netzwerk: { name: "Netzwerk", bringt: "Etwas, das noch niemand weiß", besonders: "Kein anderer Bieter neben dir.", haken: "Kaufst du auf den Tipp eines Kontakts hin, schuldest du einen Gefallen.", href: "/netzwerk" },
  krise: { name: "Krise", bringt: "Gute Firmen in Not", besonders: "Rund 40 % günstiger, aber nur für den, der jetzt Geld hat.", haken: "Nur bis zum Monatsende, und hinter der Eile steckt öfter ein Problem.", href: "/nachfolge" },
};

export const HERKUNFT = { imMonat: 3, verkaufAb: 0.15, verkaufMin: 5_000_000, verkaufMonate: 6 } as const;

/** Welchen Weg ein Angebot genommen hat. */
export function wegVon(s: Startup): Weg {
  const o = s.offer;
  if (o?.weg) return o.weg;
  if (o?.source === "fonds") return "pe";
  if (o?.source === "sparte") return "sparte";
  if (o?.source === "referral") return "netzwerk";
  return o?.ev ? "nachfolge" : "startup";
}

/** Von dir selbst angestoßen: Suchauftrag, Suchende, Anfrage bei einem Fonds, Übernahme eines Stars. */
const bestellt = (s: Startup) => ["team", "search", "fonds", "sparte"].includes(s.offer?.source ?? "") || s.offer?.gerufen === true;

/** Dein letzter großer Verkauf, solange er noch Leute auf dich aufmerksam macht. */
export function grosserVerkauf(state: Pick<GameState, "exits" | "month" | "startups">, worth: number): { name: string; month: number; preis: number } | null {
  for (const e of [...state.exits].reverse()) {
    if (e.status !== "accepted" || state.month - e.month > HERKUNFT.verkaufMonate) continue;
    const mein = e.payouts?.find((p) => p.id === "you")?.amount ?? 0;
    if (mein >= Math.max(HERKUNFT.verkaufMin, worth * HERKUNFT.verkaufAb)) return { name: state.startups.find((s) => s.id === e.startupId)?.name ?? "deiner Firma", month: e.month, preis: mein };
  }
  return null;
}

/** Wie gut ein Angebot gerade zu dir passt. */
function punkte(state: GameState, s: Startup): number {
  const preis = s.offer?.ev ?? s.offer?.ticket ?? 0;
  const frei = freiesGeld(state);
  const log = state.herkunft?.log ?? [];
  let p = 0;
  if (preis > hoechstpreis(state)) p -= 5;
  else if (preis >= frei * 0.15) p += 1;
  if (passtZu(state, s).length > 0) p += 2;
  if (state.suchauftrag?.branche === s.sector) p += 1;
  // Abwechslung: Was zuletzt oft kam, tritt zurück.
  p -= log.slice(-4).filter((x) => x.weg === wegVon(s)).length;
  if (wegVon(s) === "krise") p += 3;
  // Nach einem großen Verkauf trauen dir alle mehr zu: Das Größere setzt sich durch.
  if (grosserVerkauf(state, 0) && preis >= frei * 0.3) p += 2;
  if (wegVon(s) === "netzwerk") p += 1;
  return p;
}

/** Ein Angebot, das dich nie erreicht hat: Firma, Post und Vorlage verschwinden zusammen. */
function zurueckgehalten(state: GameState, s: Startup): void {
  state.startups = state.startups.filter((x) => x !== s);
  state.deals = state.deals.filter((d) => d.id !== s.id);
  state.mails = state.mails.filter((m) => !(m.kind === "deal" && m.startupId === s.id));
}

/** Am Monatsanfang, wenn alle Wege ihre Angebote gebracht haben: die besten drei bleiben. */
export function angeboteOrdnen(ctx: Ctx): void {
  const { state } = ctx;
  const v = grosserVerkauf(state, ctx.worth());
  if (v && v.month === state.month - 1)
    ctx.mail({
      kind: "deal",
      from: CFO_NAME,
      subject: `${v.name} ist verkauft: Jetzt rufen andere an`,
      body: `${mio(v.preis)} auf einmal bleiben niemandem verborgen. In den nächsten sechs Monaten kommen öfter Angebote, und die größeren zuerst. Du musst dafür kein Geld liegen lassen: Was im Depot steckt, zählt genauso als verfügbar.`,
    });
  const neu = state.startups.filter((s) => s.status === "offered" && state.deals.some((d) => d.id === s.id && d.arrives === state.month));
  const einladungen = clubRead(state).deals.filter((d) => d.status === "teaser" && d.offered === state.month).length;
  const frei = neu.filter((s) => !bestellt(s)).sort((a, b) => punkte(state, b) - punkte(state, a) || a.id.localeCompare(b.id));
  const platz = Math.max(1, HERKUNFT.imMonat - einladungen - (neu.length - frei.length));
  for (const s of frei.slice(platz)) zurueckgehalten(state, s);
  const bleibt = [...neu.filter(bestellt), ...frei.slice(0, platz)];
  const h = (state.herkunft ??= { log: [] });
  for (const s of bleibt) {
    if (wegVon(s) === "netzwerk") {
      const c = state.contacts.find((x) => s.offer?.von && personOf(state, contactRead(state, x.id)).name === s.offer.von);
      if (c) s.offer = { ...s.offer!, kontakt: c.id };
    }
  }
  // Auch was unterm Monat dazukam, etwa nach einem Gespräch, zählt für die Abwechslung.
  const merke = (month: number, weg: Weg, name: string) => {
    if (!h.log.some((x) => x.name === name)) h.log.push({ month, weg, name });
  };
  for (const d of state.deals.filter((x) => x.arrives >= state.month - 1 && x.arrives <= state.month)) {
    const s = state.startups.find((x) => x.id === d.id);
    if (s) merke(d.arrives, wegVon(s), s.name);
  }
  for (const d of clubRead(state).deals) if (d.offered >= state.month - 1) merke(d.offered, "konsortium", d.name);
  h.log = h.log.slice(-24);
}

/** Gekauft, weil dir jemand den Tipp gab: Der hat jetzt etwas gut. */
export function gefallenSchulden(ctx: Ctx, s: Startup): void {
  const { state } = ctx;
  const c = s.offer?.kontakt && state.contacts.find((x) => x.id === s.offer!.kontakt);
  if (!c) return;
  addBal(c, -1);
  const name = personOf(state, contactRead(state, c.id)).name;
  ctx.mail({ kind: "network", from: name, subject: `${s.name}: Glückwunsch`, body: `Schön, dass es geklappt hat. Den Hinweis hatte außer Ihnen niemand. Ich melde mich, wenn ich einmal etwas brauche.` });
}

export interface HerkunftView {
  id: Weg;
  name: string;
  bringt: string;
  besonders: string;
  haken: string;
  href: string;
  offen: boolean;
  /** Was gerade gilt: warum der Weg offen ist oder was ihn öffnet. */
  stand: string;
  zuletzt?: { name: string; month: number };
}

export function herkunftView(state: GameState, worth: number): { wege: HerkunftView[]; frei: number; verkauf: ReturnType<typeof grosserVerkauf> } {
  const log = state.herkunft?.log ?? [];
  const warm = state.contacts.filter((c) => c.met && c.warmth >= 40).length;
  const tief = state.krise?.tief !== undefined;
  const stand: Record<Weg, [boolean, string]> = {
    nachfolge: state.suchauftrag ? [true, "Dein Team sucht gerade."] : [true, "Kommt von selbst. Mit einem Suchauftrag bestimmst du Branche und Größe."],
    pe: worth >= PE.ab ? [true, "Du kannst bei elf Fonds anfragen."] : [false, `Ab ${mio(PE.ab)} Vermögen nehmen dich Fonds ernst.`],
    sparte: worth >= PE.sparte.ab ? [true, "Etwa einmal im Jahr verkauft ein Konzern."] : [false, `Ab ${mio(PE.sparte.ab)} Vermögen.`],
    startup: [true, worth >= SZENE.ab ? "Acht große Startups leben gerade in deiner Szene." : `Kleine Runden kommen von selbst, die großen ab ${mio(SZENE.ab)} Vermögen.`],
    talent: worth >= TALENTE.ab ? [true, `${state.talente?.leute.length ?? TALENTE.zahl} junge Leute stehen auf der Liste „Im Blick“.`] : [false, `Ab ${mio(TALENTE.ab)} Vermögen.`],
    konsortium: clubUnlocked(state, worth) ? [true, "Die Häuser laden dich ein, wenn sie Partner brauchen."] : [false, `Ab ${mio(CONSORTIUM.worth)} Vermögen und Ruf ${CONSORTIUM.reputation}.`],
    netzwerk: warm > 0 ? [true, `${warm} ${warm === 1 ? "Kontakt denkt" : "Kontakte denken"} bei so etwas an dich.`] : [false, "Braucht einen Kontakt mit Wärme 40."],
    krise: tief ? [true, "Jetzt. Alle zwei Monate muss jemand verkaufen."] : [false, "Nur in schlechten Zeiten, etwa alle acht Jahre. Dann zählt, wer Geld frei hat."],
  };
  return {
    wege: (Object.keys(WEGE) as Weg[]).map((id) => {
      const z = [...log].reverse().find((x) => x.weg === id);
      return { id, ...WEGE[id], offen: stand[id][0], stand: stand[id][1], ...(z ? { zuletzt: { name: z.name, month: z.month } } : {}) };
    }),
    frei: freiesGeld(state),
    verkauf: grosserVerkauf(state, worth),
  };
}

/** Der Satz über einem Angebot: warum es bei dir gelandet ist. */
export function warumDu(state: GameState, s: Startup): string {
  const o = s.offer;
  const passt = passtZu(state, s)[0];
  if (o?.source === "team") return "Dein Team hat danach gesucht.";
  if (o?.source === "search") return "Deine Suchende hat sie gefunden.";
  if (o?.kontakt) return `${personOf(state, contactRead(state, o.kontakt)).name} hat an dich gedacht.`;
  if (passt) return `Sie passt zu ${passt.name}.`;
  if (o?.ev && o.ev <= freiesGeld(state)) return `Du hast ${eur(freiesGeld(state))} auf Konten und in Depots, das hat sich herumgesprochen.`;
  return "Dein Name fällt inzwischen öfter, wenn jemand Geld sucht.";
}
