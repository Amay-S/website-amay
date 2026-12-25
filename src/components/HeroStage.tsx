"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WORKSTREAMS } from "@/three/config";
import { isLite, useLite } from "@/lib/device";
import { focusedRibbon, scene, useScene } from "@/three/store";
import Loop from "./Loop";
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
  const legend = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; lastX: number; moved: boolean } | null>(null);

  const lite = useLite();
  const live = useScene((s) => s.live);
  const failed = useScene((s) => s.failed);
  const hover = useScene((s) => s.hover);
  const selected = useScene((s) => s.selected);
  const focus = useScene(focusedRibbon);

  useEffect(() => {
    scene.set({ stageEl: ref.current, textEl: document.getElementById("hero-text") });
    return () => scene.set({ stageEl: null, textEl: null });
  }, []);

  // The buttons belong to the hero: fade them as they rise out of its lower part,
  // so they are gone before "How I ship" takes over the screen
  useEffect(() => {
    if (isLite()) return;
    const update = () => {
      const el = legend.current;
      if (!el) return;
      const y = el.getBoundingClientRect().bottom / innerHeight;
      const o = Math.min(1, Math.max(0, (y - 0.52) / 0.22));
      el.style.opacity = String(o);
      el.style.pointerEvents = o < 0.3 ? "none" : "";
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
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
    if (d && !d.moved && lite) {
      // On phones there is no ribbon under the finger: each tap picks the next workstream
      const now = scene.get().selected;
      scene.set({ selected: now === null ? 0 : now + 1 < WORKSTREAMS ? now + 1 : null });
    } else if (d && !d.moved) {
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
      {/* The finished hero as a still: visible with the first paint, then it fades away over
          the live scene, which opens on the same pose. Stays for good without WebGL. */}
      <div aria-hidden className="hero-still" data-state={failed ? "only" : live ? "gone" : "shown"}>
        <div>
          <i />
          {lite && <HeroLoop selected={selected} />}
        </div>
      </div>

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

      {/* Workstream legend: keyboard and touch access to the same focus */}
      <div ref={legend} onPointerUp={(e) => lite && e.stopPropagation()} className={cx("absolute inset-x-0 bottom-2 focus-within:!opacity-100 flex flex-wrap justify-center gap-2 lg:bottom-6", failed && "hidden")}>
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

const WIDE = "(min-width: 640px)";
const watchWidth = (cb: () => void) => {
  const m = matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Phones: the scene as a film, and over it a still of the picked workstream. */
function HeroLoop({ selected }: { selected: number | null }) {
  const wide = useSyncExternalStore(watchWidth, () => matchMedia(WIDE).matches, () => false) ? "-wide" : "";
  const [used, setUsed] = useState<number[]>([]);
  if (selected !== null && !used.includes(selected)) setUsed([...used, selected]); // fetched when first picked
  return (
    <div className="hero-loop">
      <Loop name={`hero${wide}`} eager />
      {used.map((i) => (
        <Loop key={i} name={`hero-${i + 1}${wide}`} still active={selected === i} eager />
      ))}
    </div>
  );
}
