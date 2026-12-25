import * as THREE from "three";
import { type AnswerData, answerLayout, DOCS, locked, PER_DOC, PIECES, used } from "./answer";
import { createKit, type DemoFrame, type DemoScene, signalPlan } from "./kit";
import { bump } from "../stages";

/**
 * Compliance Chatbot: four glass documents made of pieces. A question sends a sheet of light
 * across them; matching pieces lift out and fly together into one answer under the core.
 * Pieces above the visitor's access level light up amber and stay where they are.
 */
export function createChatbot(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: DOCS.length + PIECES * 2 + 1, links: 12 });
  const parts = Array.from({ length: PIECES }, () => ({ go: 0, hit: 0, amber: 0, dim: 0, heat: 0, lift: 0, cx: 0, cy: 0, w: 1, h: 1 }));
  const doc = DOCS.map(() => 0);
  let question: number | null = null, sweep = 2, closed = 0;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), e = new THREE.Euler();

  function update(f: DemoFrame) {
    const d = f.el.data as AnswerData, { ease } = kit;
    kit.begin(f, { lean: f.mobile ? 0.14 : 0.26, scale: 0.95 });
    const m = answerLayout(kit.w, kit.h), plan = signalPlan(kit.sw, kit.sh);
    if (d.q !== question) {
      question = d.q;
      sweep = d.q === null || f.reduced ? 2 : -0.15;
    }
    if (sweep < 2) sweep = Math.min(2, sweep + kit.dt * 1.7);
    const front = f.reduced ? 1e6 : sweep * kit.w, searching = sweep < 1.2;

    // Documents, and the light that searches them
    DOCS.forEach((_, i) => {
      doc[i] = ease(doc[i], d.doc === i ? 1 : 0, 8);
      const o = m.doc(i);
      kit.block(kit.at(o.x, o.y, -16, p), kit.lean, m.docW, m.docH, 6, 0.4 + doc[i] * 0.25, 0.03 + doc[i] * 0.5);
      kit.label(f.el.labels[i], kit.at(o.x, o.y, -10, p));
    });
    if (searching && !f.reduced) {
      const show = Math.min(1, (sweep + 0.15) * 6) * Math.min(1, (1.2 - sweep) * 6);
      kit.block(kit.at(Math.max(0, Math.min(kit.w, front)), kit.h / 2, 34, p), kit.lean, 5, kit.h + 12, 26, show * 0.9, 1.5);
      kit.link(f.core, p, 0.1, show * 0.7, 0, 0.6);
    }

    // Pieces: in their document, or together in the answer
    const mine = used(d.q, d.level), barred = locked(d.q, d.level), n = mine.length, rows = Math.ceil(n / 2);
    const size = plan.size * 1.12, cell = Math.min(plan.room / 3.6, size * 0.32), gap = 7 * (1 - closed) + 1.5;
    t.setFromEuler(e.set(-0.12 + f.tiltX, -0.3 + f.tiltY * 1.5, 0));
    let landed = 0, flying = 0;
    kit.sig(plan.x, plan.y, 0, c);
    parts.forEach((k, i) => {
      const o = m.piece(i), here = front > o.x, rank = mine.indexOf(i), wanted = rank >= 0 && here, bar = barred.includes(i) && here;
      const goal = wanted ? 1 : 0;
      k.go = f.reduced ? goal : Math.min(1, Math.max(0, k.go + (goal ? 1 : -1.5) * (kit.dt / 0.85)));
      if (rank >= 0) {
        if (k.go >= 1) landed++;
        else flying++;
        // Its place in the answer: two to a row, uneven widths, a last one alone fills the row
        const row = Math.floor(rank / 2), alone = rank === n - 1 && n % 2 === 1, wide = (row % 2 === 0) === (rank % 2 === 0);
        const w = alone ? size : (size - gap) * (wide ? 0.58 : 0.42), x = alone ? 0 : (rank % 2 ? 1 : -1) * (size / 2 - w / 2);
        const y = ((rows - 1) / 2 - row) * (cell + gap), set = k.go < 0.05 ? 1 : f.reduced ? 1 : 1 - Math.exp(-kit.dt * 9);
        k.cx += (x - k.cx) * set;
        k.cy += (y - k.cy) * set;
        k.w += (w - k.w) * set;
        k.h += (cell - k.h) * set;
      }
      k.hit = ease(k.hit, wanted || bar ? 1 : 0, 9);
      k.amber = ease(k.amber, bar ? 1 : 0, 9);
      k.dim = ease(k.dim, d.q !== null && here && !wanted && !bar ? 1 : 0, 6);
      const own = Math.floor(i / PER_DOC), pointed = doc[own] * k.hit;
      k.heat = ease(k.heat, bar ? 0.7 : wanted ? 0.5 : 0.24, 8);
      k.lift = ease(k.lift, bar ? 20 : 0, 8);
      const glint = searching ? bump(o.x - front, 40) : 0, go = k.go * k.go * (3 - 2 * k.go);

      // The place it leaves behind
      kit.block(kit.at(o.x, o.y, -9, p), kit.lean, m.pieceW, m.pieceH, 3, 0.3 * k.go + pointed * k.go * 0.6, 0.05 + pointed * 1.1);
      kit.at(o.x, o.y, k.lift, p);
      q.copy(kit.lean);
      let w = m.pieceW, h = m.pieceH;
      if (go > 0) {
        a.set(k.cx, k.cy, pointed * 12).multiplyScalar(kit.flat).applyQuaternion(t).add(c);
        if (pointed > 0.02) kit.link(kit.at(o.x, o.y, 0, b), a, 0.06, pointed * k.go * 0.8, 0, f.reduced ? 0.95 : (kit.time * 0.5 + i * 0.17) % 1);
        p.lerp(a, go);
        p.y += Math.sin(go * Math.PI) * 0.35;
        p.z += Math.sin(go * Math.PI) * 0.9;
        q.slerp(t, go).multiply(b2.setFromEuler(e.set(Math.sin(go * Math.PI) * 0.5, Math.sin(go * Math.PI) * 0.7, 0)));
        const s = kit.flat / kit.px;
        w += (k.w * s - w) * go;
        h += (k.h * s - h) * go;
      }
      kit.block(p, q, w, h, 11 + go * 5, 1 - k.dim * 0.62, k.heat + glint * 0.9 + pointed * 0.5, closed * go * (rank >= 0 ? 1 : 0) - k.amber);
      kit.label(f.el.labels[DOCS.length + i], kit.at(o.x, o.y, k.lift + 8, a), 0, k.amber);
    });

    const done = n > 0 && landed === n;
    closed = ease(closed, done ? 1 : 0, 5);
    out.ready = closed;
    out.progress = ease(out.progress, n ? landed / n : 0, 5);
    if (kit.below) kit.at(kit.w * 0.93, kit.h, -16, a);
    else kit.at(kit.w, kit.h / 2, -16, a);
    b.copy(c);
    b.x += (kit.below ? 1 : -1) * size * 0.62 * kit.flat;
    c.y += (rows * (cell + gap)) * 0.5 * kit.flat;
    kit.join(a, b, c, Math.max(out.progress, flying ? 0.4 : 0), out.ready, plan.size * 1.5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
const b2 = new THREE.Quaternion();
