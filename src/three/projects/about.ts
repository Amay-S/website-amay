import * as THREE from "three";
import { smooth } from "../stages";
import { createKit, type DemoFrame, type DemoScene } from "./kit";
import { type PanelsData, panelsLayout } from "./panels";

/**
 * About: six glass panels leave the core and settle on an arc above it, one per focus area.
 * Each carries a small working model of its subject; the chosen one steps forward and runs.
 */
const N = 6;

export function createAbout(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: N + 70, links: 40, dots: 26 });
  const panels = Array.from({ length: N }, () => ({ on: 0, open: 0, t: 0 }));
  let opened = 0, started = false;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), dock = new THREE.Vector3(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), own = new THREE.Quaternion(), e = new THREE.Euler();
  let unit = 1, alpha = 1, lit = 0, still = false;

  /** Model space: about 2 units across, centred on the upper part of the panel. */
  const at = (x: number, y: number, z: number, to: THREE.Vector3) => to.set(x, y, z).multiplyScalar(unit * kit.px).applyQuaternion(turn).add(p);
  const block = (x: number, y: number, z: number, sx: number, sy: number, sz: number, heat: number, opacity = 1, rz = 0, tone = 0, tri = 0) =>
    kit.block(at(x, y, z, a), own.setFromEuler(e.set(0, 0, rz)).premultiply(turn), sx * unit, sy * unit, sz * unit, alpha * opacity, heat * (0.35 + lit * 0.65), tone, tri);
  const line = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, strength: number, phase = 0.95) =>
    kit.link(at(x0, y0, z0, a), at(x1, y1, z1, b), 0.045, strength * alpha * (0.35 + lit * 0.65), 0, still ? 0.95 : ((phase % 1) + 1) % 1);
  const dot = (x: number, y: number, z: number, r: number, bright: number, colour: number) => kit.dot(at(x, y, z, a), r * unit, 0.6 + bright * 0.7, alpha, colour);

  /** `t` runs only while the panel is chosen. */
  const MODELS: ((t: number) => void)[] = [
    // Cloud FinOps: servers in a row, the idle ones shrink away
    (t) => {
      const cut = still ? 1 : smooth(0.3, 1.5, t % 5) * (1 - smooth(4.4, 5, t % 5));
      [1.25, 0.85, 1.5, 0.7, 1.05].forEach((h, i) => {
        const idle = i === 1 || i === 3, tall = idle ? h * (1 - cut * 0.72 * lit) : h;
        block(-0.88 + i * 0.44, -0.75 + tall / 2, 0, 0.32, tall, 0.32, idle ? 0.25 : 0.8, idle ? 1 - cut * lit * 0.5 : 1);
      });
      block(0, -0.83, 0, 2.3, 0.07, 0.6, 0.2);
    },
    // AI/ML products: signals crossing a small network
    (t) => {
      const layers = [[-0.85, 3], [0, 4], [0.85, 2]].map(([x, n]) => Array.from({ length: n }, (_, i) => [x, (i - (n - 1) / 2) * 0.5]));
      for (let l = 0; l < 2; l++) layers[l].forEach(([x0, y0], i) => layers[l + 1].forEach(([x1, y1], j) => (i + j) % 2 === 0 && line(x0, y0, 0, x1, y1, 0, 0.75, t * 0.6 - l * 0.35 + i * 0.13)));
      layers.forEach((n, l) => n.forEach(([x, y], i) => dot(x, y, 0.02, 0.125, still ? 1 : 0.6 + 0.4 * Math.sin(t * 3 - l * 1.4 + i), l === 1 ? 1 : 0)));
    },
    // Agile delivery: a loop that keeps coming round
    (t) => {
      for (let i = 0; i < 10; i++) {
        const g = (i / 10) * Math.PI * 2, head = still ? 0.4 : (((t * 0.28 - i / 10) % 1) + 1) % 1;
        block(Math.sin(g) * 0.8, Math.cos(g) * 0.8, 0, 0.36, 0.2, 0.24, 0.2 + Math.pow(1 - head, 3) * 1.2, 1, -g);
      }
      block(0, 0, 0, 0.4, 0.4, 0.26, 0.7, 1, still ? 0 : -t * 0.6);
    },
    // Roadmap ownership: bars laid out in time, and a milestone moving along
    (t) => {
      const now = still ? 0.62 : (t * 0.16) % 1.15;
      [[-0.95, 0.85, 0.6], [-0.45, 0.95, 0.12], [0.05, 0.9, -0.36]].forEach(([x, w, y]) => {
        const reach = Math.min(1, Math.max(0, (now * 2 - 0.95 - x) / w));
        block(x + w / 2, y, -0.04, w, 0.26, 0.14, 0.12);
        if (reach > 0.02) block(x + (w * reach) / 2, y, 0.02, w * reach, 0.27, 0.18, 0.85);
      });
      const x = -0.95 + Math.min(1, now) * 1.95;
      line(x, 0.85, 0.12, x, -0.72, 0.12, 0.8);
      block(x, -0.78, 0.12, 0.2, 0.2, 0.16, 1, 1, Math.PI / 4);
    },
    // Third-party integrations: outside pieces plugging into the middle one
    (t) => {
      const gap = still ? 0 : 0.34 * (1 - smooth(0.2, 1.1, t % 4)) + 0.34 * smooth(3.5, 4, t % 4), far = gap * lit + 0.34 * (1 - lit);
      block(0, 0, 0, 0.66, 0.66, 0.34, 0.8);
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        block(x * (0.62 + far), y * (0.62 + far), 0, x ? 0.44 : 0.5, x ? 0.5 : 0.44, 0.28, 0.35 + (1 - far * 2) * 0.4);
        block(x * (0.36 + far), y * (0.36 + far), 0, x ? 0.16 : 0.2, x ? 0.2 : 0.16, 0.18, 0.9);
      }
    },
    // SDK delivery, CI/CD and releases: parts pass a gate and leave as finished ones
    (t) => {
      block(0, -0.42, 0, 2.3, 0.07, 0.6, 0.15);
      for (const s of [-1, 1]) block(s * 0.02, 0.05, s * 0.3, 0.1, 0.95, 0.1, 0.8);
      block(0, 0.55, 0, 0.12, 0.1, 0.72, 0.9);
      for (let i = 0; i < 4; i++) {
        const u = still ? (i + 0.5) / 4 : (t * 0.2 + i / 4) % 1, x = -1.05 + u * 2.1, past = smooth(0.46, 0.54, u), end = Math.min(1, Math.min(u, 1 - u) * 9);
        block(x, -0.21, 0, 0.34, 0.34, 0.34, 0.15 + past * 0.9, end, (1 - past) * (i - 1.5) * 0.2);
      }
    },
  ];

  function update(f: DemoFrame) {
    const d = f.el.data as PanelsData, { ease } = kit;
    kit.begin(f, { lean: 0.02, scale: 0.97 });
    const m = panelsLayout(kit.w, kit.h);
    still = f.reduced;
    // Opens once, as soon as the panels' place is on screen, from where the core docks
    const from = kit.sig(kit.sw / 2, kit.sh / 2, 0, dock);
    if (!started && (f.reduced || f.el.area.getBoundingClientRect().top + m.ph * 0.6 < f.H)) started = true;
    opened = f.reduced ? 9 : started ? opened + kit.dt : 0;

    panels.forEach((k, i) => {
      const o = m.panel(i), s = Math.min(1, Math.max(0, (opened - Math.abs(o.u) * 0.22 - Math.floor(i / 3) * (m.small ? 0.15 : 0)) / 0.95)), go = 1 - Math.pow(1 - s, 3);
      k.on = ease(k.on, d.pick === i ? 1 : 0, 7);
      k.t = d.pick === i ? k.t + kit.dt : k.on < 0.02 ? 0 : k.t;
      k.open = go;
      if (go <= 0.001) return kit.label(f.el.labels[i], from, 0, 0);
      const home = kit.at(o.x, o.y + k.on * (m.small ? 0 : 10), k.on * (m.small || m.low ? 26 : 88) - o.u * o.u * 20, b);
      p.copy(from).lerp(home, go);
      p.z += Math.sin(go * Math.PI) * 0.8;
      kit.turn(0, -o.u * 0.24 * (1 - k.on * 0.6) + (1 - go) * 1.6, 0, undefined, turn);
      const size = 0.12 + 0.88 * go;
      kit.block(p, turn, m.pw * size, m.ph * size, 7, 0.4 + k.on * 0.22, 0.04 + k.on * 0.55);
      q.copy(turn);
      kit.label(f.el.labels[i], a.copy(p), 0, smooth(0.8, 1, go));
      // Light from the core to the foot of the panel
      if (go > 0.9) {
        a.set(0, -m.ph / 2, 0).multiplyScalar(kit.px).applyQuaternion(turn).add(p);
        b.copy(a).sub(f.core).normalize().multiplyScalar(f.coreRadius).add(f.core);
        if (!m.small || i > 2) kit.link(b, a, 0.06, (0.16 + k.on * 0.8) * smooth(0.7, 1, f.docked) * smooth(0.9, 1, go), 0, f.reduced ? 0.95 : (kit.time * 0.45 + i * 0.17) % 1);
      }
      // The model stands in front of the panel's upper part
      unit = Math.min(m.pw * (m.small ? 0.32 : 0.36), m.ph * (m.small ? 0.235 : 0.27)) * (0.86 + k.on * 0.16) * size;
      alpha = go * (0.72 + k.on * 0.28);
      lit = k.on;
      a.set(0, m.ph * (m.low ? 0.13 : m.small ? 0.2 : 0.17), unit * 0.62 + k.on * 14).multiplyScalar(kit.px).applyQuaternion(turn);
      p.add(a);
      kit.turn(0.16, -0.32 + (f.reduced ? 0 : Math.sin(k.t * 0.8) * 0.22 * k.on), 0, q, turn);
      MODELS[i](k.t);
    });
    out.progress = ease(out.progress, smooth(0.4, 1.4, opened), 5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
