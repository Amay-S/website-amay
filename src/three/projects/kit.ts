import * as THREE from "three";
import { CAMERA } from "../config";
import { dotsVertex, nodesFragment, pieceFragment, pieceVertex } from "../shaders";
import { beamMesh, prism } from "../stages";
import type { Demo } from "../store";

/** What every project scene is given on each frame. */
export type DemoFrame = {
  dt: number;
  reduced: boolean;
  el: Demo;
  /** Screen size in px, and world units per px. */
  W: number;
  H: number;
  k: number;
  mobile: boolean;
  tiltX: number;
  tiltY: number;
  /** The core in world space: it sits at the top of the signal area. */
  core: THREE.Vector3;
  coreRadius: number;
  /** 0 to 1: how far the core has arrived here (and not yet left for the next place). */
  docked: number;
  /** 0 to 1: how visible the core is. It is hidden wherever it would cover something. */
  seen: number;
};

/** One project's 3D. Created when the project is chosen, disposed when another one is. */
export type DemoScene = {
  root: THREE.Group;
  uniforms: Record<string, THREE.IUniform>;
  /** Objects that switch between additive and normal blending with the theme. */
  blended: (THREE.Mesh | THREE.Points)[];
  /** 0 to 1: the end state has been reached (the core turns green), and the way there (it brightens). */
  ready: number;
  progress: number;
  update: (f: DemoFrame) => void;
  dispose: () => void;
};

/** Where the core and the object under it sit in the signal area, in px from its top left corner. */
export function signalPlan(w: number, h: number) {
  const r = Math.min(w * 0.22, h * 0.165, 72);
  const top = r * 2 + h * 0.13, room = h - top - h * 0.06;
  return { x: w / 2, coreY: r + h * 0.03, r, y: top + room / 2, room, size: Math.min(w * 0.6, r * 2.5) };
}

/** Uniforms for the shared glass, light and dot materials. */
export const kitUniforms = (shared: Record<string, THREE.IUniform>) => ({
  ...shared,
  uRect: { value: new THREE.Vector4(-1e6, -1e6, -1e6, -1e6) }, uFeather: { value: 1 }, uVis: { value: 1 },
  uGreen: { value: new THREE.Color() },
  uWarn: { value: new THREE.Color() },
  uCore: { value: new THREE.Vector3() },
  uUnit: { value: 1 },
  uMatte: { value: 1 },
});

/**
 * Drawing kit shared by the project scenes: glass blocks, light links and glowing dots in
 * three draw calls, placed in px on two areas of the page. Call `begin`, draw, then `end`.
 */
export function createKit(shared: Record<string, THREE.IUniform>, count: { pieces: number; links: number; dots?: number }) {
  const uniforms = kitUniforms(shared);
  const geo = prism(count.pieces), beams = beamMesh(count.links, uniforms), dotMax = count.dots ?? 0;
  const pieces = new THREE.Mesh(geo.geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: pieceVertex, fragmentShader: pieceFragment, transparent: true }));
  const dotGeo = new THREE.BufferGeometry();
  const dotP = new THREE.BufferAttribute(new Float32Array(Math.max(1, dotMax) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const dotK = new THREE.BufferAttribute(new Float32Array(Math.max(1, dotMax) * 4), 4).setUsage(THREE.DynamicDrawUsage);
  dotGeo.setAttribute("position", dotP);
  dotGeo.setAttribute("aK", dotK);
  const dots = new THREE.Points(dotGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: dotsVertex, fragmentShader: nodesFragment, transparent: true, depthWrite: false }));

  const root = new THREE.Group();
  const objects: (THREE.Mesh | THREE.Points)[] = [pieces, beams.mesh, dots];
  objects.forEach((o, i) => {
    o.frustumCulled = false;
    o.renderOrder = 20 + i;
    root.add(o);
  });

  let n = 0, l = 0, d = 0, f!: DemoFrame, cx = 0, cy = 0, left = 0, top = 0, left0 = 0, top0 = 0;
  const e = new THREE.Euler(), spin = new THREE.Quaternion();
  const kit = {
    root, uniforms, blended: [beams.mesh, dots] as (THREE.Mesh | THREE.Points)[],
    /** Size of the main area and of the signal area, px. */
    w: 0, h: 0, sw: 0, sh: 0,
    /** The signal area is under the main one (phones, tablets) instead of beside it. */
    below: false,
    /** World units per px in the leaning main area, and on the flat signal area. */
    px: 1, flat: 1,
    lean: new THREE.Quaternion(),
    time: 0, dt: 0,

    begin(frame: DemoFrame, view: { lean: number; turn?: number; scale: number }) {
      f = frame;
      n = l = d = 0;
      kit.dt = Math.min(f.dt, 0.05);
      kit.time += kit.dt;
      const r = f.el.area.getBoundingClientRect(), s = f.el.signal.getBoundingClientRect();
      Object.assign(kit, { w: r.width, h: r.height, sw: s.width, sh: s.height, below: s.top > r.bottom - 10, px: f.k * view.scale, flat: f.k });
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      left0 = r.left;
      top0 = r.top;
      left = s.left;
      top = s.top;
      kit.lean.setFromEuler(e.set(-view.lean + f.tiltX * 0.8, (view.turn ?? 0) + f.tiltY * 0.6, 0));
      uniforms.uCore.value.copy(f.core);
      uniforms.uUnit.value = f.coreRadius * 1.1;
    },
    /** Main area px (from its top left corner; z towards the viewer) to world. */
    at(x: number, y: number, z: number, to = new THREE.Vector3()): THREE.Vector3 {
      to.set(x - kit.w / 2, kit.h / 2 - y, z).multiplyScalar(kit.px).applyQuaternion(kit.lean);
      to.x += (cx - f.W / 2) * f.k;
      to.y += (f.H / 2 - cy) * f.k;
      return to;
    },
    /** Signal area px to world. */
    sig(x: number, y: number, z: number, to = new THREE.Vector3()): THREE.Vector3 {
      return to.set((left + x - f.W / 2) * f.k, (f.H / 2 - top - y) * f.k, z * f.k);
    },
    /** A rotation on top of `base` (the leaning area by default). */
    turn(x: number, y: number, z: number, base?: THREE.Quaternion, to = new THREE.Quaternion()): THREE.Quaternion {
      return to.copy(base ?? kit.lean).multiply(spin.setFromEuler(e.set(x, y, z)));
    },
    /** A glass block: size in px, opacity, light in the edges, tone (1 = success green, -1 = warning), triangle. */
    block(p: THREE.Vector3, q: THREE.Quaternion, sx: number, sy: number, sz: number, alpha: number, heat: number, tone = 0, tri = 0) {
      if (n >= count.pieces) return;
      p.toArray(geo.aP.array, n * 3);
      q.toArray(geo.aQ.array, n * 4);
      geo.aS.setXYZ(n, sx * kit.px, sy * kit.px, sz * kit.px);
      geo.aMix.setXYZW(n, tri, tri, alpha, heat);
      geo.aGreen.setX(n++, tone);
    },
    /** Light between two points: width in world units; kind 0 = line with a pulse, 1 = glow, 3 = trail. */
    link(a: THREE.Vector3, b: THREE.Vector3, width: number, strength: number, kind = 0, phase = 0.95): void {
      if (l >= count.links || strength <= 0.002) return;
      beams.aA.setXYZ(l, a.x, a.y, a.z);
      beams.aB.setXYZ(l, b.x, b.y, b.z);
      beams.aK.setXYZW(l++, width, strength, kind, phase);
    },
    glow(p: THREE.Vector3, radius: number, strength: number): void {
      kit.link(p, p, radius * f.k, strength, 1, 0);
    },
    /** A glowing dot: radius in px, brightness, opacity, colour (0 = blue, 1 = cyan). */
    dot(p: THREE.Vector3, radius: number, bright: number, alpha: number, colour: number) {
      if (d >= dotMax) return;
      p.toArray(dotP.array, d * 3);
      dotK.setXYZW(d++, radius * f.k, bright, alpha, colour);
    },
    /** Where a world point appears, in main area px, and how much nearness enlarges it. */
    seen(p: THREE.Vector3) {
      const near = CAMERA.z / (CAMERA.z - p.z);
      return { x: f.W / 2 + (p.x * near) / f.k - left0, y: f.H / 2 - (p.y * near) / f.k - top0, near };
    },
    /** Puts an HTML element exactly over a world point. */
    label(node: HTMLElement | null | undefined, p: THREE.Vector3, turn = 0, shown = 1) {
      if (!node) return;
      const { x, y, near } = kit.seen(p);
      node.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-50%) rotate(${(-turn).toFixed(4)}rad) scale(${((near * kit.px) / kit.flat).toFixed(4)})`;
      node.style.visibility = shown > 0.02 ? "visible" : "hidden";
      node.style.opacity = shown > 0.98 ? "" : shown.toFixed(2);
    },
    /** The usual lights: main area to outcome (from `a` to `b`), up to the core, and a pool under the outcome. */
    join(a: THREE.Vector3, b: THREE.Vector3, top: THREE.Vector3, progress: number, ready: number, radius: number): void {
      kit.link(a, b, 0.07, 0.15 + progress * 0.85, 0, f.reduced ? 0.95 : (kit.time * 0.45) % 1);
      kit.link(top, new THREE.Vector3(f.core.x, f.core.y - f.coreRadius * 0.98, 0), 0.07, (0.25 + progress * 0.75) * f.docked, 0, f.reduced ? 0.95 : (kit.time * 0.6 + 0.4) % 1);
      kit.glow(kit.mid.copy(b).lerp(top, 0.5).setZ(-0.3), radius, progress * 0.07 + ready * 0.08);
    },
    mid: new THREE.Vector3(),
    /** Exponential approach, or straight there with reduced motion. */
    ease: (now: number, goal: number, rate: number): number => (f.reduced ? goal : now + (goal - now) * (1 - Math.exp(-kit.dt * rate))),
    end() {
      for (; n < count.pieces; n++) geo.aMix.setXYZW(n, 0, 0, 0, 0);
      for (; l < count.links; l++) {
        beams.aA.setXYZ(l, 0, 0, 0);
        beams.aB.setXYZ(l, 0, 0, 0);
        beams.aK.setXYZW(l, 0.001, 0, 1, 0);
      }
      dotGeo.setDrawRange(0, d);
      dots.visible = d > 0;
      for (const x of [...geo.dynamic, beams.aA, beams.aB, beams.aK, dotP, dotK]) x.needsUpdate = true;
    },
    dispose() {
      for (const o of objects) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    },
  };
  return kit;
}
export type Kit = ReturnType<typeof createKit>;

/** Something that moves on springs, in px. Any move can be interrupted at any time. */
export class Body {
  x = 0; y = 0; z = 0; r = 0;
  private vx = 0; private vy = 0; private vz = 0; private vr = 0;
  private placed = false;

  /** `snap`: be there at once. A Body also starts at its first goal. */
  to(x: number, y: number, z: number, r: number, dt: number, snap: boolean, stiff = 9, damp = 0.84) {
    if (snap || !this.placed) {
      this.placed = true;
      Object.assign(this, { x, y, z, r, vx: 0, vy: 0, vz: 0, vr: 0 });
      return;
    }
    const h = dt / 2, w = stiff * stiff, c = 2 * damp * stiff;
    for (let i = 0; i < 2; i++) {
      this.vx += ((x - this.x) * w - c * this.vx) * h;
      this.vy += ((y - this.y) * w - c * this.vy) * h;
      this.vz += ((z - this.z) * 90 - 19 * this.vz) * h;
      this.vr += ((r - this.r) * w - c * this.vr) * h;
      this.x += this.vx * h;
      this.y += this.vy * h;
      this.z += this.vz * h;
      this.r += this.vr * h;
    }
  }
  far(x: number, y: number) {
    return Math.hypot(x - this.x, y - this.y);
  }
}
