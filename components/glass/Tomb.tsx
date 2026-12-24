/** One compartment of the cabinet: the piece in its light, or the niche waiting for it with a faint outline. */
export function Tomb({ id, locked, fresh, eager }: { id: string; locked?: boolean; fresh?: boolean; eager?: boolean }) {
  return (
    <span className={["tomb", fresh ? "is-new" : ""].join(" ").trim()} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img src={`/boardroom/tomb/${locked ? "leer" : id}.webp`} alt="" width={720} height={810} loading={eager ? "eager" : "lazy"} decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      {locked && <img className="tomb__umriss" src={`/boardroom/tomb/${id}.webp`} alt="" loading="lazy" decoding="async" />}
    </span>
  );
}

export function sceneStyle(image: string): React.CSSProperties {
  return { ["--scene" as string]: `url(/boardroom/${image}.webp)` };
}
