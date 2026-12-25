import * as THREE from "three";
import { GROUPS, type MailData, mailLayout, MAILS, RISKY, SEND, TO } from "./mail";
import { Body, createKit, type DemoFrame, type DemoScene, signalPlan } from "./kit";

/**
 * Campaign Studio: six glass envelopes, three audience trays and a safety check, a gate they
 * pass one at a time. The risky one is stopped there and glows amber. Delivered envelopes
 * open like a fan under the core.
 */
const LOOSE = [[0.1, 0.16, 50, -0.3], [0.42, 0.12, 20, 0.24], [0.68, 0.3, 70, -0.18], [0.24, 0.52, 40, 0.4], [0.5, 0.6, 80, -0.32], [0.74, 0.78, 10, 0.22]];

export function createCampaign(shared: Record<string, THREE.IUniform>): DemoScene {
  const kit = createKit(shared, { pieces: GROUPS.length + 1 + MAILS * 3 + 6, links: 14 });
  const mails = Array.from({ length: MAILS }, () => ({ body: new Body(), go: 0, gone: 0, amber: 0, green: 0, heat: 0, seal: 0 }));
  const lane = [0, 0, 0], wrong = [0, 0, 0];
  let alarm = 0, passed = 0, busy = 0;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const q = new THREE.Quaternion(), up = new THREE.Quaternion(), fan = new THREE.Quaternion(), flap = new THREE.Quaternion(), e = new THREE.Euler();
  const FLAP = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2));

  function update(f: DemoFrame) {
    const d = f.el.data as MailData;
    kit.begin(f, { lean: f.mobile ? 0.16 : 0.3, scale: 0.94 });
    const m = mailLayout(kit.w, kit.h, kit.below), plan = signalPlan(kit.sw, kit.sh), { ease } = kit;

    // Audience trays, and the one the envelopes start in
    kit.block(kit.at(m.trayW / 2, m.room / 2, -18, p), kit.lean, m.trayW, m.room, 4, 0.2, 0.02);
    GROUPS.forEach((_, g) => {
      const over = d.drag?.over === g, right = over && TO[d.drag!.card] === g, home = m.well(g);
      lane[g] = ease(lane[g], over ? 1 : 0, 9);
      wrong[g] = ease(wrong[g], over && !right ? 1 : 0, 9);
      const full = d.at.filter((x, i) => TO[i] === g && x !== "tray" && !d.loose[i]).length / 2;
      kit.block(kit.at(home.x, home.y, -16, p), kit.lean, m.wellW, m.wellH, 5, 0.34 + lane[g] * 0.3, 0.02 + lane[g] * 0.55 + full * 0.1, -wrong[g] * 0.8);
      kit.label(f.el.labels[MAILS + g], kit.at(m.left + (m.small ? 34 : 44), home.y - m.wellH / 2 + m.head * 0.58, -10, p));
    });

    // The safety check: a glass gate seen at an angle, with a sheet of light across it
    const held = d.at.includes("held"), sent = d.at.filter((x) => x === "sent").length, gone = d.at.filter((x) => x === "gone").length;
    alarm = ease(alarm, held ? 1 : 0, 8);
    busy = ease(busy, d.at.includes("check") || held ? 1 : 0, 8);
    passed = ease(passed, sent + gone === MAILS ? 1 : 0, 5);
    if (kit.below) kit.turn(1.05, 0, 0, undefined, up);
    else kit.turn(0, 0.95, 0, undefined, up);
    const long = kit.below ? Math.min(kit.w * 0.46, 210) : m.low ? 90 : 130, tall = kit.below ? 78 : m.low ? 120 : 210, bar = m.small ? 7 : 10;
    kit.at(m.gate.x, m.gate.y, 0, c);
    const tone = passed - alarm;
    const post = (x: number, y: number, sx: number, sy: number, sz: number, alpha: number, heat: number) => {
      a.set(x, y, 0).multiplyScalar(kit.px).applyQuaternion(up).add(c);
      kit.block(a, up, sx, sy, sz, alpha, heat, tone);
    };
    post(-long / 2, 0, bar, tall, bar * 2, 1, 0.35 + busy * 0.6);
    post(long / 2, 0, bar, tall, bar * 2, 1, 0.35 + busy * 0.6);
    post(0, tall / 2, long + bar, bar, bar * 2, 1, 0.35 + busy * 0.6);
    post(0, -tall / 2, long + bar, bar, bar * 2, 1, 0.35 + busy * 0.6);
    post(0, 0, long - bar, tall - bar, 2, 0.12 + busy * 0.2 + (f.reduced ? 0 : Math.sin(kit.time * 3) * 0.03), 0.5 + busy * 0.6);
    kit.label(f.el.labels[MAILS + 3], kit.below ? kit.at(m.gate.x - long / 2 - (m.small ? 56 : 74), m.gate.y, 0, p) : kit.at(m.gate.x, m.gate.y + tall / 2 + (m.low ? 20 : 36), 0, p));

    // Envelopes
    const landed = SEND.filter((i) => d.at[i] === "sent"), s = plan.size / m.cardW;
    let light = 0;
    mails.forEach((mail, i) => {
      const o = mail.body, at = d.at[i], drag = d.drag?.card === i, loose = d.loose[i];
      const seat = at === "tray" ? m.tray(i) : m.seat(i);
      let { x, y } = seat, z = 0, r = 0;
      if (drag) ({ x, y } = d.drag!);
      else if (loose) {
        const [lx, ly, lz, lr] = LOOSE[i];
        x = kit.w * lx;
        y = m.room * ly + Math.sin(kit.time * 0.9 + i) * 5;
        z = lz * (f.mobile ? 0.4 : 1);
        r = lr;
      } else if (at === "check" || at === "sent") {
        ({ x, y } = m.gate);
        z = 6;
      } else if (at === "held") {
        // Stopped just in front of the gate, a little shaken
        x = m.gate.x - (kit.below ? 0 : m.cardW * 0.62);
        y = m.gate.y - (kit.below ? 30 : 0);
        z = 60;
        r = f.reduced ? 0 : Math.sin(kit.time * 5) * 0.03;
      } else if (at === "gone") {
        x = m.gate.x - (kit.below ? 60 : m.cardW);
        y = kit.h + 90;
        r = -0.7;
      }
      z += drag ? 46 : Math.min(38, o.far(x, y) * 0.3) + (d.hover === i && !d.drag && at !== "sent" ? 5 : 0);
      o.to(x, y, z, r, kit.dt, f.reduced, drag ? 26 : 9 + (i % 3));
      f.el.now[i] = { x: o.x, y: o.y };
      mail.go = at === "sent" ? (f.reduced ? 1 : Math.min(1, mail.go + kit.dt / 0.75)) : 0;
      mail.gone = ease(mail.gone, at === "gone" ? 1 : 0, 3.5);
      mail.amber = ease(mail.amber, at === "held" ? 1 : 0, 9);
      mail.green = ease(mail.green, at === "sent" ? 1 : 0, 3);
      mail.heat = ease(mail.heat, drag ? 1 : at === "held" ? 0.9 : at === "check" ? 0.8 : at === "sent" ? 0.45 : d.hover === i ? 0.7 : loose ? 0.12 : 0.28, 9);
      mail.seal = ease(mail.seal, i !== RISKY || d.fixed ? 1 : 0, 6);

      const go = mail.go * mail.go * (3 - 2 * mail.go), rank = landed.indexOf(i), spread = (rank - (landed.length - 1) / 2) * 0.23;
      kit.at(o.x, o.y, o.z, p);
      kit.turn(0, 0, o.r, undefined, q);
      const size = 1 + (s * 0.72 - 1) * go;
      if (go > 0) {
        // Out of the gate and into the fan, in an arc
        kit.sig(plan.x + Math.sin(spread) * plan.size * 1.08, plan.y + plan.size * 0.12 + (1 - Math.cos(spread)) * plan.size * 1.08, 10 + rank * 9, b);
        p.lerp(b, go);
        p.y += Math.sin(go * Math.PI) * 0.3;
        p.z += Math.sin(go * Math.PI) * 0.6;
        q.slerp(fan.setFromEuler(e.set(-0.1 + f.tiltX, 0.18 + f.tiltY, -spread)), go);
        light = Math.max(light, Math.sin(mail.go * Math.PI));
        if (mail.go < 1) kit.glow(a.copy(p).setZ(p.z + 0.1), m.cardW * 0.7, Math.sin(mail.go * Math.PI) * 0.4);
      }
      const alpha = 1 - mail.gone, w = m.cardW * size, h = m.cardH * size, tint = mail.green * (0.35 + out.ready * 0.65) - mail.amber;
      kit.block(p, q, w, h, 9 * size, alpha, mail.heat, tint);
      // Flap: a triangle pointing down from the top edge, and a seal at its tip
      flap.copy(q).multiply(FLAP);
      a.set(0, h * 0.5 - (h * 0.56) / 3, 7 * size).multiplyScalar(kit.px).applyQuaternion(q).add(p);
      kit.block(a, flap, (h * 0.56) / 0.91, w / 1.0515, 4 * size, alpha * 0.92, mail.heat + 0.18, tint, 1);
      a.set(0, -h * 0.06, 12 * size).multiplyScalar(kit.px).applyQuaternion(q).add(p);
      kit.block(a, q, h * 0.17, h * 0.17, 5 * size, alpha * mail.seal, 1.2, tint);
      const covered = !drag && mails.some((x, j) => j !== i && x.body.z > o.z + 2 && Math.abs(x.body.x - o.x) < m.cardW * 0.6 && Math.abs(x.body.y - o.y) < m.cardH * 0.6);
      a.set(0, 0, 14).multiplyScalar(kit.px).applyQuaternion(q).add(p);
      kit.label(f.el.labels[i], a, o.r, covered ? 0 : (1 - Math.min(1, go * 3)) * alpha);
    });

    // Light from the gate to the fan, and up to the core
    const settled = mails.filter((x, i) => d.at[i] === "sent" && x.go >= 1).length, done = settled + gone === MAILS && settled > 0;
    out.ready = ease(out.ready, done ? 1 : 0, 5);
    out.progress = ease(out.progress, settled / MAILS, 5);
    kit.at(m.gate.x + long * 0.45, m.gate.y + (kit.below ? 26 : 0), 0, a);
    kit.sig(plan.x + (kit.below ? plan.size * 0.8 : -plan.size * 0.62), plan.y - (kit.below ? plan.size * 0.1 : 0), 0, b);
    kit.sig(plan.x, plan.y - plan.size * 0.3, 0, c);
    kit.join(a, b, c, Math.max(out.progress, light * 0.5), out.ready, plan.size * 1.5);
    kit.end();
  }

  const out: DemoScene = { root: kit.root, uniforms: kit.uniforms, blended: kit.blended, ready: 0, progress: 0, update, dispose: kit.dispose };
  return out;
}
