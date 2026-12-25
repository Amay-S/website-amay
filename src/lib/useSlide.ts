import type React from "react";
import { useRef } from "react";
import { useDrag } from "./useDrag";

type Options = {
  label: string;
  /** Said by screen readers for the current value. */
  text: string;
  value: number; // 0 to 1
  /** Travel of the slider in px, and where it begins inside the draggable area. */
  width: number;
  left: number;
  /** A slider seen in perspective: where its start, middle and end really are on screen (used instead of width and left). */
  track?: () => [number, number, number] | null;
  onStart: () => void;
  onChange: (v: number) => void;
  /** Let go, or moved by a key. */
  onSettle: (v: number) => void;
  step?: number;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * A slider made of a 3D object. `area` goes on the whole surface (drag sideways anywhere,
 * or tap to jump), `thumb` on the element that takes the keyboard. Vertical swipes scroll.
 */
export function useSlide({ label, text, value, width, left, track, onStart, onChange, onSettle, step = 0.05 }: Options) {
  const from = useRef(0);
  /** px to value and back; `bend` is how far along the middle appears (0.5 = no perspective). */
  const scale = () => {
    const [a, mid, b] = track?.() ?? [left, left + width / 2, left + width], bend = (mid - a) / (b - a);
    return {
      px: (v: number) => a + ((b - a) * v * bend) / (v * bend + (1 - v) * (1 - bend)),
      value(px: number) {
        const s = clamp((px - a) / (b - a));
        return (s * (1 - bend)) / (s * (1 - bend) + (1 - s) * bend);
      },
    };
  };
  const moved = (x: number) => {
    const { px, value } = scale();
    return value(px(from.current) + x);
  };
  const { bind, dragged } = useDrag({
    onStart() {
      from.current = value;
      onStart();
    },
    onMove: (_, by) => onChange(moved(by.x)),
    onDrop(_, by) {
      const v = moved(by.x);
      onChange(v);
      onSettle(v);
    },
  });
  const jump = (v: number) => {
    onStart();
    onChange(clamp(v));
    onSettle(clamp(v));
  };
  return {
    area: {
      ...bind(0),
      onClick(e: React.MouseEvent<HTMLElement>) {
        if (!dragged.current) jump(scale().value(e.clientX - e.currentTarget.getBoundingClientRect().left));
      },
    },
    thumb: {
      role: "slider",
      tabIndex: 0,
      "aria-label": label,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuenow": Math.round(value * 100),
      "aria-valuetext": text,
      onKeyDown(e: React.KeyboardEvent) {
        const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: step * 4, PageDown: -step * 4, Home: -1, End: 1 }[e.key];
        if (!by || e.altKey || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        jump(value + by);
      },
    },
  };
}

/** Moves a value smoothly over time, for previews. Returns a function that stops it. */
export function glide(from: number, to: number, ms: number, onChange: (v: number) => void) {
  const start = performance.now();
  let id = requestAnimationFrame(function tick(now) {
    const t = clamp((now - start) / ms);
    onChange(from + (to - from) * (t * t * (3 - 2 * t)));
    if (t < 1) id = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(id);
}
