import { eur } from "@/components/game/format";
import { clubRead } from "./consortium";
import { addonFit, fitKnown, type AddonFitLevel } from "./holdco";
import { addonEv } from "./lbo";
import { ADDON_MIN_EBITDA } from "./mna-config";
import { annualEbitda, sizeMultiple } from "./ebitda";
import { mnaRead } from "./mna-core";
import { nextStep } from "./boersengang";
import { gruppenwert, SUCHE, zukaufSperre } from "./platform";
import { passtZu } from "./suchauftrag";
import { integrationCapacity, leadOf } from "./team";
import type { AddonArt, AddonSize, GameState, Integration, Startup } from "./types";

// Was gerade gekauft und verkauft wird, an einer Stelle, jeweils mit dem nächsten Schritt.

export interface Vorgang {
  id: string;
  name: string;
  /** Was es ist: Übernahme, Zukauf für …, Konsortium, Verkauf, Börsengang, Mandat. */
  art: string;
  stand: string;
  betrag?: number;
  bis?: number;
  schritt: string;
  href: string;
  /** Wartet auf dich. */
  du: boolean;
}

const HERKUNFT = { search: "von deiner Suchenden", market: "über einen Berater", referral: "auf Empfehlung", team: "von deinem Deal-Team", fonds: "von einem Fonds", sparte: "aus einem Konzern" } as const;

export function kaeufe(state: GameState): Vorgang[] {
  const out: Vorgang[] = [];
  for (const s of state.startups.filter((x) => x.status === "offered" && x.offer?.ev)) {
    const geprueft = s.diligence?.done || (s.offer!.dd ?? []).length >= 4;
    const passt = passtZu(state, s)[0];
    out.push({
      id: s.id,
      name: s.name,
      art: `Übernahme ${HERKUNFT[s.offer!.source ?? (s.offer!.searchId ? "search" : "market")]}`,
      stand: `${s.sector}${passt ? ` · passt zu ${passt.name}` : ""}`,
      betrag: s.offer!.ev,
      bis: s.offer!.expires,
      schritt: s.offer!.duel?.status === "open" ? "Bietgefecht führen" : geprueft ? "Verhandeln und kaufen" : (s.offer!.dd ?? []).length > 0 || s.diligence ? "Prüfung fortsetzen" : "Prüfen",
      href: `/uebernahme/${s.id}`,
      du: true,
    });
  }
  for (const a of mnaRead(state).addons.filter((x) => x.status === "open" || x.status === "review")) {
    const s = state.startups.find((x) => x.id === a.platformId);
    if (!s || s.status !== "active") continue;
    const offen = a.status === "open";
    out.push({
      id: a.id,
      name: a.name,
      art: `Zukauf für ${s.name}`,
      stand: offen ? (fitKnown(state, a) ? { good: "passt gut", ok: "passt ordentlich", bad: "passt schlecht" }[addonFit(state, a).level] : "Passung noch ungeprüft") : "Das Kartellamt prüft",
      betrag: a.pending?.ev ?? addonEv(a),
      bis: offen ? a.expires : a.reviewDue,
      schritt: offen ? "Prüfen und kaufen" : "Abwarten",
      href: offen ? `/uebernahme/${a.id}` : `/firma/${s.id}#zukaeufe`,
      du: offen,
    });
  }
  const CLUB = { teaser: ["Einladung", "Mitmachen oder absagen"], dd: ["Prüfung läuft", "Prüfen"], table: ["Verhandlung", "Verhandeln"], signing: ["Unterschrift", "Unterschreiben"] } as const;
  for (const d of clubRead(state).deals) {
    const c = CLUB[d.status as keyof typeof CLUB];
    if (c) out.push({ id: d.id, name: d.name, art: `Konsortium mit ${d.sponsor}`, stand: c[0], betrag: d.ask, bis: d.due, schritt: c[1], href: `/konsortium/${d.id}`, du: true });
  }
  for (const s of state.startups.filter((x) => x.status === "active" && x.platform?.suche))
    out.push({ id: `suche-${s.id}`, name: s.name, art: "Zielsuche", stand: SUCHE.art[s.platform!.suche!.art].label, bis: s.platform!.suche!.due, schritt: "Kandidaten kommen", href: `/firma/${s.id}#zukaeufe`, du: false });
  return out.sort((a, b) => Number(b.du) - Number(a.du) || (a.bis ?? 999) - (b.bis ?? 999));
}

export function verkaeufe(state: GameState): Vorgang[] {
  const out: Vorgang[] = [];
  for (const e of state.exits.filter((x) => x.status === "open")) {
    const s = state.startups.find((x) => x.id === e.startupId);
    if (s) out.push({ id: e.id, name: s.name, art: e.ipo ? "Börsengang" : `Angebot von ${e.buyer}`, stand: "Angebot liegt vor", betrag: e.price, bis: state.month, schritt: "Entscheiden", href: `/verkauf/${e.id}`, du: true });
  }
  for (const s of state.startups.filter((x) => x.status === "active")) {
    const sale = s.platform?.sale ?? s.verkauf;
    if (sale) out.push({ id: `verkauf-${s.id}`, name: s.name, art: sale.process === "auction" ? "Bieterverfahren" : "Exklusiver Verkauf", stand: "Die Käufer rechnen", bis: sale.due, schritt: "Gebote kommen", href: s.platform?.sale ? `/plattform/${s.id}` : `/firma/${s.id}#anteile`, du: false });
    if (s.gang) {
      const offen = nextStep(s.gang) && s.gang.ab <= state.month;
      out.push({ id: `gang-${s.id}`, name: s.name, art: "Börsengang", stand: "In Vorbereitung", ...(offen ? {} : { bis: s.gang.ab }), schritt: offen ? "Nächste Etappe entscheiden" : "Banken arbeiten", href: `/firma/${s.id}#anteile`, du: Boolean(offen) });
    }
  }
  return out.sort((a, b) => Number(b.du) - Number(a.du) || (a.bis ?? 999) - (b.bis ?? 999));
}

/** Zahlen über dein ganzes Leben als Käufer, aus den Firmen selbst gezählt. */
export function bilanzMa(state: GameState): { gekauft: number; zukaeufe: number; verkauft: number; mandate: number; honorar: number } {
  const r = mnaRead(state).record;
  const gekauft = state.startups.filter((s) => s.joined > 0 && !s.corporate && s.status !== "offered" && s.status !== "declined" && s.flags.includes("mittelstand")).length;
  return { gekauft: Math.max(gekauft, r.acquisitions), zukaeufe: r.addons, verkauft: state.exits.filter((e) => e.status === "accepted").length, mandate: r.mandatesDone, honorar: r.mandateFees };
}

export interface ZukaufView {
  sperre: string | null;
  kandidaten: { id: string; name: string; text: string; ebitda: number; preis: number; multiple: number; bis: number; art?: string; passung?: AddonFitLevel; pruefung: boolean; heute: number; danach: number }[];
  suche: { blocker: string | null; laeuft?: { art: string; groesse: string; due: number }; arten: { id: AddonArt; label: string; text: string }[]; groessen: { id: AddonSize; label: string; text: string; cost: number; price: string }[] };
  integrationen: (Integration & { left: number })[];
  schafft: number;
  bisher: { name: string; month: number; ev: number; multiple: number }[];
  betreut?: string;
  kasse: number;
}

const mio = (n: number) => (Math.abs(n) >= 999_500_000 ? eur(n) : `${(n / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio. €`);

/** Everything about buying others for one company. Null for companies that are not valued on profit. */
export function zukaufView(state: GameState, s: Startup): ZukaufView | null {
  if (s.corporate || s.status !== "active" || s.metrics.valuedOn !== "ebitda") return null;
  const sperre = zukaufSperre(state, s);
  const e = annualEbitda(s.metrics);
  const lead = leadOf(state, s)?.member.name;
  const suche = s.platform?.suche;
  return {
    sperre,
    kandidaten: mnaRead(state)
      .addons.filter((a) => a.platformId === s.id && (a.status === "open" || a.status === "review"))
      .map((a) => ({
        id: a.id,
        name: a.name,
        text: a.text,
        ebitda: (a.revenue * a.grossMargin - a.opex) * 12,
        preis: a.pending?.ev ?? addonEv(a),
        multiple: a.multiple,
        bis: a.expires,
        ...(a.art ? { art: SUCHE.art[a.art].label } : {}),
        ...(fitKnown(state, a) ? { passung: addonFit(state, a).level } : {}),
        pruefung: a.status === "review",
        ...gruppenwert(s, a, fitKnown(state, a) ? addonFit(state, a).level : undefined),
      })),
    suche: {
      blocker: sperre ?? (suche ? "Dein Berater sucht schon." : null),
      ...(suche ? { laeuft: { art: SUCHE.art[suche.art].label, groesse: SUCHE.groesse[suche.groesse].label.toLowerCase(), due: suche.due } } : {}),
      arten: (Object.keys(SUCHE.art) as AddonArt[]).map((id) => ({ id, label: SUCHE.art[id].label, text: SUCHE.art[id].kurz })),
      groessen: (Object.keys(SUCHE.groesse) as AddonSize[]).map((id) => {
        const g = SUCHE.groesse[id];
        const [low, high] = g.size.map((x) => Math.max(ADDON_MIN_EBITDA, e * x));
        return { id, label: g.label, text: g.text, cost: g.cost, price: `${mio(low! * sizeMultiple(low!))} bis ${mio(high! * sizeMultiple(high!) * 1.1)}` };
      }),
    },
    integrationen: (s.platform?.integrations ?? []).map((i) => ({ ...i, left: Math.max(0, i.due - state.month + 1) })),
    schafft: integrationCapacity(state, s),
    bisher: s.platform?.addons ?? [],
    ...(lead ? { betreut: lead } : {}),
    kasse: s.metrics.cash,
  };
}
