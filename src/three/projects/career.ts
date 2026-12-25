import * as THREE from "three";
import { smooth } from "../stages";
import { createKit, type DemoFrame, type DemoScene } from "./kit";

/**
 * Experience: a track with two stations. The core stops at the chosen one, inside a ring of
 * empty sockets, one per achievement. Selecting an achievement sends its module from the
 * text into the ring, where it locks. A full ring closes and turns green.
 */
export type CareerData = {
  role: number;
  /** Achievements of the role in page order, whether each is locked in, and the one pointed at. */
  locked: boolean[];
  hot: number | null;
};
const MAX = 12, SLEEPERS = 26;

/** `labels`: the two stations, then the place beside each achievement's text. */
export function createCareer(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 4 + SLEEPERS + 6 + MAX * 3, links: MAX * 2 + 8 });
  const mods = Array.from({ length: MAX }, () => ({ go: 0, set: 0, hot: 0 }));
  const near = [0, 0];
  let role = -1, spin = 0, count = 0;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const q = new THREE.Quaternion(), ring = new THREE.Quaternion(), slot = new THREE.Quaternion(), rest = new THREE.Quaternion(), e = new THREE.Euler();

  function update(f: DemoFrame) {
    const d = f.el.data as CareerData, { ease } = kit, n = d.locked.length;
    kit.begin(f, { lean: 0, scale: 1 });
    const top = f.el.area.getBoundingClientRect(), small = kit.w < 560;
    const box = (el: HTMLElement | undefined) => {
      const r = el?.getBoundingClientRect();
      return r && r.width ? { x: r.left - top.left + r.width / 2, y: r.top - top.top + r.height / 2, w: r.width, h: r.height } : null;
    };
    if (role !== d.role) {
      role = d.role;
      // What is already locked in starts in the ring, not flying to it
      mods.forEach((m, i) => (m.go = m.set = d.locked[i] ? 1 : 0));
      count = d.locked.filter(Boolean).length;
    }

    // Track: two rails seen from slightly above, sleepers, and a platform under each station
    const r = f.el.signal.getBoundingClientRect().height / 2, stops = [box(f.el.labels[0]), box(f.el.labels[1])], rail = (stops[0] ? stops[0].y - stops[0].h / 2 : 200) - (kit.w < 560 ? 16 : 24), gauge = small ? 7 : 10;
    kit.turn(0.95, 0, 0, undefined, rest);
    for (let i = 0; i < SLEEPERS; i++) kit.block(kit.at(((i + 0.5) / SLEEPERS) * kit.w, rail, -8, p), rest, small ? 4 : 7, gauge * 3.6, 3, 0.4, 0.05);
    for (const s of [-1, 1]) kit.block(kit.at(kit.w / 2, rail + s * gauge * 0.55, 0, p), rest, kit.w, 3, 5, 0.85, 0.2);
    stops.forEach((o, i) => {
      if (!o) return;
      near[i] = ease(near[i], d.role === i ? 1 : 0, 6);
      kit.block(kit.at(o.x, rail, -4, p), rest, small ? 104 : 168, gauge * 5.4, 7, 0.6 + near[i] * 0.3, 0.1 + near[i] * 0.55);
      kit.block(kit.at(o.x, rail - 5, 2, p), rest, small ? 70 : 112, gauge * 3.2, 5, 0.6 + near[i] * 0.35, 0.12 + near[i] * 0.8);
      kit.glow(p, small ? 80 : 130, near[i] * 0.16);
    });
    if (stops[0] && stops[1]) kit.link(kit.at(stops[0].x, rail, 6, a), kit.at(stops[1].x, rail, 6, b), 0.05, 0.4, 0, f.reduced ? 0.95 : (kit.time * 0.3) % 1);
    kit.link(kit.at(stops[d.role]?.x ?? kit.w / 2, rail - 6, 0, a), b.copy(f.core).setY(f.core.y - f.coreRadius), 0.07, 0.7 * smooth(0.7, 1, f.docked), 0, f.reduced ? 0.95 : (kit.time * 0.6) % 1);

    // The ring of sockets, wherever the core is
    const full = d.locked.every(Boolean), size = r * kit.px;
    out.ready = ease(out.ready, full && count >= n ? 1 : 0, 5);
    if (!f.reduced) spin += kit.dt * (0.1 + out.ready * 0.15);
    c.copy(f.core);
    ring.setFromEuler(e.set(0.3 + f.tiltX, -0.28 + f.tiltY, 0));
    const R = 1.62 - out.ready * 0.07, tangent = Math.min(0.78, ((2 * Math.PI * R) / n) * (0.8 + out.ready * 0.16)), show = smooth(0.8, 1, f.docked) * f.seen;
    count = 0;
    mods.forEach((m, i) => {
      if (i >= n) return;
      const goal = d.locked[i] ? 1 : 0;
      m.go = f.reduced ? goal : Math.min(1, Math.max(0, m.go + (goal ? 1 : -1) * (kit.dt / 0.85)));
      m.set = ease(m.set, m.go >= 1 ? 1 : 0, 8);
      m.hot = ease(m.hot, d.hot === i ? 1 : 0, 10);
      if (m.go >= 1) count++;
      const g = (i / n) * Math.PI * 2 + spin, go = m.go * m.go * (3 - 2 * m.go), out1 = R + (1 - m.set) * 0.12;
      slot.copy(ring).multiply(q.setFromAxisAngle(AXIS, -g));
      b.set(Math.sin(g) * out1, Math.cos(g) * out1, 0).multiplyScalar(size).applyQuaternion(ring).add(c);
      // The empty socket
      kit.block(b, slot, tangent * r, 0.3 * r, 0.24 * r, show * 0.26 * (1 - m.set), 0.25 + m.hot * 0.8);

      // The module: beside its text, or on its way to the ring
      const row = box(f.el.labels[2 + i]);
      if (row) {
        const lift = (small ? 28 : 32) * (1 + m.hot * 0.08);
        kit.turn(0.35, -0.5 + (f.reduced ? 0 : Math.sin(kit.time * 0.9 + i) * 0.12) + m.hot * 0.35, 0, undefined, rest);
        kit.at(row.x, row.y, 0, p);
        kit.block(p, rest, lift, lift * 0.62, lift * 0.62, 0.22 * go, 0.5); // the outline it leaves
      } else p.copy(b); // its text is not on the page right now
      const w = small ? 28 : 32;
      if (go > 0) {
        p.lerp(b, go);
        p.z += Math.sin(go * Math.PI) * 0.9;
        q.copy(rest).slerp(slot, go);
      } else q.copy(rest);
      if (!row && go < 1) return;
      const flash = Math.sin(Math.min(1, m.set * 1.4) * Math.PI) * 0.6;
      kit.block(p, q, w + (tangent * r - w) * go, w * 0.62 + (0.32 * r - w * 0.62) * go, w * 0.62 + (0.3 * r - w * 0.62) * go, go >= 1 ? show : 1, 0.34 + go * 0.36 + m.hot * 0.5 + flash, out.ready * go);
      if (go > 0 && go < 1) kit.glow(p, r * 0.7, Math.sin(go * Math.PI) * 0.4);
      if (go >= 1) kit.link(a.copy(b).sub(c).multiplyScalar(0.62).add(c), b, 0.05, (0.35 + m.hot * 0.6) * show, 0, f.reduced ? 0.95 : (kit.time * 0.7 + i * 0.2) % 1);
    });
    out.progress = ease(out.progress, smooth(0, n, count), 6);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
const AXIS = new THREE.Vector3(0, 0, 1);
