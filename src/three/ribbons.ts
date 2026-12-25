import * as THREE from "three";
import { NODES_PER_STREAM } from "./config";

/**
 * Four workstreams entering from different directions. Each sweeps inward and
 * meets the core from the side, like streams merging. Deliberately uneven
 * (angles, lengths, both curl directions) so they never form a symmetric
 * pinwheel. [angle deg, depth phase, inflow twist, length, sheet phase, sheet turns]
 */
const STREAMS = [
  [163, 0.2, 0.75, 11.5, 0.5, 0.85],
  [66, 1.9, -0.95, 6.6, 2.1, -0.7],
  [258, 3.6, -0.6, 8.4, 3.9, 0.75],
  [326, 5.1, 1.1, 10.4, 5.2, -0.9],
];
const UP = new THREE.Vector3(0, 0, 1);
const TABLE = 512;

/** Deterministic random numbers so every visitor sees the same composition. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Frame = { p: THREE.Vector3; n: THREE.Vector3; b: THREE.Vector3 };

const frames: Frame[][] = STREAMS.map(([deg, phase, twist, len]) => {
  const curve = new THREE.CatmullRomCurve3(
    Array.from({ length: 9 }, (_, i) => {
      const s = i / 8;
      const r = len * Math.pow(1 - s, 1.15);
      const th = (deg * Math.PI) / 180 + twist * Math.pow(s, 1.6);
      return new THREE.Vector3(Math.cos(th) * r, Math.sin(th) * r * 0.78, Math.sin(s * Math.PI * 1.4 + phase) * 1.8 * (1 - s));
    }),
    false,
    "centripetal",
  );
  return Array.from({ length: TABLE }, (_, i) => {
    const t = i / (TABLE - 1);
    const tan = curve.getTangentAt(t);
    const n = new THREE.Vector3().crossVectors(tan, UP).normalize();
    return { p: curve.getPointAt(t), n, b: new THREE.Vector3().crossVectors(tan, n).normalize() };
  });
});

/** Smooth lookup, so ordered rows stay perfectly even. */
function sample(w: number, t: number, out: Frame) {
  const x = t * (TABLE - 1), i = Math.min(TABLE - 2, Math.floor(x)), f = x - i, a = frames[w][i], b = frames[w][i + 1];
  out.p.lerpVectors(a.p, b.p, f);
  out.n.lerpVectors(a.n, b.n, f);
  out.b.lerpVectors(a.b, b.b, f);
  return out;
}
const blank = (): Frame => ({ p: new THREE.Vector3(), n: new THREE.Vector3(), b: new THREE.Vector3() });

/** Attributes shared by everything that lives on the ribbon surface. */
function surface(count: number) {
  const f3 = () => new Float32Array(count * 3), f1 = () => new Float32Array(count);
  const a = { position: f3(), aN: f3(), aB: f3(), aRibbon: f3(), aT: f1(), aV: f1() };
  const fr = blank();
  const put = (i: number, w: number, t: number, v: number) => {
    sample(w, t, fr);
    fr.p.toArray(a.position, i * 3);
    fr.n.toArray(a.aN, i * 3);
    fr.b.toArray(a.aB, i * 3);
    a.aRibbon.set([w, STREAMS[w][4], STREAMS[w][5]], i * 3);
    a.aT[i] = t;
    a.aV[i] = v;
    return fr.p;
  };
  return { a, put };
}
function geometry(attrs: Record<string, Float32Array>, count: number) {
  const g = new THREE.BufferGeometry();
  for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(v, v.length / count));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
  return g;
}

/** Ordered rows of points. Even columns come first, so drawing half the range thins the weave evenly. */
export function pointsGeometry(rows: number, cols: number) {
  const count = STREAMS.length * rows * cols, r = rng(7);
  const { a, put } = surface(count);
  const aScatter = new Float32Array(count * 3), aWeave = new Float32Array(count);
  let i = 0;
  for (const odd of [0, 1])
    for (let c = odd; c < cols; c += 2)
      for (let w = 0; w < STREAMS.length; w++)
        for (let k = 0; k < rows; k++, i++) {
          const p = put(i, w, c / (cols - 1), (k / (rows - 1)) * 2 - 1);
          aScatter.set([p.x * 1.3 + (r() - 0.5) * 9, p.y * 1.3 + (r() - 0.5) * 9, p.z + (r() - 0.5) * 9], i * 3);
          aWeave[i] = (k + c) % 2;
        }
  return geometry({ ...a, aScatter, aWeave }, count);
}

export function fabricGeometry(rows = 9, cols = 140) {
  const count = STREAMS.length * rows * cols, { a, put } = surface(count), index: number[] = [];
  let i = 0;
  for (let w = 0; w < STREAMS.length; w++)
    for (let c = 0; c < cols; c++)
      for (let k = 0; k < rows; k++, i++) {
        put(i, w, c / (cols - 1), (k / (rows - 1)) * 2 - 1);
        if (c < cols - 1 && k < rows - 1) index.push(i, i + 1, i + rows, i + 1, i + rows + 1, i + rows);
      }
  const g = geometry(a, count);
  g.setIndex(index);
  return g;
}

/** 10 team members per workstream, riding on the sheet. */
export function nodesGeometry() {
  const count = STREAMS.length * NODES_PER_STREAM, r = rng(42), { a, put } = surface(count);
  const aScatter = new Float32Array(count * 3), aSeed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const j = i % NODES_PER_STREAM;
    const p = put(i, Math.floor(i / NODES_PER_STREAM), 0.1 + j * 0.08 + (r() - 0.5) * 0.03, (j % 2 ? 1 : -1) * (0.15 + r() * 0.6));
    aScatter.set([p.x * 1.5 + (r() - 0.5) * 6, p.y * 1.5 + (r() - 0.5) * 6, p.z + (r() - 0.5) * 6], i * 3);
    aSeed[i] = r();
  }
  return geometry({ ...a, aScatter, aSeed }, count);
}

/** Points along each centre line, for hover and tap hit-testing. */
export const hitSamples = frames.map((f) => Array.from({ length: 28 }, (_, i) => f[Math.round((0.04 + i * 0.03) * (TABLE - 1))].p));

/** Where each ribbon pierces a core of the given radius (unit directions). */
export const entryPoints = (radius: number) => frames.map((f) => (f.find((x) => x.p.length() < radius) ?? f[TABLE - 2]).p.clone().normalize());

/** Facet planes of the core solid. It is point-symmetric, so opposite facets share an entry. */
export function facetPlanes(g: THREE.BufferGeometry) {
  const p = g.attributes.position, out: THREE.Vector4[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    n.crossVectors(b.fromBufferAttribute(p, i + 1).sub(a), c.fromBufferAttribute(p, i + 2).sub(a)).normalize();
    if (!out.some((q) => Math.abs(q.x * n.x + q.y * n.y + q.z * n.z) > 0.9999)) out.push(new THREE.Vector4(n.x, n.y, n.z, n.dot(a)));
  }
  return out;
}
