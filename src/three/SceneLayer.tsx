"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { flags, isLite } from "@/lib/device";
import { scene, useScene } from "./store";

// The 3D bundle is split out and fetched only after the page text has painted.
const SceneCanvas = dynamic(() => import("./SceneCanvas"), { ssr: false });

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
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // only a test: give its memory straight back
    return !!gl;
  } catch {
    return false;
  }
}

/**
 * The page without 3D has other heights, so a direct link (#skills) would end up beside its
 * section. Goes back to it while the page settles, until the visitor moves by themselves.
 */
function keepPlace() {
  const id = decodeURIComponent(location.hash.slice(1)).split("/")[0], target = id ? document.getElementById(id) : null;
  if (!target) return;
  const root = document.documentElement, moves = ["wheel", "touchstart", "pointerdown", "keydown"];
  const ro = new ResizeObserver(() => (location.hash.includes("/") ? document.querySelector("article:not([hidden])") ?? target : target).scrollIntoView({ behavior: "instant" }));
  const stop = () => {
    ro.disconnect();
    clearTimeout(timer);
    moves.forEach((m) => removeEventListener(m, stop));
  };
  const timer = setTimeout(stop, 2500);
  ro.observe(root);
  ro.observe(document.body);
  moves.forEach((m) => addEventListener(m, stop, { passive: true }));
  return stop;
}

export default function SceneLayer() {
  const [go, setGo] = useState(false);
  const failed = useScene((s) => s.failed);

  useEffect(() => {
    if (isLite()) return keepPlace(); // no live scene on phones (lib/device.ts): its code is never fetched
    if (!flags.moving || !webglAvailable()) {
      scene.set({ failed: true });
      return keepPlace();
    }
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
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

  return go && !failed ? (
    <Boundary>
      <SceneCanvas />
    </Boundary>
  ) : null;
}
