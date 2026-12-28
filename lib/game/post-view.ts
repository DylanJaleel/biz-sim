import { fallOf, gefuehrt } from "./hotel";
import { villaFall } from "./villa";
import { VORFAELLE } from "./bau-texte";
import { monthLabel } from "./config";
import { clubRead } from "./consortium";
import { corporatesRead } from "./corporates";
import { grayRead } from "./grauzone";
import { WEGE, wegVon } from "./herkunft";
import { networkRead } from "./network";
import type { GameState, Mail } from "./types";

// Ordnung im Posteingang: Was wartet auf eine Entscheidung, was ist nur zur Info,
// und zu welchem Thema gehört es? Reine Ansicht, nichts wird gespeichert.

export type MailGroup = "angebote" | "runden" | "firmen" | "netzwerk" | "buero" | "news";

export const MAIL_GROUPS: { id: MailGroup; label: string; hint: string }[] = [
  { id: "angebote", label: "Neue Beteiligungen", hint: "Gründungen, Nachfolgen und Konsortien, die Geld suchen" },
  { id: "runden", label: "Runden, Anteile, Verkauf", hint: "Alles, was deinen Anteil an Firmen verändert" },
  { id: "firmen", label: "Aus deinen Firmen", hint: "Berichte und Anliegen der Geschäftsführung" },
  { id: "netzwerk", label: "Netzwerk", hint: "Bitten, Einladungen und Tipps" },
  { id: "buero", label: "Assistenz und Behörden", hint: "Verwaltung, Steuern, Notar und Mandate" },
  { id: "news", label: "Markt und Presse", hint: "Was draußen passiert" },
];

export function mailGroup(m: Pick<Mail, "kind" | "startupId" | "consortiumId">): MailGroup {
  if (m.kind === "deal" || m.consortiumId) return "angebote";
  if (m.kind === "round" || m.kind === "shares" || m.kind === "exit") return "runden";
  if (m.kind === "network" || m.kind === "gray") return "netzwerk";
  if (m.kind === "founder" || m.startupId) return "firmen";
  return m.kind === "news" ? "news" : "buero";
}

/** The decision a mail still waits for, with the last month to answer, or null when it is only information. */
export function mailTask(state: GameState, m: Mail): { until: number } | null {
  const now = { until: state.month };
  if (m.exitId) return state.exits.some((e) => e.id === m.exitId && e.status === "open") ? now : null;
  if (m.roundId) return state.rounds.some((r) => r.id === m.roundId && r.status === "open") ? now : null;
  if (m.consortiumId) return clubRead(state).deals.some((d) => d.id === m.consortiumId && ["teaser", "dd", "table", "signing"].includes(d.status)) ? now : null;
  if (m.action === "corporate") return corporatesRead(state).offer?.id === (m.corporateOfferId ?? "nordhafen") ? now : null;
  if (m.action === "favor") {
    const f = networkRead(state).favors.find((x) => x.id === m.favorId);
    return f ? { until: f.expires } : null;
  }
  if (m.action === "aktivist") {
    const a = state.startups.find((x) => x.id === m.startupId)?.notiert?.aktivist;
    return a && m.month >= a.bis - 1 ? { until: a.bis } : null;
  }
  if (m.action === "hype") {
    const f = state.startups.find((x) => x.id === m.startupId)?.hyper?.frage;
    return f && m.month >= f.bis - 1 ? { until: f.bis } : null;
  }
  if (m.action === "gipfel") {
    const v = state.gipfel?.vorfall;
    return v && v.bis === m.month + 2 ? { until: v.bis } : null;
  }
  if (m.action === "marke") {
    const k = state.marke;
    const bis = k?.skandal?.month === m.month ? k.skandal.bis : k?.anfrage?.month === m.month ? k.anfrage.month + 1 : null;
    return bis !== null && bis >= state.month ? { until: bis } : null;
  }
  if (m.action === "villa") {
    const b = state.villa?.bau;
    // Offen, solange genau das noch wartet, wovon die Nachricht spricht.
    const offen = b && (b.fall ? m.subject.endsWith(villaFall(b.fall).titel) : (b.phase === "rundgang" && m.subject.startsWith("Der Rohbau")) || (b.phase === "schluessel" && m.subject === "Ihr Haus ist fertig"));
    return offen ? { until: state.month } : null;
  }
  if (m.action === "hotel") {
    const p = gefuehrt(state).find((x) => m.subject.startsWith(`${x.name}:`));
    if (!p || m.month < state.month - 2) return null;
    if (p.betrieb.fall && m.subject.endsWith(fallOf(p.betrieb.fall.id).titel)) return { until: p.betrieb.fall.bis };
    return m.subject.endsWith("Meine Kündigung") && !p.betrieb.direktion ? { until: state.month + 1 } : null;
  }
  if (m.action === "bau") {
    const p = state.bau?.projekte.find((x) => m.subject.startsWith(x.name));
    if (!p || m.month < state.month - 2) return null;
    if (p.vorfall && m.subject.endsWith(VORFAELLE.find((v) => v.id === p.vorfall!.id)!.titel)) return { until: p.vorfall.bis };
    if (p.ausbau === "offen" && m.subject.endsWith("Der Rohbau steht")) return { until: p.ausbauBis! };
    return (p.phase === "anhoerung" && m.subject.includes("Bürgeranhörung")) || (p.phase === "entwurf" && m.subject.endsWith("Genehmigt")) || (p.phase === "fertig" && m.subject.endsWith("ist fertig")) ? { until: state.month + 2 } : null;
  }
  if (m.action === "mond") {
    const o = state.mond?.lauf?.offen;
    return o && m.month >= state.month - 2 ? { until: o.art === "frage" ? o.bis : state.month + 2 } : null;
  }
  if (m.action === "pe") {
    const f = state.pe?.fragen.find((x) => x.bis === m.month + 2 && m.subject.startsWith(`${state.startups.find((s) => s.id === x.firma)?.name}:`));
    return f ? { until: f.bis } : null;
  }
  if (m.action === "ehemalig") {
    const o = state.ehemalige?.offen;
    return o && o.bis === m.month + 2 ? { until: o.bis } : null;
  }
  if (m.action === "kunden") {
    const o = state.startups.find((x) => x.id === m.startupId && x.status === "active")?.kunden?.offen;
    return o && o.bis === m.month + 3 ? { until: o.bis } : null;
  }
  if (m.action === "maulwurf") {
    const o = state.maulwurf?.offen;
    return o && m.startupId === o.firma && m.month >= o.seit && o.phase !== "fertig" ? { until: o.bis } : null;
  }
  if (m.action === "krise") {
    const o = state.krise?.offen;
    if (o && m.startupId === o.firma && !o.ergebnis) return { until: o.bis };
    const t = state.krise?.tief;
    return !m.startupId && t && !t.plan ? { until: t.bis } : null;
  }
  if (m.action === "indizes") {
    const warn = state.startups.find((x) => x.id === m.startupId && x.status === "active")?.notiert?.index?.warn;
    return warn !== undefined && m.month >= warn - 3 ? { until: warn } : null;
  }
  if (m.action === "haus") {
    const h = state.startups.find((x) => x.id === m.startupId && x.status === "active")?.haeuser;
    const bis = h?.frage?.bis ?? h?.yc?.bis;
    return bis !== undefined && m.month >= bis - 1 ? { until: bis } : null;
  }
  if (m.action === "engpass") {
    const e = state.startups.find((x) => x.id === m.startupId && x.status === "active")?.engpass;
    return e && m.month >= e.seit ? { until: e.bis } : null;
  }
  if (m.action === "talent") {
    const t = state.talente?.leute.find((x) => (x.sparte?.frage && x.sparte.firma === m.startupId && x.sparte.frage.bis - 1 <= m.month) || (!m.startupId && x.bieter && x.bieter.bis - 1 === m.month));
    return t ? { until: (t.sparte?.frage ?? t.bieter)!.bis } : null;
  }
  if (m.action === "vorstellung") {
    const t = state.scout?.tag;
    return t && t.month === m.month && t.firmen.some((f) => !f.wahl) ? { until: t.bis } : null;
  }
  if (m.action === "studio") {
    const f = state.startups.find((x) => x.id === m.startupId && x.status === "active")?.studio?.frage;
    return f && m.month >= f.bis - 1 ? { until: f.bis } : null;
  }
  if (m.action === "kreis") {
    const k = m.kreisPerson ? networkRead(state).kreise?.leute[m.kreisPerson]?.krise : undefined;
    return k && m.month >= k.bis - 2 ? { until: k.bis } : null;
  }
  if (m.action === "event") {
    const e = networkRead(state).events.find((x) => x.id === m.eventId && x.status === "invited" && x.month >= state.month);
    return e ? { until: e.month } : null;
  }
  if (m.kind === "gray") return m.month === state.month && grayRead(state).offers.some((o) => o.month === state.month) ? now : null;
  if (m.kind === "shares") {
    const o = state.shareOffers.find((x) => x.id === m.offerId && x.status === "open");
    return o ? { until: o.expires } : null;
  }
  if (m.kind === "deal") {
    const s = state.startups.find((x) => x.id === m.startupId && x.status === "offered");
    return s?.offer ? { until: s.offer.expires } : null;
  }
  return null;
}

export interface PostMail extends Mail {
  when: string;
  group: MailGroup;
  /** Waits for a decision: text of the deadline and whether it ends this month. */
  task?: { due: string; urgent: boolean };
  /** Auf welchem Weg ein Angebot kam. */
  weg?: string;
  /** First words of the text, for the list. */
  teaser: string;
}

/** All mails for the inbox. Several mails on one open matter ask only once: the newest carries the task. */
export function postMails(state: GameState): PostMail[] {
  const seen = new Set<string>();
  return state.mails.map((m) => {
    const task = mailTask(state, m);
    const key = m.exitId ?? m.roundId ?? m.consortiumId ?? m.favorId ?? m.eventId ?? m.offerId ?? (m.kind === "deal" ? m.startupId : undefined) ?? m.id;
    const first = !seen.has(key);
    const firma = m.kind === "deal" && m.startupId ? state.startups.find((s) => s.id === m.startupId && s.status === "offered") : undefined;
    const weg = m.consortiumId ? WEGE.konsortium.name : firma ? WEGE[wegVon(firma)].name : undefined;
    if (task) seen.add(key);
    return {
      ...m,
      when: monthLabel(m.month),
      group: mailGroup(m),
      ...(weg ? { weg } : {}),
      teaser: m.body.length > 110 ? `${m.body.slice(0, 107).trimEnd()} …` : m.body,
      ...(task && first ? { task: { due: task.until <= state.month ? "bis Monatsende" : `bis ${monthLabel(task.until)}`, urgent: task.until <= state.month } } : {}),
    };
  });
}
