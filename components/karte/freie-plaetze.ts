import { useLayoutEffect, type RefObject } from "react";
import { ordne } from "@/lib/karte-ordnung";

/** Misst alle Nadeln im Feld und gibt jeder samt Schild einen freien Platz. Wichtige zuerst: Städte, was dich ruft, dann der Rest. */
export function useFreiePlaetze(feld: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const f = feld.current;
    const r = f?.parentElement;
    if (!f || !r) return;
    const o = f.getBoundingClientRect();
    const relativ = (e: Element) => {
      const q = e.getBoundingClientRect();
      return [q.left - o.left, q.top - o.top, q.right - o.left, q.bottom - o.top] as const;
    };
    const rang = (e: Element) => (e.matches(".ist-an") ? 0 : e.matches(".stadttor") ? 1 : e.matches(".ist-ruf") ? 2 : 3);
    const alle = [...f.querySelectorAll<HTMLElement>(".stadttor, .nadel")].sort((a, b) => rang(a) - rang(b));
    for (const e of alle) {
      e.style.margin = "0";
      delete e.dataset.ohne;
    }
    const platz = ordne(
      alle.map((e) => {
        const q = relativ(e);
        const t = e.querySelector("span");
        return { x: (q[0] + q[2]) / 2, y: (q[1] + q[3]) / 2, d: e.querySelector("i")?.offsetWidth ?? 20, b: t?.offsetWidth ?? 0, h: t?.offsetHeight ?? 0 };
      }),
      [4, 4, f.clientWidth - 4, f.clientHeight - 4],
      [...r.querySelectorAll(".karte__wahl, .karte__zoom, .stadt__zurueck")].map(relativ),
    );
    alle.forEach((e, i) => {
      const p = platz[i]!;
      e.style.margin = `${p.dy}px 0 0 ${p.dx}px`;
      e.dataset.seite = p.seite;
      if (p.ohne) e.dataset.ohne = "";
    });
  });
}
