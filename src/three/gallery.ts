import * as THREE from "three";
import { CAMERA } from "./config";
import { pieceFragment, pieceVertex } from "./shaders";
import { beamMesh, prism, smooth } from "./stages";
import { kitUniforms } from "./projects/kit";

/**
 * The project selector: seven small glass objects on a curved row, one per project, each
 * a miniature of that project's own scene. They sit on HTML links, which do the choosing.
 */
const COUNT = 7, PIECES = 90, LINKS = 14;

export type GalleryFrame = {
  dt: number;
  reduced: boolean;
  box: HTMLElement;
  items: HTMLElement[];
  active: number;
  hover: number | null;
  W: number;
  H: number;
  k: number;
  tiltX: number;
  tiltY: number;
};

export function createGallery(shared: Record<string, THREE.IUniform>) {
  const uniforms = kitUniforms(shared);
  const geo = prism(PIECES), beams = beamMesh(LINKS, uniforms);
  const pieces = new THREE.Mesh(geo.geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: pieceVertex, fragmentShader: pieceFragment, transparent: true }));
  const root = new THREE.Group();
  [pieces, beams.mesh].forEach((o, i) => {
    o.frustumCulled = false;
    o.renderOrder = 16 + i;
    root.add(o);
  });

  const on = new Float32Array(COUNT), warm = new Float32Array(COUNT);
  const centre = new THREE.Vector3(), q = new THREE.Quaternion(), own = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let n = 0, l = 0, unit = 1, alpha = 1, heat = 0, time = 0;

  const at = (x: number, y: number, z: number, to: THREE.Vector3) => to.set(x, y, z).multiplyScalar(unit).applyQuaternion(q).add(centre);
  /** A block in the object's own space (about 2 units across). */
  const block = (x: number, y: number, z: number, sx: number, sy: number, sz: number, lit = 0, rx = 0, ry = 0, rz = 0, tri = 0, opacity = 1) => {
    if (n >= PIECES) return;
    at(x, y, z, v).toArray(geo.aP.array, n * 3);
    own.setFromEuler(e.set(rx, ry, rz)).premultiply(q).toArray(geo.aQ.array, n * 4);
    geo.aS.setXYZ(n, sx * unit, sy * unit, sz * unit);
    geo.aMix.setXYZW(n, tri, tri, alpha * opacity, heat + lit * (0.25 + heat));
    geo.aGreen.setX(n++, 0);
  };
  const link = (width: number, strength: number, phase: number) => {
    if (l >= LINKS) return;
    beams.aA.setXYZ(l, a.x, a.y, a.z);
    beams.aB.setXYZ(l, b.x, b.y, b.z);
    beams.aK.setXYZW(l++, width * unit, strength, 0, phase);
  };

  /** One miniature per project. `t` runs only for the chosen or hovered one. */
  const MINI: ((t: number, live: number) => void)[] = [
    // PMO Tracker: plates closing into one signal
    (t, live) => {
      const gap = 0.3 - 0.13 * live * (0.5 + 0.5 * Math.sin(t * 1.6));
      for (let i = 0; i < 5; i++) block((i % 2 ? 0.07 : -0.05) * (1 - live), (i - 2) * gap, 0, 1.25, 0.12, 1.05, i / 5);
    },
    // Campaign Studio: envelopes
    (t, live) => {
      for (let i = 0; i < 3; i++) {
        const y = -0.36 + i * 0.36 + live * Math.sin(t * 1.8 + i) * 0.05, z = 0.34 - i * 0.34, x = (i - 1) * 0.14;
        block(x, y, z, 1.35, 0.82, 0.08, 0.2);
        block(x, y + 0.27, z + 0.07, 0.46, 1.27, 0.05, 0.9, 0, 0, -Math.PI / 2, 1);
      }
    },
    // Medical Doc Analyzer: a page and its scanner
    (t, live) => {
      block(0, 0, 0, 1.15, 1.5, 0.08, 0);
      const s = live ? Math.sin(t * 1.3) : 0.1;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
        const w = [0.52, 0.3][(i + j) % 2], x = j ? 0.26 : -0.24;
        block(x, 0.5 - i * 0.25, 0.08, w, 0.12, 0.05, Math.max(0.1, 1 - Math.abs(x - s * 0.62) * 3));
      }
      block(s * 0.62, 0, 0.22, 0.07, 1.72, 0.1, 1.6);
    },
    // Compliance Chatbot: pieces of documents joining into one answer
    (t, live) => {
      const open = 0.1 + 0.16 * (1 - live) + live * 0.07 * (1 + Math.sin(t * 1.5));
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 1 : -1, y = i > 1 ? 1 : -1, wide = i === 0 || i === 3;
        block(x * ((wide ? 0.3 : 0.42) + open / 2) + (wide ? -x * 0.06 : 0), y * (0.31 + open / 2), i * 0.08 - 0.12, wide ? 0.82 : 0.56, 0.56, 0.16, i === 2 ? 0 : 0.8, 0, 0, (1 - live) * (i - 1.5) * 0.08);
      }
    },
    // Obesity Projection: a rising surface and its projection
    (t, live) => {
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
        const h = 0.24 + Math.pow(i / 5, 1.6) * 0.95 + Math.sin(i * 1.3 + j * 1.9 + t * live) * 0.07;
        block(-0.72 + i * 0.29, -0.66 + h / 2, 0.2 - j * 0.42, 0.22, h, 0.32, i / 6, 0, 0, 0, 0, i > 3 ? 0.55 : 1);
      }
    },
    // PySpark ETL: ordered cubes
    (t, live) => {
      for (let i = 0; i < 12; i++) {
        const x = (i % 3) - 1, y = (Math.floor(i / 3) % 2) - 0.5, z = i > 5 ? -0.5 : 0.5, step = live * Math.max(0, Math.sin(t * 2 - i * 0.5)) * 0.08;
        block(x * 0.47, y * 0.47 + step, z * 0.47, 0.38, 0.38, 0.38, (i * 5) % 7 / 7);
      }
    },
    // TMU Guide: a small campus with a lit route
    (t) => {
      block(0, -0.5, 0, 1.75, 0.08, 1.35, 0);
      ([[-0.6, 0.35, 0.5, -0.35], [0.05, 0.3, 0.75, -0.3], [0.62, 0.32, 0.4, -0.38], [-0.55, 0.3, 0.3, 0.38], [0.6, 0.34, 0.6, 0.3]] as const).forEach(([x, w, h, z], i) => block(x, -0.46 + h / 2, z, w, h, 0.32, i === 0 || i === 4 ? 1 : 0.15));
      const path = [[-0.6, -0.12], [-0.25, 0.03], [0.22, 0.03], [0.5, 0.12]];
      for (let i = 0; i < 3; i++) {
        at(path[i][0], -0.42, path[i][1], a);
        at(path[i + 1][0], -0.42, path[i + 1][1], b);
        link(0.1, 0.95 * alpha, (t * 0.5 - i * 0.2 + 5) % 1);
      }
    },
  ];

  function update(f: GalleryFrame) {
    const { W, H, k } = f, ease = f.reduced ? 1 : 1 - Math.exp(-f.dt * 7);
    time += f.reduced ? 0 : f.dt;
    n = l = 0;
    const box = f.box.getBoundingClientRect(), mid = box.left + box.width / 2;
    f.items.forEach((item, i) => {
      on[i] += ((f.active === i ? 1 : 0) - on[i]) * ease;
      warm[i] += ((f.hover === i ? 1 : 0) - warm[i]) * ease;
      const r = item.getBoundingClientRect(), size = Math.min(r.width, r.height);
      const u = Math.max(-1.3, Math.min(1.3, (r.left + r.width / 2 - mid) / (box.width / 2)));
      alpha = 1 - smooth(0.96, 1.25, Math.abs(u));
      if (alpha <= 0.01) return;
      const live = Math.max(on[i], warm[i]);
      // The row curves away from the viewer at both ends; the chosen object steps forward
      const z = -(u * u) * 130 + on[i] * 70 + warm[i] * 20, near = CAMERA.z / (CAMERA.z - z * k);
      centre.set(((r.left + r.width / 2 - W / 2) * k) / near, ((H / 2 - r.top - r.height * 0.5) * k) / near, z * k);
      unit = size * 0.41 * (0.9 + on[i] * 0.16) * k;
      heat = 0.06 + live * 0.5;
      alpha *= 0.62 + live * 0.38;
      q.setFromEuler(e.set(0.42 + f.tiltX, -0.5 - u * 0.35 + f.tiltY * 1.5 + (f.reduced ? 0 : Math.sin(time * 0.5 + i) * 0.06 + on[i] * Math.sin(time * 0.7) * 0.16), 0));
      MINI[i](time, f.reduced ? on[i] : live);
      // A pool of light under the chosen project
      at(0, -0.1, -0.6, a);
      b.copy(a);
      if (l < LINKS && live > 0.01) {
        beams.aA.setXYZ(l, a.x, a.y, a.z);
        beams.aB.setXYZ(l, a.x, a.y, a.z);
        beams.aK.setXYZW(l++, unit * 2.1, live * 0.16, 1, 0);
      }
    });
    for (; n < PIECES; n++) geo.aMix.setXYZW(n, 0, 0, 0, 0);
    for (; l < LINKS; l++) beams.aK.setXYZW(l, 0.001, 0, 1, 0);
    uniforms.uCore.value.set(0, 0, 50); // the core is elsewhere: these are lit by the studio only
    for (const x of [...geo.dynamic, beams.aA, beams.aB, beams.aK]) x.needsUpdate = true;
  }

  return {
    root,
    uniforms,
    update,
    blended: [beams.mesh],
    dispose() {
      for (const o of [pieces, beams.mesh]) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    },
  };
}
