"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { BuyerSelect, buyerFunds } from "@/components/mna/BuyerSelect";
import { ACTION_DAYS } from "@/lib/game/config";
import type { Buyers } from "@/lib/game/holdco";
import type { ShareOffer } from "@/lib/game/types";
import { fmtPct } from "./holders";

/** Ein Mitgesellschafter bietet dir Anteile an: privat kaufen oder über die Holding. */
export function ShareOfferRow({ offer: o, buyers, revision }: { offer: ShareOffer; buyers: Buyers; revision: number }) {
  const [payer, setPayer] = useState(buyers.start);
  const missing = o.price - buyerFunds(buyers, payer);
  return (
    <>
      <div className="offer">
        <span>
          <b>{o.sellerName}</b> verkauft {fmtPct(o.pct)} für {eur(o.price)}
          <small className="muted"> · gilt bis Ende nächsten Monats</small>
          {missing > 0 && <small className="neg"> · es fehlen {eur(missing)}</small>}
        </span>
        <ActionButton action={{ type: "buyShares", offerId: o.id, payer }} revision={revision} days={ACTION_DAYS.buyShares} size="sm" variant="primary" disabled={missing > 0}>
          Kaufen
        </ActionButton>
      </div>
      <BuyerSelect revision={revision} buyers={buyers} value={payer} onChange={setPayer} amount={o.price} moves />
    </>
  );
}
