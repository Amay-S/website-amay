"use client";

import { MoveHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { glide, useSlide } from "@/lib/useSlide";
import { BLOCKS, found, KINDS, type ScanData, scanLayout } from "@/three/projects/scan";
import { cx } from "../ui";
import DemoFrame, { Bars, demoButtonMain } from "./DemoFrame";
import { useDemo, usePreview } from "./useDemo";

const N = BLOCKS.length;
const count = (s: number) => found(s).filter(Boolean).length;

/** Medical Doc Analyzer: drag a scanner over a blank page and see generic blocks sort themselves into groups. */
export default function ScanDesk() {
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [preview, setPreview] = useState(false);
  const [said, setSaid] = useState("");
  const { mode, live, area, signal, box, label, put, later, stop } = useDemo("medical-doc-analyzer", 1 + KINDS.length, { at, pick, held } satisfies ScanData);
  const gliding = useRef(() => {});

  const has = found(at), n = has.filter(Boolean).length, done = at >= 0.999;
  const m = scanLayout(box.w, box.h);

  useEffect(() => () => gliding.current(), []);
  useEffect(() => {
    if (mode !== "css" || !box.w) return;
    const l = scanLayout(box.w, box.h);
    put(0, l.scanX(at), l.page.y + l.page.h / 2);
    KINDS.forEach((_, g) => put(1 + g, l.shelf(g).x, l.shelf(g).y));
  }, [mode, at, box, put]);

  const halt = () => {
    stop();
    gliding.current();
    setPreview(false);
  };
  const report = (v: number) => setSaid(v >= 0.999 ? `Document sorted. ${N} blocks in ${KINDS.length} groups.` : `${count(v)} of ${N} blocks found.`);

  const slide = useSlide({
    label: "Scanner position",
    text: `${n} of ${N} blocks found`,
    value: at,
    width: m.page.w || 1,
    left: 0,
    onStart() {
      halt();
      setPick(null);
      setHeld(true);
    },
    onChange: setAt,
    onSettle(v) {
      setHeld(false);
      report(v);
    },
  });

  // Preview: one pass of the scanner, then a look at where one group came from
  usePreview(live, area, () => setPreview(true), () => {
    later(700, () => (gliding.current = glide(0, 1, 4200, setAt)));
    later(6100, () => setPick(1));
    later(8200, () => setPick(null));
  });

  function reset() {
    halt();
    setAt(0);
    setPick(null);
    setHeld(false);
    setSaid(`Scanner back at the start. 0 of ${N} blocks found.`);
  }

  return (
    <DemoFrame
      draft
      areaRef={area}
      signalRef={signal}
      areaLabel="Blank sample document, a scanner and three groups"
      areaClass={cx("h-[400px] short:h-[270px] sm:h-[470px] lg:h-[480px]", mode === "css" && "demo-css")}
      signalFallback={mode === "css" && <Bars filled={n} of={N} ready={done} />}
      status={done ? "Document sorted" : n ? "Sorting blocks" : "Ready to scan"}
      detail={`${n} of ${N} blocks found`}
      tone={done ? "ready" : "plain"}
      actions={
        preview && (
          <button type="button" className={demoButtonMain} onClick={reset}>
            Try it yourself
          </button>
        )
      }
      onReset={reset}
      helpId="scan-help"
      help="Drag the scanner sideways over the document. Then select a group to see where its blocks came from."
      said={said}
    >
      {mode === "css" && box.w > 0 && (
        <div aria-hidden>
          <span className="absolute rounded-xl border border-border-strong bg-surface/60" style={{ left: m.page.x, top: m.page.y, width: m.page.w, height: m.page.h }} />
          {KINDS.map((k, g) => (
            <span key={k} className={cx("absolute rounded-xl border", pick === g ? "border-accent bg-accent-soft/60" : "border-border bg-surface/40")} style={{ left: m.left, top: m.shelf(g).y - m.shelfH / 2, width: m.shelfW, height: m.shelfH }} />
          ))}
          {BLOCKS.map((b, i) => {
            const from = m.onPage(i), to = has[i] ? m.inShelf(i) : from, w = has[i] ? m.slot - 6 : (b.to - b.from) * m.page.w, h = has[i] ? m.chipH : m.lineH;
            return (
              <span key={i}>
                <span className={cx("absolute rounded-sm border", pick === b.kind && has[i] ? "border-accent bg-accent" : "border-border-strong")} style={{ left: from.x - ((b.to - b.from) * m.page.w) / 2, top: from.y - m.lineH / 2, width: (b.to - b.from) * m.page.w, height: m.lineH }} />
                <span className={cx("absolute left-0 top-0 rounded-sm transition-all duration-500", has[i] ? "bg-accent" : "bg-border-strong", pick !== null && pick !== b.kind && "opacity-40")} style={{ width: w, height: h, transform: `translate(${to.x - w / 2}px,${to.y - h / 2}px)` }} />
              </span>
            );
          })}
        </div>
      )}
      {/* The whole page can be dragged or tapped; the slider itself takes the keyboard */}
      <div {...slide.area} className="absolute cursor-ew-resize touch-pan-y" style={{ left: m.page.x, top: m.page.y, width: m.page.w, height: m.page.h }} />
      <div
        ref={label(0)}
        {...slide.thumb}
        {...{ onPointerDown: slide.area.onPointerDown, onPointerMove: slide.area.onPointerMove, onPointerUp: slide.area.onPointerUp, onPointerCancel: slide.area.onPointerCancel }}
        aria-describedby="scan-help"
        style={{ width: 48, height: m.page.h, visibility: "hidden" }}
        className={cx("absolute left-0 top-0 flex cursor-ew-resize touch-pan-y items-center justify-center rounded-lg", mode === "css" && "before:absolute before:inset-y-0 before:w-1 before:rounded-full before:bg-accent-2")}
      >
        <span aria-hidden className="relative grid h-9 w-9 place-items-center rounded-full border border-accent bg-surface/90 text-accent shadow-md">
          <MoveHorizontal className="h-4 w-4" />
        </span>
      </div>
      {KINDS.map((k, g) => {
        const own = BLOCKS.filter((b, i) => b.kind === g && has[i]).length;
        return (
          <button
            key={k}
            ref={label(1 + g)}
            type="button"
            aria-pressed={pick === g}
            aria-label={`${k}, ${own} blocks`}
            disabled={!own}
            onClick={() => {
              stop();
              setPreview(false);
              setPick(pick === g ? null : g);
              setSaid(pick === g ? "Showing all groups." : `Showing where the ${own} blocks of ${k} came from.`);
            }}
            style={{ width: m.shelfW, height: m.shelfH, visibility: "hidden" }}
            className="absolute left-0 top-0 flex items-start justify-between rounded-xl px-2.5 pt-2 text-xs font-semibold text-fg-muted transition-colors enabled:hover:text-fg aria-pressed:text-fg disabled:cursor-default sm:px-4 sm:pt-2.5 sm:text-sm short:pt-1"
          >
            {k}
            <span aria-hidden className="font-mono text-[0.7rem] font-normal text-fg-subtle">{own}</span>
          </button>
        );
      })}
    </DemoFrame>
  );
}
