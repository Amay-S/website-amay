"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { scene } from "./store";

// The 3D bundle is split out and fetched only after the page text has painted.
const SceneCanvas = dynamic(
  () =>
    import("./SceneCanvas").then((m) => {
      scene.set({ progress: Math.max(scene.get().progress, 0.5) });
      return m;
    }),
  { ssr: false },
);

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    scene.set({ failed: true });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function SceneLayer() {
  const [go, setGo] = useState(false);

  useEffect(() => {
    if (!webglAvailable()) {
      scene.set({ failed: true });
      return;
    }
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      scene.set({ progress: 0.15 });
      setGo(true); // downloading starts now; the canvas appears when it arrives
      // Meanwhile, learn the browser's own frame rate from the fastest of a few frames
      const times: number[] = [];
      const tick = (now: number) => {
        times.push(now);
        if (cancelled) return;
        if (times.length < 14) requestAnimationFrame(tick);
        else {
          const gaps = times.slice(1).map((x, i) => x - times[i]).sort((a, b) => a - b);
          scene.mutate((s) => (s.refresh = 1000 / Math.max(gaps[4], 4)));
        }
      };
      requestAnimationFrame(tick);
    };
    // Wait for the page to finish loading, then for the browser to be idle.
    const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 200));
    if (document.readyState === "complete") idle();
    else addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      removeEventListener("load", idle);
    };
  }, []);

  return go ? (
    <Boundary>
      <SceneCanvas />
    </Boundary>
  ) : null;
}
