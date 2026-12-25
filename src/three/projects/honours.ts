import * as THREE from "three";
import { smooth } from "../stages";
import { createKit, type DemoFrame, type DemoScene } from "./kit";
import { createMedals } from "./medal";

/** Credentials. Labels: the medallion buttons, then the words on their backs. */
export type HonoursData = { flipped: number | null; open: boolean[]; logos: (string | null)[] };

export function createHonours(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 1, links: 12 });
  let medals: ReturnType<typeof createMedals> | null = null;
  const own = Array.from({ length: 12 }, () => ({ flip: 0, x: 0, y: 0, hot: 0 }));
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), flat = new THREE.Quaternion();

  function update(f: DemoFrame) {
    const d = f.el.data as HonoursData, n = d.logos.length, { ease } = kit;
    if (!medals) {
      medals = createMedals(kit.uniforms, d.logos);
      kit.root.add(medals.mesh);
    }
    kit.begin(f, { lean: 0, scale: 1 });
    kit.lean.identity();
    const top = f.el.area.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const el = f.el.labels[i], back = f.el.labels[n + i], m = own[i], r = el?.getBoundingClientRect();
      if (!r) continue;
      const on = d.flipped === i, tx = Number(el.dataset.tx || 0), ty = Number(el.dataset.ty || 0), over = el.dataset.tx !== undefined || el.matches(":focus-visible");
      m.flip = ease(m.flip, on ? 1 : 0, 5.5);
      m.x = ease(m.x, tx, 9);
      m.y = ease(m.y, ty, 9);
      m.hot = ease(m.hot, over ? 1 : 0, 8);
      // Each one turns to face the visitor as it scrolls in
      const come = f.reduced ? 1 : smooth(1.02, 0.74, (r.top + r.height * 0.4) / f.H), sway = f.reduced ? 0 : 1 - m.flip * 0.75;
      const s = Math.sin(kit.time * 0.7 + i * 1.3) * sway, c = Math.cos(kit.time * 0.55 + i * 0.9) * sway;
      const spin = m.flip * Math.PI, rise = Math.sin(m.flip * Math.PI) * 34 + m.hot * 8;
      kit.at(r.left - top.left + r.width / 2, r.top - top.top + r.height / 2, rise, p);
      const k = m.flip > 0.5 ? 0.35 : 1;
      kit.turn(-0.06 + c * 0.05 - m.y * 0.38 * k + f.tiltX, s * 0.13 + m.x * 0.42 * k + f.tiltY - (1 - come) * 1.9 + spin, 0, flat, q);
      const lit = Math.max(m.hot * 0.55, m.flip);
      medals.set(i, p, q, (r.width / 2) * 0.94 * kit.px * (0.82 + 0.18 * come), come, lit, d.open[i]);
      if (back) back.style.opacity = on ? smooth(0.72, 0.97, m.flip).toFixed(2) : "0";
      // A pool of light behind the chosen one; no beam, it would run through the names
      kit.glow(p.setZ(-0.25), r.width * 0.62, lit * 0.16 * come);
    }
    medals.end();
    out.progress = ease(out.progress, d.flipped === null ? 0.5 : 0.9, 4);
    kit.end();
  }

  const out: DemoScene = {
    root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update,
    dispose() {
      medals?.dispose();
      kit.dispose();
    },
  };
  return out;
}
