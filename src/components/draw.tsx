import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import css from "./metrics.module.css";
import { cx } from "./ui";

/** The site's drawn glass blocks: used by the PM metrics everywhere, and by the phone version of the 3D sections. */

export const after = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
/** Rounded, so the server and the browser write the same number. */
export const round = (n: number) => Math.round(n * 100) / 100;
export const tones = css;

/** A glass block seen from slightly above; x, y is the top left of its front face. */
export function Block({ x, y, w, h, d = 6, tone = css.blue }: { x: number; y: number; w: number; h: number; d?: number; tone?: string }) {
  const up = round(d * 0.6);
  return (
    <g className={tone}>
      <path className={css.top} d={`M${x} ${y}l${d} ${-up}h${w}l${-d} ${up}z`} />
      <path className={css.side} d={`M${x + w} ${y}l${d} ${-up}v${h}l${-d} ${up}z`} />
      <rect className={css.front} x={x} y={y} width={w} height={h} />
    </g>
  );
}

/** Needs the gradients that Metrics puts on the page. */
export function Glow({ x, y, r }: { x: number; y: number; r: number }) {
  return <circle cx={x} cy={y} r={r} fill="url(#metric-glow)" />;
}

/** Points on a ring, clockwise from the top. */
export const ring = (n: number, rx: number, ry = rx, cx0 = 100, cy0 = 42) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: round(cx0 + Math.sin(a) * rx), y: round(cy0 - Math.cos(a) * ry), deg: round((i / n) * 360) };
  });

type V = [number, number, number];
/** The core: an 80-facet ball, the front half of it as flat glass facets. */
const FACETS = (() => {
  const f = (1 + Math.sqrt(5)) / 2, unit = ([x, y, z]: V): V => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  };
  const turn = ([x, y, z]: V): V => {
    const a = 0.5, b = 0.35, x1 = x * Math.cos(a) + z * Math.sin(a), z1 = z * Math.cos(a) - x * Math.sin(a);
    return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)];
  };
  const p = ([[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]] as V[]).map((v) => turn(unit(v)));
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = (a: V, b: V) => unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  return faces
    .flatMap(([i, j, k]) => {
      const a = p[i], b = p[j], c = p[k], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]];
    })
    .map((t) => {
      const n = unit([t[0][0] + t[1][0] + t[2][0], t[0][1] + t[1][1] + t[2][1], t[0][2] + t[1][2] + t[2][2]]);
      // Light from above; facets near the rim are deeper blue
      return { d: `M${t.map((v) => `${round(v[0] * 44 + 50)} ${round(50 - v[1] * 44)}`).join("L")}z`, z: n[2], light: Math.max(0, n[1] * 0.7 + n[2] * 0.35 - n[0] * 0.2) };
    })
    .filter((x) => x.z > 0.02);
})();

export function Gem({ className, good }: { className?: string; good?: boolean }) {
  return (
    <span aria-hidden className={cx("gem", good && "gem-good", className)}>
      <i />
      <svg viewBox="0 0 100 100">
        {FACETS.map((x, i) => (
          <path key={i} d={x.d} style={{ fillOpacity: round(0.1 + x.light * 0.42) }} />
        ))}
      </svg>
      <b />
    </span>
  );
}

/** A drawing that only moves while it is on screen. */
export function Scene({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(([e]) => void (el.dataset.on = String(e.isIntersecting)), { rootMargin: "40px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden data-on="false" className={cx("scene", className)} {...rest}>
      {children}
    </div>
  );
}
