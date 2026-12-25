import * as THREE from "three";
import { IMPACT } from "./config";
import { capsuleFragment, capsuleVertex, dotsVertex, nodesFragment, pieceFragment, pieceVertex, signalFragment, signalVertex } from "./shaders";
import { rand } from "./rand";
import { beamMesh, bump, prism, smooth } from "./stages";

/**
 * "Impact in numbers": four objects that each count out their own figure.
 *   0  40 people in four teams of ten
 *   1  a 28-day track that launches one capsule a week
 *   2  20 servers, of which 3 (15%) to 4 (20%) are idle and power down
 *   3  a signal with four outages, one of which (25%) is repaired for good
 * Each object lives in its own space of about 3 x 3 units, placed on its HTML cell.
 */
const SERVERS = 20, DAYS = 28;
const PIECES = DAYS + 2 + 4 + SERVERS * 3 + 4; // days, rails, pads, servers with lights, time windows
const LINKS = 4 + 1 + 4 + 4 + 36 + 4; // from the core, the teams' hub, a pool of light and a line per team, inside the teams, capsule trails
const IDLE = [6, 13, 16], BORDERLINE = 3;
const HEALED = 2;
const WINDOWS = [-1.11, -0.37, 0.37, 1.11];

/**
 * Four teams of ten, each an irregular cluster: people settle at a comfortable distance
 * from one another, and each is linked to the nearest colleague closer to the team's lead.
 */
const TEAMS = [[-0.78, 0.7, 0.1], [0.8, 0.62, -0.12], [-0.72, -0.72, -0.1], [0.76, -0.74, 0.12]].map((centre, g) => {
  const people = Array.from({ length: 10 }, (_, k) => {
    const a = k * 2.4 + g * 1.3 + rand(k + g * 10, 6) * 0.9, r = k ? 0.2 + 0.36 * Math.sqrt(k / 9) : 0;
    return new THREE.Vector3(Math.cos(a) * r * (g % 2 ? 1.12 : 0.95), Math.sin(a) * r * (g % 2 ? 0.92 : 1.08), (rand(k + g * 10, 7) - 0.5) * 0.7);
  });
  for (let n = 0; n < 60; n++)
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < i; j++) {
        const dx = people[i].x - people[j].x, dy = people[i].y - people[j].y, d = Math.hypot(dx, dy) || 1e-3;
        const gap = 0.235 + rand(i * 10 + j, 8 + g) * 0.07, push = Math.max(0, gap - d) * 0.5;
        people[i].x += (dx / d) * push;
        people[i].y += (dy / d) * push;
        if (j) {
          people[j].x -= (dx / d) * push;
          people[j].y -= (dy / d) * push;
        }
      }
  people.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const parent = people.map((p, i) => {
    let best = 0;
    for (let j = 1; j < i; j++) if (p.distanceTo(people[j]) < p.distanceTo(people[best])) best = j;
    return best;
  });
  return { centre, people, parent };
});

export type Cell = { x: number; y: number; unit: number; alpha: number; seen: boolean };
export type ImpactFrame = {
  dt: number;
  reduced: boolean;
  cells: Cell[];
  tiltX: number;
  tiltY: number;
  /** Core in world space, its radius, and how firmly it is connected to each object. */
  core: THREE.Vector3;
  coreRadius: number;
  connect: number[];
};

export function createImpact(shared: Record<string, THREE.IUniform>, shadowMap: THREE.Texture) {
  const far = { uRect: { value: new THREE.Vector4(-1e6, -1e6, -1e6, -1e6) }, uFeather: { value: 1 }, uVis: { value: 1 } };
  const uniforms = {
    ...shared,
    ...far,
    uGreen: { value: new THREE.Color() },
    uWarn: { value: new THREE.Color() },
    uCore: { value: new THREE.Vector3() },
    uUnit: { value: 1 },
    uFocus: { value: 0 }, // 1 = everything but the repaired part is dimmed
    uSignal: { value: new THREE.Vector4() }, // repaired up to x, repair strength, time, opacity
  };
  const inst = (count: number, size: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);

  // Glass and metal blocks: the same material as the "How I ship" pieces
  const geo = prism(PIECES);
  const pieces = new THREE.Mesh(geo.geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: pieceVertex, fragmentShader: pieceFragment, transparent: true }));
  const beams = beamMesh(LINKS, uniforms);

  // The 40 people
  const dotGeo = new THREE.BufferGeometry();
  const dotP = new THREE.BufferAttribute(new Float32Array(40 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const dotK = new THREE.BufferAttribute(new Float32Array(40 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  dotGeo.setAttribute("position", dotP);
  dotGeo.setAttribute("aK", dotK); // radius, brightness, opacity, colour
  const dots = new THREE.Points(dotGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: dotsVertex, fragmentShader: nodesFragment, transparent: true, depthWrite: false }));

  // Release capsules
  const body = new THREE.CapsuleGeometry(0.155, 0.27, 10, 28);
  const capGeo = new THREE.InstancedBufferGeometry();
  capGeo.setIndex(body.index);
  capGeo.setAttribute("position", body.attributes.position);
  capGeo.setAttribute("normal", body.attributes.normal);
  capGeo.instanceCount = 4;
  const capP = inst(4, 4), capQ = inst(4, 4), capK = inst(4, 2);
  capGeo.setAttribute("aP", capP); // position, scale
  capGeo.setAttribute("aQ", capQ);
  capGeo.setAttribute("aK", capK); // opacity, thrust
  const capsules = new THREE.Mesh(capGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: capsuleVertex, fragmentShader: capsuleFragment, transparent: true }));

  // The signal: one card, drawn as a line in its shader
  const sigGeo = new THREE.BufferGeometry();
  const sigP = new THREE.BufferAttribute(new Float32Array(12), 3).setUsage(THREE.DynamicDrawUsage);
  sigGeo.setAttribute("position", sigP);
  sigGeo.setAttribute("aAt", new THREE.Float32BufferAttribute([-1.6, -0.8, 1.6, -0.8, 1.6, 0.8, -1.6, 0.8], 2));
  sigGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const signal = new THREE.Mesh(sigGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: signalVertex, fragmentShader: signalFragment, transparent: true, depthWrite: false }));

  // Contact shadows
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }), 4);

  const root = new THREE.Group();
  const order = [shadows, pieces, capsules, beams.mesh, signal, dots];
  order.forEach((o, i) => {
    o.frustumCulled = false;
    o.renderOrder = 10 + i;
    root.add(o);
  });

  const v = new THREE.Vector3(), w = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), id = new THREE.Quaternion(), e = new THREE.Euler();
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), m = new THREE.Matrix4();
  const R = Array.from({ length: 4 }, () => new THREE.Quaternion());
  const time = [0, 0, 0, 0];
  let cells: Cell[] = [], n = 0;

  /** Local point of object k to world. */
  const at = (k: number, x: number, y: number, z: number, out: THREE.Vector3) => {
    const c = cells[k];
    out.set(x, y, z).applyQuaternion(R[k]).multiplyScalar(c.unit);
    out.x += c.x;
    out.y += c.y;
    return out;
  };
  const block = (k: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, alpha: number, heat: number, tone = 0, rot = id, tri = 0) => {
    const i = n++, u = cells[k].unit;
    at(k, x, y, z, v).toArray(geo.aP.array, i * 3);
    q.copy(R[k]).multiply(rot).toArray(geo.aQ.array, i * 4);
    s.set(sx, sy, sz).multiplyScalar(u).toArray(geo.aS.array, i * 3);
    geo.aMix.setXYZW(i, tri, tri, alpha * cells[k].alpha, heat);
    geo.aGreen.setX(i, tone);
  };
  let l = 0;
  const link = (a: THREE.Vector3, b: THREE.Vector3, width: number, strength: number, kind: number, phase: number) => {
    beams.aA.setXYZ(l, a.x, a.y, a.z);
    beams.aB.setXYZ(l, b.x, b.y, b.z);
    beams.aK.setXYZW(l++, width, strength, kind, phase);
  };

  function people(t: number) {
    const c = cells[0], joined = t * 26; // people light up one after another until all 40 are in
    const hub = at(0, 0, 0, 0, new THREE.Vector3());
    link(hub, hub, 0.34 * c.unit, c.alpha * 0.9, 1, 0);
    TEAMS.forEach((team, g) => {
      const [cx, cy, cz] = team.centre, live = 0.5 + 0.5 * Math.sin(t * 0.9 - g * 1.57), on = smooth(g * 10, g * 10 + 8, joined);
      const lead = at(0, cx, cy, cz, new THREE.Vector3());
      // A soft pool of light holds each team together
      link(lead, lead, 0.95 * c.unit, c.alpha * on * (0.16 + live * 0.08), 1, 0);
      const spots = team.people.map((p, k) => {
        const i = g * 10 + k, r = rand(i, 5) * 6.3;
        const drift = 0.018;
        at(0, cx + p.x + Math.sin(t * 0.8 + r) * drift, cy + p.y + Math.cos(t * 0.7 + r * 2) * drift, cz + p.z, v);
        const lit = smooth(i, i + 1.6, joined), pop = bump(joined - i - 1.6, 1.6) * 0.5, near = 0.5 + p.z;
        v.toArray(dotP.array, i * 3);
        dotK.setXYZW(i, (0.07 + near * 0.026) * c.unit * (0.55 + 0.45 * lit + pop * 0.3), 0.25 + lit * (0.5 + near * 0.4 + live * 0.3) + pop, c.alpha * (0.35 + 0.65 * lit), g % 3 ? 1 : 0);
        return v.clone();
      });
      link(hub, spots[0], 0.05 * c.unit, c.alpha * on * 0.9, 0, (t * 0.35 + g * 0.25) % 1);
      for (let k = 1; k < 10; k++) link(spots[team.parent[k]], spots[k], 0.03 * c.unit, c.alpha * on * 0.55, 0, 0.95);
    });
  }

  function releases(t: number) {
    const c = cells[1], cycle = 6.4, now = t % cycle, day = (now / 4.4) * DAYS, floor = -1.02;
    for (let d = 0; d < DAYS; d++) {
      const x = (d - (DAYS - 1) / 2) * 0.106;
      const passed = smooth(d - 0.5, d + 0.8, day) * (1 - smooth(5.5, 6.3, now));
      block(1, x, floor + 0.05, 0, 0.05, 0.035, 0.4, 1, 0.1 + passed * 0.5 + bump(d - day, 1.1) * 1.3);
    }
    block(1, 0, floor, 0.27, 3.06, 0.07, 0.07, 1, 0.25);
    block(1, 0, floor, -0.27, 3.06, 0.07, 0.07, 1, 0.25);
    for (let k = 0; k < 4; k++) {
      const x = (k * 7 + 3 - (DAYS - 1) / 2) * 0.106, start = ((k * 7 + 3) / DAYS) * 4.4;
      const f = (now - start) / 3.3, fly = Math.min(1, Math.max(0, f));
      const waiting = f < 0 ? smooth(0, 0.35, now + (t < cycle ? 9 : 0)) : 0;
      const y = floor + 0.44 + Math.pow(fly, 1.7) * 2.35 + (f < 0 ? 0 : 0.02);
      const alpha = f < 0 ? waiting : 1 - smooth(0.8, 1, fly);
      const thrust = f < 0 ? 0 : smooth(0, 0.08, fly);
      block(1, x, floor + 0.1, 0, 0.42, 0.05, 0.5, 1, 0.25 + bump(f, 0.12) * 1.8);
      at(1, x, y, 0, v);
      capP.setXYZW(k, v.x, v.y, v.z, c.unit);
      R[1].toArray(capQ.array, k * 4);
      capK.setXY(k, alpha * c.alpha, 0.25 + thrust);
      at(1, x, y - 0.24, 0, v);
      at(1, x, Math.max(floor + 0.14, y - 0.3 - fly * 1.5), 0, w);
      link(v, w, 0.15 * c.unit, c.alpha * alpha * thrust, 3, 0);
    }
  }

  function servers(t: number) {
    const now = t % 8;
    for (let i = 0; i < SERVERS; i++) {
      const col = i % 4, row = Math.floor(i / 4), k = IDLE.indexOf(i);
      let on = 1, warn = 0;
      if (k >= 0) {
        const off = 1.5 + k * 0.55;
        warn = smooth(off - 0.7, off - 0.45, now) * (1 - smooth(off, off + 0.3, now));
        on = 1 - smooth(off, off + 0.5, now) * (1 - smooth(7.2, 7.9, now));
      } else if (i === BORDERLINE) {
        // Sometimes a fourth: the difference between 15 and 20 percent
        warn = smooth(3.2, 3.5, now) * (1 - smooth(4, 4.2, now));
        on = 1 - smooth(4, 4.4, now) * (1 - smooth(7.2, 7.9, now)) * 0.8;
      }
      const x = (col - 1.5) * 0.64, y = (2 - row) * 0.42 - 0.02, z = (on - 1) * 0.42;
      const work = 0.5 + 0.5 * Math.sin(t * (1.6 + rand(i, 1) * 2) + rand(i, 2) * 6);
      block(2, x, y, z, 0.6, 0.35, 0.78, 0.4 + 0.6 * on, on * (0.34 + work * 0.2) + warn * 0.7, -warn);
      // Front panel: a long vent light that follows the load, and a small status light
      block(2, x, y - 0.1, z + 0.4, 0.46, 0.022, 0.02, 0.08 + on * 0.92, on * (0.5 + work * 0.9) + warn, -warn);
      block(2, x + 0.2, y + 0.07, z + 0.4, 0.05, 0.05, 0.02, 0.08 + on * 0.92, 1.4 * on + warn, -warn);
    }
  }

  function outages(t: number) {
    // Plays once and stays on the result: the repair passes, then attention settles on the repaired part
    const c = cells[3], front = -1.9 + 3.8 * smooth(1.3, 3.5, t), focus = smooth(3.7, 4.9, t);
    WINDOWS.forEach((x, k) => {
      const done = smooth(x - 0.1, x + 0.25, front), healed = k === HEALED;
      const flick = 0.5 + 0.5 * Math.sin(t * 9 + k * 2.1);
      const alpha = healed ? 0.5 + done * 0.5 : 0.5 + done * 0.5 - focus * 0.66;
      const heat = (1 - done) * (0.1 + flick * 0.2) + done * (healed ? 0.62 + focus * 0.3 : 0.14 * (1 - focus));
      block(3, x, 0, -0.16 + (healed ? focus * 0.14 : 0), 0.66, 1.5, 0.07, alpha, heat, healed ? -1 + 2 * done : -1 + done);
    });
    uniforms.uSignal.value.set(front, 1, t, c.alpha);
    uniforms.uFocus.value = focus;
    [[-1.6, -0.8], [1.6, -0.8], [1.6, 0.8], [-1.6, 0.8]].forEach(([x, y], i) => at(3, x, y, 0.1, v).toArray(sigP.array, i * 3));
  }

  function update(f: ImpactFrame) {
    cells = f.cells;
    n = l = 0;
    uniforms.uCore.value.copy(f.core);
    uniforms.uUnit.value = cells[0].unit;
    for (let k = 0; k < 4; k++) {
      // Each object plays from its beginning whenever it comes into view
      time[k] = f.reduced ? IMPACT.rest[k] : cells[k].seen ? time[k] + f.dt : 0;
      const [rx, ry] = IMPACT.turn[k];
      R[k].setFromEuler(e.set(rx + f.tiltX * 1.6, ry + f.tiltY * 1.8 + (f.reduced ? 0 : Math.sin(time[k] * 0.35) * 0.05), 0));
    }
    // From the core to each object: to the teams' hub, the track, the rack and the start of the signal
    for (let k = 0; k < 4; k++) {
      const [x, y, z] = f.connect.length && cells[k].y < f.core.y - cells[k].unit * 0.9 && Math.abs(cells[k].x - f.core.x) < cells[k].unit ? IMPACT.portTop[k] : IMPACT.port[k];
      at(k, x, y, z, w);
      v.copy(w).sub(f.core);
      const d = v.length();
      v.multiplyScalar(Math.min(1, f.coreRadius / d)).add(f.core);
      link(v, w, 0.075 * cells[k].unit, f.connect[k] * cells[k].alpha, 0, f.reduced ? 0.95 : (time[k] * 0.4 + k * 0.23) % 1);
    }
    people(time[0]);
    releases(time[1]);
    servers(time[2]);
    outages(time[3]);
    for (let k = 0; k < 4; k++) {
      const c = cells[k], u = c.unit;
      m.compose(v.set(c.x, c.y - 1.42 * u, 0), flat, s.set(3.1 * u * c.alpha, 2.4 * u * c.alpha, 1));
      shadows.setMatrixAt(k, m);
    }
    shadows.instanceMatrix.needsUpdate = true;
    for (const a of [...geo.dynamic, beams.aA, beams.aB, beams.aK, dotP, dotK, capP, capQ, capK, sigP]) a.needsUpdate = true;
  }

  return {
    root,
    uniforms,
    update,
    shadow: shadows.material as THREE.MeshBasicMaterial,
    blended: [beams.mesh, signal, dots],
    dispose() {
      shadows.dispose();
      for (const o of order) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
      body.dispose();
    },
  };
}
