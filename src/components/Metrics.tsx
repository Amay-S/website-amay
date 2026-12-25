"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { pmMetrics } from "@/lib/site";
import css from "./metrics.module.css";
import { cx } from "./ui";

const after = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
/** Rounded, so the server and the browser write the same number. */
const round = (n: number) => Math.round(n * 100) / 100;

/** A glass block seen from slightly above; x, y is the top left of its front face. */
function Block({ x, y, w, h, d = 6, tone = css.blue }: { x: number; y: number; w: number; h: number; d?: number; tone?: string }) {
  const up = round(d * 0.6);
  return (
    <g className={tone}>
      <path className={css.top} d={`M${x} ${y}l${d} ${-up}h${w}l${-d} ${up}z`} />
      <path className={css.side} d={`M${x + w} ${y}l${d} ${-up}v${h}l${-d} ${up}z`} />
      <rect className={css.front} x={x} y={y} width={w} height={h} />
    </g>
  );
}

function Glow({ x, y, r }: { x: number; y: number; r: number }) {
  return <circle cx={x} cy={y} r={r} fill="url(#metric-glow)" />;
}

/** Points on a ring, clockwise from the top. */
const ring = (n: number, rx: number, ry = rx, cx0 = 100, cy0 = 42) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: round(cx0 + Math.sin(a) * rx), y: round(cy0 - Math.cos(a) * ry), deg: round((i / n) * 360) };
  });

/** One drawing for each metric, by its label in portfolioData.json. The drawn amounts match the numbers. */
const ART: Record<string, (value: string) => ReactNode> = {
  // Four lanes with work moving along each
  "Concurrent workstreams": () =>
    [142, 98, 158, 120].map((x, i) => {
      const y = 15 + i * 19;
      return (
        <g key={x}>
          <path className={css.faint} d={`M10 ${y}H190`} />
          <path className={cx(css.line, css.grow, i % 2 ? css.cyan : css.blue)} style={after(i * 130)} d={`M10 ${y}H${x}`} />
          <g className={css.move} style={{ ...after(i * 130), "--from": `${10 - x}px` } as CSSProperties}>
            <Block x={x} y={y - 4} w={20} h={9} d={5} tone={i % 2 ? css.cyan : css.blue} />
          </g>
        </g>
      );
    }),
  // Seven days, round and round
  "Sprint cadence": () => (
    <>
      <Glow x={100} y={42} r={34} />
      {ring(7, 29).map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.deg})`}>
          <g className={css.show} style={after(i * 200)}>
            <Block x={-10} y={-4} w={18} h={9} d={3} tone={i > 4 ? css.quiet : css.cyan} />
          </g>
        </g>
      ))}
    </>
  ),
  // Releases arrive on a line that never breaks
  "Release downtime": () => (
    <>
      {[28, 70, 112, 154].map((x, i) => (
        <g key={x} className={css.show} style={after(250 + i * 420)}>
          <Block x={x} y={43} w={18} h={18} />
        </g>
      ))}
      <path className={cx(css.line, css.good)} strokeWidth={2} d="M10 62H190" />
      <g className={css.pass}>
        <Glow x={10} y={62} r={13} />
        <circle className={css.good} cx={10} cy={62} r={3} fill="currentColor" />
      </g>
    </>
  ),
  // One build climbs from UAT to staging to production
  "Release environments": () => (
    <>
      {[0, 1, 2].map((i) => (
        <Block key={i} x={14 + i * 62} y={66 - i * 12} w={46} h={8 + i * 12} d={8} tone={i === 2 ? css.cyan : css.quiet} />
      ))}
      <g className={css.hops}>
        <Glow x={164} y={30} r={24} />
        <Block x={151} y={20} w={20} h={18} tone={css.cyan} />
      </g>
    </>
  ),
  // The second bar is the first one plus a fifth
  "Data integrity gain": () => (
    <>
      <Block x={56} y={29} w={30} h={45} d={8} tone={css.quiet} />
      <Block x={112} y={29} w={30} h={45} d={8} />
      <path className={css.faint} strokeDasharray="3 4" d="M30 29H176" />
      <g className={cx(css.grow, css.up)} style={after(500)}>
        <Block x={112} y={20} w={30} h={9} d={8} tone={css.good} />
      </g>
    </>
  ),
  // The ring closes completely
  "QA validation": () => (
    <>
      <Glow x={100} y={42} r={34} />
      <circle className={css.faint} cx={100} cy={42} r={30} style={{ strokeWidth: 7, opacity: 0.6 }} />
      <circle className={cx(css.line, css.fill, css.cyan)} cx={100} cy={42} r={30} pathLength={1} strokeDasharray="1 1" transform="rotate(-90 100 42)" style={{ strokeWidth: 7, strokeLinecap: "butt" }} />
      <g className={css.show} style={after(1500)}>
        <path className={cx(css.line, css.good)} style={{ strokeWidth: 3.5, strokeLinejoin: "round" }} d="M88 43l8 8 16-17" />
      </g>
    </>
  ),
  // Five customers, and room for the next
  Customers: () => (
    <>
      {ring(6, 66, 28).map((p, i, all) => {
        const next = i === all.length - 1;
        return (
          <g key={i} className={css.show} style={after(200 + i * 240)}>
            <path className={next ? css.faint : cx(css.line, css.quiet)} strokeDasharray={next ? "3 4" : undefined} d={`M100 42L${p.x} ${p.y}`} />
            {next ? (
              <circle className={css.faint} cx={p.x} cy={p.y} r={6} strokeDasharray="3 3" style={{ fill: "var(--bg)" }} />
            ) : (
              <>
                <Glow x={p.x} y={p.y} r={14} />
                <circle className={css.cyan} cx={p.x} cy={p.y} r={6} fill="url(#metric-ball)" />
              </>
            )}
          </g>
        );
      })}
      <Block x={90} y={35} w={18} h={16} />
    </>
  ),
  // One medal for each active certification
  "Active certifications": (value) => {
    const n = Number(value), gap = Math.min(37, 180 / n);
    return Array.from({ length: n }, (_, i) => {
      const x = round(100 + (i - (n - 1) / 2) * gap);
      return (
        <g key={i} className={css.show} style={after(i * 260)}>
          <path className={cx(css.front, css.blue)} d={`M${x - 7} 44l-3 25 10-6 10 6-3-25z`} />
          <Glow x={x} y={35} r={21} />
          <circle cx={x} cy={35} r={14} style={{ fill: "var(--bg)" }} />
          <circle className={cx(css.front, css.cyan)} cx={x} cy={35} r={14} />
          <circle className={cx(css.top, css.cyan)} cx={x} cy={35} r={8} />
        </g>
      );
    });
  },
};

/** The PM metrics as an open grid. Each drawing plays once in view, and again when pointed at. */
export default function Metrics() {
  const grid = useRef<HTMLDListElement>(null);

  useEffect(() => {
    const cells = [...grid.current!.children] as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          (e.target as HTMLElement).dataset.state = "play";
          io.unobserve(e.target);
        }),
      { threshold: 0.6 },
    );
    cells.forEach((el) => {
      el.dataset.state = "wait";
      io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  function replay(e: React.PointerEvent<HTMLElement>) {
    const runs = e.currentTarget.getAnimations({ subtree: true });
    // Let a run in progress finish
    if (e.currentTarget.dataset.state !== "play" || runs.some((a) => a.playState === "running")) return;
    runs.forEach((a) => {
      a.currentTime = 0;
      a.play();
    });
  }

  return (
    <>
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <radialGradient id="metric-glow">
            <stop offset="0" stopColor="var(--accent-2)" stopOpacity="0.3" />
            <stop offset="1" stopColor="var(--accent-2)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="metric-ball" cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.35" stopColor="var(--accent-2)" />
            <stop offset="1" stopColor="var(--accent-solid)" />
          </radialGradient>
        </defs>
      </svg>
      <dl ref={grid} className="grid grid-cols-2 gap-x-6 gap-y-10 sm:gap-x-10 lg:grid-cols-4 lg:gap-y-14">
        {pmMetrics.map((m) => (
          <div key={m.label} onPointerEnter={replay} className={cx(css.cell, "flex min-w-0 flex-col border-t border-border pt-5")}>
            <dt className="label text-fg-subtle">
              <svg viewBox="0 0 200 84" aria-hidden className={cx(css.art, "mb-5 max-w-[15rem]")}>
                {ART[m.label]?.(m.value)}
              </svg>
              <span className="flex min-h-[2.4em] items-end lg:min-h-0">{m.label}</span>
            </dt>
            <dd className="mt-2.5 font-display text-[clamp(1.75rem,1.4rem+1.2vw,2.4rem)] font-semibold leading-none tracking-tight text-gradient">{m.value}</dd>
            <dd className="mt-2.5 text-xs font-medium leading-relaxed text-accent">{m.detail}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
