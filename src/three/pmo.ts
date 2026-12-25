import * as THREE from "three";
import { columnX, DONE, doneCount, measure, places, TASKS } from "./board";
import { CAMERA, PMO } from "./config";
import { pieceFragment, pieceVertex } from "./shaders";
import { beamMesh, prism, rand, smooth } from "./stages";
import type { BoardScene } from "./store";

/**
 * PMO Tracker: eight glass task cards on a four-lane board, and the release signal, a
 * tower with one plate per task. Finished cards light their plate; when all eight are
 * done the plates close into a single green block. The page owns the cards (buttons);
 * the scene moves them, and carries their labels along.
 */
const N = TASKS.length, LANES = 4;
const LINKS = 3 + N; // board to signal, signal to core, light under the signal, one spark per card

/** Scattered: across, down (shares of the board), towards the viewer (px), turn (radians). */
const LOOSE = [[0.12, 0.27, 20, -0.34], [0.4, 0.15, 60, 0.2], [0.66, 0.32, 10, -0.12], [0.9, 0.2, 70, 0.42], [0.16, 0.62, 55, 0.24], [0.38, 0.46, 0, -0.5], [0.6, 0.72, 80, -0.22], [0.87, 0.58, 25, 0.3]];

type Card = { x: number; y: number; z: number; r: number; vx: number; vy: number; vz: number; vr: number; heat: number; green: number };

export type PmoFrame = {
  dt: number;
  reduced: boolean;
  el: BoardScene;
  /** Screen size in px and world units per px. */
  W: number;
  H: number;
  k: number;
  mobile: boolean;
  tiltX: number;
  tiltY: number;
  core: THREE.Vector3;
  coreRadius: number;
};

/** Where the core and the tower sit in the signal's area, in px from its top left corner. */
export function signalPlan(w: number, h: number) {
  const r = Math.min(w * 0.22, h * 0.165, 72);
  const top = r * 2 + h * 0.13, room = h - top - h * 0.06; // the tower's share
  return { x: w / 2, coreY: r + h * 0.03, r, towerY: top + room / 2, pitch: room / (N + 2.2), size: Math.min(w * 0.6, r * 2.5) };
}

export function createPmo(shared: Record<string, THREE.IUniform>) {
  const uniforms = {
    ...shared,
    uRect: { value: new THREE.Vector4(-1e6, -1e6, -1e6, -1e6) }, uFeather: { value: 1 }, uVis: { value: 1 },
    uGreen: { value: new THREE.Color() },
    uWarn: { value: new THREE.Color() },
    uCore: { value: new THREE.Vector3() },
    uUnit: { value: 1 },
    uMatte: { value: 1 },
  };
  const geo = prism(LANES + N * 2);
  const pieces = new THREE.Mesh(geo.geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: pieceVertex, fragmentShader: pieceFragment, transparent: true }));
  const beams = beamMesh(LINKS, uniforms);
  const root = new THREE.Group();
  [pieces, beams.mesh].forEach((o, i) => {
    o.frustumCulled = false;
    o.renderOrder = 20 + i;
    root.add(o);
  });

  const cards: Card[] = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, r: 0, vx: 0, vy: 0, vz: 0, vr: 0, heat: 0, green: 0 }));
  const lit = new Float32Array(N), lane = new Float32Array(LANES), spark = new Float32Array(N).fill(-1);
  const from = Array.from({ length: N }, () => new THREE.Vector3());
  let before: number[] | null = null, size = "", time = 0;
  const out = { ready: 0, progress: 0, root, uniforms, blended: [beams.mesh], update, dispose };

  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Euler();
  const lean = new THREE.Quaternion(), tower = new THREE.Quaternion(), q = new THREE.Quaternion(), own = new THREE.Quaternion();
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

  const block = (i: number, p: THREE.Vector3, rot: THREE.Quaternion, sx: number, sy: number, sz: number, alpha: number, heat: number, tone: number) => {
    p.toArray(geo.aP.array, i * 3);
    rot.toArray(geo.aQ.array, i * 4);
    geo.aS.setXYZ(i, sx, sy, sz);
    geo.aMix.setXYZW(i, 0, 0, alpha, heat);
    geo.aGreen.setX(i, tone);
  };
  const link = (i: number, p: THREE.Vector3, to: THREE.Vector3, width: number, strength: number, kind: number, phase: number) => {
    beams.aA.setXYZ(i, p.x, p.y, p.z);
    beams.aB.setXYZ(i, to.x, to.y, to.z);
    beams.aK.setXYZW(i, width, strength, kind, phase);
  };

  function update(f: PmoFrame) {
    const { el, W, H, k, reduced } = f, dt = Math.min(f.dt, 0.05);
    time += dt;
    const r = el.board.getBoundingClientRect(), s = el.signal.getBoundingClientRect();
    const m = measure(r.width, r.height), spots = places(el.state, m);
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    lean.setFromEuler(e.set(-(f.mobile ? PMO.lean.mobile : PMO.lean.desktop) + f.tiltX * 0.8, f.tiltY * 0.6, 0));

    const kb = k * PMO.scale;
    /** Board px to world. */
    const at = (x: number, y: number, z: number, to: THREE.Vector3) => {
      to.set(x - r.width / 2, r.height / 2 - y, z).multiplyScalar(kb).applyQuaternion(lean);
      to.x += (cx - W / 2) * k;
      to.y += (H / 2 - cy) * k;
      return to;
    };
    /** Puts an HTML label exactly over a world point. */
    const label = (node: HTMLElement, p: THREE.Vector3, turn: number) => {
      const near = CAMERA.z / (CAMERA.z - p.z);
      const x = W / 2 + (p.x * near) / k - r.left, y = H / 2 - (p.y * near) / k - r.top;
      node.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-50%) rotate(${(-turn).toFixed(4)}rad) scale(${near.toFixed(4)})`;
      node.style.visibility = "visible";
    };

    // ── Lanes: thin glass behind the cards, brighter under a dragged card ──
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 9);
    for (let i = 0; i < LANES; i++) {
      lane[i] += ((el.drag?.over === i ? 1 : 0) - lane[i]) * ease;
      block(i, at(columnX(m, i), m.h / 2, -16, v), lean, m.colW * kb, m.h * kb, 5 * kb, 0.34 + lane[i] * 0.3, 0.02 + lane[i] * 0.6, i === DONE ? out.ready * 0.8 : 0);
      label(el.heads[i], at(columnX(m, i), m.head / 2, -8, v), 0);
    }

    // ── Cards: a spring each, so any move can be interrupted at any time ──
    const fresh = !before || reduced || size !== `${r.width}x${r.height}`;
    size = `${r.width}x${r.height}`;
    let flying = 0;
    cards.forEach((c, i) => {
      const held = el.drag?.card === i, loose = el.loose[i];
      let { x, y } = spots[i], z = 0, turn = 0;
      if (held) ({ x, y } = el.drag!);
      else if (loose) {
        // Scattered: spread unevenly over the whole board, slowly drifting
        const [lx, ly, lz, lr] = LOOSE[i];
        x = m.w * lx;
        y = m.h * ly + Math.sin(time * 0.9 + i) * 5;
        z = lz * (f.mobile ? 0.4 : 1);
        turn = lr;
      }
      const far = Math.hypot(x - c.x, y - c.y);
      z += held ? 46 : Math.min(38, far * 0.3) + (el.hover === i && !el.drag ? 4 : 0);
      if (fresh) Object.assign(c, { x, y, z: held ? 46 : loose ? z : 0, r: turn, vx: 0, vy: 0, vz: 0, vr: 0 });
      else {
        const w = held ? 26 : 8.5 + rand(i, 25) * 2, damp = held ? 1 : 0.82;
        for (let n = 0; n < 2; n++) {
          const h = dt / 2;
          c.vx += ((x - c.x) * w * w - 2 * damp * w * c.vx) * h;
          c.vy += ((y - c.y) * w * w - 2 * damp * w * c.vy) * h;
          c.vz += ((z - c.z) * 90 - 19 * c.vz) * h;
          c.vr += ((turn - (held ? c.vx * 0.00025 : 0) - c.r) * w * w - 2 * damp * w * c.vr) * h;
          c.x += c.vx * h;
          c.y += c.vy * h;
          c.z += c.vz * h;
          c.r += c.vr * h;
        }
      }
      const done = !loose && el.state.cols[i] === DONE;
      c.green += ((done && !held ? 1 : 0) - c.green) * ease;
      c.heat += ((held ? 1 : el.hover === i ? 0.75 : loose ? 0.12 : 0.3) - c.heat) * ease;
      own.setFromAxisAngle(Z, c.r);
      q.copy(lean).multiply(own);
      at(c.x, c.y, c.z, v);
      block(LANES + i, v, q, m.cardW * kb, m.cardH * kb, 11 * kb, 1, c.heat, c.green);
      el.now[i] = { x: c.x, y: c.y };
      label(el.cards[i], at(c.x, c.y, c.z + 6, a), c.r);
      // Its name is hidden while another card passes in front
      const under = cards.some((o, j) => j !== i && o.z > c.z + 2 && Math.abs(o.x - c.x) < m.cardW * 0.62 && Math.abs(o.y - c.y) < m.cardH * 0.66);
      el.cards[i].style.color = under ? "transparent" : "";

      // A card that has just been finished sends its light to the signal
      if (before && !reduced && done && before[i] !== DONE) spark[i] = 0;
      if (!done) spark[i] = -1;
      if (spark[i] >= 0) {
        if (spark[i] === 0) from[i].copy(v);
        spark[i] += dt / PMO.sparkSeconds;
        if (spark[i] >= 1) spark[i] = -1;
        else flying++;
      }
    });
    before = el.state.cols.map((c, i) => (el.loose[i] ? -1 : c));

    // ── The signal ──
    const plan = signalPlan(s.width, s.height), settled = doneCount(el.state) - flying - el.loose.filter((l, i) => l && el.state.cols[i] === DONE).length;
    const ready = settled === N;
    out.ready += ((ready ? 1 : 0) - out.ready) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
    out.progress += (settled / N - out.progress) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
    const shut = smooth(0.05, 0.95, out.ready), thick = plan.pitch * 0.5, pitch = plan.pitch * (1 - shut) + thick * shut;
    const px = (s.left + plan.x - W / 2) * k, py = (H / 2 - s.top - plan.towerY) * k;
    tower.setFromEuler(e.set(0.42 + f.tiltX, -0.62 + f.tiltY * 1.5, 0));
    for (let i = 0; i < N; i++) {
      lit[i] += ((i < settled ? 1 : 0) - lit[i]) * (reduced ? 1 : 1 - Math.exp(-dt * 8));
      const off = 1 - lit[i];
      // Open plates sit slightly out of line; finished ones line up
      v.set((rand(i, 31) - 0.5) * 0.3 * off * plan.size, (i - (N - 1) / 2) * pitch, (rand(i, 32) - 0.5) * 0.3 * off * plan.size).multiplyScalar(k).applyQuaternion(tower);
      v.x += px;
      v.y += py;
      q.copy(tower).multiply(own.setFromAxisAngle(Y, (rand(i, 33) - 0.5) * 0.5 * off)).multiply(flat);
      const side = plan.size * k;
      block(LANES + N + i, v, q, side, side, thick * k, 0.22 + 0.78 * lit[i], lit[i] * (0.42 + shut * 0.35), shut * lit[i]);
    }

    // Light: from the Done lane to the signal, up to the core, and a pool under the tower
    if (f.mobile && s.top > r.bottom - 10) at(columnX(m, DONE) + m.colW * 0.3, m.h, -16, a);
    else at(m.w, m.h / 2, -16, a);
    b.set(px + (f.mobile ? 1 : -1) * plan.size * 0.66 * k, py, 0);
    link(0, a, b, 0.07, (0.15 + out.progress * 0.85) * (settled > 0 ? 1 : 0.4), 0, reduced ? 0.95 : (time * 0.45) % 1);
    a.set(px, py + (pitch * N * 0.5 + 4) * k, 0);
    b.set(f.core.x, f.core.y - f.coreRadius * 0.98, 0);
    link(1, a, b, 0.07, 0.25 + out.progress * 0.75, 0, reduced ? 0.95 : (time * 0.6 + 0.4) % 1);
    a.set(px, py, -0.3);
    link(2, a, a, plan.size * 1.5 * k, out.progress * 0.12 + out.ready * 0.12, 1, 0);
    for (let i = 0; i < N; i++) {
      const t = spark[i];
      if (t < 0) link(3 + i, a, a, 0.001, 0, 1, 0);
      else {
        const go = t * t * (3 - 2 * t);
        b.set(px, py + (Math.min(settled + 0.5, N) - N / 2) * pitch * k, 0.2);
        v.copy(from[i]).lerp(b, go);
        v.y += Math.sin(go * Math.PI) * 0.35;
        v.z += Math.sin(go * Math.PI) * 0.8;
        link(3 + i, v, v, 0.2, Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.95, 1, 0);
      }
    }
    uniforms.uCore.value.copy(f.core);
    uniforms.uUnit.value = f.coreRadius * 1.1;
    for (const x of [...geo.dynamic, beams.aA, beams.aB, beams.aK]) x.needsUpdate = true;
  }

  function dispose() {
    for (const o of [pieces, beams.mesh]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  }
  return out;
}
