import * as THREE from "three";
import { SHIP } from "./config";
import { beamFragment, beamVertex, pieceFragment, pieceVertex } from "./shaders";

/**
 * "How I ship": 80 glass pieces, one per facet of the core, rearrange around it
 * for each stage. Poses are worked out here (80 pieces is nothing for the CPU),
 * so a stage can be interrupted at any moment and the pieces simply turn towards
 * the new one from wherever they are.
 */
const N = 80;
const BEAMS = 9; // 4 release beams, 4 small-core glows, 1 validation scan line

const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const bump = (x: number, width: number) => Math.exp(-(x * x) / (width * width));
export const rand = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type Pose = {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: THREE.Vector3;
  tri: number; // 0 = rectangular card, 1 = triangle
  mini: number; // 0 = facet of the core, 1 = facet of a small core
  alpha: number;
  heat: number; // light in the edges
  green: number; // checked
};
const pose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), tri: 0, mini: 0, alpha: 0, heat: 0, green: 0 });
const copy = (a: Pose, b: Pose) => {
  a.p.copy(b.p);
  a.q.copy(b.q);
  a.s.copy(b.s);
  a.tri = b.tri;
  a.mini = b.mini;
  a.alpha = b.alpha;
  a.heat = b.heat;
  a.green = b.green;
};

type Facet = { c: THREE.Vector3; q: THREE.Quaternion; tri: number[] };
/** Centre, orientation and outline of every triangle of a solid. */
function facets(g: THREE.BufferGeometry): Facet[] {
  const pos = g.attributes.position;
  return Array.from({ length: pos.count / 3 }, (_, i) => {
    const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, i * 3 + k));
    const c = new THREE.Vector3().add(v[0]).add(v[1]).add(v[2]).divideScalar(3);
    const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
    const x = v[0].clone().sub(c).normalize(), y = new THREE.Vector3().crossVectors(n, x);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
    return { c, q, tri: v.flatMap((p) => [p.clone().sub(c).dot(x), p.clone().sub(c).dot(y)]) };
  });
}

/** Where the four small cores of the Release stage sit. Uneven on purpose. */
const REGIONS = [new THREE.Vector3(2.2, 0.85, -0.7), new THREE.Vector3(-1.2, 1.85, -0.9), new THREE.Vector3(-2.15, -0.6, 0.7), new THREE.Vector3(1.0, -1.85, 0.5)];
const LANES = [2.0, 1.5, -1.5, -2.0];
const FLOOR = -1.55;
const SHELL = 1.3;

/** One prism whose top and bottom can be a rectangle or a triangle. */
export function prism(count: number) {
  const corner: number[] = [], layer: number[] = [], uv: number[] = [], index: number[] = [];
  const quad = (c: number[][], flat: number) => {
    const o = corner.length;
    c.forEach(([k, z], j) => {
      corner.push(k);
      layer.push(z);
      uv.push(j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0, flat);
    });
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  quad([[0, 1], [1, 1], [2, 1], [3, 1]], 1);
  quad([[2, -1], [1, -1], [0, -1], [3, -1]], 1);
  for (let k = 0; k < 4; k++) quad([[k, -1], [(k + 1) % 4, -1], [(k + 1) % 4, 1], [k, 1]], 0);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(corner.length * 3), 3));
  g.setAttribute("aCorner", new THREE.Float32BufferAttribute(corner, 1));
  g.setAttribute("aLayer", new THREE.Float32BufferAttribute(layer, 1));
  g.setAttribute("aFace", new THREE.Float32BufferAttribute(uv, 3));
  g.setIndex(index);
  g.instanceCount = count;
  const dyn = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
  // Position, rotation, size; triangle, small facet, opacity, heat; tone (1 = success, -1 = warning)
  const aP = dyn(3), aQ = dyn(4), aS = dyn(3), aMix = dyn(4), aGreen = dyn(1);
  Object.entries({ aP, aQ, aS, aMix, aGreen }).forEach(([k, a]) => g.setAttribute(k, a));
  g.setAttribute("aTriA", new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
  g.setAttribute("aTriB", new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2));
  return { geometry: g, aP, aQ, aS, aMix, aGreen, dynamic: [aP, aQ, aS, aMix, aGreen] };
}

/** Soft lines of light between two points, all in one draw call. */
export function beamMesh(count: number, uniforms: Record<string, THREE.IUniform>) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = count;
  const dyn = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
  const aA = dyn(3), aB = dyn(3), aK = dyn(4); // ends; half width, strength, kind, phase
  Object.entries({ aA, aB, aK }).forEach(([k, a]) => g.setAttribute(k, a));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: beamVertex, fragmentShader: beamFragment, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false;
  return { mesh, aA, aB, aK };
}

export type StageFrame = {
  dt: number;
  stage: number;
  paused: boolean;
  reduced: boolean;
  /** 0 = still inside the core, 1 = fully out. */
  open: number;
  coreQuat: THREE.Quaternion;
};

export function createStages(coreGeo: THREE.BufferGeometry, shared: Record<string, THREE.IUniform>) {
  const shell = facets(coreGeo), small = facets(new THREE.IcosahedronGeometry(1, 0));

  // Pieces that sit close together on the core leave together for the same small core
  const region = new Array<number>(N), slot = new Array<number>(N);
  shell
    .map((f, i) => ({ i, a: (Math.atan2(f.c.y, f.c.x) + Math.PI * 2) % (Math.PI * 2) }))
    .sort((a, b) => a.a - b.a)
    .forEach(({ i }, k) => {
      region[i] = Math.floor(k / 20);
      slot[i] = k % 20;
    });

  const { geometry: geo, aP, aQ, aS, aMix, aGreen, dynamic } = prism(N);
  geo.setAttribute("aTriA", new THREE.InstancedBufferAttribute(new Float32Array(shell.flatMap((f) => f.tri.slice(0, 4))), 4));
  geo.setAttribute("aTriB", new THREE.InstancedBufferAttribute(new Float32Array(shell.flatMap((f) => f.tri.slice(4))), 2));

  const uniforms = { ...shared, uGreen: { value: new THREE.Color() }, uWarn: { value: new THREE.Color() }, uCore: { value: new THREE.Vector3() } };
  const pieces = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: pieceVertex, fragmentShader: pieceFragment, transparent: true }));
  pieces.frustumCulled = false;

  const { mesh: beams, aA: bA, aB: bB, aK: bK } = beamMesh(BEAMS, uniforms);

  const now = Array.from({ length: N }, pose), from = Array.from({ length: N }, pose), to = pose();
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const state = { stage: -1, t: 0, holdAt: Infinity, paused: false };
  /** How present each stage is, 0..1. The core's look blends with these. */
  const weight = [0, 0, 0, 0, 0, 0];
  let scanY = 2;

  /** Where piece i belongs at time t of a stage. */
  function target(stage: number, i: number, t: number, coreQuat: THREE.Quaternion, o: Pose) {
    const r = rand(i, 1), r2 = rand(i, 2), r3 = rand(i, 3);
    o.tri = o.mini = o.green = 0;
    o.alpha = 1;
    if (stage === 0) {
      // Discover: loose requirements drift in and are taken up by a core that is barely lit
      const life = (r + t * 0.075) % 1, a = r2 * Math.PI * 2, y = (r3 * 2 - 1) * 0.92, k = Math.sqrt(1 - y * y);
      const d = 3.05 - 2.15 * Math.pow(life, 1.25);
      o.p.set(Math.cos(a) * k * d, y * d * 0.82, Math.sin(a) * k * d * 0.8);
      o.q.setFromAxisAngle(axis.set(r - 0.5, r2 - 0.5, r3 - 0.5).normalize(), r3 * 6 + t * 0.35 * (r > 0.5 ? 1 : -1));
      const size = (0.7 + r2 * 0.75) * (1 - 0.55 * smooth(0.6, 1, life));
      o.s.set(0.24 * size, 0.32 * size, 0.022);
      o.alpha = smooth(0, 0.14, life) * (1 - smooth(0.86, 1, life));
      o.heat = 0.12 + smooth(0.45, 0.95, life) * 0.9;
    } else if (stage === 1) {
      // Plan: the same pieces in four ordered lanes; one sprint after another lights up
      const lane = i % 4, k = Math.floor(i / 4), sprint = Math.floor(k / 5);
      const a = (k - 9.5) * 0.107 + (sprint - 1.5) * 0.045;
      o.p.set(Math.sin(a) * 2.75, LANES[lane], -0.9 + (1 - Math.cos(a)) * 2.4);
      o.q.setFromAxisAngle(UP, -a * 0.85);
      o.s.set(0.235, 0.34, 0.06);
      const s = (t * 0.8) % 4.6;
      o.heat = 0.16 + 0.95 * smooth(sprint, sprint + 0.35, s + 0.15 - (k % 5) * 0.04) * (1 - 0.62 * smooth(sprint + 1, sprint + 1.4, s)) * (1 - smooth(4.2, 4.6, s));
    } else if (stage === 2 || stage === 3) {
      const f = shell[i];
      let d = SHELL;
      o.tri = 1;
      o.heat = 0.35;
      if (stage === 2) {
        // Build: modules hover around the core and lock in one by one
        const c = t % 5.6, at = 0.9 + r * 2.1, lock = smooth(at, at + 0.4, c) * (1 - smooth(4.7, 5.6, c));
        d = SHELL * (1.62 + r2 * 0.22 - lock * (0.62 + r2 * 0.22));
        o.heat = 0.3 + bump(c - at - 0.42, 0.22) * 1.6;
      }
      o.p.copy(f.c).applyQuaternion(coreQuat).multiplyScalar(d);
      if (stage === 3) {
        // Validate: a scan passes down through the core, and what it has checked turns green
        const y = o.p.y;
        o.green = smooth(-0.06, 0.12, y - scanY);
        o.heat = 0.3 + bump(y - scanY, 0.22) * 1.3 + o.green * 0.3;
      }
      o.q.copy(coreQuat).multiply(f.q);
      o.s.set(SHELL * 0.93, SHELL * 0.93, 0.05);
    } else if (stage === 4) {
      // Release: the shell leaves as four complete small cores while the main one stays lit
      const k = region[i], f = small[slot[i]], size = 0.46;
      q.setFromAxisAngle(axis.set(0.3, 1, 0.1 * k).normalize(), t * 0.35 + k * 1.3);
      o.p.copy(f.c).applyQuaternion(q).multiplyScalar(size).add(REGIONS[k]);
      o.p.y += Math.sin(t * 0.8 + k * 1.7) * 0.05;
      o.q.copy(q).multiply(f.q);
      o.s.set(size * 0.95, size * 0.95, 0.03);
      o.tri = o.mini = 1;
      o.heat = 0.5 + arrival(t, k) * 1.1;
    } else {
      // Measure: the same pieces as live bars around a steady core
      const row = i % 2, k = Math.floor(i / 2), a = ((k - 19.5) / 19.5) * 1.62, R = row ? 2.75 : 2.15;
      const h = 0.24 + 1.25 * Math.pow(k / 39, 1.35) * (row ? 1.12 : 0.8) + 0.13 * (1 + Math.sin(k * 0.9 + row * 2 + t * 0.9));
      o.p.set(Math.sin(a) * R, FLOOR + h / 2, -Math.cos(a) * R * 0.8 + 0.25);
      o.q.setFromAxisAngle(UP, -a);
      o.s.set(0.105, h, 0.105);
      o.heat = 0.3 + bump(k - ((t * 11) % 52), 3.2) * 0.9;
    }
  }
  /** Flash when a release pulse reaches region k. */
  const arrival = (t: number, k: number) => {
    const c = (t * 0.42 + k * 0.17) % 1;
    return t < 1.2 ? 0 : bump(c - 0.62, 0.13);
  };

  function update(f: StageFrame) {
    const { stage, reduced } = f;
    if (stage !== state.stage) {
      now.forEach((p, i) => copy(from[i], p));
      const first = state.stage < 0;
      state.stage = stage;
      state.t = first ? 10 : 0;
      // Chosen while paused: play into the stage, then hold at its clearest moment
      state.holdAt = f.paused ? SHIP.rest[stage] : Infinity;
    }
    if (f.paused !== state.paused) {
      state.paused = f.paused;
      state.holdAt = f.paused ? Math.max(state.t, SHIP.moveSeconds + SHIP.stagger) : Infinity;
    }
    if (reduced) state.t = SHIP.rest[stage];
    else if (state.t < state.holdAt) state.t = Math.min(state.holdAt, state.t + f.dt);
    const t = state.t;

    if (stage === 3) scanY = 1.75 - 3.5 * smooth(0.95, 2.9, t % 5.2) + (t % 5.2 > 4.7 ? 3.5 * smooth(4.7, 5.2, t % 5.2) : 0);
    for (let s = 0; s < 6; s++) weight[s] += ((s === stage ? 1 : 0) - weight[s]) * (reduced ? 1 : 1 - Math.exp(-f.dt * 4.5));

    for (let i = 0; i < N; i++) {
      const o = now[i];
      target(stage, i, t, f.coreQuat, to);
      const x = reduced ? 1 : clamp((t - rand(i, 4) * SHIP.stagger) / SHIP.moveSeconds);
      if (x >= 1) copy(o, to);
      else {
        const a = from[i], e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        o.p.lerpVectors(a.p, to.p, e).multiplyScalar(1 + Math.sin(e * Math.PI) * 0.12); // a slight arc, around the core rather than through it
        o.q.slerpQuaternions(a.q, to.q, e);
        o.s.lerpVectors(a.s, to.s, e);
        o.tri = a.tri + (to.tri - a.tri) * e;
        o.mini = a.mini + (to.mini - a.mini) * e;
        o.alpha = a.alpha + (to.alpha - a.alpha) * e;
        o.heat = a.heat + (to.heat - a.heat) * e;
        o.green = a.green + (to.green - a.green) * e;
      }
      v.copy(o.p).multiplyScalar(0.25 + 0.75 * f.open).toArray(aP.array, i * 3);
      o.q.toArray(aQ.array, i * 4);
      v.copy(o.s).multiplyScalar(0.2 + 0.8 * f.open).toArray(aS.array, i * 3);
      aMix.setXYZW(i, o.tri, o.mini, o.alpha * f.open, o.heat);
      aGreen.setX(i, o.green);
    }
    for (const a of dynamic) a.needsUpdate = true;

    const w4 = weight[4] * f.open * smooth(0.5, 1.3, stage === 4 ? t : 9);
    for (let k = 0; k < 4; k++) {
      v.copy(REGIONS[k]);
      v.y += Math.sin(t * 0.8 + k * 1.7) * 0.05;
      axis.copy(v).normalize();
      bA.setXYZ(k, axis.x * 1.15, axis.y * 1.15, axis.z * 1.15);
      bB.setXYZ(k, v.x - axis.x * 0.4, v.y - axis.y * 0.4, v.z - axis.z * 0.4);
      bK.setXYZW(k, 0.16, w4, 0, (t * 0.42 + k * 0.17) % 1);
      bA.setXYZ(4 + k, v.x, v.y, v.z);
      bB.setXYZ(4 + k, v.x, v.y, v.z);
      bK.setXYZW(4 + k, 0.95, w4 * (0.6 + arrival(t, k) * 0.7), 1, 0);
    }
    const inScan = smooth(1.75, 1.45, Math.abs(scanY));
    bA.setXYZ(8, -1.85, scanY, 1.45);
    bB.setXYZ(8, 1.85, scanY, 1.45);
    bK.setXYZW(8, 0.42, weight[3] * inScan * f.open, 2, 0);
    for (const a of [bA, bB, bK]) a.needsUpdate = true;
    beams.visible = weight[3] + weight[4] > 0.01;
    return weight;
  }

  return {
    pieces,
    beams,
    uniforms,
    weight,
    update,
    dispose() {
      geo.dispose();
      beams.geometry.dispose();
      (pieces.material as THREE.Material).dispose();
      (beams.material as THREE.Material).dispose();
    },
  };
}
