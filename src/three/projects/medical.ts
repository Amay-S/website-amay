import * as THREE from "three";
import { Body, createKit, type DemoFrame, type DemoScene, signalPlan } from "./kit";
import { BLOCKS, found, KINDS, type ScanData, scanLayout } from "./scan";

/**
 * Medical Doc Analyzer: a glass scanner crosses a blank page. Each generic block it passes
 * lifts off, flies to its group and becomes a tidy tile, leaving its outline behind. The
 * outcome is a file: one thin sheet per block, standing in order, with a tab for its group.
 */
const N = BLOCKS.length;

export function createMedical(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 1 + 3 + N * 2 + 3 + N * 2, links: 3 + N + 2 });
  const tiles = BLOCKS.map(() => ({ body: new Body(), go: 0, heat: 0, pick: 0, lit: 0 }));
  const shelf = [0, 0, 0];
  let picked = 0, held = 0;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), e = new THREE.Euler();

  function update(f: DemoFrame) {
    const d = f.el.data as ScanData, { ease } = kit;
    kit.begin(f, { lean: f.mobile ? 0.14 : 0.24, scale: 0.95 });
    const m = scanLayout(kit.w, kit.h), plan = signalPlan(kit.sw, kit.sh), has = found(d.at), { page } = m;
    picked = ease(picked, d.pick === null ? 0 : 1, 8);
    held = ease(held, d.held ? 1 : 0, 9);
    const sx = m.scanX(d.at), done = d.at >= 0.999;

    // The page, and the outlines the blocks leave on it
    kit.block(kit.at(page.x + page.w / 2, page.y + page.h / 2, -12, p), kit.lean, page.w, page.h, 7, 0.72, 0.05);
    BLOCKS.forEach((k, i) => {
      const o = m.onPage(i), w = (k.to - k.from) * page.w, lit = Math.max(0, 1 - Math.abs(sx - o.x) / (page.w * 0.16));
      kit.block(kit.at(o.x, o.y, -5, p), kit.lean, w, m.lineH, 3, 0.35 + tiles[i].pick * 0.65, 0.05 + lit * 0.6 + tiles[i].pick * 1.1);
    });
    // Groups
    KINDS.forEach((_, g) => {
      shelf[g] = ease(shelf[g], d.pick === g ? 1 : 0, 8);
      const home = m.shelf(g);
      kit.block(kit.at(home.x, home.y, -16, p), kit.lean, m.shelfW, m.shelfH, 5, 0.34 + shelf[g] * 0.25, 0.02 + shelf[g] * 0.5, 0);
      kit.label(f.el.labels[1 + g], kit.at(home.x, home.y, -10, p));
    });

    // Blocks: on the page until the scanner has passed, then tiles in their group
    let flying = 0, landed = 0;
    tiles.forEach((k, i) => {
      const spec = BLOCKS[i], from = m.onPage(i), to = m.inShelf(i), home = has[i] ? to : from, mine = d.pick === spec.kind ? 1 : 0;
      const far = k.body.far(home.x, home.y);
      k.body.to(home.x, home.y, Math.min(70, far * 0.35) + (has[i] ? 4 + mine * 14 : 0), 0, kit.dt, f.reduced, 7.5 + (i % 4) * 0.7, 0.9);
      const whole = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      k.go = Math.min(1, Math.max(0, 1 - Math.hypot(to.x - k.body.x, to.y - k.body.y) / whole));
      if (has[i]) {
        if (k.go > 0.95) landed++;
        else flying++;
      }
      const near = Math.max(0, 1 - Math.abs(sx - from.x) / (page.w * 0.16)) * (1 - k.go);
      k.pick = ease(k.pick, mine && has[i] ? 1 : 0, 9);
      k.lit = ease(k.lit, has[i] ? 0.42 : 0.04, 7);
      const w = (spec.to - spec.from) * page.w * (1 - k.go) + (m.slot - (m.small ? 5 : 9)) * k.go, h = m.lineH * (1 - k.go) + m.chipH * k.go;
      kit.turn(0, Math.sin(k.go * Math.PI) * 0.7, 0, undefined, q);
      kit.at(k.body.x, k.body.y, k.body.z, p);
      kit.block(p, q, w, h, 6 + k.go * 5, 1 - picked * (1 - k.pick) * 0.55, k.lit + near * 0.9 + k.pick * 0.7, 0);
      // Where it came from
      if (k.pick > 0.02) kit.link(a.copy(p), kit.at(from.x, from.y, 0, b), 0.055, k.pick * 0.8, 0, f.reduced ? 0.95 : (kit.time * 0.5 + i * 0.13) % 1);
    });

    // The scanner: a bar of light held by two glass grips
    const cy = page.y + page.h / 2, on = done || d.at <= 0.001 ? 0.35 : 1;
    kit.block(kit.at(sx, cy, 26, p), kit.lean, m.small ? 5 : 7, page.h + 6, 12, 0.95, 0.75 + held * 0.5 + on * 0.3);
    for (const s of [-1, 1]) kit.block(kit.at(sx, cy + s * (page.h / 2 + 2), 26, a), kit.lean, m.small ? 26 : 38, m.small ? 11 : 15, 22, 1, 0.45 + held * 0.6);
    kit.link(kit.at(sx, page.y, 24, a), kit.at(sx, page.y + page.h, 24, b), 0.16, 0.35 + on * 0.4, 0, 0.99);
    kit.label(f.el.labels[0], p);
    f.el.now[0] = { x: sx, y: cy };

    // The file: sheets stand one behind the other, sorted by group, each with a staggered tab
    out.ready = ease(out.ready, landed === N && done ? 1 : 0, 4.5);
    out.progress = ease(out.progress, landed / N, 5);
    const shut = out.ready, sheetW = plan.size * 1.02, sheetH = plan.size * 0.74, step = plan.size * (0.105 - shut * 0.032), flat = kit.flat;
    t.setFromEuler(e.set(0.5 + f.tiltX, -0.5 + f.tiltY * 1.5, 0));
    kit.sig(plan.x, plan.y + plan.size * 0.06, 0, c);
    const seen = [0, 0, 0];
    BLOCKS.forEach((k, i) => {
      const place = k.kind * 4 + seen[k.kind]++, lit = tiles[i].go > 0.95 && has[i] ? 1 : 0;
      tiles[i].heat = ease(tiles[i].heat, lit, 8);
      const h = tiles[i].heat, z = (5.5 - place) * step, mine = d.pick === k.kind ? h * (1 - shut * 0.4) : 0, y = (1 - h) * -sheetH * 0.12 + mine * sheetH * 0.12;
      a.set(0, y, z).multiplyScalar(flat).applyQuaternion(t).add(c);
      kit.block(a, t, sheetW, sheetH, 2.5, 0.1 + h * 0.72, h * 0.16 + mine * 0.5);
      a.set((k.kind - 1) * sheetW * 0.32, y + sheetH * 0.5 + sheetH * 0.075, z).multiplyScalar(flat).applyQuaternion(t).add(c);
      kit.block(a, t, sheetW * 0.27, sheetH * 0.15, 3.5, 0.1 + h * 0.9, h * 0.6 + mine * 0.5, shut * h);
    });
    if (kit.below) kit.at(m.left + m.shelfW * 0.86, page.y + page.h, -16, a);
    else kit.at(m.left + m.shelfW, page.y + page.h / 2, -16, a);
    b.copy(c);
    b.x += (kit.below ? 1 : -1) * plan.size * 0.72 * flat;
    c.y += plan.size * 0.62 * flat;
    kit.join(a, b, c, Math.max(out.progress, flying ? 0.3 : 0), out.ready, plan.size * 1.5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
