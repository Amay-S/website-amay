"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { createClearance } from "./clearance";
import { CAMERA, CORE_RADIUS, FILM, IMPACT, MIN_FPS_SHARE, OVERSCAN, PALETTE, PMO, SHIP, TIMING, type Quality, type ThemeName } from "./config";
import { createImpact, type Cell } from "./impact";
import { createGallery } from "./gallery";
import { DEMOS } from "./projects";
import { type DemoScene, signalPlan } from "./projects/kit";
import { entryPoints, fabricGeometry, facetPlanes, hitSamples, nodesGeometry, pointsGeometry } from "./ribbons";
import {
  cardVertex, coreFragment, coreVertex, fabricFragment, fabricVertex, haloFragment,
  nodesFragment, nodesVertex, pointsFragment, pointsVertex,
} from "./shaders";
import { createStages } from "./stages";
import { type Demo, focusedRibbon, type Place, PLACES, scene } from "./store";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Everything the scene draws: at most eight draw calls around the core, six for the impact objects, two for the project selector and a few for the open project, all animation on the GPU, no post-processing. */
function build(quality: Quality) {
  const color = () => ({ value: new THREE.Color() });
  // One object per value; materials reference the same object, so each is set once per frame
  const u = {
    uTime: { value: 0 }, uFold: { value: 0 }, uPulse: { value: -1 },
    uPointer: { value: new THREE.Vector3(99, 99, 0) }, uPointerOn: { value: 0 },
    uHi: { value: new THREE.Vector4(1, 1, 1, 1) },
    uFlow: { value: TIMING.flowSpeed }, uFogFar: { value: 22 }, uCrest: { value: 0 }, uAlphaMul: { value: 1 },
    uPixelRatio: { value: 1 }, uSize: { value: 1 }, uPx: { value: 1 }, uUnit: { value: 1 }, uLight: { value: 0 },
    uColA: color(), uColB: color(), uNodeA: color(), uNodeB: color(),
    uRect: { value: new THREE.Vector4() }, uFeather: { value: 80 },
    uA: color(), uB: color(), uGlass: color(), uBg: color(),
    uVis: { value: 1 },
    uI: { value: 0 }, uHalo: { value: 0 }, uPhase: { value: -1 }, uRing: { value: 0 },
    uRadius: { value: 3 }, uToWorld: { value: new THREE.Matrix3() },
    uEntry: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) },
  };
  const glow = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform> = u) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false });

  const coreGeo = new THREE.IcosahedronGeometry(1, 1);
  const planes = facetPlanes(coreGeo);
  const coreMat = new THREE.ShaderMaterial({ uniforms: { ...u, uPlanes: { value: planes } }, vertexShader: coreVertex, fragmentShader: coreFragment(planes.length), transparent: true });

  const points = new THREE.Points(pointsGeometry(quality.rows, quality.cols), glow(pointsVertex, pointsFragment));
  const fabric = new THREE.Mesh(fabricGeometry(), glow(fabricVertex, fabricFragment));
  (fabric.material as THREE.Material).side = THREE.DoubleSide;
  const nodes = new THREE.Points(nodesGeometry(), glow(nodesVertex, nodesFragment));
  const core = new THREE.Mesh(coreGeo, coreMat);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(cardVertex, haloFragment, { ...u, uI: u.uHalo }));
  (halo.material as THREE.Material).depthTest = false;
  halo.frustumCulled = false;

  const stages = createStages(coreGeo, u);

  // Soft contact shadow under the core
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.7;

  const impact = createImpact(u, map);
  const gallery = createGallery(u);

  const travelling = new THREE.Group(); // moves with the core; everything else stays on the page
  const root = new THREE.Group();
  const order = [shadow, core, stages.pieces, stages.beams, fabric, points, nodes, halo];
  order.forEach((o, i) => (o.renderOrder = i));
  travelling.add(...order);
  root.add(travelling, impact.root, gallery.root);
  const blended = [fabric, points, nodes, halo];
  return {
    u, root, travelling, impact, gallery, core, points, shadow, stages, blended,
    ribbons: [fabric, points, nodes],
    dispose() {
      map.dispose();
      stages.dispose();
      impact.dispose();
      gallery.dispose();
      [shadow, core, ...blended].forEach((o) => {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
    },
  };
}

/**
 * The core's place in "Impact in numbers", in screen px. On desktop it sits still between
 * the four objects. Stacked, it rests above each object in turn and glides to the next as
 * the page scrolls. `first` is where it arrives.
 */
function coreHome(el: { home: HTMLElement; cells: HTMLElement[] }, mobile: boolean, H: number) {
  if (!mobile) {
    const r = el.home.getBoundingClientRect(), y = r.top + r.height / 2;
    return { x: r.left + r.width / 2, y, first: y };
  }
  const docks = el.cells.map((c) => {
    const r = c.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + 38 };
  });
  let { x, y } = docks[0];
  for (let i = 1; i < docks.length; i++) {
    // Moves on once the current object has been read: its top passes the upper edge
    const k = smooth(H * 0.7, H * 0.32, docks[i].y);
    x += (docks[i].x - x) * k;
    y += (docks[i].y - y) * k;
  }
  return { x, y, first: docks[0].y };
}

type Props = {
  theme: ThemeName;
  quality: Quality;
  /** Last resort on slow devices: draw every other column. */
  sparse: boolean;
  canStep: boolean;
  reduced: boolean;
  onDraw: () => void;
  onStep: (dir: 1 | -1) => void;
};

export default function HeroWorld({ theme, quality, sparse, canStep, reduced, onDraw, onStep }: Props) {
  const { camera, size, gl, scene: world, invalidate } = useThree();
  const pal = PALETTE[theme];
  const w = useMemo(() => build(quality), [quality]);
  useEffect(() => () => w.dispose(), [w]);

  const slots = useRef<Partial<Record<Place, { id: string; scene: DemoScene | null }>>>({});
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    const { u } = w, own = Object.values(slots.current).flatMap((x) => x.scene ?? []);
    u.uColA.value.set(pal.ribbonA);
    u.uColB.value.set(pal.ribbonB);
    u.uNodeA.value.set(pal.nodes[0]);
    u.uNodeB.value.set(pal.nodes[1]);
    u.uA.value.set(pal.coreA);
    u.uB.value.set(pal.coreB);
    u.uGlass.value.set(pal.glass);
    u.uBg.value.set(pal.bg);
    u.uCrest.value = pal.crest;
    u.uFogFar.value = pal.fogFar;
    u.uAlphaMul.value = pal.alphaMul;
    u.uRing.value = pal.ring;
    u.uLight.value = theme === "light" ? 1 : 0;
    const s = w.shadow.material as THREE.MeshBasicMaterial;
    s.opacity = pal.shadowOpacity;
    s.color.set(theme === "dark" ? "#000000" : "#1e293b");
    for (const m of [w.stages.uniforms, w.impact.uniforms, w.gallery.uniforms, ...own.map((x) => x.uniforms)]) {
      m.uGreen.value.set(pal.green);
      m.uWarn.value.set(pal.warn);
    }
    w.impact.shadow.opacity = pal.shadowOpacity * 0.8;
    w.impact.shadow.color.copy(s.color);
    [...w.blended, w.stages.beams, ...w.impact.blended, ...w.gallery.blended, ...own.flatMap((x) => x.blended)].forEach((o) => ((o.material as THREE.Material).blending = pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending));
    invalidate();
  }, [w, pal, theme, loaded, invalidate]);

  // Each place's own 3D: loaded when it comes near, thrown away when another project takes its place
  useEffect(() => {
    const all = slots.current;
    let gone = false;
    const drop = (place: Place) => {
      const old = all[place]?.scene;
      delete all[place];
      if (!old) return;
      w.root.remove(old.root);
      old.dispose();
    };
    const tell = (place: Place, live: string | undefined) => scene.set({ demoLive: { ...scene.get().demoLive, [place]: live } });
    const check = () => {
      for (const place of PLACES) {
        const el = scene.get().demos[place];
        if (all[place] && all[place].id !== el?.id) {
          drop(place);
          tell(place, undefined);
        }
        if (all[place] || !el || !DEMOS[el.id]) continue;
        const r = el.area.getBoundingClientRect();
        if (r.top > innerHeight * 2.2 || r.bottom < -innerHeight * 1.2) continue;
        const { id } = el, slot = (all[place] = { id, scene: null as DemoScene | null });
        DEMOS[id]()
          .then(async (create) => {
            if (gone || all[place] !== slot) return;
            const made = create(w.u);
            await gl.compileAsync(made.root, camera, world);
            if (gone || all[place] !== slot) return made.dispose();
            made.root.visible = false;
            slot.scene = made;
            w.root.add(made.root);
            setLoaded((n) => n + 1); // applies the theme
            tell(place, id);
            invalidate();
          })
          .catch(() => all[place] === slot && tell(place, "failed"));
      }
    };
    const off = scene.subscribe(check);
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    check();
    return () => {
      gone = true;
      off();
      removeEventListener("scroll", check);
      removeEventListener("resize", check);
      PLACES.forEach(drop);
    };
  }, [w, gl, camera, world, invalidate]);

  // Development only, see OVERSCAN: widen the picture without changing the perspective
  useEffect(() => {
    if (OVERSCAN === 1) return;
    const cam = camera as THREE.PerspectiveCamera, w0 = size.width / 2, h0 = size.height / 2;
    cam.aspect = w0 / h0;
    cam.setViewOffset(w0, h0, -w0 / 2, -h0 / 2, size.width, size.height);
    (window as unknown as { __still: () => string }).__still = () => {
      gl.render(world, camera);
      return gl.domElement.toDataURL("image/png");
    };
  }, [camera, size, gl, world]);

  // Compile in the background: on a first visit this takes a second or more, and
  // drawing straight away would freeze scrolling and clicks for that long.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    gl.compileAsync(w.root, camera, world).then(() => {
      if (!live) return;
      setReady(true);
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [w, gl, camera, world, invalidate]);

  useEffect(() => {
    const n = w.points.geometry.attributes.position.count;
    w.points.geometry.setDrawRange(0, sparse ? n / 2 : n);
  }, [w, sparse]);

  // Reduced motion renders on demand: redraw when the page scrolls or the pointer moves
  useEffect(() => {
    if (!reduced) return;
    const go = () => {
      clock.current.settle = 2; // what one frame works out, the next one draws
      invalidate();
    };
    const off = scene.subscribe(go);
    addEventListener("scroll", go, { passive: true, capture: true }); // also the selector's own scrolling
    addEventListener("pointermove", go, { passive: true });
    return () => {
      off();
      removeEventListener("scroll", go, { capture: true });
      removeEventListener("pointermove", go);
    };
  }, [reduced, invalidate]);

  const mobile = size.width / OVERSCAN < 1024;
  const radius = mobile ? CORE_RADIUS.mobile : CORE_RADIUS.desktop;
  const entries = useMemo(() => entryPoints(radius), [radius]);

  const clock = useRef({ t: 0, flow: TIMING.startAt, nextPulse: 6.5, pulseAt: -1, tiltX: 0, tiltY: 0, drawn: 0, frames: 0, span: 0, hold: 0, before: 0, slow: 0, warm: 0, sway: 0, size: 1, glow: 0, tilt: 0, ready: false, settle: 0, vis: 1 });
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc: new THREE.Vector2(), b: new THREE.Color() }),
    [],
  );
  const clearance = useMemo(() => createClearance(), []);
  useEffect(() => () => clearance.dispose(), [clearance]);
  const fine = useMemo(() => matchMedia("(pointer: fine)").matches, []);

  useFrame((_, delta) => {
    if (!ready) return;
    const { u, travelling: g, core, impact, gallery } = w;
    const st = scene.get();
    const c = clock.current;
    // Still invisible: introduce one object per frame, so the GPU never sets up all of them at once
    const parts = [...g.children, ...impact.root.children, ...gallery.root.children];
    if (c.warm < parts.length) {
      c.warm++;
      parts.forEach((o, i) => (o.visible = i < c.warm));
      if (reduced) invalidate();
      return;
    }
    const dt = OVERSCAN > 1 ? 0 : Math.min(delta, 0.1);
    c.t += dt;
    const t = c.t;
    const dpr = gl.getPixelRatio();
    const W = size.width / OVERSCAN, H = size.height / OVERSCAN;
    const worldH = 2 * CAMERA.z * Math.tan((CAMERA.fov * Math.PI) / 360);

    // ── Adaptive quality: step down after 3 s of sustained slowness ──
    if (!FILM && (canStep || c.before > 0) && c.before >= 0 && !reduced && t > 2.5 && delta < 0.25) {
      if (c.hold > 0) c.hold -= delta;
      else {
        c.frames++;
        c.span += delta;
        if (c.span >= 1.5) {
          const fps = c.frames / c.span;
          const slow = fps < Math.min(60, st.refresh) * MIN_FPS_SHARE;
          c.slow = slow ? c.slow + 1 : 0;
          if (c.before && fps < c.before * 1.1) {
            // The last step didn't help, so something else sets the pace (a battery
            // saver, a busy computer): go back to the better picture and stay there
            c.before = -1;
            onStep(-1);
          } else if (c.slow >= 2) {
            c.before = fps;
            c.slow = 0;
            c.hold = 1;
            onStep(1);
          } else if (!slow) c.before = 0;
          c.frames = c.span = 0;
        }
      }
    }

    // ── Composition: the core sits on the hero stage, then travels to "How I ship" ──
    const { stages } = w;
    const near = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return r.bottom > -80 && r.top < H + 80;
    };
    const docked: { place: Place; k: number }[] = [];
    let travel = 0, onward = 0, unit = 1, cx = W / 2, cy = H / 2, flight = 0;
    if (st.stageEl) {
      const r = st.stageEl.getBoundingClientRect();
      cx = r.left + r.width * (mobile ? 0.5 : 0.56);
      cy = r.top + r.height * (W < 640 ? 0.36 : mobile ? 0.42 : 0.5);
      unit = mobile ? Math.min(r.width, r.height) / 6 : r.height / 6.8;
      if (st.shipEl) {
        const q = st.shipEl.getBoundingClientRect(), qy = q.top + q.height / 2;
        // Leaves as soon as the page moves, and has arrived by the time its place is comfortably in view
        const start = H * 0.06, end = Math.max(start + 1, scrollY + qy - H * 0.6);
        travel = Math.min(1, Math.max(0, (scrollY - start) / (end - start)));
        if (reduced) travel = travel > 0.6 ? 1 : 0;
        const e = travel * travel * (3 - 2 * travel);
        cx += (q.left + q.width / 2 - cx) * e;
        cy += (qy - cy) * e;
        unit += (Math.min(q.width / 5.7, q.height / 5) - unit) * e;
        if (st.impact && travel === 1) {
          // ...and on to "Impact in numbers", once "How I ship" has moved up out of the way
          const home = coreHome(st.impact, mobile, H);
          const leave = scrollY + qy - H * (mobile ? 0.14 : 0.34), arrive = Math.max(leave + 1, scrollY + home.first - H * (mobile ? 0.42 : 0.62));
          onward = Math.min(1, Math.max(0, (scrollY - leave) / (arrive - leave)));
          if (reduced) onward = onward > 0.5 ? 1 : 0;
          const k = onward * onward * (3 - 2 * onward);
          cx += (home.x - cx) * (mobile ? k : smooth(0, 0.62, onward)); // sideways first, clear of the objects
          cy += (home.y - cy) * k;
          unit += ((mobile ? IMPACT.corePx.mobile : IMPACT.corePx.desktop * Math.min(1, W / 1440)) / radius - unit) * k;
        }
      }
      // Further down it flies from dock to dock: off as the next one enters the screen, there once it is in view
      PLACES.forEach((place) => {
        const el = st.demos[place];
        if (!el) return;
        const q = el.signal.getBoundingClientRect(), plan = place === "project" ? signalPlan(q.width, q.height) : { x: q.width / 2, coreY: q.height / 2, r: q.height / 2 };
        const y = q.top + plan.coreY, end = H < 500 ? H - plan.r - 20 : H * 0.76, raw = Math.min(1, Math.max(0, (H * 1.02 - y) / (H * 1.02 - end)));
        const k = reduced ? (raw > 0.4 ? 1 : 0) : raw * raw * (3 - 2 * raw);
        if (k === 0) return;
        for (const other of docked) other.k *= 1 - k;
        docked.push({ place, k });
        cx += (q.left + plan.x - cx) * k;
        cy = Math.max(cy, -H * 0.12);
        cy += (y - cy) * k;
        unit += (plan.r / radius - unit) * k;
        flight = Math.max(flight * (1 - k), Math.sin(k * Math.PI));
      });
      unit *= worldH / H;
      g.position.set((cx / W - 0.5) * worldH * (W / H), -(cy / H - 0.5) * worldH, 0);
      g.scale.setScalar(unit);
    }
    // Small screens fold sooner, before the ribbons reach the next heading
    const fold = Math.min(1, travel / (mobile ? 0.5 : 0.7)), open = smooth(0.55, 1, travel) * (1 - smooth(0, 0.3, onward));
    u.uFold.value = fold;
    w.ribbons.forEach((o) => (o.visible = fold < 0.995));
    stages.pieces.visible = stages.beams.visible = open > 0.001;

    // Opaque from its first frame: the matching still on top does the crossfade
    onDraw();

    // Gentle parallax with the mouse (never under reduced motion or on touch)
    const par = fine && !reduced;
    c.tiltX += ((par ? (st.pointer.y / H - 0.5) * 0.1 : 0) - c.tiltX) * 0.05;
    c.tiltY += ((par ? (st.pointer.x / W - 0.5) * 0.16 : 0) - c.tiltY) * 0.05;

    // ── Project selector, and the one open project ──
    gallery.root.visible = !!st.gallery && near(st.gallery.box);
    if (gallery.root.visible) gallery.update({ ...st.gallery!, dt, reduced, W, H, k: worldH / H, tiltX: c.tiltX, tiltY: c.tiltY });
    let progress = 0, done = 0, at = 0;
    for (const place of PLACES) {
      const own = slots.current[place]?.scene, el: Demo | undefined = st.demos[place];
      if (!own) continue;
      own.root.visible = !!el && (near(el.area) || near(el.signal));
      if (!own.root.visible) continue;
      const k = docked.find((x) => x.place === place)?.k ?? 0;
      own.update({ dt, reduced, el: el!, W, H, k: worldH / H, mobile, tiltX: c.tiltX, tiltY: c.tiltY, core: g.position, coreRadius: radius * unit, docked: k, seen: c.vis });
      at += k;
      progress += own.progress * k;
      done += own.ready * k;
    }
    // The core never covers text, badges, panels or buttons: gone before it touches one, back once there is room.
    // On the way it needs a wide berth; at its dock, where the layout keeps a gap, a narrow one.
    // Measured last, when the scenes have put their labels in place for this frame.
    const wide = 5 + 19 * Math.max(flight, Math.sin(travel * Math.PI), Math.sin(onward * Math.PI));
    const room = smooth(0, wide, clearance.around(cx, cy, ((radius * unit * H) / worldH) * Math.max(1, c.size) * 1.03, wide, flight > 0.03));
    c.vis = reduced || room < c.vis || t < 0.5 ? room : c.vis + (room - c.vis) * (1 - Math.exp(-dt * 6));
    if (FILM) c.vis = 1;
    const vis = c.vis;
    u.uVis.value = vis;
    w.shadow.visible = vis > 0.01;
    (w.shadow.material as THREE.MeshBasicMaterial).opacity = pal.shadowOpacity * vis;

    if (done > 0.5 && !c.ready && !reduced) c.pulseAt = t; // one ring of light at an end state
    c.ready = done > 0.5;

    // ── "How I ship": each stage sets the core's size, light and surroundings ──
    const pace = 1 - Math.exp(-dt * 4);
    const to = (list: number[], hero: number) => hero + (list[st.shipStage] - hero) * open;
    const settle = (now: number, goal: number) => (reduced || open === 0 ? goal : now + (goal - now) * pace);
    c.size = settle(c.size, to(SHIP.coreSize, 1));
    c.glow = settle(c.glow, to(SHIP.coreGlow, 1));
    c.tilt = settle(c.tilt, to(SHIP.tilt, 0));
    g.rotation.set(0.08 + c.tiltX + c.tilt, -0.18 + c.tiltY, 0);

    // ── Flow and release pulses: open on the still's pose, then ease up to full ──
    const ease = smooth(0, TIMING.easeInSeconds, t);
    c.flow += dt * ease;
    let phase = -1;
    if (!reduced) {
      if (t >= c.nextPulse && c.pulseAt < 0 && travel < 0.2) c.pulseAt = t; // the ring belongs to the hero
      if (c.pulseAt >= 0) {
        phase = (t - c.pulseAt) / TIMING.pulseSeconds;
        if (phase >= 1) {
          phase = c.pulseAt = -1;
          const [lo, hi] = TIMING.pulseEvery;
          c.nextPulse = t + lo + Math.random() * (hi - lo);
        }
      }
    }
    if (FILM) {
      // One release in every loop, and waves that end where they began
      phase = ((t % FILM) - 1) / TIMING.pulseSeconds;
      if (phase < 0 || phase > 1 || travel > 0) phase = -1;
      u.uFlow.value = 1.5;
      c.flow = ((t % FILM) / FILM) * ((4 * Math.PI) / 3);
    }
    u.uTime.value = reduced ? TIMING.startAt : c.flow;
    u.uPulse.value = u.uPhase.value = phase;
    u.uPixelRatio.value = dpr;
    u.uSize.value = (mobile ? 1.9 : 2.1) * (sparse ? 1.25 : 1);
    u.uPx.value = (H * dpr) / (2 * Math.tan((CAMERA.fov * Math.PI) / 360));
    u.uUnit.value = unit;

    // ── Core: spins slowly, drag adds spin ──
    const lit = c.glow * (1 + (PMO.glow[0] - 1) * at + PMO.glow[1] * progress + PMO.glow[2] * done) * (reduced ? 1 : TIMING.startGlow + (1 - TIMING.startGlow) * ease) * pal.glow + (phase >= 0 ? Math.sin(Math.min(1, phase * 3) * Math.PI) * 0.45 : 0);
    u.uI.value = lit;
    u.uHalo.value = lit * pal.halo;
    const still = reduced || (open > 0.5 && st.shipPaused);
    core.rotation.y += (still ? 0 : TIMING.idleSpin * dt * ease) + st.spinVelocity;
    if (!still) c.sway += dt * ease;
    core.rotation.x = 0.35 + Math.sin(c.sway * 0.3) * 0.06;
    if (FILM) {
      const turn = (t / FILM) * Math.PI * 2;
      core.rotation.set(0.35 + Math.cos(turn) * 0.02, 0.5 + Math.sin(turn) * ((TIMING.idleSpin * 1.6 * FILM) / (Math.PI * 2)), 0);
    }
    if (Math.abs(st.spinVelocity) > 1e-5) scene.mutate((s) => (s.spinVelocity *= 0.93));
    core.scale.setScalar(radius * c.size);
    u.uRadius.value = radius * 2.6;
    g.updateMatrixWorld();
    tmp.q.copy(core.quaternion).invert();
    entries.forEach((e, i) => u.uEntry.value[i].copy(e).applyQuaternion(tmp.q));
    u.uToWorld.value.setFromMatrix4(tmp.m.extractRotation(core.matrixWorld));

    let green = 0; // back to blue whenever the core is in the hero, however it got there
    if (open > 0) {
      const wt = stages.update({ dt, stage: st.shipStage, paused: st.shipPaused, reduced: reduced || OVERSCAN > 1, open, coreQuat: core.quaternion });
      for (let i = 0; i < 6; i++) green += wt[i] * SHIP.coreGreen[i] * open;
      stages.uniforms.uCore.value.setFromMatrixPosition(core.matrixWorld);
      if (stages.beams.visible) stages.beams.visible = wt[3] + wt[4] > 0.01;
    }
    if (at > 0) green = done * 0.85;
    tmp.b.set(pal.green);
    u.uB.value.set(pal.coreB).lerp(tmp.b, green);
    u.uA.value.set(pal.coreA).lerp(tmp.b, green * 0.45);

    // ── "Impact in numbers": objects sit on their HTML cells; the core lights and connects them ──
    impact.root.visible = false;
    if (st.impact) {
      const cells: Cell[] = st.impact.cells.map((el) => {
        const r = el.getBoundingClientRect(), y = r.top + r.height * (mobile ? 0.56 : 0.5);
        const px = Math.min(r.width / IMPACT.fit[0], (r.height * (mobile ? 0.9 : 1)) / IMPACT.fit[1]);
        const edge = Math.abs(y / H - 0.5);
        // On small screens one object at a time has the stage
        const alpha = mobile && !reduced ? 1 - smooth(0.36, 0.56, edge) : 1;
        return { x: ((r.left + r.width / 2) / W - 0.5) * worldH * (W / H), y: -(y / H - 0.5) * worldH, unit: (px * worldH) / H, alpha, seen: y > H * 0.04 && y < H * 0.88 };
      });
      const inView = st.impact.cells.some((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > -40 && r.top < H + 40;
      });
      if (inView) {
        impact.root.visible = true;
        const corePos = tmp.v.setFromMatrixPosition(core.matrixWorld).clone();
        const r = radius * unit * c.size;
        impact.update({
          dt, reduced: reduced || OVERSCAN > 1, cells, tiltX: c.tiltX, tiltY: c.tiltY, core: corePos, coreRadius: r * 1.02,
          // Lines are left out of the stills, where each object stands alone
          connect: cells.map((k) => OVERSCAN > 1 || FILM ? 0 : (mobile ? smooth(0.9, 1, onward) * (1 - smooth(1.9, 2.5, Math.abs(corePos.y - k.y) / k.unit)) * vis : smooth(0.8, 1, onward) * vis)),
        });
      }
    }

    // ── Pointer: ribbon-space position for bending, and hover hit-testing ──
    const over = st.pointer.over;
    u.uPointerOn.value += ((over && !reduced ? 1 : 0) - u.uPointerOn.value) * 0.08;
    if (over) {
      tmp.ndc.set((st.pointer.x / W) * 2 - 1, -(st.pointer.y / H) * 2 + 1);
      tmp.ray.setFromCamera(tmp.ndc, camera);
      if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.v)) u.uPointer.value.copy(g.worldToLocal(tmp.v));
      let best = -1, bestD = 46;
      hitSamples.forEach((list, i) => {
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
    for (let i = 0; i < 4; i++) {
      const v = u.uHi.value.getComponent(i);
      u.uHi.value.setComponent(i, v + ((focus === null ? 1 : i === focus ? 1.8 : 0.28) - v) * (reduced ? 1 : 0.12));
    }

    // Text mask in drawing-buffer pixels. Desktop: everything left of the text's
    // right edge. Tablet and phone: the text block itself.
    if (OVERSCAN > 1 || travel === 1) u.uRect.value.set(-1e6, -1e6, -1e6, -1e6);
    else if (st.textEl) {
      const r = st.textEl.getBoundingClientRect();
      const pad = 16;
      const x0 = mobile ? r.left - pad : -1e5;
      const top = mobile ? r.top - pad : -1e5;
      const bottom = mobile ? r.bottom + 4 : 1e5;
      u.uRect.value.set(x0 * dpr, (H - bottom) * dpr, (r.right + pad) * dpr, (H - top) * dpr);
      u.uFeather.value = (mobile ? 40 : 90) * dpr;
    }

    // Two complete frames are on screen: let the page fade the still away
    if (c.drawn < 3 && ++c.drawn === 3 && OVERSCAN === 1) scene.set({ live: true });
    if (reduced && (c.drawn < 3 || c.settle-- > 0)) invalidate();
  });

  return ready ? <primitive object={w.root} /> : null;
}
