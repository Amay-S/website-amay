"use client";

import { useEffect, useRef, useState } from "react";
import { useLite } from "@/lib/device";
import { glide } from "@/lib/useSlide";
import { useDrag } from "@/lib/useDrag";
import { type CampusData, campusLayout, EDGES, HOME, NAMES, NODES, route, travel } from "@/three/projects/campus";
import { cx } from "../ui";
import DemoFrame, { Bars, demoButtonMain } from "./DemoFrame";
import { clock, useDemo, usePreview } from "./useDemo";

/** Where building i stands on the drawn map. On phones the map is a little smaller, so it has room to turn. */
const spot = (l: { x: number; y: number; s: number }, i: number, angle: number | null) => {
  const [x, y] = NODES[i], c = Math.cos(angle ?? 0), n = Math.sin(angle ?? 0), s = l.s * (angle === null ? 1 : ROOM);
  return { x: l.x + (x * c - y * n) * s, y: l.y + (x * n + y * c) * s };
};
const ROOM = 0.84;

/** TMU Guide: pick two buildings on an invented campus and follow the way between them. */
export default function CampusDesk() {
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [turn, setTurn] = useState(HOME);
  const [preview, setPreview] = useState(false);
  const [said, setSaid] = useState("");
  const { mode, plays, area, signal, box, label, put, later, stop, calm } = useDemo("tmu-guide", NAMES.length, { from, to, start, done, turn } satisfies CampusData);
  const gliding = useRef(() => {}), was = useRef(HOME);

  const lite = useLite();
  const flat = mode === "css", still = flat && !lite, angle = lite ? turn - HOME : null, m = campusLayout(box.w, box.h, flat), way = from !== null && to !== null ? route(from, to) : null;

  useEffect(() => () => gliding.current(), []);
  useEffect(() => {
    if (!flat || !box.w) return;
    const l = campusLayout(box.w, box.h, true);
    NAMES.forEach((_, i) => {
      const p = spot(l, i, angle);
      put(i, p.x, p.y);
    });
  }, [flat, box, put, angle]);

  const halt = () => {
    stop();
    gliding.current();
    setPreview(false);
  };

  function begin(i: number) {
    setFrom(i);
    setTo(null);
    setStart(null);
    setDone(false);
  }
  function go(a: number, b: number, quiet = false) {
    setTo(b);
    setStart(clock());
    const end = () => {
      setDone(true);
      if (!quiet) setSaid(`You have arrived at ${NAMES[b]}.`);
    };
    if (calm()) return end();
    if (!quiet) setSaid(`On the way from ${NAMES[a]} to ${NAMES[b]}.`);
    later(travel(route(a, b)) * 1000, end);
  }

  function pick(i: number) {
    halt();
    if (preview || from === null || to !== null) {
      begin(i);
      return setSaid(`Start: ${NAMES[i]}. Now choose a destination.`);
    }
    if (from === i) {
      setFrom(null);
      return setSaid("Start cleared. Choose a start.");
    }
    go(from, i);
  }

  const { bind, dragged } = useDrag({
    onStart() {
      gliding.current(); // turning never interrupts a route
      was.current = turn;
    },
    onMove: (_, by) => setTurn(was.current + by.x / (m.s * 1.3)),
    onDrop: (_, by) => setTurn(was.current + by.x / (m.s * 1.3)),
  });

  // Preview: one route across the campus while it turns a little
  usePreview(plays, area, () => setPreview(true), () => {
    gliding.current = glide(HOME, HOME + 0.75, 6500, setTurn);
    later(700, () => begin(0));
    later(1500, () => {
      setFrom(0);
      go(0, 7, true);
    });
  });

  function reset() {
    halt();
    setFrom(null);
    setTo(null);
    setStart(null);
    setDone(false);
    setTurn(HOME);
    setSaid("Route cleared. Choose a start.");
  }

  const at = (i: number) => {
    const p = spot(m, i, angle);
    return `${p.x},${p.y}`;
  };

  return (
    <DemoFrame
      areaRef={area}
      signalRef={signal}
      areaLabel="Invented sample campus with eight buildings"
      areaClass={cx("h-[350px] short:h-[260px] sm:h-[440px] lg:h-[480px]", flat && "demo-css")}
      signalFallback={flat && <Bars filled={from === null ? 0 : to === null ? 2 : 5} of={8} ready={done} />}
      status={done ? "You have arrived" : way ? "On the way" : from !== null ? "Choose a destination" : "Choose a start"}
      detail={way ? `${NAMES[from!]} to ${NAMES[to!]}` : from !== null ? `From ${NAMES[from]}` : `${NAMES.length} buildings`}
      tone={done ? "ready" : "plain"}
      actions={
        preview && (
          <button type="button" className={demoButtonMain} onClick={reset}>
            Try it yourself
          </button>
        )
      }
      onReset={reset}
      helpId="campus-help"
      help="Select a start, then a destination. Drag sideways or use the left and right arrow keys to turn the campus."
      said={said}
    >
      {flat && box.w > 0 && (
        <svg aria-hidden className="absolute inset-0 h-full w-full">
          {lite ? (
            <circle cx={m.x} cy={m.y} r={Math.min(box.w, box.h) / 2 - 2} className="fill-surface/50 stroke-border" />
          ) : (
            <rect x={m.x - m.s} y={m.y - m.s} width={m.s * 2} height={m.s * 2} rx="16" className="fill-surface/50 stroke-border" />
          )}
          {EDGES.map(([a, b], k) => {
            const lit = way?.edges.includes(k);
            return <polyline key={k} points={`${at(a)} ${at(b)}`} className={cx("transition-colors duration-300", lit ? (done ? "stroke-success" : "stroke-accent") : "stroke-border-strong")} strokeWidth={lit ? 6 : 3} strokeLinecap="round" />;
          })}
        </svg>
      )}
      {!still && <div {...bind(-1)} className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing" />}
      {NAMES.map((x, i) => {
        const end = i === from ? "start" : i === to ? "destination" : null;
        return (
          <button
            key={x}
            ref={label(i)}
            type="button"
            {...(still ? {} : bind(i))}
            aria-pressed={end !== null}
            aria-label={end ? `${x}, ${end}` : x}
            aria-describedby="campus-help"
            onClick={() => {
              if (still || !dragged.current) pick(i);
            }}
            onKeyDown={(e) => {
              const by = { ArrowLeft: -0.35, ArrowRight: 0.35 }[e.key];
              if (!by || still || e.altKey || e.metaKey || e.ctrlKey) return;
              e.preventDefault();
              gliding.current();
              setTurn(turn + by);
            }}
            style={{ width: m.pin, height: m.pin, visibility: "hidden" }}
            className="group absolute left-0 top-0 grid touch-pan-y place-items-center rounded-full"
          >
            <span
              aria-hidden
              className={cx(
                "grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold shadow-md transition-colors duration-200 sm:h-9 sm:w-9 sm:text-sm",
                i === to && done ? "border-success bg-success text-bg" : end ? "border-accent bg-accent text-bg" : "border-border-strong bg-surface/90 text-fg-muted group-hover:border-accent group-hover:text-fg",
              )}
            >
              {x.slice(-1)}
            </span>
          </button>
        );
      })}
    </DemoFrame>
  );
}
