"use client";

import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useCallback, useEffect, useRef, useState } from "react";
import { CAMERA, MOBILE_DPR_CAP, PALETTE, QUALITY, initialTier, type ThemeName, type Tier } from "./config";
import HeroWorld from "./HeroWorld";
import { scene } from "./store";

const ORDER: Tier[] = ["low", "medium", "high"];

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
  const [tier, setTier] = useState<Tier>(() => initialTier(innerWidth));
  const [maxTier] = useState<Tier>(() => initialTier(innerWidth));
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [active, setActive] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  const mobile = typeof innerWidth === "number" && innerWidth < 640;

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

  const step = (dir: 1 | -1) =>
    setTier((t) => {
      const i = Math.min(ORDER.indexOf(maxTier), Math.max(0, ORDER.indexOf(t) + dir));
      return ORDER[i];
    });

  const q = QUALITY[tier];
  const pal = PALETTE[theme];
  const bg = theme === "dark" ? "#09090b" : "#f8f8f9";

  return (
    <div ref={wrap} aria-hidden className="pointer-events-none fixed inset-0 -z-20" style={{ opacity: 0 }}>
      <Canvas
        dpr={[1, Math.min(q.dpr[1], mobile ? MOBILE_DPR_CAP : 2)]}
        frameloop={reduced ? "demand" : active ? "always" : "never"}
        camera={{ fov: CAMERA.fov, position: [0, 0, CAMERA.z], near: 0.1, far: 80 }}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
        onCreated={() => scene.set({ progress: Math.max(scene.get().progress, 0.75) })}
        style={{ pointerEvents: "none" }}
      >
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[bg, 14, pal.fogFar + 6]} />
        <PerformanceMonitor flipflops={3} onDecline={() => step(-1)} onIncline={() => step(1)} onFallback={() => setTier("low")} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={theme === "dark" ? 2.2 : 3} position={[0, 6, -4]} scale={[12, 3, 1]} />
          <Lightformer form="rect" intensity={1.6} color="#60a5fa" position={[-7, 1, 2]} rotation-y={Math.PI / 2} scale={[5, 7, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#22d3ee" position={[7, -1, 2]} rotation-y={-Math.PI / 2} scale={[5, 7, 1]} />
          <Lightformer form="ring" intensity={theme === "dark" ? 1.6 : 2.4} position={[3, 3, 7]} scale={2.5} />
        </Environment>
        <ambientLight intensity={theme === "dark" ? 0.25 : 0.8} />
        <directionalLight position={[4, 6, 6]} intensity={theme === "dark" ? 0.9 : 1.6} />
        <HeroWorld theme={theme} tier={tier} reduced={reduced} onFade={onFade} />
        {q.bloom && (
          <EffectComposer multisampling={0} enableNormalPass={false}>
            <Bloom mipmapBlur intensity={pal.bloom} luminanceThreshold={0.62} luminanceSmoothing={0.25} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
