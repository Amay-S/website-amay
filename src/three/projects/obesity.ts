import * as THREE from "three";
import { type ForecastData, forecastLayout, projected, spread, VIEW } from "./forecast";
import { createKit, type DemoFrame, type DemoScene, signalPlan } from "./kit";
import { createSurface } from "./surface";

/**
 * Obesity Projection: a glass surface of made-up data. A pane of light marks the current year:
 * behind it the surface is solid, ahead of it lies a faint projection that swings and narrows as
 * more years are known. The outcome is one column whose uncertain range closes until it is certain.
 */
const STEPS = 26;

export function createObesity(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 8, links: STEPS + 6, dots: 3 });
  const surface = createSurface(kit.uniforms);
  kit.root.add(surface.mesh);
  let factor = -1, held = 0, now = 0, top = 0, range = 1;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), e = new THREE.Euler();

  function update(f: DemoFrame) {
    const d = f.el.data as ForecastData, { ease } = kit;
    kit.begin(f, { ...VIEW });
    const m = forecastLayout(kit.w, kit.h, false), plan = signalPlan(kit.sw, kit.sh);
    if (factor < 0) {
      factor = d.factor;
      now = d.at;
    }
    factor = ease(factor, d.factor, 5);
    now = ease(now, d.at, 22);
    held = ease(held, d.held ? 1 : 0, 9);
    const done = d.at >= 0.999;
    out.ready = ease(out.ready, done ? 1 : 0, 4.5);
    out.progress = ease(out.progress, d.at, 6);

    // The surface, in its own px space on the floor
    const x = (u: number) => kit.w / 2 + (u - 0.5) * m.W, y = (v: number) => m.floor - v * m.H;
    kit.at(kit.w / 2, m.floor, 0, surface.mesh.position);
    surface.mesh.quaternion.copy(kit.lean);
    surface.mesh.scale.setScalar(kit.px);
    surface.uSize.value.set(m.W, m.H, m.D);
    surface.uNow.value.set(now, factor);
    surface.uDone.value = out.ready;

    // The projection: a line along the front edge, solid so far, a run of dashes ahead
    const edge = m.D * 0.516, end = projected(1, 1, now, factor);
    for (let i = 0; i < STEPS; i++) {
      const u0 = now + ((1 - now) * i) / STEPS, u1 = now + ((1 - now) * (i + 0.55)) / STEPS;
      if (now < 0.995) kit.link(kit.at(x(u0), y(projected(u0, 1, now, factor)), edge, a), kit.at(x(u1), y(projected(u1, 1, now, factor)), edge, b), 0.05, 0.95, 0, f.reduced ? 0.99 : (((kit.time * 0.5 - i / STEPS) % 1) + 1) % 1);
    }
    kit.dot(kit.at(x(now), y(projected(now, 1, now, factor)), edge + 2, a), m.small ? 4.5 : 6, 1.2, 1, 1);
    kit.dot(kit.at(x(1), y(end), edge + 2, a), m.small ? 4.5 : 6, 1.1, 1 - out.ready, 0);

    // The pane of light at the current year, and the grip that moves it
    kit.turn(0, Math.PI / 2, 0, undefined, q);
    const tall = m.H * 1.06;
    kit.block(kit.at(x(now), m.floor - tall / 2, 0, p), q, m.D * 1.05, tall, 3, 0.22 + held * 0.1, 0.55 + held * 0.5);
    kit.link(kit.at(x(now), m.floor, edge, a), kit.at(x(now), m.floor - tall, edge, b), 0.1, 0.5 + held * 0.3, 0, 0.99);
    kit.block(kit.at(kit.w / 2, m.floor + 12, edge + 10, p), kit.lean, m.W, 5, 8, 0.7, 0.12);
    kit.block(kit.at(kit.w / 2 - (m.W * (1 - now)) / 2, m.floor + 12, edge + 12, p), kit.lean, Math.max(1, m.W * now), 6, 9, 1, 0.7, out.ready);
    // The slider's real track on screen (start, middle, end), so the grip stays under the pointer
    [0, 0.5, 1].forEach((u, i) => (f.el.now[i] = kit.seen(kit.at(x(u), m.floor + 12, edge + 16, p))));
    kit.label(f.el.labels[0], kit.at(x(now), m.floor + 12, edge + 16, p));
    kit.label(f.el.labels[1], kit.at(x(0), m.floor + (m.small ? 50 : 52), edge + 10, p));
    kit.label(f.el.labels[2], kit.at(x(1), m.floor + (m.small ? 50 : 52), edge + 10, p));

    // The outcome: where it ends up, inside the range it could still take
    top = ease(top, end, 8);
    range = ease(range, spread(1, now), 8);
    t.setFromEuler(e.set(0.34 + f.tiltX, -0.6 + f.tiltY * 1.5, 0));
    kit.sig(plan.x, plan.y, 0, c);
    const wide = plan.size * 0.5, base = -plan.room * 0.42, up = (v: number) => base + Math.max(0.05, v) * plan.room * 0.86, part = (from: number, to: number, w: number, alpha: number, heat: number, tone = 0) => {
      a.set(0, (from + to) / 2, 0).multiplyScalar(kit.flat).applyQuaternion(t).add(c);
      kit.block(a, t, w, Math.max(2, to - from), w, alpha, heat, tone);
    };
    const low = up(top - range), high = up(Math.min(1.1, top + range));
    part(base - 7, base - 1, wide * 1.7, 0.8, 0.1 + out.ready * 0.3, out.ready);
    part(base, low, wide, 1, 0.42 + out.ready * 0.2, out.ready);
    if (high - low > 3) {
      part(low + 1, high, wide * 0.96, 0.3, 0.35);
      part(high, high + 4, wide * 1.18, 0.95, 0.9);
      part(low - 2, low + 2, wide * 1.18, 0.95, 0.9);
    }
    if (kit.below) kit.at(x(1), m.floor, -m.D / 2, a);
    else kit.at(x(1), y(end), edge, a);
    b.copy(c);
    b.x += (kit.below ? 1 : -1) * wide * 0.95 * kit.flat;
    c.y += (high + 6) * kit.flat;
    kit.join(a, b, c, out.progress, out.ready, plan.size * 1.5);
    kit.end();
  }

  const out: DemoScene = {
    root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update,
    dispose() {
      kit.dispose();
      surface.dispose();
    },
  };
  return out;
}
