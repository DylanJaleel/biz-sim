import type { GameState } from "./types";
import type { TaxKind, TaxSubject } from "./tax-types";
import { ABROAD, ADVISOR, DEBT_LABEL, KIND_LABEL, TAX, advisorFee, dateText, deadlineOf, fileable, holdingsOf, isWithheld, owed, prepaid, rateOf, rawTax, subjectName, taxDates, taxRead, taxTotal, taxYearOf } from "./tax";
import { contactRead, personOf } from "./network";

// Die Seite „Steuern“: was dieses Jahr anfällt, was offen ist, was als Nächstes kommt.

export interface TaxViewLine {
  kind: TaxKind;
  label: string;
  gross: number;
  tax: number;
  withheld: boolean;
  /** Effektiver Satz auf den Gewinn, in Prozent. */
  rate: number;
}

export interface TaxViewSubject {
  id: TaxSubject;
  name: string;
  lines: TaxViewLine[];
  withheld: number;
  /** Mit dem Bescheid fällig: veranlagte Steuer dieses Jahres. */
  assessed: number;
  prepaid: number;
}

export interface TaxView {
  year: number;
  period: string;
  subjects: TaxViewSubject[];
  withheld: number;
  assessed: number;
  prepaid: number;
  /** Vorauszahlung je Quartal (alle Steuerpflichtigen). */
  quarter: number;
  dates: { when: string; text: string; amount?: number; tone: "due" | "soon" | "info" }[];
  debts: { id: string; label: string; open: number; surcharge: number; due: string; overdue: boolean }[];
  open: number;
  surcharges: number;
  late: number;
  fileable: { year: number; deadline: string; late: boolean }[];
  advisor: { on: boolean; met: boolean; name: string; fee: number; cut: number };
  history: { year: number; by: string; tax: number; saved: number; late: number; pending: boolean }[];
  total: number;
  lossPot: number;
  holdings: number;
  /** Wohnsitz im Ausland nach einem Wegzug. */
  abroad: { name: string; text: string } | null;
}

const BY: Record<string, string> = { self: "selbst erklärt", advisor: "Steuerberatung", estimate: "geschätzt" };

export function taxView(state: GameState): TaxView {
  const t = taxRead(state);
  const year = taxYearOf(state.month);
  const y = t.years.find((x) => x.year === year);
  const ids = new Set<TaxSubject>(["p", ...holdingsOf(state).map((h) => h.id)]);
  for (const l of y?.lines ?? []) ids.add(l.subject);
  const subjects: TaxViewSubject[] = [...ids].map((id) => {
    const lines = (y?.lines ?? [])
      .filter((l) => l.subject === id)
      .map((l) => ({ kind: l.kind, label: KIND_LABEL[l.kind], gross: Math.round(l.gross), tax: Math.round(l.tax), withheld: isWithheld(l.kind), rate: l.gross > 0 ? (l.tax / l.gross) * 100 : rateOf(l.kind) * 100 }));
    return {
      id,
      name: subjectName(state, id),
      lines,
      withheld: lines.filter((l) => l.withheld).reduce((a, l) => a + Math.max(0, l.tax), 0),
      assessed: y ? rawTax(y, id) : 0,
      prepaid: prepaid(t, year, id),
    };
  });
  const open = t.debts.filter((d) => owed(d) > 0);
  const contact = contactRead(state, "steuer");
  return {
    year,
    period: year === 1 ? "Oktober bis Dezember" : "Januar bis Dezember",
    subjects: subjects.filter((s) => s.id === "p" || s.lines.length > 0 || s.prepaid > 0),
    withheld: subjects.reduce((a, s) => a + s.withheld, 0),
    assessed: subjects.reduce((a, s) => a + s.assessed, 0),
    prepaid: subjects.reduce((a, s) => a + s.prepaid, 0),
    quarter: Object.values(t.prepay ?? {}).reduce((a, v) => a + v, 0),
    dates: taxDates(state, 12).map((d) => ({ when: dateText(d.month, d.day), text: d.text, amount: d.amount, tone: d.tone })),
    debts: open.map((d) => ({
      id: d.id,
      label: `${DEBT_LABEL[d.kind]} Jahr ${d.year} · ${subjectName(state, d.subject)}`,
      open: Math.round(d.open),
      surcharge: Math.round(d.surcharge),
      due: dateText(d.due, 10),
      overdue: d.due <= state.month,
    })),
    open: Math.round(open.reduce((a, d) => a + owed(d), 0)),
    surcharges: Math.round(open.reduce((a, d) => a + d.surcharge, 0)),
    late: Math.round(t.years.filter((x) => x.assessed === undefined).reduce((a, x) => a + (x.late ?? 0), 0)),
    fileable: fileable(state).map((x) => ({ year: x.year, deadline: dateText(deadlineOf(x.year), 31), late: state.month > deadlineOf(x.year) })),
    advisor: { on: t.advisor !== undefined, met: contact.met, name: personOf(state, contact).name, fee: advisorFee(state), cut: ADVISOR.cut * 100 },
    history: t.years
      .filter((x) => x.filed !== undefined)
      .map((x) => ({
        year: x.year,
        by: BY[x.by ?? "self"] ?? "",
        tax: Math.round(Object.values(x.result ?? {}).reduce((a, v) => a + v, 0) || [...ids].reduce((a, s) => a + rawTax(x, s), 0)),
        saved: x.saved ?? 0,
        late: x.late ?? 0,
        pending: x.assessed === undefined,
      }))
      .reverse(),
    total: taxTotal(state),
    lossPot: Math.round(t.lossPot ?? 0),
    holdings: holdingsOf(state).length,
    abroad: t.abroad ? { name: ABROAD[t.abroad.country].name, text: ABROAD[t.abroad.country].text } : null,
  };
}

/** Rates as the page explains them, in percent. */
export const TAX_RATES = {
  flat: TAX.flat * 100,
  stake: TAX.partial * TAX.top * 100,
  holding: TAX.taxable8b * TAX.corp * 100,
  corp: TAX.corp * 100,
  kst: TAX.kst * 100,
};
