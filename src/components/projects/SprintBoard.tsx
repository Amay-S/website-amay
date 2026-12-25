"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDrag } from "@/lib/useDrag";
import { PMO } from "@/three/config";
import { type Board, type BoardData, COLUMNS, columnAt, columnX, DONE, doneCount, measure, moved, places, START, TASKS } from "@/three/projects/board";
import { cx } from "../ui";
import DemoFrame, { Bars } from "./DemoFrame";
import { useDemo, usePreview } from "./useDemo";

const NONE = TASKS.map(() => false), ALL = TASKS.map(() => true);
/** The opening finishes the sprint, a step at a time: card numbers in the order they move. */
const FINISH = [3, 5, 6, 4, 7, 5, 6, 7, 6, 7];

/**
 * The interactive sprint board. The cards are ordinary buttons, so mouse, touch and
 * keyboard all work; the 3D scene draws them and moves them (src/three/projects/pmo.ts).
 * Without WebGL the same buttons are drawn and animated by CSS.
 */
export default function SprintBoard() {
  const [board, setBoard] = useState<Board>(START);
  const [loose, setLoose] = useState(NONE);
  const [drag, setDrag] = useState<BoardData["drag"]>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const { mode, live, plays, area, signal, now, box, label, put, later, stop: clear, calm } = useDemo("pmo-tracker", TASKS.length + COLUMNS.length, { state: board, loose, drag, hover } satisfies BoardData);

  // A card counts once it has been sorted into its column
  const done = board.cols.filter((c, i) => c === DONE && !loose[i]).length, ready = done === TASKS.length;
  const size = measure(box.w, box.h);

  // Without the live scene, place the cards here
  useEffect(() => {
    if (mode !== "css" || !box.w) return;
    const m = measure(box.w, box.h);
    places(board, m).forEach((p, i) => {
      const at = drag?.card === i ? drag : p;
      put(i, at.x, at.y);
    });
    COLUMNS.forEach((_, i) => put(TASKS.length + i, columnX(m, i), m.head / 2));
  }, [mode, board, drag, box, put]);

  const stop = useCallback(() => {
    clear();
    setLoose(NONE);
  }, [clear]);
  /** Loose cards settle into their columns one after another. Returns when they are done, in ms. */
  const sort = (from: number) => {
    TASKS.forEach((_, i) => later(from + i * 85, () => setLoose((l) => l.map((x, j) => x && j !== i))));
    return from + TASKS.length * 85;
  };

  // The opening: scattered, sorted, finished, ready
  usePreview(plays, area, () => setLoose(ALL), () => {
    const sorted = sort(900);
    FINISH.forEach((card, i) => later(sorted + 1100 + i * 270, () => setBoard((b) => moved(b, card, b.cols[card] + 1))));
  });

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
    if (!live || calm()) return;
    setLoose(ALL);
    sort(650);
  }

  // A card is picked up where it is now, even mid-flight
  const from = useRef({ x: 0, y: 0 });
  const held = (card: number, by: { x: number; y: number }) => {
    // The scene draws the board slightly smaller, so a pixel on screen is a little more on the board
    const scale = live ? PMO.scale : 1, m = measure(box.w, box.h), x = from.current.x + by.x / scale;
    return { card, x, y: Math.min(m.h, Math.max(0, from.current.y + by.y / scale)), over: columnAt(m, x) };
  };
  const { bind, dragged } = useDrag({
    onStart(card) {
      from.current = now.current[card];
      stop();
    },
    onMove: (card, by) => setDrag(held(card, by)),
    onDrop(card, by) {
      setDrag(null);
      move(card, held(card, by).over);
    },
    onCancel: () => setDrag(null),
  });

  return (
    <DemoFrame
      confidential
      areaRef={area}
      signalRef={signal}
      areaLabel="Sprint board with sample tasks"
      areaClass={cx("h-[442px] short:h-[260px] sm:h-[470px] lg:h-[500px]", mode === "css" && "demo-css")}
      signalFallback={mode === "css" && <Bars filled={done} of={TASKS.length} ready={ready} />}
      status={ready ? "Release ready" : "Not ready yet"}
      detail={`${done} of ${TASKS.length} done`}
      tone={ready ? "ready" : "plain"}
      onReset={reset}
      helpId="sprint-help"
      help="Drag a card to another column, or select it to move it one step. On a keyboard, use the left and right arrow keys."
      said={said}
    >
      {mode === "css" && box.w > 0 && COLUMNS.map((name, i) => (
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
          ref={label(TASKS.length + i)}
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
              ref={label(i)}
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
              {...bind(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
              onPointerLeave={() => setHover(null)}
              style={{ width: size.cardW || undefined, height: size.cardH, visibility: "hidden" }}
              className="demo-item absolute left-0 top-0 touch-pan-y whitespace-nowrap rounded-md text-xs font-semibold text-fg sm:text-sm short:text-[0.7rem]"
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
    </DemoFrame>
  );
}
