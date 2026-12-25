"use client";

import { Canvas, type RootState } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import { CAMERA, OVERSCAN, PALETTE, qualityFor, type ThemeName } from "./config";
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
  const onScreen = useRef(true);

  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(readTheme()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);

  // Stop rendering entirely while no 3D area is on screen
  useEffect(() => {
    const check = () => {
      const { stageEl, shipEl, impact, gallery, demos } = scene.get();
      const on = [stageEl, shipEl, ...(impact?.cells ?? []), gallery?.box, ...Object.values(demos).flatMap((d) => (d ? [d.area, d.signal] : []))].some((el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.bottom > -80 && r.top < innerHeight + 80;
      });
      // A fast jump can pause rendering with an old frame still showing, so hide directly
      // (and ignore a last frame that was already on its way).
      onScreen.current = on;
      if (!on && wrap.current) wrap.current.style.opacity = "0";
      setActive(on);
    };
    check();
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    // The page can also change under a still visitor, when a section's 3D arrives
    const ro = new ResizeObserver(check);
    ro.observe(document.body);
    const off = scene.subscribe(check);
    return () => {
      ro.disconnect();
      off();
      removeEventListener("scroll", check);
      removeEventListener("resize", check);
    };
  }, []);

  // Phones may take the 3D's memory away at any time, mostly from a page in the background.
  // The still comes back at once; the live scene returns with its memory, or not at all.
  const lost = useRef(false);
  const guard = useRef(() => {});
  useEffect(() => () => guard.current(), []);
  const onCreated = useCallback(({ gl, invalidate }: RootState) => {
    const canvas = gl.domElement;
    let timer = 0;
    const giveUp = () => scene.set({ failed: true });
    const arm = () => {
      clearTimeout(timer);
      // Only while someone is looking: a page in the background gets its memory back later
      if (lost.current && !document.hidden) timer = window.setTimeout(giveUp, 4000);
    };
    const onLost = () => {
      if (!canvas.isConnected) return; // closing down normally
      lost.current = true;
      if (wrap.current) wrap.current.style.opacity = "0";
      scene.set({ live: false });
      arm();
    };
    const onRestored = () => {
      clearTimeout(timer);
      lost.current = false;
      invalidate(3);
      requestAnimationFrame(() => requestAnimationFrame(() => !lost.current && scene.set({ live: true })));
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", arm);
    // A shader this phone cannot run would leave holes in the picture
    gl.debug.onShaderError = (ctx, program, vertex, fragment) => {
      if (ctx.isContextLost()) return;
      console.error("3D shader failed", ctx.getProgramInfoLog(program), ctx.getShaderInfoLog(vertex), ctx.getShaderInfoLog(fragment));
      giveUp();
    };
    guard.current = () => {
      clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", arm);
    };
  }, []);

  const onDraw = useCallback(() => {
    if (wrap.current && onScreen.current && !lost.current) wrap.current.style.opacity = "1";
  }, []);
  const onStep = useCallback((dir: 1 | -1) => setLevel((l) => l + dir), []);

  // Past the last pixel ratio, one more level halves the ribbon density
  const last = quality.dpr.length - 1;

  return (
    <div ref={wrap} aria-hidden className="pointer-events-none fixed inset-0 -z-20" style={{ opacity: 0, inset: OVERSCAN > 1 ? "-50%" : undefined }}>
      <Canvas
        flat
        dpr={quality.dpr[Math.min(level, last)]}
        frameloop={reduced ? "demand" : active ? "always" : "never"}
        camera={{ fov: CAMERA.fov, position: [0, 0, CAMERA.z], near: 0.1, far: 80 }}
        // Full-screen antialiasing costs about a quarter of the frame rate at 2x, where it is
        // barely visible: points, nodes and the core's outline are smoothed in their shaders.
        gl={{ antialias: quality.dpr[0] < 1.5, powerPreference: "high-performance", alpha: false, stencil: false }}
        style={{ pointerEvents: "none" }}
        onCreated={onCreated}
      >
        <color attach="background" args={[PALETTE[theme].bg]} />
        <HeroWorld theme={theme} quality={quality} sparse={level > last} canStep={level <= last} reduced={reduced} onDraw={onDraw} onStep={onStep} />
      </Canvas>
    </div>
  );
}
