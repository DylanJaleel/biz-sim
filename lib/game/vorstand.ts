import { controlPct } from "./captable";
import { LAST, SECTORS } from "./dealgen";
import { mnaRandom } from "./lbo";
import { eur, mio, pickOf, roundTo, type Ctx } from "./mna-core";
import { applyDelta } from "./sim";
import type { GameState, Startup, Vorstand, VorstandArt } from "./types";
import { companyValue, jung } from "./venture";
import { arbeitMonat, arbeitView, type ArbeitView } from "./vorstand-arbeit";
import { gesichtVon } from "./gesichter";
import type { Figur } from "./fall-regeln";

// Ab etwa 100 Mio. € Wert führt niemand eine Firma mehr nebenbei. Ein eigener Vorstand übernimmt
// das Geschäft, kauft selbst kleine Firmen, geht in neue Länder und berichtet dir einmal im Jahr.
// Du wählst die Richtung, bezahlt wird er von der Firma.

export const VORSTAND = { ab: 100_000_000, stimmen: 25, gehalt: { anteil: 0.012, min: 40_000, max: 180_000 }, abfindung: 6, sparen: { monat: 0.004, monate: 24 }, kauf: { pause: 10, kasse: 0.4, wert: 0.06, min: 500_000, mal: 6.5, marge: 0.16 } } as const;

export const RICHTUNG: Record<VorstandArt, { label: string; text: string; folge: string }> = {
  wachstum: { label: "Wachstum", text: "Baut Vertrieb auf und geht jedes Jahr in ein neues Land, wenn das Geld reicht.", folge: "Schnelleres Wachstum, dafür leert sich die Kasse." },
  ertrag: { label: "Ertrag", text: "Verhandelt Verträge nach, schließt Doppeltes, macht die Firma von einzelnen Kunden unabhängig.", folge: "Zwei Jahre lang sinken die Kosten. Wachstum und Stimmung leiden etwas." },
  zukauf: { label: "Zukäufe", text: "Kauft etwa einmal im Jahr eine kleinere Firma aus eigener Kasse dazu.", folge: "Die Gruppe wächst von allein. Nicht jeder Kauf klappt." },
};

export const vorstandGehalt = (s: Startup) => roundTo(Math.min(VORSTAND.gehalt.max, Math.max(VORSTAND.gehalt.min, s.metrics.revenue * VORSTAND.gehalt.anteil)), 1_000);

export function vorstandSperre(s: Startup): string | null {
  if (s.status !== "active" || s.corporate) return "Hier setzt du keinen Vorstand ein.";
  if (!s.vorstand && companyValue(s) < VORSTAND.ab) return `Ein eigener Vorstand lohnt sich ab ${mio(VORSTAND.ab)} Firmenwert.`;
  if (controlPct(s) < VORSTAND.stimmen) return `Den Vorstand bestimmt, wer mindestens ein Viertel der Stimmen hat. Du hast ${controlPct(s).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.`;
  return null;
}

/** Drei Leute stehen bereit, eine Person je Richtung; bei jedem Wechsel sind es andere. */
export function vorstandKandidaten(state: GameState, s: Startup): { art: VorstandArt; name: string; vorher: string }[] {
  const r = mnaRandom(state, `vorstand|${s.id}|${s.vorstand?.seit ?? 0}`);
  const vor = ["Katharina", "Alexander", "Miriam", "Sebastian", "Leyla", "Friedrich", "Annika", "Cem", "Johanna"];
  const war = ["zehn Jahre bei einem Maschinenbauer im MDAX", "hat zwei Firmen durch den Umbau geführt", "leitete zuletzt den Vertrieb eines Softwarehauses", "kommt aus der Beratung und kennt die Branche", "hat fünf Zukäufe hintereinander integriert", "leitete das Auslandsgeschäft eines Familienkonzerns"];
  const i = Math.floor(r() * vor.length);
  const j = Math.floor(r() * war.length);
  return (["wachstum", "ertrag", "zukauf"] as const).map((art, k) => ({ art, name: `${vor[(i + k * 2) % vor.length]!} ${pickOf(r, LAST)}`, vorher: war[(j + k) % war.length]! }));
}

export function playVorstand(ctx: Ctx, s: Startup, art: VorstandArt): void {
  const why = vorstandSperre(s);
  if (why) return ctx.fail(why);
  if (s.vorstand?.art === art) return ctx.fail("Diese Richtung verfolgt der Vorstand schon.");
  const wer = vorstandKandidaten(ctx.state, s).find((k) => k.art === art);
  if (!wer) return ctx.fail("Diese Richtung gibt es nicht.");
  const alt = s.vorstand;
  const abfindung = alt ? alt.gehalt * VORSTAND.abfindung : 0;
  if (s.metrics.cash < abfindung) return ctx.fail(`Die Abfindung kostet ${eur(abfindung)}, so viel liegt nicht in der Kasse der Firma.`);
  ctx.spend("platform", `Vorstand für ${s.name}`, 1);
  const gehalt = vorstandGehalt(s);
  const next = applyDelta(s, { opex: gehalt - (alt?.gehalt ?? 0), cash: -abfindung, trust: alt ? -4 : 0, axes: { management: alt ? 2 : 8 } });
  const { month } = ctx.state;
  ctx.replace({
    ...next,
    vorstand: { name: wer.name, art, seit: month, gehalt, taten: [], vorher: { umsatz: Math.round(s.metrics.revenue), leute: Math.round(s.metrics.team) } },
    push: [...(next.push ?? []).filter((p) => p.id !== "vorstand" && p.id !== "auftrag"), ...(art === "wachstum" ? [{ id: "vorstand" as const, month, left: 12, growth: jung(s) ? 0.005 : 0.002 }] : [])],
  });
  ctx.lesson("vorstand");
  ctx.mail({ kind: "founder", from: `${wer.name}, Vorstand`, subject: `${s.name}: Mein Plan`, body: `Danke für das Vertrauen. ${RICHTUNG[art].text} Ich melde mich einmal im Jahr mit einem Bericht, und wenn etwas Großes ansteht, früher.`, startupId: s.id });
}

/** Einmal im Monat: Der Vorstand arbeitet, einmal im Jahr berichtet er. */
export function vorstandMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const id of state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0).map((s) => s.id)) {
    let s = state.startups.find((x) => x.id === id)!;
    if (!s.vorstand) {
      if (!s.flags.includes("vorstand_tipp") && vorstandSperre(s) === null) {
        ctx.replace({ ...s, flags: [...s.flags, "vorstand_tipp"] });
        ctx.mail({ kind: "founder", from: `${s.name}, Geschäftsführung`, subject: `${s.name}: Wir brauchen einen Vorstand`, body: `Die Firma ist ${mio(companyValue(s))} wert und hat ${Math.round(s.metrics.team).toLocaleString("de-DE")} Leute. So eine Größe führt man nicht mehr nebenbei. Du kannst einen Vorstand einsetzen, der auf Wachstum, Ertrag oder Zukäufe setzt und das Geschäft selbst macht. Die Auswahl findest du auf der Seite der Firma unter „Zahlen“.`, startupId: s.id });
      }
      continue;
    }
    const v: Vorstand = { ...s.vorstand, taten: [...s.vorstand.taten] };
    const alter = state.month - v.seit;
    if (alter === 0) continue;
    const r = mnaRandom(state, `vorstand|${s.id}|${state.month}`);
    if (v.art === "ertrag" && alter <= VORSTAND.sparen.monate) {
      s = applyDelta(s, { opex: -Math.round(s.metrics.opex * VORSTAND.sparen.monat), morale: -0.4, topCustomer: -0.002 });
      if (alter === VORSTAND.sparen.monate) v.taten.push("Der Umbau ist abgeschlossen, mehr ist ohne Schaden nicht drin.");
    }
    if (v.art === "wachstum" && alter % 12 === 6) {
      const kosten = roundTo(s.metrics.revenue * 0.8, 10_000);
      if (s.metrics.cash > kosten * 2.5) {
        const land = pickOf(r, ["Österreich", "die Niederlande", "Polen", "Frankreich", "Dänemark", "Tschechien", "Spanien", "Italien"]);
        const ok = r() < 0.7;
        s = applyDelta(s, { cash: -kosten, team: Math.round(s.metrics.team * 0.05), raum: ok ? 1.6 : 1.1, revenuePct: ok ? 0.04 : 0 });
        v.taten.push(ok ? `Start in ${land.replace(/^die /, "den ").replace("Niederlande", "Niederlanden")} für ${eur(kosten)}: Die ersten Kunden sind da.` : `Der Schritt nach ${land.replace(/^die /, "")} für ${eur(kosten)} hat bisher kaum Kunden gebracht.`);
      } else v.taten.push("Für ein neues Land fehlte das Geld in der Kasse.");
    }
    if (v.art === "zukauf" && alter % VORSTAND.kauf.pause === 5) {
      const preis = roundTo(Math.min(s.metrics.cash * VORSTAND.kauf.kasse, companyValue(s) * VORSTAND.kauf.wert), 10_000);
      if (preis >= VORSTAND.kauf.min) {
        const sec = SECTORS.find((x) => x.sector === s.sector) ?? pickOf(r, SECTORS);
        const name = `${pickOf(r, sec.mittelstand).name[0]}${pickOf(r, LAST)}`;
        const ok = r() < 0.78;
        const ebitda = (preis / VORSTAND.kauf.mal / 12) * (ok ? 1 : 0.4);
        const umsatz = preis / VORSTAND.kauf.mal / 12 / VORSTAND.kauf.marge;
        const m = s.metrics;
        const summe = m.revenue + umsatz;
        s = applyDelta(s, { morale: ok ? 0 : -5 });
        s = {
          ...s,
          metrics: { ...s.metrics, cash: m.cash - preis, revenue: summe, opex: Math.round(m.opex + umsatz * m.grossMargin - ebitda), team: m.team + Math.max(3, Math.round((umsatz * 12) / 170_000)) },
          kaeufe: [...(s.kaeufe ?? []), { id: `v-${s.id}-${state.month}`, name, art: "vorstand", month: state.month, ev: preis }],
        };
        v.taten.push(ok ? `${name} für ${eur(preis)} gekauft, das Team bleibt an Bord.` : `${name} für ${eur(preis)} gekauft. Die Zahlen waren schöner als die Wirklichkeit, wir räumen noch auf.`);
        notes.push(`${s.name} kauft ${name} für ${eur(preis)}.`);
      } else v.taten.push("Für einen Zukauf war zu wenig Geld in der Kasse.");
    }
    if (alter % 12 === 0) {
      const mehr = s.metrics.revenue / Math.max(1, v.vorher.umsatz) - 1;
      if (v.art === "wachstum") s = { ...s, push: [...(s.push ?? []).filter((p) => p.id !== "vorstand"), { id: "vorstand", month: state.month, left: 12, growth: jung(s) ? 0.005 : 0.002 }] };
      ctx.mail({
        kind: "founder",
        from: `${v.name}, Vorstand`,
        subject: `${s.name}: Mein Jahr in Zahlen`,
        body: `Der Umsatz liegt bei ${eur(s.metrics.revenue)} im Monat, ${mehr >= 0 ? "ein Plus" : "ein Minus"} von ${Math.abs(mehr * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % in zwölf Monaten. ${Math.round(s.metrics.team).toLocaleString("de-DE")} Leute arbeiten hier, vor einem Jahr waren es ${v.vorher.leute.toLocaleString("de-DE")}.${v.taten.length > 0 ? ` ${v.taten.slice(-3).join(" ")}` : ""} Bist du mit der Richtung nicht zufrieden, kannst du sie auf der Seite der Firma unter „Zahlen“ ändern.`,
        startupId: s.id,
      });
      v.vorher = { umsatz: Math.round(s.metrics.revenue), leute: Math.round(s.metrics.team) };
      v.taten = [];
    }
    ctx.replace(arbeitMonat(ctx, s, v, notes));
  }
}

const weiblich = (name: string) => ["Katharina", "Miriam", "Leyla", "Annika", "Johanna"].includes(name.split(" ")[0]!);

export interface VorstandView {
  sperre: string | null;
  heute?: { name: string; label: string; text: string; seit: number; gehalt: number; taten: string[]; abfindung: number; figur: Figur; arbeit: ArbeitView };
  wahl: { figur: Figur; art: VorstandArt; name: string; vorher: string; label: string; text: string; folge: string }[];
  gehalt: number;
}

export function vorstandView(state: GameState, s: Startup): VorstandView | null {
  if (s.status !== "active" || s.corporate || (!s.vorstand && companyValue(s) < VORSTAND.ab * 0.6)) return null;
  const v = s.vorstand;
  return {
    sperre: vorstandSperre(s),
    ...(v ? { heute: { name: v.name, label: RICHTUNG[v.art].label, text: RICHTUNG[v.art].text, seit: v.seit, gehalt: v.gehalt, taten: v.taten, abfindung: v.gehalt * VORSTAND.abfindung, figur: gesichtVon(state, v.name, weiblich(v.name)), arbeit: arbeitView(state, s) } } : {}),
    wahl: vorstandKandidaten(state, s).filter((k) => k.art !== v?.art).map((k) => ({ ...k, ...RICHTUNG[k.art], figur: gesichtVon(state, k.name, weiblich(k.name)) })),
    gehalt: vorstandGehalt(s),
  };
}
