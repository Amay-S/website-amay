import { skyLayout } from "@/three/projects/sky";
import { Gem, round, Scene } from "../draw";
import { cx } from "../ui";

/** One domain as a small cluster: a dot for every skill, joined up. */
export function Cluster({ count, index }: { count: number; index: number }) {
  const dots = Array.from({ length: count }, (_, k) => {
    const u = 1 - (2 * (k + 0.5)) / count, r = Math.sqrt(1 - u * u), a = k * 2.39996 + index;
    return { x: round(50 + Math.cos(a) * r * 38), y: round(50 - u * 38), z: Math.sin(a) * r };
  });
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="drift absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 short:h-16 short:w-16" style={{ animationDelay: `${index * -900}ms` }}>
      <circle cx={50} cy={50} r={48} fill="url(#metric-glow)" opacity={0.8} />
      <path fill="none" stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={1.4} d={`M${dots.map((d) => `${d.x} ${d.y}`).join("L")}`} />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={round(5 + d.z * 1.8)} fill="url(#metric-ball)" opacity={round(0.78 + d.z * 0.22)} />
      ))}
    </svg>
  );
}

/** Behind the names: the core, and its lines to every domain or to the skills of the open one. */
export function Lines({ w, h, open, count, pick }: { w: number; h: number; open: number | null; count: number; pick: number | null }) {
  const m = skyLayout(w, h), cx0 = w / 2, cy0 = h / 2;
  const ends = open === null ? Array.from({ length: 6 }, (_, i) => m.cluster(i)) : Array.from({ length: count }, (_, k) => {
    const p = m.spread(k, count);
    return { x: p.x, y: p.y - 14 };
  });
  return (
    <Scene className="pointer-events-none absolute inset-0">
      <svg key={open ?? "all"} viewBox={`0 0 ${w} ${h}`} className="lines absolute inset-0 h-full w-full">
        {ends.map((p, i) => (
          <path key={i} fill="none" stroke={pick === i ? "var(--accent-2)" : "var(--accent)"} strokeWidth={pick === i ? 2.4 : 1.3} strokeOpacity={pick === i ? 1 : 0.42} d={`M${cx0} ${cy0}L${round(p.x)} ${round(p.y)}`} />
        ))}
      </svg>
      <Gem className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 short:h-14 short:w-14" />
    </Scene>
  );
}

export const Star = ({ on, linked }: { on: boolean; linked: boolean }) => (
  <i aria-hidden className={cx("star absolute left-1/2 top-1 -ml-2 h-4 w-4 rounded-full transition-transform duration-300", on && "scale-150")} data-linked={linked || undefined} />
);
