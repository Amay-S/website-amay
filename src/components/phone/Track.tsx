import { Block, Gem, Scene, tones as t } from "../draw";
import { cx } from "../ui";

/** Experience: the ring around the core, one module per achievement. A released one drifts out of its place. */
export function RoleRing({ locked }: { locked: boolean[] }) {
  const n = locked.length, full = locked.every(Boolean);
  return (
    <Scene className="absolute left-1/2 top-1/2 h-[9.5rem] w-[9.5rem] -translate-x-1/2 -translate-y-1/2 short:h-[7.5rem] short:w-[7.5rem]">
      <div className="spin-slow absolute inset-0">
        {locked.map((on, i) => (
          <span key={i} className="absolute inset-0" style={{ transform: `rotate(${(i / n) * 360}deg)` }}>
            <span className={cx("absolute left-1/2 top-0 -ml-[1.05rem] w-[2.1rem] transition-[transform,opacity] duration-700", !on && "-translate-y-3 opacity-30")}>
              <svg viewBox="0 0 34 20" className="block overflow-visible">
                <Block x={2} y={5} w={27} h={12} d={5} tone={full ? t.good : on ? t.cyan : t.quiet} />
              </svg>
            </span>
          </span>
        ))}
      </div>
      <Gem good={full} className="absolute inset-[24%]" />
    </Scene>
  );
}

/** The track under both stations, with a light running along it. */
export function Track({ role }: { role: number }) {
  return (
    <Scene className="absolute inset-x-0 bottom-0 h-12 overflow-hidden">
      <div className="absolute inset-x-0 top-5 h-4 border-y-2 border-[rgb(var(--accent-rgb)/0.55)]" style={{ background: "repeating-linear-gradient(90deg, rgb(var(--accent-rgb) / 0.22) 0 5px, transparent 5px 15px)" }} />
      <div className="run absolute inset-x-0 top-[1.35rem]">
        <i className="block h-3 w-10 rounded-full" style={{ background: "radial-gradient(closest-side, var(--accent-2), transparent)" }} />
      </div>
      {[25, 75].map((x, i) => (
        <svg key={x} viewBox="0 0 120 40" className={cx("absolute bottom-1 h-10 w-[7.5rem] -translate-x-1/2 overflow-visible transition-opacity duration-500", role !== i && "opacity-45")} style={{ left: `${x}%` }}>
          <Block x={4} y={18} w={98} h={13} d={12} tone={role === i ? t.cyan : t.blue} />
          <Block x={24} y={11} w={62} h={6} d={9} tone={role === i ? t.cyan : t.blue} />
        </svg>
      ))}
    </Scene>
  );
}
