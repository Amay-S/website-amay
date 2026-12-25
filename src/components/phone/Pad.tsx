import { round, Scene, tones as t } from "../draw";
import { cx } from "../ui";

/** One flat ring of glass blocks seen from slightly above. */
const segments = (n: number, r: number, deep: number, high: number, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.08) / n) * Math.PI * 2 + turn, b = ((i + 0.92) / n) * Math.PI * 2 + turn;
    const at = (g: number, rad: number, up = 0) => `${round(150 + Math.cos(g) * rad)} ${round(60 + Math.sin(g) * rad * 0.36 - up)}`;
    const front = Math.sin((a + b) / 2) > 0, rim = front ? r : r - deep;
    return { i, y: Math.sin((a + b) / 2), top: `M${at(a, r, high)}L${at(b, r, high)}L${at(b, r - deep, high)}L${at(a, r - deep, high)}z`, side: `M${at(a, rim, high)}L${at(b, rim, high)}L${at(b, rim)}L${at(a, rim)}z` };
  }).sort((p, q) => p.y - q.y);
const RINGS = [segments(20, 124, 24, 8), segments(16, 82, 17, 10, 0.1)];

/** Contact: the launch pad. While the core is away its blocks light up one after the other. */
export default function Pad({ flying, shipped }: { flying: boolean; shipped: boolean }) {
  return (
    <Scene className={cx("pad absolute left-1/2 top-[52%] mt-3 w-[min(100%,20rem)] -translate-x-1/2", flying && "pad-on")}>
      <svg viewBox="0 0 300 116" className="block w-full overflow-visible">
        <ellipse cx={150} cy={58} rx={120} ry={44} fill="url(#metric-glow)" opacity={0.7} />
        {RINGS.map((r, k) => (
          <g key={k} className={shipped ? t.good : k ? t.cyan : t.blue}>
            {r.map((s) => (
              <g key={s.i} className="pad-block" style={{ animationDelay: `${s.i * 35 + k * 60}ms` }}>
                <path className={t.side} d={s.side} />
                <path className={t.front} d={s.top} />
              </g>
            ))}
          </g>
        ))}
      </svg>
      <i className="pad-wave" />
    </Scene>
  );
}
