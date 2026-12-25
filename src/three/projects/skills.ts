import * as THREE from "three";
import { smooth } from "../stages";
import { createKit, type DemoFrame, type DemoScene } from "./kit";
import { DOMAINS, type SkyData, skyLayout } from "./sky";

/**
 * Skills: a constellation of six clusters around the core, one star per skill. Opening a
 * domain spreads its stars into a ring and lets the others drift back. A picked skill sends
 * light down to every project that lists it.
 */
const MAX = 60;

/** `labels`: the six domains, then every skill, then the seven projects. */
export function createSkills(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: 24, links: MAX + 40, dots: MAX });
  const stars = Array.from({ length: MAX }, (_, i) => ({ x: 0, y: 0, z: 0, size: 0, glow: 0, show: 0, name: 0, far: 0, set: false, rate: 3.6 + ((i * 7) % 5) * 0.55 }));
  const warm = Array.from({ length: DOMAINS }, () => 0), chips = Array.from({ length: 12 }, () => 0);
  let spin = 0, picked = 0, alone = 0;
  const p = new THREE.Vector3(), middle = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler(), t = new THREE.Quaternion(), q = new THREE.Quaternion();
  const at = Array.from({ length: MAX }, () => new THREE.Vector3());

  function update(f: DemoFrame) {
    const d = f.el.data as SkyData, { ease } = kit, n = d.domain.length;
    kit.begin(f, { lean: 0, scale: 1 });
    if (d.list) {
      for (const s of stars) s.set = false;
      out.progress = ease(out.progress, d.pick !== null ? 1 : 0.45, 4);
      return kit.end();
    }
    const top = f.el.area.getBoundingClientRect(), dock = f.el.signal.getBoundingClientRect();
    const h = 2 * (dock.top + dock.height / 2 - top.top), m = skyLayout(kit.w, h), count = Array.from({ length: DOMAINS }, (_, g) => d.domain.filter((x) => x === g).length), seen = count.map(() => 0);
    if (!f.reduced) spin += kit.dt * 0.16;
    // A skill that projects list stands out alone; any other one lights up together with its domain
    const listed = d.pick !== null && d.uses[d.pick] > 0;
    picked = ease(picked, listed ? 1 : 0, 8);
    alone = ease(alone, d.pick !== null && !listed ? 1 : 0, 8);
    // The stars come out as soon as the stage is on screen; only the core's own light waits for the core
    const arrive = smooth(0.12, 0.5, (innerHeight - top.top) / h), origin = kit.at(kit.w / 2, h / 2, 0, middle), beam = smooth(0.7, 1, f.docked);
    t.setFromEuler(e.set(0.35 + f.tiltX * 2, spin + f.tiltY * 2, 0.12));

    for (let i = 0; i < n; i++) {
      const s = stars[i], g = d.domain[i], k = seen[g]++, open = d.open === g, away = d.open !== null && !open, home = m.cluster(g);
      let x: number, y: number, z: number;
      if (open) {
        const o = m.spread(k, count[g]);
        x = o.x;
        y = o.y - 12;
        z = 20;
      } else {
        // Evenly spread over a small sphere that turns; pushed out and back while another domain is open
        const u = 1 - (2 * (k + 0.5)) / count[g], r = Math.sqrt(1 - u * u), w = k * 2.39996 + g;
        v.set(Math.cos(w) * r, u, Math.sin(w) * r).applyQuaternion(t).multiplyScalar(m.R * (away ? 1.5 : 1));
        x = home.x + v.x + (away ? (home.x - kit.w / 2) * 0.1 : 0);
        y = home.y - v.y;
        z = v.z - (away ? 260 : 0);
      }
      const go = f.reduced || !s.set ? 1 : 1 - Math.exp(-kit.dt * s.rate);
      s.set = true;
      s.x += (x - s.x) * go;
      s.y += (y - s.y) * go;
      s.z += (z - s.z) * go;
      const mine = d.pick === i;
      s.far = ease(s.far, away ? 1 : 0, 5);
      s.size = ease(s.size, open ? (mine ? 14 : d.uses[i] ? 11 : 8.5) : d.uses[i] ? 8 : 6, 6);
      s.glow = ease(s.glow, mine ? 1.8 : (d.uses[i] ? 1.35 : 1) + (open ? alone * 0.35 : 0), 7);
      s.name = ease(s.name, open ? 1 : 0, open ? 5 : 14);
      s.show = 1 - s.far * 0.72 - (open && !mine ? picked * 0.4 : 0);
      // Drifts out of the core when the section comes in
      kit.at(s.x, s.y, s.z, at[i]).lerp(origin, 1 - arrive);
      kit.dot(at[i], s.size * (0.4 + 0.6 * arrive) * (m.small ? 0.85 : 1), s.glow, s.show * arrive, d.uses[i] ? 1 : 0);
      kit.label(f.el.labels[DOMAINS + i], kit.at(s.x, s.y + 12, s.z, a), 0, smooth(0.75, 1, s.name) * arrive);
    }

    // Lines inside each cluster, and from the core to clusters or open stars
    let first = 0;
    for (let g = 0; g < DOMAINS; g++) {
      const open = d.open === g, away = d.open !== null && !open;
      warm[g] = ease(warm[g], open ? 1 : 0, 7);
      const lit = (away ? 0.12 : 0.62) * arrive;
      for (let k = 1; k < count[g]; k++) kit.link(at[first + k - 1], at[first + k], 0.032, lit * (1 - warm[g] * 0.55 * (1 - alone)), 0, 0.99);
      if (open) kit.link(at[first + count[g] - 1], at[first], 0.026, lit * (0.45 + alone * 0.55) * warm[g], 0, 0.99);
      const home = m.cluster(g);
      kit.at(home.x, home.y, 0, a);
      if (open) {
        for (let k = 0; k < count[g]; k++) {
          const i = first + k, mine = d.pick === i;
          b.copy(at[i]).sub(f.core).normalize().multiplyScalar(f.coreRadius).add(f.core);
          kit.link(b, at[i], mine ? 0.06 : 0.035, (mine ? 0.95 : 0.2 * (1 - picked * 0.6)) * warm[g] * beam, 0, f.reduced ? 0.95 : (kit.time * 0.4 + k * 0.13) % 1);
        }
      } else if (!away) {
        b.copy(a).sub(f.core).normalize();
        v.copy(a).addScaledVector(b, -m.R * 1.15 * kit.px);
        b.multiplyScalar(f.coreRadius).add(f.core);
        kit.link(b, v, 0.04, 0.3 * beam, 0, f.reduced ? 0.95 : (kit.time * 0.35 + g * 0.17) % 1);
      }
      kit.label(f.el.labels[g], a, 0, d.open === null ? arrive : 0);
      first += count[g];
    }

    // Projects: a small block on each name, lit when it lists the picked skill
    // On the flat page, so each block stays on its name
    kit.lean.identity();
    d.match.forEach((on, i) => {
      const el = f.el.labels[DOMAINS + n + i];
      if (!el) return;
      const r = el.getBoundingClientRect(), x = r.left - top.left + r.width / 2, y = r.top - top.top + r.height / 2;
      chips[i] = ease(chips[i], on ? 1 : 0, 7);
      kit.turn(0.4, -0.6 + (f.reduced ? 0 : Math.sin(kit.time * 0.8 + i) * 0.12) + chips[i] * 0.4, 0, undefined, q);
      const s = 15 + chips[i] * 4;
      kit.block(kit.at(x, y, 0, p), q, s, s, s, 0.6 + chips[i] * 0.4, 0.12 + chips[i] * 0.95);
      if (chips[i] > 0.02 && d.pick !== null) kit.link(at[d.pick], p, 0.06, chips[i] * 0.9, 0, f.reduced ? 0.95 : (kit.time * 0.55 + i * 0.21) % 1);
    });
    out.progress = ease(out.progress, d.pick !== null ? 1 : d.open !== null ? 0.7 : 0.45, 4);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
