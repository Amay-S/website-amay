import { useRef } from "react";

type Point = { x: number; y: number };
type Options = {
  /** The pointer has really moved (6 px), so this is a drag and not a click. */
  onStart?: (id: number) => void;
  /** Distance from where the pointer went down, in px. */
  onMove: (id: number, by: Point) => void;
  /** Released: the distance is taken from the release itself, however few moves came before it. */
  onDrop: (id: number, by: Point) => void;
  onCancel?: (id: number) => void;
};

/**
 * Dragging for mouse, pen and touch. Use it on elements with `touch-action: pan-y`: the
 * browser keeps vertical swipes for scrolling (and cancels the drag), sideways ones arrive here.
 */
export function useDrag({ onStart, onMove, onDrop, onCancel }: Options) {
  const press = useRef<(Point & { id: number; on: boolean }) | null>(null);
  /** True from the start of a drag until the click that follows it. */
  const dragged = useRef(false);

  const track = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p) return null;
    const by = { x: e.clientX - p.x, y: e.clientY - p.y };
    if (!p.on) {
      if (Math.hypot(by.x, by.y) < 6) return null;
      if (e.pointerType === "touch" && Math.abs(by.y) > Math.abs(by.x)) return null; // a scroll
      p.on = dragged.current = true;
      onStart?.(p.id);
    }
    return by;
  };

  return {
    dragged,
    bind: (id: number) => ({
      onPointerDown(e: React.PointerEvent<HTMLElement>) {
        dragged.current = false;
        if (e.button !== 0 || !e.isPrimary) return;
        // From the very first moment: a quick flick can leave the element before its first move
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { id, x: e.clientX, y: e.clientY, on: false };
      },
      onPointerMove(e: React.PointerEvent<HTMLElement>) {
        const by = track(e);
        if (by) onMove(id, by);
      },
      onPointerUp(e: React.PointerEvent<HTMLElement>) {
        const by = track(e);
        press.current = null;
        if (by) onDrop(id, by);
      },
      onPointerCancel() {
        const on = press.current?.on;
        press.current = null;
        if (on) onCancel?.(id);
      },
    }),
  };
}
