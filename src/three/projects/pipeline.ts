import * as THREE from "three";
import { smooth } from "../stages";
import { type EtlData, etlLayout, lane, MAX, PIECES, RANK, times, total, WORTH } from "./etl";
import { Body, createKit, type DemoFrame, type DemoScene, signalPlan } from "./kit";

/**
 * PySpark ETL: rough blocks break into pieces that pass through glass gates, one per worker,
 * side by side. They come out even and sorted, and close into a cube much smaller than the
 * outline of what went in.
 */
export function createPipeline(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 1 + MAX * 6 + PIECES + 2, links: MAX * 2 + 4 });
  const parts = Array.from({ length: PIECES }, () => ({ body: new Body(), go: 0, tidy: 0, heat: 0.1 }));
  const on = Array.from({ length: MAX }, () => 0), busy = Array.from({ length: MAX }, () => 0);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const q = new THREE.Quaternion(), gate = new THREE.Quaternion(), t = new THREE.Quaternion(), e = new THREE.Euler();

  function update(f: DemoFrame) {
    const d = f.el.data as EtlData, { ease } = kit, n = d.workers;
    kit.begin(f, { lean: f.mobile ? 0.2 : 0.32, turn: f.mobile ? 0 : 0.06, scale: 0.94 });
    const m = etlLayout(kit.w, kit.h), plan = signalPlan(kit.sw, kit.sh);
    const now = d.done ? total(n) + 1 : d.start === null ? -1 : (performance.now() - d.start) / 1000;

    // The tray the raw blocks lie in, and a lane with a gate for every worker
    kit.block(kit.at(m.pile.x, m.pile.y, -22, p), kit.lean, m.pile.w, m.pile.h, 5, 0.3, 0.02);
    kit.turn(0, 0.95, 0, undefined, gate);
    const tall = m.laneH * 0.62, deep = m.laneH * 0.62, bar = m.small ? 5 : 7;
    for (let i = 0; i < MAX; i++) {
      const y = m.lane(i), active = i < n, at = lane(0, n) + i;
      let working = 0;
      if (active && now >= 0) for (let j = at; j < PIECES; j += n) if (now > times(j, n).enter - 0.05 && now < times(j, n).leave + 0.05) working = 1;
      on[i] = ease(on[i], active ? 1 : 0, 8);
      busy[i] = ease(busy[i], working, 14);
      const shown = 0.14 + on[i] * 0.86, heat = 0.02 + on[i] * 0.3 + busy[i] * 0.75;
      kit.block(kit.at(m.left + m.laneW / 2, y, -20, p), kit.lean, m.laneW, m.laneH * 0.5, 5, 0.16 + on[i] * 0.3, 0.02 + busy[i] * 0.12);
      if (on[i] > 0.02) kit.link(kit.at(m.left + 4, y, -14, a), kit.at(m.left + m.laneW - 4, y, -14, b), 0.04, on[i] * (0.18 + busy[i] * 0.5), 0, f.reduced ? 0.95 : (kit.time * 0.7 + i * 0.23) % 1);
      kit.at(m.gate, y, 4, c);
      const post = (x: number, v: number, sx: number, sy: number) => {
        a.set(x, v, 0).multiplyScalar(kit.px).applyQuaternion(gate).add(c);
        kit.block(a, gate, sx, sy, bar * 1.8, shown, heat);
      };
      post(-deep / 2, 0, bar, tall);
      post(deep / 2, 0, bar, tall);
      post(0, tall / 2, deep + bar, bar);
      post(0, -tall / 2, deep + bar, bar);
      kit.block(c, gate, deep - bar, tall - bar, 2, on[i] * (0.14 + busy[i] * 0.4), 0.4 + busy[i] * 1.1);
      kit.glow(c, m.laneH * 0.62, busy[i] * 0.3);
      kit.label(f.el.labels[i], kit.at(m.left + m.laneW / 2, y, 0, p));
    }

    // The outcome's own space: an outline of the raw size, and the sorted cube inside it
    out.ready = ease(out.ready, d.done ? 1 : 0, 5);
    const size = plan.size * 0.82, cell = size / 4.6, gap = cell * (0.3 - out.ready * 0.27);
    t.setFromEuler(e.set(0.42 + f.tiltX, -0.6 + f.tiltY * 1.5 + (f.reduced ? 0 : Math.sin(kit.time * 0.6) * 0.05), 0));
    kit.sig(plan.x, plan.y, 0, c);

    let landed = 0, flying = 0;
    parts.forEach((k, j) => {
      const o = m.block(Math.floor(j / 4)), qx = ((j % 2) - 0.5) / 2, qy = ((Math.floor(j / 2) % 2) - 0.5) / 2, when = times(j, n), y = m.lane(lane(j, n));
      const open = now < 0 ? 1.02 : 1.02 + smooth(0, 0.5, now) * 0.55, sin = Math.sin(o.r), cos = Math.cos(o.r);
      let x = o.x + (qx * o.w * cos + qy * o.h * sin) * open, v = o.y + (-qx * o.w * sin + qy * o.h * cos) * open, z = o.z + (now < 0 ? 0 : 14), r = o.r + (now < 0 ? 0 : (WORTH[j] - 0.5) * 0.7), stiff = 11;
      if (now > when.enter - 0.42) {
        // Into the lane, through the gate, out the other side
        const u = (now - when.enter) / (when.leave - when.enter);
        x = m.gate + (Math.min(1.6, Math.max(-1, u * 2 - 1)) * m.laneW) * 0.2;
        v = y;
        z = 4;
        r = 0;
        stiff = 19;
      }
      k.body.to(x, v, z, r, kit.dt, f.reduced, stiff, 0.95);
      const goal = now < 0 ? 0 : smooth(when.leave, when.land, now), through = now > when.enter + 0.12 ? 1 : 0;
      k.go = f.reduced || now >= 0 ? goal : ease(k.go, 0, 7);
      k.tidy = ease(k.tidy, through, 12);
      k.heat = ease(k.heat, through ? 0.16 + (RANK[j] / PIECES) * 0.62 : 0.1, 9);
      if (k.go >= 1) landed++;
      else if (k.go > 0) flying++;

      kit.at(k.body.x, k.body.y, k.body.z, p);
      kit.turn(0, 0, k.body.r, undefined, q);
      let w = o.w * 0.5 + (m.chip - o.w * 0.5) * k.tidy, h = o.h * 0.5 + (m.chip - o.h * 0.5) * k.tidy, thick = 26 + (WORTH[j] * 22) * (1 - k.tidy) + (m.chip - 26) * k.tidy;
      if (k.go > 0) {
        const s = RANK[j], g = k.go, arc = Math.sin(g * Math.PI);
        a.set((s % 4) - 1.5, Math.floor(s / 8) - 1, 0.5 - (Math.floor(s / 4) % 2)).multiplyScalar((cell + gap) * kit.flat).applyQuaternion(t).add(c);
        p.lerp(a, g);
        if (kit.below) p.x += arc * 0.26;
        else p.y += arc * 0.3;
        p.z += arc * 0.7;
        q.slerp(t, g);
        const into = cell * (kit.flat / kit.px);
        w += (into - w) * g;
        h += (into - h) * g;
        thick += (into - thick) * g;
      }
      kit.block(p, q, w, h, thick, 1, k.heat + Math.sin(Math.min(1, k.go) * Math.PI) * 0.4, out.ready * k.go);
    });

    out.progress = ease(out.progress, landed / PIECES, 7);
    // What went in, for comparison
    kit.block(c, t, size * 1.42, size * 1.12, size * 0.9, 0.13 + out.ready * 0.03, 0.3);
    if (kit.below) kit.at(m.left + m.laneW, kit.h, -20, a);
    else kit.at(m.left + m.laneW, kit.h / 2, -14, a);
    b.copy(c);
    b.x += (kit.below ? 1 : -1) * size * 0.95 * kit.flat;
    c.y += size * 0.62 * kit.flat;
    kit.join(a, b, c, Math.max(out.progress, flying ? 0.4 : 0), out.ready, plan.size * 1.5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
