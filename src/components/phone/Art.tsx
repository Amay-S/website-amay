import { Block, Glow, ring, tones as t } from "../draw";
import { cx } from "../ui";

const wait = (ms: number) => ({ animationDelay: `${ms}ms` });

/** The six focus areas, as small working models. They run while `on`. */
const FOCUS = [
  // Cloud FinOps: servers in a row, the idle ones shrink away
  <>
    {[34, 24, 42, 20, 30].map((h, i) => {
      const idle = i === 1 || i === 3;
      return (
        <g key={i} className={idle ? "a-shrink" : undefined} style={{ transformOrigin: `0 56px` }}>
          <Block x={10 + i * 16} y={56 - h} w={11} h={h} d={4} tone={idle ? t.quiet : t.cyan} />
        </g>
      );
    })}
    <path className={t.faint} d="M6 57H94" />
  </>,
  // AI/ML products: signals crossing a small network
  (() => {
    const x = [16, 50, 84], y = [[14, 32, 50], [8, 24, 40, 56], [22, 42]];
    return (
      <>
        {[0, 1].flatMap((l) => y[l].flatMap((a, i) => y[l + 1].map((b, j) => (i + j) % 2 === 0 && <path key={`${l}${i}${j}`} className={cx(t.line, t.quiet)} style={{ strokeWidth: 1 }} d={`M${x[l]} ${a}L${x[l + 1]} ${b}`} />)))}
        {y.flatMap((col, l) => col.map((a, i) => <circle key={`${l}${i}`} className="a-blink" style={wait(l * 300 + i * 90)} cx={x[l]} cy={a} r={4.4} fill="url(#metric-ball)" />))}
      </>
    );
  })(),
  // Agile delivery: a loop that keeps coming round
  <>
    <Glow x={50} y={32} r={26} />
    <g className="a-spin" style={{ transformOrigin: "50px 32px" }}>
      {ring(9, 23, 23, 50, 32).map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.deg})`}>
          <Block x={-6} y={-3} w={11} h={6} d={2} tone={i > 5 ? t.quiet : t.cyan} />
        </g>
      ))}
    </g>
    <Block x={45} y={28} w={9} h={9} d={3} />
  </>,
  // Roadmap ownership: bars laid out in time, and a milestone moving along
  <>
    {[[8, 40, 10], [28, 44, 27], [50, 38, 44]].map(([x, w, y], i) => (
      <g key={i}>
        <Block x={x} y={y} w={w} h={9} d={3} tone={t.quiet} />
        <g className="a-grow" style={{ ...wait(i * 500), transformOrigin: `${x}px 0` }}>
          <Block x={x} y={y} w={w * 0.7} h={9} d={3} tone={i % 2 ? t.blue : t.cyan} />
        </g>
      </g>
    ))}
    <g className="a-across">
      <path className={cx(t.line, t.cyan)} d="M12 4V60" />
      <path className={cx(t.front, t.cyan)} style={{ fillOpacity: 0.9 }} d="M12 55l4 4-4 4-4-4z" />
    </g>
  </>,
  // Third-party integrations: outside pieces plugging into the middle one
  <>
    <Glow x={50} y={32} r={26} />
    {[["a-left", 14, 26], ["a-right", 70, 26], ["a-up", 43, 3], ["a-down", 43, 48]].map(([c, x, y], i) => (
      <g key={i} className={c as string}>
        <Block x={x as number} y={y as number} w={14} h={12} d={3} tone={i % 2 ? t.blue : t.cyan} />
      </g>
    ))}
    <Block x={38} y={22} w={23} h={20} d={5} />
  </>,
  // SDK delivery, CI/CD and releases: parts pass a gate and leave as finished ones
  <>
    <path className={cx(t.line, t.quiet)} d="M4 50H96" />
    <Block x={42} y={8} w={12} h={42} d={8} />
    {[0, 1, 2].map((i) => (
      <g key={i} className="a-belt" style={wait(i * -1200)}>
        <Block x={2} y={36} w={13} h={13} d={4} tone={t.cyan} />
      </g>
    ))}
  </>,
];
export const FocusArt = ({ index, on }: { index: number; on: boolean }) => (
  <svg viewBox="0 0 100 64" aria-hidden className={cx("art my-auto w-full max-w-[7.5rem] shrink-0 px-1", on ? "art-on" : "opacity-60")}>
    {FOCUS[index]}
  </svg>
);

/** The seven projects, in page order: sprint plates, mails, document, chat, chart, blocks, campus. */
const PROJECT = [
  <>{[0, 1, 2, 3].map((i) => <g key={i} className="a-bob" style={wait(i * 160)}><Block x={22} y={56 - i * 14} w={46} h={7} d={14} tone={i > 1 ? t.cyan : t.blue} /></g>)}</>,
  <>{[0, 1, 2].map((i) => (
    <g key={i} className="a-bob" style={wait(i * 200)}>
      <Block x={14 + i * 14} y={16 + i * 14} w={42} h={27} d={5} tone={i === 2 ? t.cyan : t.blue} />
      <path className={cx(t.line, i === 2 ? t.cyan : t.blue)} d={`M${14 + i * 14} ${16 + i * 14}l21 15 21-15`} />
    </g>
  ))}</>,
  <>
    <Block x={26} y={12} w={44} h={58} d={7} />
    {[22, 31, 40, 49, 58].map((y, i) => <path key={y} className={cx(t.line, i % 2 ? t.blue : t.cyan)} style={{ strokeWidth: 3 }} d={`M34 ${y}h${[28, 20, 26, 14, 22][i]}`} />)}
    <path className={cx(t.line, t.cyan, "a-scan")} style={{ strokeWidth: 2 }} d="M20 14H80" />
  </>,
  <>
    <g className="a-bob"><Block x={12} y={14} w={48} h={24} d={6} /><path className={cx(t.front, t.blue)} d="M20 38v9l10-9z" /></g>
    <g className="a-bob" style={wait(500)}><Block x={36} y={46} w={48} h={20} d={6} tone={t.cyan} /><path className={cx(t.front, t.cyan)} d="M74 66v8l-9-8z" /></g>
    {[0, 1, 2].map((i) => <circle key={i} className="a-blink" style={wait(i * 200)} cx={26 + i * 10} cy={26} r={2.6} fill="var(--accent-2)" />)}
  </>,
  <>{[14, 20, 29, 42, 58].map((h, i) => <g key={i} className="a-rise" style={{ ...wait(i * 140), transformOrigin: "0 70px" }}><Block x={10 + i * 16} y={70 - h} w={11} h={h} d={5} tone={i > 2 ? t.cyan : t.blue} /></g>)}</>,
  <>{[[30, 46, 1], [52, 46, 0], [30, 24, 0], [52, 24, 1]].map(([x, y, c], i) => <g key={i} className="a-bob" style={wait(i * 180)}><Block x={x} y={y} w={18} h={18} d={9} tone={c ? t.cyan : t.blue} /></g>)}</>,
  <>
    <path className={cx(t.line, t.quiet)} style={{ strokeWidth: 3 }} d="M22 62L46 40L78 52M46 40L58 18" />
    {[[14, 56, 12, 0], [38, 28, 15, 1], [70, 44, 13, 0], [52, 10, 11, 1]].map(([x, y, s, c], i) => <Block key={i} x={x} y={y} w={s} h={s} d={6} tone={c ? t.cyan : t.blue} />)}
    <circle className="a-blink" cx={46} cy={24} r={3} fill="var(--accent-2)" />
  </>,
];
export const ProjectArt = ({ index, on }: { index: number; on: boolean }) => (
  <svg viewBox="0 0 100 84" aria-hidden className={cx("art h-24 w-28 transition-opacity duration-300", on ? "art-on" : "opacity-50")}>
    {PROJECT[index]}
  </svg>
);

/** A single small block, for lists. */
export const Cube = ({ on, className }: { on: boolean; className?: string }) => (
  <svg viewBox="0 0 34 26" aria-hidden className={cx("overflow-visible transition-opacity duration-300", className)}>
    <Block x={2} y={7} w={24} h={16} d={7} tone={on ? t.cyan : t.quiet} />
    {on && <path className={cx(t.line, t.cyan)} style={{ strokeWidth: 2.2, strokeLinejoin: "round" }} d="M9 15l4 4 7-8" />}
  </svg>
);
