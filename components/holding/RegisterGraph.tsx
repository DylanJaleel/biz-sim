import Link from "next/link";
import { monthLabel } from "@/lib/game/config";
import { otherHoldings, type StructureCompany, type StructureHolding, type StructureView } from "@/lib/game/holdco";
import type { AuszugView, KontoLage } from "@/lib/game/konto";
import { dateText } from "@/lib/game/tax";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { AssignCompany, MoneyDesk } from "./HoldingControls";

// Register-Graph: du oben, darunter deine Holdings, privat gehaltene Firmen und der Fonds,
// unter jeder Holding ihre Beteiligungen. Die Linien tragen die Anteile.
// Aufgebaut aus verschachtelten Listen: Screenreader lesen ihn als Baum.

const q = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

function CompanyNode({ c, month }: { c: StructureCompany; month: number }) {
  const href = c.kind === "startup" ? `/firma/${c.id}` : `/plattform/${c.id}`;
  return (
    <li className="hg-kid">
      <span className="hg-edge" aria-label={`Anteil ${q(c.stake)}`}>
        {q(c.stake)}
      </span>
      <Link href={href} className={`hg-node hg-node--${c.kind}`}>
        <b className="hg-node__name">{c.name}</b>
        <small>
          {c.label}
          {c.addons > 0 ? ` · ${c.addons} Zukäufe` : ""}
        </small>
        <small>Dein Anteil {eur(c.value)}</small>
        {c.coOwners.length > 0 && (
          <small className="hg-node__co">
            Mit am Tisch: {c.coOwners.slice(0, 2).map((o) => `${o.name} ${q(o.pct)}${o.veto ? " (Veto)" : ""}`).join(", ")}
            {c.coOwners.length > 2 ? ` +${c.coOwners.length - 2}` : ""}
          </small>
        )}
        {c.bank && (
          <small className={c.bank.leverage > c.bank.limit ? "neg" : undefined}>
            Bank {eur(c.bank.amount)} · {c.bank.leverage.toLocaleString("de-DE", { maximumFractionDigits: 1 })}× EBITDA
          </small>
        )}
        {c.lock && (
          <span className="hg-badge hg-badge--lock" title="Sperrfrist nach § 22 UmwStG">
            Sperrfrist bis {dateText(c.lock.until)}
            {c.lock.gain > 0 && month < c.lock.until ? ` · ${eur(c.lock.gain)} würden privat nachversteuert` : ""}
          </span>
        )}
      </Link>
    </li>
  );
}

interface GraphProps {
  v: StructureView;
  revision: number;
  month: number;
  geld: Record<string, { auszuege: AuszugView[]; lage: KontoLage }>;
}

function kindLabel(h: StructureHolding): string {
  if (h.family) return "Familienholding (vermögensverwaltend)";
  if (h.lux) return h.lux.substance ? "Luxemburg, mit Substanz" : "Luxemburg, ohne Substanz";
  return h.zwischen ? "Zwischenholding" : "Beteiligungsholding";
}

function HoldingBranch({ h, v, revision, month }: { h: StructureHolding } & Omit<GraphProps, "geld">) {
  const subs = v.holdings.filter((x) => x.parent?.id === h.id);
  const empty = h.companies.length === 0 && subs.length === 0;
  return (
    <li className="hg-branch">
      <span className="hg-edge" aria-label="Anteil 100 %">
        100 %
      </span>
      <div className={`hg-node hg-node--holding${h.buyer ? " hg-node--buyer" : ""}${h.family ? " hg-node--family" : ""}${h.lux ? " hg-node--lux" : ""}`}>
        <b className="hg-node__name">{h.name}</b>
        <small>
          {kindLabel(h)} · seit {monthLabel(h.since)}
        </small>
        <small>
          Konto {eur(h.cash)}
          {h.depot > 0 ? ` · Depot ${eur(h.depot)}` : ""}
          {h.estate.count > 0 ? ` · ${h.estate.count === 1 ? "1 Immobilie" : `${h.estate.count} Immobilien`} ${eur(h.estate.equity)}` : ""}
        </small>
        <small>
          Gewinnrücklage {eur(h.profit)} · Einlagen {eur(h.einlage)}
          {h.owed > 0 && ` · geliehen ${eur(h.owed)}`}
          {h.lent > 0 && ` · verliehen ${eur(h.lent)}`}
        </small>
        {h.perks.length > 0 && <small>Konsum: {h.perks.map((p) => p.label).join(", ")}</small>}
        {h.buyer && <span className="hg-badge">kauft neue Beteiligungen</span>}
        {h.lux && !h.lux.substance && <span className="hg-badge hg-badge--lock">Ohne Substanz: Erträge werden dir zugerechnet</span>}
      </div>
      <div className="hg-tools">
        <AssignCompany holdingId={h.id} holdingName={h.name} options={v.assignable} revision={revision} cost={v.holding.assign} days={v.holding.assignDays} />
        {v.family && !h.family && !h.parent && (
          <ActionButton action={{ type: "holding", move: "attach", holdingId: h.id }} revision={revision} size="sm" days={v.holding.assignDays} disabled={Boolean(h.attach)}>
            {`Unter die ${v.family.name} hängen`}
          </ActionButton>
        )}
        {!v.family && !h.zwischen && !h.parent && (
          <ActionButton action={{ type: "holding", move: "family", holdingId: h.id }} revision={revision} size="sm" variant="ghost">
            Zur Familienholding machen
          </ActionButton>
        )}
        {h.lux && (
          <Link href={`/karte?ort=${h.id}`} className={h.lux.substance ? "btn btn--sm" : "btn btn--sm btn--primary"}>
            {h.lux.substance ? "Büro in Luxemburg" : "Büro in Luxemburg aufbauen"}
          </Link>
        )}
        {!h.zwischen && !h.buyer && !h.lux && (
          <ActionButton action={{ type: "holding", move: "buyer", holdingId: h.id }} revision={revision} size="sm" variant="ghost">
            Neue Käufe über diese Holding
          </ActionButton>
        )}
        <a href={`#geld-${h.id}`} className="btn btn--sm">
          Konto und Geld
        </a>
      </div>
      {!empty ? (
        <ul className="hg-kids" aria-label={`Beteiligungen der ${h.name}`}>
          {subs.map((x) => (
            <HoldingBranch key={x.id} h={x} v={v} revision={revision} month={month} />
          ))}
          {h.companies.map((c) => (
            <CompanyNode key={c.id} c={c} month={month} />
          ))}
        </ul>
      ) : (
        <p className="hg-empty">{h.family ? "Hänge deine anderen Holdings hierunter." : "Noch keine Beteiligung."}</p>
      )}
    </li>
  );
}

export function RegisterGraph({ v, revision, month, geld }: GraphProps) {
  const branches = v.holdings.filter((h) => !h.parent).length + (v.privat.length > 0 ? 1 : 0) + (v.fund ? 1 : 0) + (v.corporate ? 1 : 0) + 1;
  return (
    <div className={`hg hg--n${branches > 5 ? "many" : branches}`}>
      <ul className="hg-tree" aria-label="Register-Graph deiner Gesellschaften">
        <li className="hg-rootitem">
          <div className="hg-node hg-node--root">
            <b className="hg-node__name">Du</b>
            <small>Privatvermögen {eur(v.worth)}</small>
            <small>Konto {eur(v.cash)}</small>
            {v.founded && <span className="hg-badge">Family Office</span>}
          </div>
          <ul className="hg-branches">
            {v.holdings
              .filter((h) => !h.parent)
              .map((h) => (
                <HoldingBranch key={h.id} h={h} v={v} revision={revision} month={month} />
              ))}
            {v.privat.length > 0 && (
              <li className="hg-branch hg-branch--private">
                <span className="hg-edge hg-edge--plain">direkt</span>
                <div className="hg-node hg-node--group">
                  <b className="hg-node__name">Privat gehalten</b>
                  <small>Verkauf: 60 % des Gewinns zum persönlichen Satz, rund 28 %</small>
                </div>
                <ul className="hg-kids" aria-label="Privat gehaltene Beteiligungen">
                  {v.privat.map((c) => (
                    <CompanyNode key={c.id} c={c} month={month} />
                  ))}
                </ul>
              </li>
            )}
            {v.fund && (
              <li className="hg-branch hg-branch--fund">
                <span className="hg-edge hg-edge--plain">verwaltet</span>
                <Link href="/fonds" className="hg-node hg-node--fund">
                  <b className="hg-node__name">{v.fund.name}</b>
                  <small>Fonds · {eur(v.fund.size)} Zusagen · du bekommst Gebühr und Carry</small>
                </Link>
                {v.viaFund.length > 0 && (
                  <ul className="hg-kids" aria-label="Beteiligungen des Fonds">
                    {v.viaFund.map((c) => (
                      <li key={c.id} className="hg-kid">
                        <span className="hg-edge" aria-label={`Fondsanteil ${q(c.fundPct)}`}>
                          {q(c.fundPct)}
                        </span>
                        <Link href={c.kind === "startup" ? `/firma/${c.id}` : `/plattform/${c.id}`} className="hg-node">
                          <b className="hg-node__name">{c.name}</b>
                          <small>{c.label}</small>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )}
            {v.corporate && (
              <li className="hg-branch hg-branch--seat">
                <span className="hg-edge hg-edge--plain">Mandat</span>
                <Link href={`/firma/${v.corporate.id}`} className="hg-node hg-node--seat">
                  <b className="hg-node__name">{v.corporate.name}</b>
                  <small>Aufsichtsrat · keine Anteile</small>
                </Link>
              </li>
            )}
            <li className="hg-branch hg-branch--new">
              <span className="hg-edge hg-edge--plain">neu</span>
              <div className="hg-node hg-node--ghost">
                <b className="hg-node__name">Neue Holding GmbH</b>
                <small>
                  Notar {eur(v.holding.notary)} + Stammkapital {eur(v.holding.capital)} · {v.holding.days} Tage · {eur(v.holding.upkeep)} Abschluss im Jahr
                </small>
                {v.holding.blocker ? (
                  <small className="neg">{v.holding.blocker}</small>
                ) : (
                  <>
                    {!v.family && (
                      <ActionButton action={{ type: "holding", move: "found", variant: "family" }} revision={revision} days={v.holding.days} size="sm" variant="primary">
                        Familienholding gründen
                      </ActionButton>
                    )}
                    <ActionButton action={{ type: "holding", move: "found" }} revision={revision} days={v.holding.days} size="sm" variant={v.family ? "primary" : "ghost"}>
                      Holding gründen
                    </ActionButton>
                    {!v.lux.blocker && (
                      <ActionButton action={{ type: "holding", move: "found", variant: "lu" }} revision={revision} days={v.lux.days} size="sm" variant="ghost">
                        {`In Luxemburg gründen (${eur(v.lux.notary + v.lux.capital)})`}
                      </ActionButton>
                    )}
                  </>
                )}
              </div>
            </li>
          </ul>
        </li>
      </ul>
      {v.holdings.length > 0 && (
        <MoneyDesk
          revision={revision}
          items={v.holdings.map((h) => ({
            ...geld[h.id]!,
            geliehen: h.owed,
            verliehen: h.lent,
            others: otherHoldings(v.holdings, h.id),
            holdingId: h.id,
            holdingName: h.name,
            cash: h.cash,
            depot: h.depot,
            privateCash: v.cash,
            distributable: h.distributable,
            profit: h.profit,
            einlage: h.einlage,
            payout: h.payout,
          }))}
        />
      )}
    </div>
  );
}
