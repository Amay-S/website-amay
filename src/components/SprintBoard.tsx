"use client";

import { Lock, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Board, COLUMNS, columnAt, columnX, DONE, doneCount, measure, moved, places, START, TASKS } from "@/three/board";
import { PMO } from "@/three/config";
import { scene, useScene } from "@/three/store";
import { cx } from "./ui";

const NONE = TASKS.map(() => false), ALL = TASKS.map(() => true);
/** The opening finishes the sprint, a step at a time: card numbers in the order they move. */
const FINISH = [3, 5, 6, 4, 7, 5, 6, 7, 6, 7];

type Drag = { card: number; startX: number; startY: number; fromX: number; fromY: number; on: boolean };

/**
 * The interactive sprint board. The cards are ordinary buttons, so mouse, touch and
 * keyboard all work; the 3D scene draws them and moves them (src/three/pmo.ts).
 * Without WebGL the same buttons are drawn and animated by CSS.
 */
export default function SprintBoard() {
  const live = useScene((s) => s.live);
  const [board, setBoard] = useState<Board>(START);
  const [loose, setLoose] = useState(NONE);
  const [drag, setDrag] = useState<{ card: number; x: number; y: number; over: number } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [said, setSaid] = useState("");

  const area = useRef<HTMLDivElement>(null);
  const signal = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const heads = useRef<(HTMLParagraphElement | null)[]>([]);
  const press = useRef<Drag | null>(null);
  const now = useRef(TASKS.map(() => ({ x: 0, y: 0 })));
  const dragged = useRef(false);
  const timers = useRef<number[]>([]);

  // A card counts once it has been sorted into its column
  const done = board.cols.filter((c, i) => c === DONE && !loose[i]).length, ready = done === TASKS.length;
  const size = measure(box.w, box.h);

  useEffect(() => {
    const el = area.current!;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Tell the scene about every change
  useEffect(() => {
    scene.set({
      pmo: { board: area.current!, signal: signal.current!, cards: cards.current as HTMLElement[], heads: heads.current as HTMLElement[], state: board, loose, drag, now: now.current, hover },
    });
  }, [board, loose, drag, hover]);
  useEffect(() => () => scene.set({ pmo: null }), []);

  // Without the live scene, place the cards here
  useEffect(() => {
    if (live || !box.w) return;
    const m = measure(box.w, box.h), put = (el: HTMLElement | null, x: number, y: number) => {
      if (!el) return;
      el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      el.style.visibility = "visible";
    };
    places(board, m).forEach((p, i) => {
      const at = drag?.card === i ? drag : p;
      now.current[i] = { x: at.x, y: at.y };
      put(cards.current[i], at.x, at.y);
    });
    heads.current.forEach((h, i) => put(h, columnX(m, i), m.head / 2));
  }, [live, board, drag, box]);

  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setLoose(NONE);
  }, []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  /** Loose cards settle into their columns one after another. Returns when they are done, in ms. */
  const sort = useCallback((from: number) => {
    TASKS.forEach((_, i) => later(from + i * 85, () => setLoose((l) => l.map((x, j) => x && j !== i))));
    return from + TASKS.length * 85;
  }, []);

  // The opening plays once, when the board is first in view: scattered, sorted, finished, ready
  useEffect(() => {
    if (!live || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wait = window.setTimeout(() => !press.current && setLoose(ALL), 0);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const sorted = sort(900);
        FINISH.forEach((card, i) => later(sorted + 1100 + i * 270, () => setBoard((b) => moved(b, card, b.cols[card] + 1))));
      },
      { threshold: 0.55 },
    );
    io.observe(area.current!);
    return () => {
      clearTimeout(wait);
      io.disconnect();
      timers.current.forEach(clearTimeout);
    };
  }, [live, sort]);

  function move(card: number, col: number) {
    stop();
    const next = moved(board, card, col);
    if (next === board) return;
    setBoard(next);
    const n = doneCount(next);
    setSaid(`${TASKS[card]} moved to ${COLUMNS[col]}. ${n === TASKS.length ? "Release ready." : `Not ready yet, ${n} of ${TASKS.length} done.`}`);
  }

  function reset() {
    stop();
    setBoard(START);
    setSaid(`Board reset. Not ready yet, ${doneCount(START)} of ${TASKS.length} done.`);
    if (!live || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setLoose(ALL);
    sort(650);
  }

  // Pick the card up where it is now, even mid-flight
  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>, card: number) {
    dragged.current = false;
    if (e.button !== 0 || !e.isPrimary) return;
    const { x, y } = now.current[card];
    press.current = { card, startX: e.clientX, startY: e.clientY, fromX: x, fromY: y, on: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.startX, dy = e.clientY - p.startY;
    if (!p.on) {
      if (Math.hypot(dx, dy) < 6) return;
      p.on = dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      stop();
    }
    // The scene draws the board slightly smaller, so a pixel on screen is a little more on the board
    const scale = live ? PMO.scale : 1;
    const m = measure(box.w, box.h), x = p.fromX + dx / scale, y = Math.min(m.h, Math.max(0, p.fromY + dy / scale));
    setDrag({ card: p.card, x, y, over: columnAt(m, x) });
  }
  function onPointerEnd(drop: boolean) {
    const p = press.current;
    press.current = null;
    if (p?.on && drag && drop) move(p.card, drag.over);
    setDrag(null);
  }

  return (
    <div className="grid gap-x-8 gap-y-3 short:grid-cols-[minmax(0,1fr)_12rem] lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-12">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 short:col-span-2 lg:col-span-2">
        <p className="text-sm font-medium text-fg">Interactive concept, sample data</p>
        <p className="flex items-center gap-2 text-sm text-fg-muted">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Confidential work. Visuals are conceptual.
        </p>
      </div>

      <div ref={area} role="group" aria-label="Sprint board with sample tasks" className={cx("relative h-[442px] select-none short:h-[260px] sm:h-[470px] lg:h-[500px]", !live && "sprint-css")}>
        {!live && box.w > 0 && COLUMNS.map((name, i) => (
          <span
            key={name}
            aria-hidden
            className={cx("absolute inset-y-0 rounded-xl border", drag?.over === i ? "border-accent bg-accent-soft/60" : "border-border bg-surface/40")}
            style={{ left: columnX(size, i) - size.colW / 2, width: size.colW }}
          />
        ))}
        {COLUMNS.map((name, i) => (
          <p
            key={name}
            ref={(el) => {
              heads.current[i] = el;
            }}
            aria-hidden
            style={{ visibility: "hidden" }}
            className={cx("absolute left-0 top-0 whitespace-nowrap text-[0.7rem] font-medium sm:text-sm", i === DONE && ready ? "text-success" : "text-fg-muted")}
          >
            {name}
          </p>
        ))}
        <ul>
          {TASKS.map((name, i) => (
            <li key={name}>
              <button
                ref={(el) => {
                  cards.current[i] = el;
                }}
                type="button"
                aria-describedby="sprint-help"
                aria-label={`${name}, ${COLUMNS[board.cols[i]]}`}
                data-task={i}
                data-column={board.cols[i]}
                data-held={drag?.card === i || undefined}
                onClick={() => {
                  if (!dragged.current) move(i, (board.cols[i] + 1) % COLUMNS.length);
                  dragged.current = false;
                }}
                onKeyDown={(e) => {
                  dragged.current = false;
                  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!step || e.altKey || e.metaKey || e.ctrlKey) return;
                  e.preventDefault();
                  move(i, Math.min(DONE, Math.max(0, board.cols[i] + step)));
                }}
                onPointerDown={(e) => onPointerDown(e, i)}
                onPointerMove={onPointerMove}
                onPointerUp={() => onPointerEnd(true)}
                onPointerCancel={() => onPointerEnd(false)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
                onPointerLeave={() => setHover(null)}
                style={{ width: size.cardW || undefined, height: size.cardH, visibility: "hidden" }}
                className="sprint-card absolute left-0 top-0 touch-pan-y whitespace-nowrap rounded-md text-xs font-semibold text-fg sm:text-sm short:text-[0.7rem]"
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-2 items-center gap-4 short:flex short:flex-col short:items-stretch short:justify-center short:gap-2 lg:flex lg:flex-col lg:items-stretch lg:justify-center lg:gap-3">
        <div ref={signal} aria-hidden className="order-2 h-[200px] short:order-none lg:order-none short:h-[150px] sm:h-[240px] lg:h-[370px]">
          {!live && (
            <div className={cx("mx-auto flex h-full w-28 flex-col-reverse justify-center transition-[gap] duration-500", ready ? "gap-0" : "gap-1.5")}>
              {TASKS.map((t, i) => (
                <span key={t} className={cx("h-3 border transition-colors duration-300", ready ? "border-success bg-success" : i < done ? "border-accent bg-accent" : "border-border-strong")} />
              ))}
            </div>
          )}
        </div>
        <div className="lg:text-center">
          <p className={cx("font-display text-xl font-semibold transition-colors duration-300 sm:text-2xl", ready ? "text-success" : "text-fg")}>{ready ? "Release ready" : "Not ready yet"}</p>
          <p className="mt-1 text-sm text-fg-muted">
            {done} of {TASKS.length} done
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold text-fg transition-colors duration-200 hover:border-fg-subtle hover:bg-surface-2"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Reset
          </button>
        </div>
      </div>

      <p id="sprint-help" className="text-sm text-fg-muted short:col-span-2 lg:col-span-2">
        Drag a card to another column, or select it to move it one step. On a keyboard, use the left and right arrow keys.
      </p>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </div>
  );
}
