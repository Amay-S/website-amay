"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { flags, isLite } from "@/lib/device";

const never = () => () => {};

/** Live numbers for testing on real phones. Only with ?debug=1; nothing is measured otherwise. */
export default function DebugPanel() {
  const on = useSyncExternalStore(never, () => flags.debug, () => false);
  const box = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!on) return;
    const errors: string[] = [], gaps: { at: number; ms: number }[] = [];
    let id = 0, last = 0, shown = 0, worst = 0, frames = 0, late = 0, moved = 0, y = scrollY, scrollFrames = 0, scrollMs = 0;
    const onError = (e: ErrorEvent) => errors.push(e.message);
    const onReject = (e: PromiseRejectionEvent) => errors.push(String(e.reason));
    addEventListener("error", onError);
    addEventListener("unhandledrejection", onReject);
    const tick = (now: number) => {
      id = requestAnimationFrame(tick);
      const ms = last ? now - last : 0;
      last = now;
      if (ms && ms < 3000 && now > 3000) {
        frames++;
        gaps.push({ at: now, ms });
        worst = Math.max(worst, ms);
        if (ms > 50) late++;
        if (scrollY !== y) moved = now;
        if (now - moved < 150 && moved) {
          scrollFrames++;
          scrollMs += ms;
        }
      }
      y = scrollY;
      if (now - shown < 500 || !box.current) return;
      const span = now - shown;
      while (gaps.length && now - gaps[0].at > 5000) gaps.shift();
      const clips = [...document.querySelectorAll("video")], play = clips.filter((v) => !v.paused);
      const files = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const js = files.filter((f) => f.name.includes(".js")).reduce((n, f) => n + f.encodedBodySize, 0);
      box.current.textContent = [
        `${Math.round((frames * 1000) / span)} fps now, ${scrollMs ? Math.round((scrollFrames * 1000) / scrollMs) : "-"} fps while scrolling`,
        `slowest frame ${Math.round(gaps.reduce((m, g) => Math.max(m, g.ms), 0))} ms (5 s), ${Math.round(worst)} ms (all)`,
        `frames over 50 ms: ${late}`,
        `${isLite() ? "phone" : "desktop"} version${flags.moving ? "" : ", stills only"}, 3D canvases ${document.querySelectorAll("canvas").length}`,
        `loops ${clips.length} loaded, ${play.length} playing${play[0] ? ` (${play[0].currentSrc.split("/").pop()})` : ""}`,
        `screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}x, JavaScript ${Math.round(js / 1024)} KB`,
        ...errors.slice(-2),
      ].join("\n");
      frames = 0;
      shown = now;
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      removeEventListener("error", onError);
      removeEventListener("unhandledrejection", onReject);
    };
  }, [on]);

  if (!on) return null;
  return (
    <pre
      ref={box}
      aria-hidden
      data-debug
      className="pointer-events-none fixed bottom-0 left-0 z-[80] max-w-full whitespace-pre-wrap rounded-tr-lg bg-black px-2.5 py-2 font-mono text-[11px] leading-[1.45] text-white"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    />
  );
}
