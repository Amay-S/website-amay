"use client";

import { useEffect, useRef } from "react";
import { WORKSTREAMS } from "@/three/config";
import { focusedRibbon, scene, useScene } from "@/three/store";
import { cx } from "./ui";

/**
 * The hero's 3D area. The canvas itself sits behind the whole page; this
 * element tells it where to compose the core and takes the pointer input:
 * hover or tap a ribbon to focus it, drag sideways to spin the core.
 * Vertical swipes always scroll the page (touch-action: pan-y).
 */
export default function HeroStage() {
  const ref = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; lastX: number; moved: boolean } | null>(null);

  const progress = useScene((s) => s.progress);
  const failed = useScene((s) => s.failed);
  const hover = useScene((s) => s.hover);
  const selected = useScene((s) => s.selected);
  const focus = useScene(focusedRibbon);

  useEffect(() => {
    scene.set({ stageEl: ref.current, textEl: document.getElementById("hero-text") });
    return () => scene.set({ stageEl: null, textEl: null });
  }, []);

  const move = (e: React.PointerEvent) => {
    scene.mutate((s) => {
      s.pointer.x = e.clientX;
      s.pointer.y = e.clientY;
      s.pointer.over = true;
    });
    if (tip.current) {
      const r = ref.current!.getBoundingClientRect();
      tip.current.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 14}px)`;
    }
    const d = drag.current;
    if (d) {
      if (Math.abs(e.clientX - d.x) > 6 || Math.abs(e.clientY - d.y) > 6) d.moved = true;
      const dx = e.clientX - d.lastX;
      d.lastX = e.clientX;
      scene.mutate((s) => (s.spinVelocity = dx * 0.006));
    }
  };

  const leave = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") scene.mutate((s) => (s.pointer.over = false));
  };

  const down = (e: React.PointerEvent) => {
    move(e);
    drag.current = { x: e.clientX, y: e.clientY, lastX: e.clientX, moved: false };
  };

  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) {
      // A tap or click picks the ribbon under the pointer (decided by the scene's hit test)
      const h = scene.get().hover;
      scene.set({ selected: h === null || h === scene.get().selected ? null : h });
    }
    if (e.pointerType !== "mouse") scene.mutate((s) => (s.pointer.over = false));
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Delivery network: four workstreams and their teams merging into one release"
      onPointerMove={move}
      onPointerLeave={leave}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => {
        drag.current = null;
        scene.mutate((s) => (s.pointer.over = false));
      }}
      className="relative h-full w-full touch-pan-y select-none"
    >
      {failed && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- static still, shown only when WebGL is unavailable */}
          <img src="/images/hero-still-dark.webp" alt="" className="still-fade absolute inset-0 hidden h-full w-full object-contain dark:block" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hero-still-light.webp" alt="" className="still-fade absolute inset-0 h-full w-full object-contain dark:hidden" />
        </>
      )}

      {/* Hover label */}
      <div
        ref={tip}
        aria-hidden
        className={cx(
          "pointer-events-none absolute left-0 top-0 rounded-md border border-border bg-surface/90 px-2 py-1 text-xs font-medium text-fg shadow-md backdrop-blur transition-opacity duration-150",
          hover === null ? "opacity-0" : "opacity-100",
        )}
      >
        {hover !== null ? `Workstream ${hover + 1}` : ""}
      </div>

      {/* Loading: a thin pipeline that fills with real progress, then fades */}
      {!failed && (
        <div
          aria-hidden
          className={cx(
            "pointer-events-none absolute inset-x-[12%] top-1/2 h-px overflow-hidden rounded-full bg-border transition-opacity duration-500",
            progress >= 1 ? "opacity-0" : "opacity-100",
          )}
        >
          <div
            className="h-full origin-left bg-gradient-to-r from-accent-solid to-accent-2 transition-transform duration-500 ease-out"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      )}

      {/* Workstream legend: keyboard and touch access to the same focus */}
      <div className={cx("absolute inset-x-0 bottom-2 flex flex-wrap justify-center gap-2 lg:bottom-6", failed && "hidden")}>
        {Array.from({ length: WORKSTREAMS }, (_, i) => {
          const on = selected === i;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              onClick={() => scene.set({ selected: on ? null : i })}
              className={cx(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-xs font-medium backdrop-blur transition-colors duration-200",
                on
                  ? "border-accent bg-accent-soft text-fg"
                  : focus === i
                    ? "border-border-strong bg-surface/80 text-fg"
                    : "border-border bg-surface/60 text-fg-muted hover:text-fg",
              )}
            >
              <span aria-hidden className={cx("h-1.5 w-1.5 rounded-full", i % 2 ? "bg-accent-2" : "bg-accent")} />
              Workstream {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
