"use client";

import { useEffect, useRef, useState } from "react";
import { useDrag } from "@/lib/useDrag";
import { GROUPS, type MailData, mailLayout, MAILS, type Place, RISKY, SEND, TO } from "@/three/projects/mail";
import { cx } from "../ui";
import DemoFrame, { Bars, demoButtonMain, demoButtonPlain } from "./DemoFrame";
import { useDemo, usePreview } from "./useDemo";

const all = (p: Place) => TO.map(() => p);
const NONE = TO.map(() => false);
const STEP = 430; // ms between envelopes at the safety check

/** Campaign Studio: sort envelopes into audience groups, send a test, and deal with the one the safety check stops. */
export default function CampaignDesk() {
  const [at, setAt] = useState<Place[]>(all("tray"));
  const [fixed, setFixed] = useState(false);
  const [loose, setLoose] = useState(NONE);
  const [drag, setDrag] = useState<MailData["drag"]>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [phase, setPhase] = useState<"sort" | "sending" | "held" | "done">("sort");
  const [preview, setPreview] = useState(false);
  const [said, setSaid] = useState("");
  const { mode, live, plays, area, signal, now, box, label, put, hide, later, stop, calm } = useDemo("campaign-studio", MAILS + 4, { at, fixed, loose, drag, hover } satisfies MailData);

  const sorted = at.filter((p) => p !== "tray").length, sent = at.filter((p) => p === "sent").length, removed = at.includes("gone");
  const m = mailLayout(box.w, box.h, box.below);
  const setOne = (i: number, p: Place) => setAt((s) => s.map((x, j) => (j === i ? p : x)));

  useEffect(() => {
    if (mode !== "css" || !box.w) return;
    const l = mailLayout(box.w, box.h, box.below);
    at.forEach((p, i) => {
      if (p === "sent" || p === "gone") return hide(i);
      const c = drag?.card === i ? drag : p === "tray" ? l.tray(i) : p === "group" ? l.seat(i) : { x: l.gate.x - (box.below ? 0 : l.cardW * 0.6), y: l.gate.y };
      put(i, c.x, c.y);
    });
    GROUPS.forEach((_, g) => put(MAILS + g, l.left + (l.small ? 34 : 44), l.well(g).y - l.wellH / 2 + l.head * 0.58));
    put(MAILS + 3, l.gate.x, box.below ? l.gate.y : l.gate.y + 108);
  }, [mode, at, drag, box, put, hide]);

  /** Sends what is left, one envelope at a time. The risky one is stopped unless it was fixed or removed. */
  function run(queue: number[], safe: boolean, auto: boolean, from = 0) {
    setPhase("sending");
    let t = from;
    for (const i of queue) {
      later(t, () => setOne(i, "check"));
      if (i === RISKY && !safe) {
        later(t + STEP, () => {
          setOne(i, "held");
          setPhase("held");
          if (!auto) setSaid(`The safety check stopped one envelope. ${SEND.indexOf(RISKY)} of ${MAILS} delivered. Fix it or remove it.`);
        });
        if (auto) later(t + STEP + 1700, () => mend(true));
        return;
      }
      later(t + STEP, () => setOne(i, "sent"));
      t += STEP;
    }
    later(t + 700, () => {
      setPhase("done");
      if (!auto) setSaid("Delivered safely.");
    });
  }

  const rest = SEND.slice(SEND.indexOf(RISKY) + 1);
  function mend(auto = false) {
    setFixed(true);
    if (!auto) setSaid("Envelope fixed. Sending the rest.");
    run([RISKY, ...rest], true, auto, 450);
  }
  function remove() {
    setOne(RISKY, "gone");
    setSaid("Envelope removed. Sending the rest.");
    run(rest, true, false, 350);
  }
  function reset(quiet = false) {
    stop();
    setPreview(false);
    setAt(all("tray"));
    setFixed(false);
    setLoose(NONE);
    setPhase("sort");
    if (!quiet) setSaid(`Envelopes back at the start. 0 of ${MAILS} sorted.`);
  }
  /** Any touch during the preview hands over to the visitor, from the beginning. */
  const takeOver = () => (preview ? (reset(true), true) : false);

  // Preview: scattered, sorted, sent, stopped, fixed, delivered
  usePreview(plays, area, () => (setPreview(true), setLoose(NONE.map(() => true))), () => {
    TO.forEach((_, i) =>
      later(700 + i * 150, () => {
        setLoose((l) => l.map((x, j) => x && j !== i));
        setOne(i, "group");
      }),
    );
    later(2500, () => run(SEND, false, true));
  });

  function place(i: number, over: number, from = at) {
    if (over === TO[i]) {
      setOne(i, "group");
      const n = from.filter((p, j) => p !== "tray" && j !== i).length + 1;
      setSaid(`Envelope ${i + 1} placed in ${GROUPS[over]}. ${n === MAILS ? "All sorted, ready to send." : `${n} of ${MAILS} sorted.`}`);
    } else if (over >= 0) setSaid(`That envelope is for ${GROUPS[TO[i]]}.`);
    else {
      setOne(i, "tray");
      setSaid(`Envelope ${i + 1} back in the tray.`);
    }
  }

  const from = useRef({ x: 0, y: 0 }), fresh = useRef(false);
  const held = (i: number, by: { x: number; y: number }) => {
    const scale = live ? 0.94 : 1, x = from.current.x + by.x / scale, y = from.current.y + by.y / scale;
    return { card: i, x, y, over: m.over(x, y) };
  };
  const { bind, dragged } = useDrag({
    onStart(i) {
      from.current = now.current[i];
      fresh.current = takeOver();
    },
    onMove: (i, by) => setDrag(held(i, by)),
    onDrop(i, by) {
      setDrag(null);
      place(i, held(i, by).over, fresh.current ? all("tray") : at);
    },
    onCancel: () => setDrag(null),
  });

  const busy = phase !== "sort" && !preview;
  const status = { sort: sorted === MAILS ? "Ready to send" : "Sort the envelopes", sending: "Checking", held: "Needs a fix", done: "Delivered safely" }[preview && phase === "sort" ? "sort" : phase];
  const detail = phase === "sort" ? `${sorted} of ${MAILS} sorted` : phase === "held" ? `1 stopped, ${sent} of ${MAILS} delivered` : `${sent} of ${MAILS} delivered${removed ? ", 1 removed" : ""}`;

  return (
    <DemoFrame
      confidential
      areaRef={area}
      signalRef={signal}
      areaLabel="Sample envelopes, three audience groups and a safety check"
      areaClass={cx("h-[448px] short:h-[270px] sm:h-[490px] lg:h-[500px]", mode === "css" && "demo-css")}
      signalFallback={mode === "css" && <Bars filled={sent} of={MAILS} ready={phase === "done"} />}
      status={status}
      detail={detail}
      tone={phase === "done" ? "ready" : phase === "held" ? "warn" : "plain"}
      actions={
        preview ? (
          <button type="button" className={demoButtonMain} onClick={() => reset()}>
            Try it yourself
          </button>
        ) : phase === "held" ? (
          <>
            <button type="button" className={demoButtonMain} onClick={() => mend()}>
              Fix it
            </button>
            <button type="button" className={demoButtonPlain} onClick={remove}>
              Remove it
            </button>
          </>
        ) : (
          phase !== "done" && (
            <button
              type="button"
              className={demoButtonMain}
              disabled={phase !== "sort" || sorted < MAILS}
              onClick={() => {
                setSaid("Sending the test.");
                run(SEND, false, false, calm() ? 0 : 150);
              }}
            >
              Send test
            </button>
          )
        )
      }
      onReset={() => reset()}
      helpId="mail-help"
      help="Drag each envelope to its group, or select it to place it. Then send the test and see what the safety check does."
      said={said}
    >
      {mode === "css" && box.w > 0 && (
        <>
          {GROUPS.map((g, i) => (
            <span key={g} aria-hidden className={cx("absolute rounded-xl border", drag?.over === i ? "border-accent bg-accent-soft/60" : "border-border bg-surface/40")} style={{ left: m.left, width: m.wellW, top: m.well(i).y - m.wellH / 2, height: m.wellH }} />
          ))}
          <span aria-hidden className={cx("absolute rounded-xl border-2 border-dashed", phase === "held" ? "border-warning" : phase === "done" ? "border-success" : "border-border-strong")} style={{ left: m.gate.x - (box.below ? 80 : 36), top: m.gate.y - (box.below ? 20 : 90), width: box.below ? 160 : 72, height: box.below ? 40 : 180 }} />
        </>
      )}
      {[...GROUPS, "Safety check"].map((name, i) => (
        <p key={name} ref={label(MAILS + i)} aria-hidden style={{ visibility: "hidden" }} className="absolute left-0 top-0 whitespace-nowrap text-xs font-medium text-fg-muted sm:text-sm">
          {name}
        </p>
      ))}
      <ul>
        {TO.map((g, i) => (
          <li key={i}>
            <button
              ref={label(i)}
              type="button"
              disabled={busy}
              aria-describedby="mail-help"
              aria-label={`Envelope ${i + 1}, for ${GROUPS[g]}, ${at[i] === "tray" ? "not sorted" : at[i] === "group" ? "sorted" : at[i] === "held" ? "stopped by the safety check" : at[i] === "gone" ? "removed" : "delivered"}`}
              data-tone={at[i] === "held" ? "warn" : at[i] === "group" ? "on" : undefined}
              data-held={drag?.card === i || undefined}
              data-state={at[i]}
              onClick={() => {
                if (!dragged.current) {
                  const first = takeOver();
                  place(i, !first && at[i] === "group" ? -1 : g, first ? all("tray") : at);
                }
                dragged.current = false;
              }}
              onKeyDown={() => (dragged.current = false)}
              {...bind(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
              onPointerLeave={() => setHover(null)}
              style={{ width: m.cardW, height: m.cardH, visibility: "hidden" }}
              className="demo-item absolute left-0 top-0 flex touch-pan-y items-end justify-center whitespace-nowrap rounded-md pb-1 text-[0.7rem] font-semibold text-fg disabled:cursor-default sm:pb-1.5 sm:text-xs short:text-[0.62rem]"
            >
              To {GROUPS[g]}
            </button>
          </li>
        ))}
      </ul>
    </DemoFrame>
  );
}
