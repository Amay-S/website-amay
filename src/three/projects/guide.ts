import * as THREE from "three";
import { smooth } from "../stages";
import { along, type CampusData, campusLayout, EDGES, LIGHT, MASS, NAMES, NODES, PIN, type Route, route, SQUARE, TILT, walked } from "./campus";
import { createKit, type DemoFrame, type DemoScene, signalPlan } from "./kit";

/**
 * TMU Guide: a small glass campus that can be turned. The shortest way between two buildings
 * lights up path by path, then a marker travels along it. The outcome is a compass whose
 * needle follows the marker and whose ring fills up on the way.
 */
const TICKS = 20;

export function createGuide(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 3 + EDGES.length + MASS.flat().length + TICKS + 4, links: NAMES.length + 16, dots: 3 });
  const lit = EDGES.map(() => 0), hot = NAMES.map(() => 0), dim = NAMES.map(() => 0), green = NAMES.map(() => 0);
  let yaw = NaN, needle = 0, way: Route | null = null, key = "", fade = 0;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3();
  const q = new THREE.Quaternion(), camp = new THREE.Quaternion(), t = new THREE.Quaternion(), e = new THREE.Euler();

  function update(f: DemoFrame) {
    const d = f.el.data as CampusData, { ease } = kit;
    kit.begin(f, { lean: -TILT, scale: 1 });
    const m = campusLayout(kit.w, kit.h, false), plan = signalPlan(kit.sw, kit.sh), { s } = m;
    if (Number.isNaN(yaw)) yaw = d.turn;
    yaw = ease(yaw, d.turn, 14);
    kit.turn(0, yaw, 0, undefined, camp);
    kit.at(m.x, m.y, 0, o);
    /** Campus position (height included, in island units) to world. */
    const on = (x: number, h: number, y: number, to = new THREE.Vector3()) => to.set(x, h, y).multiplyScalar(s * kit.px).applyQuaternion(camp).add(o);

    const id = `${d.from}-${d.to}`;
    if (id !== key) {
      key = id;
      way = d.from !== null && d.to !== null ? route(d.from, d.to) : null;
    }
    const now = !way ? -1 : d.done ? 99 : d.start === null ? -1 : (performance.now() - d.start) / 1000;
    const shown = way ? smooth(0, LIGHT, now) * way.length : 0, gone = way ? walked(way, now) : 0, share = way && now > 0 ? gone / way.length : 0;
    fade = ease(fade, way ? 1 : 0, 8);
    out.ready = ease(out.ready, d.done ? 1 : 0, 5);
    out.progress = ease(out.progress, way ? 0.25 + share * 0.75 : d.from !== null ? 0.12 : 0, 6);

    // The island, its square and its paths
    kit.block(on(0, -0.045, 0, p), camp, 2.02 * s, 0.06 * s, 2.02 * s, 0.62, 0.05);
    kit.block(on(0, 0.012, 0, p), camp, 0.3 * s, 0.03 * s, 0.3 * s, 0.75, 0.12);
    let before = 0;
    const heat = EDGES.map(() => 0);
    way?.edges.forEach((x, k) => {
      heat[x] = Math.min(1, Math.max(0, (shown - before) / way!.steps[k]));
      before += way!.steps[k];
    });
    EDGES.forEach(([i, j], k) => {
      lit[k] = ease(lit[k], heat[k], 14);
      const [x0, y0] = NODES[i], [x1, y1] = NODES[j], long = Math.hypot(x1 - x0, y1 - y0) - (j === SQUARE ? 0.1 : 0);
      kit.turn(0, -Math.atan2(y1 - y0, x1 - x0), 0, camp, q);
      const back = j === SQUARE ? 0.44 : 0.5;
      kit.block(on(x0 + (x1 - x0) * back, 0.004 + lit[k] * 0.012, y0 + (y1 - y0) * back, p), q, long * s, 0.016 * s, (0.055 + lit[k] * 0.03) * s, 0.34 + lit[k] * 0.66, 0.1 + lit[k] * 1.1, out.ready * lit[k]);
    });

    // Buildings and their pins
    NAMES.forEach((_, i) => {
      const end = i === d.from || i === d.to;
      hot[i] = ease(hot[i], end ? 1 : 0, 9);
      dim[i] = ease(dim[i], way && !end ? 1 : 0, 7);
      green[i] = ease(green[i], i === d.to && d.done ? 1 : 0, 7);
      const [x, y] = NODES[i];
      for (const [dx, dy, w, h, deep] of MASS[i]) kit.block(on(x + dx, h / 2, y + dy, p), camp, w * s, h * s, deep * s, 0.94 - dim[i] * 0.42, 0.14 + hot[i] * 0.55, green[i]);
      kit.link(on(x, 0.3, y, a), on(x, PIN - 0.06, y, b), 0.05, 0.25 + hot[i] * 0.6, 0, 0.99);
      kit.label(f.el.labels[i], on(x, PIN, y, p));
      if (end) kit.glow(on(x, 0.04, y, p), s * 0.34, hot[i] * 0.22);
    });

    // The marker and the light it leaves behind
    let heading = Math.PI * 0.25;
    if (way && now >= 0) {
      const at = along(way, gone);
      heading = at.dir;
      let left = 0;
      way.steps.forEach((len, k) => {
        const [x0, y0] = way!.line[k], [x1, y1] = way!.line[k + 1], u = Math.min(1, Math.max(0, (shown - left) / len));
        if (u > 0) kit.link(on(x0, 0.035, y0, a), on(x0 + (x1 - x0) * u, 0.035, y0 + (y1 - y0) * u, b), 0.06, 0.75 * fade, 0, f.reduced ? 0.99 : (((kit.time * 0.8 - left * 0.6) % 1) + 1) % 1);
        left += len;
      });
      on(at.x, 0.1 + (f.reduced || d.done ? 0 : Math.abs(Math.sin(kit.time * 7)) * 0.02), at.y, p);
      kit.dot(p, Math.max(6, s * 0.042), 1.35, Math.min(1, now * 5), 1);
      kit.glow(p, s * 0.2, 0.5);
      if (gone > 0.05 && !d.done) {
        const tail = along(way, Math.max(0, gone - 0.24));
        kit.link(p, on(tail.x, 0.08, tail.y, b), 0.09, 0.9, 3, 0);
      }
    } else if (d.from !== null) {
      const [x, y] = NODES[d.from];
      heading = Math.atan2(-y, -x);
    }

    // The compass
    t.setFromEuler(e.set(0.86 + f.tiltX, f.tiltY * 1.5, 0));
    const r = plan.size * 0.56, thick = plan.size * 0.075;
    kit.sig(plan.x, plan.y, 0, c);
    for (let i = 0; i < TICKS; i++) {
      const g = (i / TICKS) * Math.PI * 2, full = d.done ? 1 : smooth(i / TICKS, (i + 1) / TICKS, share), major = i % 5 === 0;
      q.copy(t).multiply(ROUND.setFromAxisAngle(UP, -g));
      a.set(Math.sin(g) * r, 0, -Math.cos(g) * r).multiplyScalar(kit.flat).applyQuaternion(t).add(c);
      kit.block(a, q, thick * (major ? 1.15 : 0.8), thick * 0.9, thick * (major ? 2.5 : 1.7), 0.45 + full * 0.55, 0.12 + full * 0.75, out.ready);
    }
    // Shortest way round to the new direction; turning the campus turns the needle too
    const goal = heading - yaw, turnBy = Math.atan2(Math.sin(goal - needle), Math.cos(goal - needle));
    needle = ease(needle, needle + turnBy, 7);
    a.copy(c).add(b.set(0, thick * 0.6, 0).multiplyScalar(kit.flat).applyQuaternion(t));
    for (const side of [1, -1]) {
      q.copy(t).multiply(ROUND.setFromAxisAngle(UP, -needle + (side < 0 ? Math.PI : 0))).multiply(LIE);
      b.set(r * 0.27, 0, 0).applyQuaternion(q).multiplyScalar(kit.flat).add(a);
      kit.block(b, q, r * 0.86, r * 0.3, thick * 0.9, side > 0 ? 1 : 0.6, side > 0 ? 0.9 : 0.1, side > 0 ? out.ready : 0, 1);
    }
    kit.block(a, t, thick * 1.5, thick * 1.7, thick * 1.5, 1, 0.5, out.ready);

    if (kit.below) kit.at(kit.w * 0.93, kit.h * 0.96, 0, a).setZ(0);
    else kit.at(m.x, m.y, 0, a).setZ(0).add(b.set(s * 1.42 * kit.px, 0, 0));
    b.copy(c);
    b.x += (kit.below ? 1 : -1) * r * 1.3 * kit.flat;
    c.y += r * 0.55 * kit.flat;
    kit.join(a, b, c, out.progress, out.ready, plan.size * 1.5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
const UP = new THREE.Vector3(0, 1, 0), ROUND = new THREE.Quaternion(), LIE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
