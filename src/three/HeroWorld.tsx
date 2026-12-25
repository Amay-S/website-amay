"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { NODES_PER_STREAM, PALETTE, QUALITY, TIMING, WORKSTREAMS, type ThemeName, type Tier } from "./config";
import { glowFragment, glowVertex, ribbonFragment, ribbonVertex, shellFragment } from "./shaders";
import { focusedRibbon, scene } from "./store";

/**
 * Four workstreams entering from different directions. Each sweeps inward and
 * meets the core from the side (like streams merging), not head-on like spokes.
 * [start angle (deg), depth phase, inflow twist]
 */
// Deliberately uneven (angles, lengths, both curl directions) so the four
// streams never form a symmetric pinwheel. [angle deg, depth phase, twist, length]
const STREAMS: [number, number, number, number][] = [
  [163, 0.2, 0.75, 11.5],
  [66, 1.9, -0.95, 6.6],
  [258, 3.6, -0.6, 8.4],
  [326, 5.1, 1.1, 10.4],
];
const PATHS: [number, number, number][][] = STREAMS.map(([deg, phase, twist, len]) =>
  Array.from({ length: 9 }, (_, i) => {
    const s = i / 8;
    const r = len * Math.pow(1 - s, 1.15);
    const th = (deg * Math.PI) / 180 + twist * Math.pow(s, 1.6);
    const z = Math.sin(s * Math.PI * 1.4 + phase) * 1.8 * (1 - s);
    return [Math.cos(th) * r, Math.sin(th) * r * 0.78, z] as [number, number, number];
  }),
);
const UP = new THREE.Vector3(0, 0, 1);
const TABLE = 512;

/** Deterministic random numbers so every visitor sees the same composition. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Frames = { p: THREE.Vector3[]; n: THREE.Vector3[]; b: THREE.Vector3[] };

function frames(curve: THREE.Curve<THREE.Vector3>): Frames {
  const p: THREE.Vector3[] = [], n: THREE.Vector3[] = [], b: THREE.Vector3[] = [];
  for (let i = 0; i < TABLE; i++) {
    const t = i / (TABLE - 1);
    const tan = curve.getTangentAt(t);
    const nn = new THREE.Vector3().crossVectors(tan, UP);
    if (nn.lengthSq() < 1e-6) nn.set(1, 0, 0);
    nn.normalize();
    p.push(curve.getPointAt(t));
    n.push(nn);
    b.push(new THREE.Vector3().crossVectors(tan, nn).normalize());
  }
  return { p, n, b };
}
const at = (f: Frames, t: number) => Math.min(TABLE - 1, Math.round(t * (TABLE - 1)));

function ribbonGeometry(f: Frames, count: number, seed: number) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3), roll = new Float32Array(count * 3), scatter = new Float32Array(count * 3);
  const tt = new Float32Array(count), sd = new Float32Array(count);
  const v = new THREE.Vector3(), rv = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const t = Math.pow(r(), 0.9);
    const k = at(f, t);
    const width = 1.15 * Math.pow(1 - t, 0.9) + 0.04;
    const g1 = Math.max(-2.2, Math.min(2.2, gauss(r))) * 0.45;
    const g2 = Math.max(-2.2, Math.min(2.2, gauss(r))) * 0.45;
    v.copy(f.p[k]).addScaledVector(f.n[k], g1 * width).addScaledVector(f.b[k], g2 * width * 0.25);
    pos.set([v.x, v.y, v.z], i * 3);
    rv.copy(f.b[k]).multiplyScalar(0.8).addScaledVector(f.n[k], 0.35 * g1).normalize();
    roll.set([rv.x, rv.y, rv.z], i * 3);
    const s = 2 + r() * 4;
    scatter.set([v.x * 1.3 + gauss(r) * s, v.y * 1.3 + gauss(r) * s, v.z + gauss(r) * s], i * 3);
    tt[i] = t;
    sd[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aRoll", new THREE.BufferAttribute(roll, 3));
  g.setAttribute("aScatter", new THREE.BufferAttribute(scatter, 3));
  g.setAttribute("aT", new THREE.BufferAttribute(tt, 1));
  g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
  return g;
}

type Props = { theme: ThemeName; tier: Tier; reduced: boolean; onFade: (o: number) => void };

export default function HeroWorld({ theme, tier, reduced, onFade }: Props) {
  const { camera, size, gl, viewport, invalidate } = useThree();
  const pal = PALETTE[theme];
  const q = QUALITY[tier];

  const root = useRef<THREE.Group>(null);
  const core = useRef<THREE.Group>(null);
  const shell = useRef<THREE.Mesh>(null);
  const nodes = useRef<THREE.InstancedMesh>(null);
  const light = useRef<THREE.PointLight>(null);

  const ribbonFrames = useMemo(
    () => PATHS.map((pts) => frames(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal"))),
    [],
  );

  // Shared uniforms: one object per value, referenced by all four ribbon materials
  const shared = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntro: { value: reduced ? 1 : 0 },
      uFold: { value: 0 },
      uPulse: { value: -1 },
      uPointer: { value: new THREE.Vector3(99, 99, 0) },
      uPointerOn: { value: 0 },
      uPixelRatio: { value: 1 },
      uSize: { value: 1 },
      uFlow: { value: TIMING.flowSpeed },
      uCrest: { value: pal.crest },
      uFogFar: { value: pal.fogFar },
      uColA: { value: new THREE.Color(pal.ribbonA) },
      uColB: { value: new THREE.Color(pal.ribbonB) },
      uRect: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFeather: { value: 80 },
      uAlphaMul: { value: pal.alphaMul },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const ribbons = useMemo(() => {
    return ribbonFrames.map((f, i) => {
      const geometry = ribbonGeometry(f, q.pointsPerRibbon, 1000 + i * 77);
      const material = new THREE.ShaderMaterial({
        uniforms: { ...shared, uHi: { value: 1 } },
        vertexShader: ribbonVertex,
        fragmentShader: ribbonFragment,
        transparent: true,
        depthWrite: false,
        blending: pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      material.toneMapped = false;
      return new THREE.Points(geometry, material);
    });
  }, [ribbonFrames, q.pointsPerRibbon, shared, pal.additive]);

  // Dispose geometry and materials when the quality tier or theme rebuilds them
  useEffect(
    () => () =>
      ribbons.forEach((r) => {
        r.geometry.dispose();
        (r.material as THREE.Material).dispose();
      }),
    [ribbons],
  );

  // Theme colours without rebuilding
  useEffect(() => {
    shared.uColA.value.set(pal.ribbonA);
    shared.uColB.value.set(pal.ribbonB);
    shared.uCrest.value = pal.crest;
    shared.uFogFar.value = pal.fogFar;
    shared.uAlphaMul.value = pal.alphaMul;
    invalidate();
  }, [pal, shared, invalidate]);

  // Team nodes: 10 per workstream along each ribbon
  const nodeData = useMemo(() => {
    const r = rng(42);
    return ribbonFrames.flatMap((f, w) =>
      Array.from({ length: NODES_PER_STREAM }, (_, j) => {
        const t = 0.07 + j * 0.086;
        const k = at(f, t);
        const side = (r() - 0.5) * 0.6 * (1.35 * Math.pow(1 - t, 0.9));
        const base = f.p[k].clone().addScaledVector(f.n[k], side);
        const scatter = base.clone().multiplyScalar(1.5).add(new THREE.Vector3(gauss(r), gauss(r), gauss(r)).multiplyScalar(2.5));
        return { w, t, base, roll: f.b[k].clone(), scatter, seed: r() };
      }),
    );
  }, [ribbonFrames]);

  // Hit-test samples along each ribbon, for hover and tap
  const samples = useMemo(
    () => ribbonFrames.map((f) => Array.from({ length: 28 }, (_, i) => f.p[at(f, 0.04 + i * 0.03)].clone())),
    [ribbonFrames],
  );

  const glassMat = useMemo(() => {
    const m = q.transmission
      ? new THREE.MeshPhysicalMaterial({
          color: pal.glass,
          roughness: 0.08,
          metalness: 0.1,
          transmission: 0.96,
          thickness: 1.4,
          ior: 1.45,
          attenuationColor: new THREE.Color(pal.attenuation),
          attenuationDistance: 3.2,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
          envMapIntensity: pal.envIntensity,
          flatShading: true,
        })
      : new THREE.MeshStandardMaterial({
          color: pal.glass,
          roughness: 0.16,
          metalness: 0.65,
          transparent: true,
          opacity: theme === "dark" ? 0.5 : 0.42,
          envMapIntensity: pal.envIntensity * 1.4,
          flatShading: true,
        });
    return m;
  }, [q.transmission, pal, theme]);
  useEffect(() => () => glassMat.dispose(), [glassMat]);

  // Soft contact shadow under the core (a radial gradient, so ribbons never cast odd shapes)
  const shadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => shadowTex.dispose(), [shadowTex]);

  const coreGeo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(coreGeo, 1), [coreGeo]);
  const glowMat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uI: { value: 0 } },
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
    });
    m.toneMapped = false;
    return m;
     
  }, []);
  const shellMat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      uniforms: { uA: { value: new THREE.Color() }, uAlpha: { value: 0 }, uRect: shared.uRect, uFeather: shared.uFeather },
      vertexShader: glowVertex,
      fragmentShader: shellFragment,
      transparent: true,
      depthWrite: false,
    });
    m.toneMapped = false;
    return m;
  }, [shared]);
  useEffect(() => {
    glowMat.uniforms.uA.value.set(pal.coreInnerA);
    glowMat.uniforms.uB.value.set(pal.coreInnerB);
    shellMat.uniforms.uA.value.set(pal.ribbonB);
    shellMat.blending = pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    shellMat.needsUpdate = true;
  }, [pal, glowMat, shellMat]);

  // Reduced motion renders on demand: redraw when the page scrolls or resizes
  useEffect(() => {
    if (!reduced) return;
    const go = () => invalidate();
    addEventListener("scroll", go, { passive: true });
    addEventListener("pointermove", go, { passive: true });
    return () => {
      removeEventListener("scroll", go);
      removeEventListener("pointermove", go);
    };
  }, [reduced, invalidate]);

  const clock = useRef({ start: -1, nextPulse: 0, pulseAt: -1, fade: 0, tilt: new THREE.Vector2(), first: true });
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc: new THREE.Vector2(), c: new THREE.Color() }),
    [],
  );
  const hiValues = useRef([1, 1, 1, 1]);

  useFrame((state, delta) => {
    const g = root.current;
    if (!g || !core.current) return;
    const st = scene.get();
    const c = clock.current;
    const time = state.clock.elapsedTime;
    if (c.start < 0) {
      c.start = time;
      c.nextPulse = TIMING.introSeconds + 4;
    }
    const t = time - c.start;
    const dpr = gl.getPixelRatio();
    const W = size.width, H = size.height;
    const mobile = W < 1024;

    // ── Composition: anchor the core to the hero stage element ──
    const el = st.stageEl;
    let fold = 0;
    if (el) {
      const r = el.getBoundingClientRect();
      fold = Math.min(1, Math.max(0, -r.top / (r.height * 0.85)));
      if (reduced) fold = fold > 0.5 ? 1 : 0;
      const cx = r.left + r.width * (mobile ? 0.5 : 0.56);
      const cy = r.top + r.height * 0.5;
      // Phase 3 continues this path into "How I ship"; for now the core folds in place.
      g.position.set((cx / W - 0.5) * viewport.width, -(cy / H - 0.5) * viewport.height, 0);
      const px = (mobile ? Math.min(r.width, r.height) / 6.4 : r.height / 6.8) * (viewport.height / H);
      g.scale.setScalar(px * (1 - fold * 0.45));
    }
    shared.uFold.value = fold;

    // Fade in on first frames, out as the hero folds away
    c.fade = Math.min(1, c.fade + delta / 0.7);
    onFade((reduced ? 1 : c.fade) * (1 - smooth(0.72, 1, fold)));
    if (c.first) {
      c.first = false;
      scene.set({ progress: 1 });
    }

    // Gentle parallax with the mouse (never under reduced motion or on touch)
    const fine = !reduced && matchMedia("(pointer: fine)").matches;
    const ptx = fine ? (st.pointer.x / W - 0.5) * 0.16 : 0;
    const pty = fine ? (st.pointer.y / H - 0.5) * 0.1 : 0;
    c.tilt.x += (pty - c.tilt.x) * 0.05;
    c.tilt.y += (ptx - c.tilt.y) * 0.05;
    g.rotation.set(0.08 + c.tilt.x, -0.18 + c.tilt.y, 0);

    // ── Intro, flow and release pulses ──
    const intro = reduced ? 1 : Math.min(1, t / TIMING.introSeconds);
    shared.uIntro.value = intro;
    shared.uTime.value = reduced ? 2.2 : t;
    let phase = -1;
    if (!reduced) {
      if (t >= c.nextPulse && c.pulseAt < 0) c.pulseAt = t;
      if (c.pulseAt >= 0) {
        phase = (t - c.pulseAt) / TIMING.pulseSeconds;
        if (phase >= 1) {
          phase = -1;
          c.pulseAt = -1;
          const [lo, hi] = TIMING.pulseEvery;
          c.nextPulse = t + lo + Math.random() * (hi - lo);
        }
      }
    }
    shared.uPulse.value = phase;
    shared.uPixelRatio.value = dpr;
    shared.uSize.value = mobile ? 1.6 : 1.4;

    // ── Core: lights up at the end of the intro, spins slowly, drag adds spin ──
    const boost = phase >= 0 ? Math.sin(Math.min(1, phase * 3) * Math.PI) * 1.2 : 0;
    const lit = (reduced ? 1 : smooth(0.62, 1, intro)) * pal.glow + boost;
    glowMat.uniforms.uI.value = lit;
    if (light.current) light.current.intensity = lit * 3;
    const spin = st.spinVelocity;
    core.current.rotation.y += (reduced ? 0 : TIMING.idleSpin * delta) + spin;
    core.current.rotation.x = 0.35 + Math.sin(t * 0.3) * (reduced ? 0 : 0.06);
    if (Math.abs(spin) > 1e-5) scene.mutate((s) => (s.spinVelocity *= 0.93));
    const cs = smooth(0.5, 1, intro);
    core.current.scale.setScalar(0.6 + cs * 0.4);
    if (shell.current) {
      shell.current.visible = phase >= 0;
      shell.current.scale.setScalar(1.05 + (1 - Math.pow(1 - Math.max(0, phase), 2)) * 1.25);
      shellMat.uniforms.uAlpha.value = phase >= 0 ? Math.pow(1 - phase, 1.6) * (theme === "dark" ? 0.7 : 0.45) : 0;
    }

    // ── Pointer: ribbon-space position for bending, and hover hit-testing ──
    g.updateMatrixWorld();
    const over = st.pointer.over;
    shared.uPointerOn.value += ((over && !reduced ? 1 : 0) - shared.uPointerOn.value) * 0.08;
    if (over) {
      tmp.ndc.set((st.pointer.x / W) * 2 - 1, -(st.pointer.y / H) * 2 + 1);
      tmp.ray.setFromCamera(tmp.ndc, camera);
      if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.v)) shared.uPointer.value.copy(g.worldToLocal(tmp.v));
      let best = -1, bestD = 46;
      samples.forEach((list, i) => {
        for (const s of list) {
          tmp.v.copy(s).applyMatrix4(g.matrixWorld).project(camera);
          const d = Math.hypot((tmp.v.x * 0.5 + 0.5) * W - st.pointer.x, (-tmp.v.y * 0.5 + 0.5) * H - st.pointer.y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      });
      const hover = best < 0 ? null : best;
      if (hover !== st.hover) scene.set({ hover });
    } else if (st.hover !== null) scene.set({ hover: null });

    // Ribbon emphasis
    const focus = focusedRibbon(scene.get());
    ribbons.forEach((rb, i) => {
      const target = focus === null ? 1 : i === focus ? 1.8 : 0.28;
      hiValues.current[i] += (target - hiValues.current[i]) * 0.12;
      (rb.material as THREE.ShaderMaterial).uniforms.uHi.value = hiValues.current[i];
    });

    // Text mask in drawing-buffer pixels
    const te = st.textEl;
    if (te) {
      const r = te.getBoundingClientRect();
      const pad = 16;
      // Desktop: the whole column left of the text's right edge. Mobile: the text block.
      const x0 = mobile ? r.left - pad : -1e5;
      const top = mobile ? r.top - pad : -1e5;
      const bottom = mobile ? r.bottom + pad : 1e5;
      shared.uRect.value.set(x0 * dpr, (H - bottom) * dpr, (r.right + pad) * dpr, (H - top) * dpr);
      shared.uFeather.value = (mobile ? 40 : 90) * dpr;
    }

    // ── Team nodes follow the same wave as the ribbon points ──
    const inst = nodes.current;
    if (inst) {
      const tr = te?.getBoundingClientRect();
      nodeData.forEach((nd, i) => {
        const taper = Math.pow(1 - nd.t, 1.2);
        const wave = Math.sin(nd.t * 18 - shared.uTime.value * TIMING.flowSpeed + nd.seed * 0.8);
        tmp.v.copy(nd.base).addScaledVector(nd.roll, wave * 0.5 * taper);
        const k0 = Math.min(1, Math.max(0, intro * 1.7 - (1 - nd.t) * 0.7));
        const k = k0 * k0 * (3 - 2 * k0);
        tmp.v.lerpVectors(nd.scatter, tmp.v, k);
        tmp.v.multiplyScalar(1 - fold * fold * 0.96);
        const hi = hiValues.current[nd.w];
        let scale = (0.6 + 0.4 * k) * (0.85 + Math.min(hi, 1.6) * 0.25) * (hi < 0.6 ? 0.7 : 1) * (1 - fold * 0.9);
        if (tr) {
          // hide nodes that would sit behind the text
          const w = tmp.s.copy(tmp.v).applyMatrix4(g.matrixWorld).project(camera);
          const sx = (w.x * 0.5 + 0.5) * W, sy = (-w.y * 0.5 + 0.5) * H;
          const dx = Math.max((mobile ? tr.left : -1e5) - 24 - sx, sx - tr.right - 24, 0), dy = mobile ? Math.max(tr.top - 24 - sy, sy - tr.bottom - 24, 0) : 0;
          scale *= smooth(0, 70, Math.hypot(dx, dy));
        }
        tmp.m.compose(tmp.v, tmp.q, tmp.s.setScalar(scale));
        inst.setMatrixAt(i, tmp.m);
        tmp.c.set(pal.nodes[nd.w % 2]).multiplyScalar((theme === "dark" ? 1.15 : 0.85) * Math.max(0.35, Math.min(hi, 1.4)));
        inst.setColorAt(i, tmp.c);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      {ribbons.map((r, i) => (
        <primitive key={`${i}-${r.uuid}`} object={r} />
      ))}
      <instancedMesh ref={nodes} args={[undefined, undefined, WORKSTREAMS * NODES_PER_STREAM]} frustumCulled={false}>
        <icosahedronGeometry args={[0.05, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group ref={core}>
        <mesh geometry={coreGeo} material={glassMat} />
        <lineSegments geometry={edgeGeo}>
          <lineBasicMaterial color={pal.edges} transparent opacity={theme === "dark" ? 0.35 : 0.5} toneMapped={false} />
        </lineSegments>
        <mesh material={glowMat}>
          <icosahedronGeometry args={[0.36, 4]} />
        </mesh>
      </group>
      <mesh ref={shell} material={shellMat} visible={false}>
        <sphereGeometry args={[1, 48, 48]} />
      </mesh>
      <pointLight ref={light} color={pal.ribbonB} intensity={0} distance={6} decay={2} />
      {q.shadows && (
        <mesh position={[0, -1.5, 0]} rotation-x={-Math.PI / 2} renderOrder={-1}>
          <planeGeometry args={[3.6, 3.6]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={pal.shadowOpacity} color={theme === "dark" ? "#000000" : "#1e293b"} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
