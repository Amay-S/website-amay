"use client";

import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { type AnswerData, answerLayout, DOCS, LEVELS, locked, MATCH, NEEDS, PER_DOC, PIECES, QUESTIONS, used } from "@/three/projects/answer";
import { cx } from "../ui";
import DemoFrame, { Bars, Choice } from "./DemoFrame";
import { useDemo, usePreview } from "./useDemo";

const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;

/** Compliance Chatbot: choose a question and an access level, and watch the allowed pieces become one answer. */
export default function AnswerDesk() {
  const [q, setQ] = useState<number | null>(null);
  const [level, setLevel] = useState(1);
  const [doc, setDoc] = useState<number | null>(null);
  const [finding, setFinding] = useState(false);
  const [said, setSaid] = useState("");
  const { mode, live, area, signal, box, label, put, hide, later, stop, calm } = useDemo("compliance-chatbot", DOCS.length + PIECES, { q, level, doc } satisfies AnswerData);

  const mine = used(q, level), barred = locked(q, level), ready = q !== null && !finding;
  const m = answerLayout(box.w, box.h);

  useEffect(() => {
    if (mode !== "css" || !box.w) return;
    const l = answerLayout(box.w, box.h), shut = locked(q, level);
    DOCS.forEach((_, i) => put(i, l.doc(i).x, l.doc(i).y));
    for (let i = 0; i < PIECES; i++) {
      if (shut.includes(i)) put(DOCS.length + i, l.piece(i).x, l.piece(i).y);
      else hide(DOCS.length + i);
    }
  }, [mode, q, level, box, put, hide]);

  /** Shows an answer: a moment of searching, then the result. */
  function ask(nextQ: number, nextLevel: number, wait: number, quiet = false) {
    setQ(nextQ);
    setLevel(nextLevel);
    setDoc(null);
    setFinding(true);
    const n = used(nextQ, nextLevel).length, shut = locked(nextQ, nextLevel).length;
    later(calm() || !live ? 0 : wait, () => {
      setFinding(false);
      if (!quiet) setSaid(`Answer ready for ${QUESTIONS[nextQ]} at ${LEVELS[nextLevel - 1]}. ${pieces(n)} used, ${shut} locked.`);
    });
  }

  // Preview: a question with basic access, then with full access
  usePreview(live, area, () => {}, () => {
    later(700, () => ask(0, 1, 1700, true));
    later(4300, () => ask(0, 3, 1100, true));
  });

  function reset() {
    stop();
    setQ(null);
    setLevel(1);
    setDoc(null);
    setFinding(false);
    setSaid("Question cleared, access back to Level 1.");
  }

  return (
    <DemoFrame
      draft
      controls={
        <>
          <Choice
            legend="Question"
            name="answer-question"
            options={QUESTIONS.map((x, i) => ({ value: i, label: x }))}
            value={q}
            onChange={(v) => {
              stop();
              ask(v, level, 1700);
            }}
          />
          <Choice
            legend="Access level"
            name="answer-level"
            options={LEVELS.map((x, i) => ({ value: i + 1, label: x }))}
            value={level}
            onChange={(v) => {
              stop();
              if (q !== null) return ask(q, v, 1000);
              setLevel(v);
              setSaid(`Access set to ${LEVELS[v - 1]}. Choose a question.`);
            }}
          />
        </>
      }
      areaRef={area}
      signalRef={signal}
      areaLabel="Four sample documents made of pieces"
      areaClass={cx("h-[400px] short:h-[250px] sm:h-[360px] lg:h-[400px]", mode === "css" && "demo-css")}
      signalFallback={mode === "css" && <Bars filled={mine.length} of={q === null ? 5 : MATCH[q].length} ready={ready} />}
      status={q === null ? "Choose a question" : finding ? "Finding pieces" : "Answer ready"}
      detail={q === null ? `Access: ${LEVELS[level - 1]}` : `${pieces(mine.length)} used, ${barred.length} locked`}
      tone={ready ? "ready" : "plain"}
      onReset={reset}
      helpId="answer-help"
      help="Choose a question and an access level. Then select a document to see which pieces it gave to the answer."
      said={said}
    >
      {mode === "css" && box.w > 0 && (
        <div aria-hidden>
          {DOCS.map((x, i) => (
            <span key={x} className={cx("absolute rounded-xl border", doc === i ? "border-accent bg-accent-soft/60" : "border-border bg-surface/40")} style={{ left: m.doc(i).x - m.docW / 2, top: m.doc(i).y - m.docH / 2, width: m.docW, height: m.docH }} />
          ))}
          {NEEDS.map((_, i) => (
            <span
              key={i}
              className={cx("absolute rounded-sm border transition-colors duration-300", mine.includes(i) ? "border-accent bg-accent" : barred.includes(i) ? "border-warning bg-surface-2" : "border-border-strong bg-surface-2", q !== null && !MATCH[q].includes(i) && "opacity-40")}
              style={{ left: m.piece(i).x - m.pieceW / 2, top: m.piece(i).y - m.pieceH / 2, width: m.pieceW, height: m.pieceH }}
            />
          ))}
        </div>
      )}
      {DOCS.map((x, i) => {
        const own = mine.filter((p) => Math.floor(p / PER_DOC) === i).length, shut = barred.filter((p) => Math.floor(p / PER_DOC) === i).length;
        return (
          <button
            key={x}
            ref={label(i)}
            type="button"
            aria-pressed={doc === i}
            aria-label={q === null ? x : `${x}, ${pieces(own)} used, ${shut} locked`}
            aria-describedby="answer-help"
            onClick={() => {
              if (q === null) return setSaid("Choose a question first.");
              stop();
              setFinding(false);
              setDoc(doc === i ? null : i);
              setSaid(doc === i ? "Showing the whole answer." : `${x}: ${pieces(own)} used, ${shut} locked.`);
            }}
            style={{ width: m.docW, height: m.docH, visibility: "hidden" }}
            className="absolute left-0 top-0 flex items-start justify-center rounded-xl pt-2 text-xs font-semibold text-fg-muted transition-colors hover:text-fg aria-pressed:text-fg sm:pt-7 sm:text-sm short:pt-1.5 short:text-xs"
          >
            {x}
          </button>
        );
      })}
      {NEEDS.map((need, i) => (
        <p key={i} ref={label(DOCS.length + i)} data-free aria-hidden style={{ visibility: "hidden" }} className="pointer-events-none absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap text-[0.7rem] font-semibold text-fg sm:text-xs">
          <Lock className="h-3 w-3" />
          {LEVELS[need - 1]}
        </p>
      ))}
    </DemoFrame>
  );
}
