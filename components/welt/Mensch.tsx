import type { Figur } from "@/lib/game/fall-regeln";

const BILD = { "-1": "kuehl", 0: "neutral", 1: "froh" } as const;

/** Ein Mensch, der dir gegenübersteht. Die drei Mienen liegen übereinander, damit der Wechsel weich ist. */
export function Mensch({ id, laune, className = "mensch", privat = false }: { id: Figur; laune: -1 | 0 | 1; className?: string; /** In Freizeitkleidung statt im Anzug. */ privat?: boolean }) {
  return (
    <div className={className} aria-hidden="true">
      {([0, 1, -1] as const).map((l) => (
        // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
        <img key={l} src={`/welt/leute/${privat ? "frei-" : ""}${id}-${BILD[l]}.webp`} alt="" className={l === laune ? "is-da" : undefined} />
      ))}
    </div>
  );
}
