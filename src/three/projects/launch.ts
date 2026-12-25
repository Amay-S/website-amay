import * as THREE from "three";
import { smooth } from "../stages";
import { createKit, type DemoFrame, type DemoScene } from "./kit";

/** Contact: a launch pad under the core. The page moves the core itself (its dock), on the same clock. */
export type LaunchData = { start: number | null; shipped: boolean };
/** Seconds: charge until, top reached, hold until, landed. */
export const FLIGHT = { charge: 0.7, top: 1.55, hold: 2.05, land: 3 };
/** Where the core rests and turns around, as shares of the stage height. */
export const REST = 0.52, TOP = 0.2;

const SEGMENTS = 20, SPARKS = 34, WAVE = 40;

export function createLaunch(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: SEGMENTS * 2 + 8, links: 16, dots: SPARKS + WAVE * 2 });
  const p = new THREE.Vector3(), a = new THREE.Vector3(), o = new THREE.Vector3(), v = new THREE.Vector3();
  const q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), e = new THREE.Euler();
  let heat = 0, green = 0;

  function update(f: DemoFrame) {
    const d = f.el.data as LaunchData, { ease } = kit;
    kit.begin(f, { lean: 0, scale: 1 });
    kit.lean.identity();
    const h = kit.h, x = kit.w / 2, r = kit.sh / 2, rest = h * REST, floor = rest + r + Math.max(24, r * 0.5), R = Math.min(r * 2.1, kit.w * 0.4);
    const t = d.start === null || f.reduced ? -1 : (performance.now() - d.start) / 1000, flying = t >= 0 && t < FLIGHT.land + 0.9;
    const charge = flying ? smooth(0, FLIGHT.charge, t) * (1 - smooth(FLIGHT.top, FLIGHT.hold, t)) : 0;
    const landed = flying ? smooth(FLIGHT.land - 0.12, FLIGHT.land, t) * (1 - smooth(FLIGHT.land, FLIGHT.land + 0.9, t)) : 0;
    const come = smooth(0.25, 0.8, f.docked);
    heat = ease(heat, Math.max(charge, landed * 0.8), 14);
    green = ease(green, d.shipped ? 1 : 0, 6);

    // The pad: two rings of glass blocks lying almost flat, lit one after the other while charging
    tilt.setFromEuler(e.set(-1.2 + f.tiltX * 0.8, f.tiltY * 0.6, 0));
    kit.at(x, floor, 0, o);
    for (const [ring, n, rad, deep] of [[0, SEGMENTS, R, 0.2], [1, SEGMENTS, R * 0.66, 0.13]] as const) {
      const spin = f.reduced ? 0 : kit.time * (ring ? -0.09 : 0.06) + (ring ? 0.15 : 0);
      for (let i = 0; i < n; i++) {
        const g = (i / n) * Math.PI * 2 + spin, on = charge ? smooth(i / n, i / n + 0.15, smooth(0, FLIGHT.charge, t) * 1.15) * charge : 0;
        v.set(Math.cos(g) * rad, Math.sin(g) * rad, ring ? 5 : 0).multiplyScalar(kit.px).applyQuaternion(tilt);
        kit.turn(0, 0, g + Math.PI / 2, tilt, q);
        kit.block(p.copy(o).add(v), q, ((rad * 2 * Math.PI) / n) * 0.84, R * deep, ring ? 9 : 6, (0.78 - ring * 0.1) * come, 0.12 + ring * 0.12 + on * 0.75 + landed * 0.6 + green * 0.15, green);
      }
    }
    // The light that carries the core
    const gap = f.core.y - f.coreRadius - o.y, dock = smooth(0.7, 1, f.docked);
    a.copy(f.core).setY(f.core.y - f.coreRadius * 0.9);
    kit.link(o, a, 0.1 + heat * 0.16, (0.3 + heat * 0.7) * dock, 0, f.reduced ? 0.95 : (kit.time * (0.5 + heat)) % 1);
    if (heat > 0.03) kit.glow(p.copy(a), r * (0.9 + heat * 0.6), heat * 0.45 * dock);

    if (flying) {
      // Sparks fall from the core back to the pad
      const push = smooth(FLIGHT.charge * 0.7, FLIGHT.charge + 0.1, t) * (1 - smooth(FLIGHT.top - 0.1, FLIGHT.hold, t));
      for (let i = 0; push > 0.01 && i < SPARKS; i++) {
        const s = (i * 0.61803 + kit.time * (1 + (i % 5) * 0.13)) % 1, w = Math.sin(i * 12.9) * (0.25 + s) * f.coreRadius * 0.75;
        kit.dot(p.set(a.x + w, a.y - s * gap, Math.cos(i * 7.3) * 0.1), 3.4 * (1 - s * 0.6), 1.5, push * (1 - s) * 0.95, i % 2);
      }
      // One ring of light from the core at the top, one from the pad on landing
      for (const [from, last, size, c] of [[FLIGHT.top - 0.12, 1, r * 3.1, f.core], [FLIGHT.land - 0.05, 0.85, R * 1.7, o]] as const) {
        const s = (t - from) / last;
        if (s <= 0 || s >= 1) continue;
        const far = (1 - (1 - s) ** 3) * size + r * 0.6 * (1 - s), show = (1 - s) ** 1.4;
        for (let i = 0; i < WAVE; i++) {
          const g = (i / WAVE) * Math.PI * 2;
          v.set(Math.cos(g) * far, Math.sin(g) * far, 0).multiplyScalar(kit.px).applyQuaternion(tilt);
          kit.dot(p.copy(c).add(v), 3.6, 1.4, show, i % 2);
        }
      }
    }
    out.ready = ease(out.ready, d.shipped ? 1 : 0, 6);
    out.progress = ease(out.progress, d.shipped || flying ? 1 : 0.7, 5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
