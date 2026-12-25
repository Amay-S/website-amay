"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import { CAMERA, PALETTE, qualityFor, type ThemeName } from "./config";
import HeroWorld from "./HeroWorld";
import { scene } from "./store";

function readTheme(): ThemeName {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/**
 * The site's single WebGL canvas: fixed behind the page, ignoring the pointer so
 * scrolling and text selection always reach the HTML. Loaded only after the
 * page text, via SceneLayer.
 */
export default function SceneCanvas() {
  const [theme, setTheme] = useState<ThemeName>(readTheme);
  const [quality] = useState(() => qualityFor(innerWidth, devicePixelRatio));
  const [level, setLevel] = useState(0);
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [active, setActive] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(readTheme()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);

  // Stop rendering entirely once the hero is scrolled away
  useEffect(() => {
    const check = () => {
      const el = scene.get().stageEl;
      const on = !el || el.getBoundingClientRect().bottom > -80;
      // A fast jump can pause rendering before the last fade-out frame, so hide directly.
      if (!on && wrap.current) wrap.current.style.opacity = "0";
      setActive(on);
    };
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, []);

  const onFade = useCallback((o: number) => {
    if (wrap.current) wrap.current.style.opacity = String(o);
  }, []);
  const onStep = useCallback((dir: 1 | -1) => setLevel((l) => l + dir), []);

  // Past the last pixel ratio, one more level halves the ribbon density
  const last = quality.dpr.length - 1;

  return (
    <div ref={wrap} aria-hidden className="pointer-events-none fixed inset-0 -z-20" style={{ opacity: 0 }}>
      <Canvas
        flat
        dpr={quality.dpr[Math.min(level, last)]}
        frameloop={reduced ? "demand" : active ? "always" : "never"}
        camera={{ fov: CAMERA.fov, position: [0, 0, CAMERA.z], near: 0.1, far: 80 }}
        // Full-screen antialiasing costs about a quarter of the frame rate at 2x, where it is
        // barely visible: points, nodes and the core's outline are smoothed in their shaders.
        gl={{ antialias: quality.dpr[0] < 1.5, powerPreference: "high-performance", alpha: false, stencil: false }}
        onCreated={() => scene.set({ progress: Math.max(scene.get().progress, 0.75) })}
        style={{ pointerEvents: "none" }}
      >
        <color attach="background" args={[PALETTE[theme].bg]} />
        <HeroWorld theme={theme} quality={quality} sparse={level > last} canStep={level <= last} reduced={reduced} onFade={onFade} onStep={onStep} />
      </Canvas>
    </div>
  );
}
