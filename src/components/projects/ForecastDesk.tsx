"use client";

import { MoveHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { glide, useSlide } from "@/lib/useSlide";
import { FACTORS, type ForecastData, forecastLayout, projected, spread, value, YEARS, yearOf } from "@/three/projects/forecast";
import { cx } from "../ui";
import DemoFrame, { Bars, Choice, demoButtonMain } from "./DemoFrame";
import { useDemo, usePreview } from "./useDemo";

/** Obesity Projection: move through time and switch factors; a made-up surface and its projection respond. */
export default function ForecastDesk() {
  const [at, setAt] = useState(0);
  const [factor, setFactor] = useState(0);
  const [held, setHeld] = useState(false);
  const [preview, setPreview] = useState(false);
  const [said, setSaid] = useState("");
  const { mode, live, area, signal, now, box, label, put, later, stop } = useDemo("obesity-projection", 3, { at, factor, held } satisfies ForecastData);
  const gliding = useRef(() => {});

  const flat = mode === "css", m = forecastLayout(box.w, box.h, flat), year = yearOf(at), done = at >= 0.999;

  useEffect(() => () => gliding.current(), []);
  useEffect(() => {
    if (!flat || !box.w) return;
    const l = forecastLayout(box.w, box.h, true);
    put(0, l.left + l.width * at, l.floor);
    put(1, l.left + 4, l.floor + 30);
    put(2, l.left + l.width - 6, l.floor + 30);
  }, [flat, at, box, put]);

  const halt = () => {
    stop();
    gliding.current();
    setPreview(false);
  };
  const report = (v: number, f: number) => setSaid(`${v >= 0.999 ? "Projection ready. " : ""}${FACTORS[f]}, year ${yearOf(v)} of ${YEARS}.`);

  const slide = useSlide({
    label: "Year",
    text: `Year ${year} of ${YEARS}`,
    value: at,
    width: m.width || 1,
    left: m.left,
    track: () => (live ? [now.current[0].x, now.current[1].x, now.current[2].x] : null),
    step: 1 / (YEARS - 1),
    onStart() {
      halt();
      setHeld(true);
    },
    onChange: setAt,
    onSettle(v) {
      setHeld(false);
      report(v, factor);
    },
  });

  // Preview: ten years pass, then the other factor for comparison
  usePreview(live, area, () => setPreview(true), () => {
    later(700, () => (gliding.current = glide(0, 1, 4000, setAt)));
    later(6000, () => setFactor(1));
  });

  function reset() {
    halt();
    setAt(0);
    setFactor(0);
    setHeld(false);
    setSaid(`Back to ${FACTORS[0]}, year 1.`);
  }

  // The same picture without 3D: the front edge of the surface as a plain chart
  const px = (u: number) => m.left + u * m.width, py = (v: number) => m.floor - 14 - v * m.H;
  const run = (from: number, to: number, y: (u: number) => number) => Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40).map((u) => `${px(u).toFixed(1)},${py(y(u)).toFixed(1)}`);

  return (
    <DemoFrame
      draft
      note="Illustrative data"
      controls={
        <Choice
          legend="Factor"
          name="forecast-factor"
          options={FACTORS.map((x, i) => ({ value: i, label: x }))}
          value={factor}
          onChange={(v) => {
            halt();
            setFactor(v);
            report(at, v);
          }}
        />
      }
      areaRef={area}
      signalRef={signal}
      areaLabel="Illustrative data surface with a time slider"
      areaClass={cx("h-[340px] short:h-[250px] sm:h-[420px] lg:h-[440px]", flat && "demo-css")}
      signalFallback={flat && <Bars filled={year} of={YEARS} ready={done} />}
      status={done ? "Projection ready" : at > 0 ? "Projecting" : "Choose a year"}
      detail={`Year ${year} of ${YEARS}`}
      tone={done ? "ready" : "plain"}
      actions={
        preview && (
          <button type="button" className={demoButtonMain} onClick={reset}>
            Try it yourself
          </button>
        )
      }
      onReset={reset}
      helpId="forecast-help"
      help="Drag sideways to move through time. The projection gets narrower as more years are known. Then switch the factor."
      said={said}
    >
      {flat && box.w > 0 && (
        <svg aria-hidden className="absolute inset-0 h-full w-full">
          <line x1={px(0)} x2={px(1)} y1={m.floor} y2={m.floor} className="stroke-border-strong" strokeWidth="4" strokeLinecap="round" />
          <polygon points={[`${px(0)},${py(0)}`, ...run(0, at, (u) => value(u, 1, factor)), `${px(at)},${py(0)}`].join(" ")} className={done ? "fill-success/30" : "fill-accent/30"} />
          <polyline points={run(0, at, (u) => value(u, 1, factor)).join(" ")} fill="none" className={done ? "stroke-success" : "stroke-accent"} strokeWidth="3" />
          {!done && (
            <>
              <polygon points={[...run(at, 1, (u) => projected(u, 1, at, factor) + spread(u, at)), ...run(at, 1, (u) => projected(u, 1, at, factor) - spread(u, at)).reverse()].join(" ")} className="fill-accent-2/20" />
              <polyline points={run(at, 1, (u) => projected(u, 1, at, factor)).join(" ")} fill="none" className="stroke-accent-2" strokeWidth="2.5" strokeDasharray="7 6" />
            </>
          )}
          <line x1={px(at)} x2={px(at)} y1={m.floor} y2={py(1)} className="stroke-accent-2" strokeWidth="1.5" />
        </svg>
      )}
      {/* The whole area can be dragged or tapped; the slider itself takes the keyboard */}
      <div {...slide.area} className="absolute inset-0 cursor-ew-resize touch-pan-y" />
      <div
        ref={label(0)}
        {...slide.thumb}
        {...{ onPointerDown: slide.area.onPointerDown, onPointerMove: slide.area.onPointerMove, onPointerUp: slide.area.onPointerUp, onPointerCancel: slide.area.onPointerCancel }}
        aria-describedby="forecast-help"
        style={{ visibility: "hidden" }}
        className="absolute left-0 top-0 grid h-12 w-12 cursor-ew-resize touch-pan-y place-items-center rounded-full"
      >
        <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full border border-accent bg-surface/90 text-accent shadow-md">
          <MoveHorizontal className="h-4 w-4" />
        </span>
      </div>
      {["Year 1", `Year ${YEARS}`].map((x, i) => (
        <p key={x} ref={label(1 + i)} data-free aria-hidden style={{ visibility: "hidden" }} className="pointer-events-none absolute left-0 top-0 whitespace-nowrap text-xs font-medium text-fg-muted">
          {x}
        </p>
      ))}
    </DemoFrame>
  );
}
