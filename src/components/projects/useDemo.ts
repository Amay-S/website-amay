import { useCallback, useEffect, useRef, useState } from "react";
import { useLite } from "@/lib/device";
import { type Demo, type Place, scene, useScene } from "@/three/store";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The clock the scenes use too, so the page and the 3D agree on when a run began. */
export const clock = () => performance.now();

/**
 * Connects a section or interactive project to its 3D scene (src/three/projects/index.ts). `labels` is how many
 * buttons and captions the scene keeps on their objects.
 *
 * mode "3d": the scene draws and moves them. "css": no 3D, the page does it. "wait": the
 * 3D is a moment away, so nothing is shown rather than the plain version flashing by.
 */
export function useDemo(id: string, labels: number, data: unknown, place: Place = "project") {
  const mode = useScene((s) => (s.demoLive[place] === id ? "3d" : s.failed || !s.live || s.demoLive[place] === "failed" ? "css" : "wait"));
  /** There will be no 3D. Heights follow this, not `mode`, so the page never grows while someone is reading it. */
  const plain = useScene((s) => s.failed || s.demoLive[place] === "failed");
  const lite = useLite();
  const area = useRef<HTMLDivElement>(null);
  const signal = useRef<HTMLDivElement>(null);
  const nodes = useRef<HTMLElement[]>([]);
  const now = useRef<Demo["now"]>(Array.from({ length: labels }, () => ({ x: 0, y: 0 })));
  const timers = useRef<number[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0, below: false });

  useEffect(() => {
    const el = area.current!;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight, below: signal.current!.getBoundingClientRect().top > el.getBoundingClientRect().bottom - 10 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Every render may have changed what the visitor did, so every render tells the scene
  useEffect(() => {
    scene.set({ demos: { ...scene.get().demos, [place]: { id, area: area.current!, signal: signal.current!, labels: nodes.current, now: now.current, data } } });
  });
  useEffect(() => {
    const pending = timers;
    return () => {
      pending.current.forEach(clearTimeout);
      scene.set({ demos: { ...scene.get().demos, [place]: undefined } });
    };
  }, [place]);

  const later = useCallback((ms: number, fn: () => void) => void timers.current.push(window.setTimeout(fn, ms)), []);
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  /** Places a label from the page itself (mode "css"), in area px. */
  const put = useCallback((i: number, x: number, y: number) => {
    const el = nodes.current[i];
    if (!el) return;
    now.current[i] = { x, y };
    el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    el.style.visibility = "visible";
    el.style.opacity = "";
  }, []);
  const hide = useCallback((i: number) => {
    if (nodes.current[i]) nodes.current[i].style.visibility = "hidden";
  }, []);
  const label = useCallback(
    (i: number) => (el: HTMLElement | null) => {
      if (el) nodes.current[i] = el;
    },
    [],
  );

  return { mode, plain, live: mode === "3d", /** The opening may play: with the 3D, and on phones without it. */ plays: mode === "3d" || lite, area, signal, now, box, label, put, hide, later, stop, calm };
}

/** Plays a short preview once, when the project can move and the area is in view. Never with reduced motion. */
export function usePreview(live: boolean, area: React.RefObject<HTMLElement | null>, before: () => void, play: () => void) {
  const run = useRef({ before, play });
  useEffect(() => {
    run.current = { before, play };
  });
  useEffect(() => {
    if (!live || calm()) return;
    const wait = window.setTimeout(() => run.current.before(), 0);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        run.current.play();
      },
      { threshold: 0.55 },
    );
    io.observe(area.current!);
    return () => {
      clearTimeout(wait);
      io.disconnect();
    };
  }, [live, area]);
}
