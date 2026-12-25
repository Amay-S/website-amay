"use client";

import { Blocks, BrainCircuit, CloudCog, Milestone, Plug, RefreshCw } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { hero } from "@/lib/site";
import { panelsLayout } from "@/three/projects/panels";
import { draftMark } from "./draft";
import { useDemo } from "./projects/useDemo";
import { cx } from "./ui";

/** One line for each focus area, in the same order. */
const LINES = [
  "Finding idle cloud resources and cutting what is not needed.",
  "Taking AI features from requirements to production.",
  "Keeping work moving in short, predictable cycles.",
  "Deciding what comes next, and why.",
  "Connecting outside developers and systems to the product.",
  "Shipping small, tested releases often.",
];
/** Without 3D, a plain icon stands in for each model. */
const ICONS = [CloudCog, BrainCircuit, RefreshCw, Milestone, Plug, Blocks];

/** The focus areas as six glass panels around the core. The panels are buttons; the scene draws them. */
export default function FocusArc() {
  const [pick, setPick] = useState(0);
  const { mode, area, signal, box, label, put } = useDemo("about", hero.focusAreas.length, { pick }, "about");
  const m = panelsLayout(box.w, box.h, mode === "css"), flat = mode === "css";

  useEffect(() => {
    if (!flat || !box.w) return;
    const l = panelsLayout(box.w, box.h, true);
    hero.focusAreas.forEach((_, i) => put(i, l.panel(i).x, l.panel(i).y));
  }, [flat, box, put]);

  return (
    <div>
      <h3 id="focus-title" className="label text-fg-subtle">
        Focus areas
      </h3>
      <div ref={area} role="group" aria-labelledby="focus-title" data-section="area" className={cx("relative mt-5 select-none", flat ? "demo-css h-[19rem] sm:h-[13rem] lg:h-[15rem]" : "h-[25.5rem] sm:h-[24rem] short:h-[19.5rem] lg:h-[29rem]")}>
        {hero.focusAreas.map((x, i) => {
          const Icon = ICONS[i];
          return (
            <button
              key={x}
              ref={label(i)}
              type="button"
              aria-pressed={pick === i}
              onClick={() => setPick(i)}
              data-tone={pick === i ? "on" : undefined}
              style={{ width: m.pw, height: m.ph, opacity: 0 }}
              className={cx(
                "demo-item absolute left-0 top-0 flex cursor-pointer flex-col items-center justify-end rounded-xl px-1.5 pb-2.5 text-center text-[0.7rem] font-medium leading-tight transition-colors sm:pb-3 lg:px-2.5 lg:pb-4 lg:text-[0.82rem]",
                pick === i ? "z-10 text-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              {flat && <Icon aria-hidden className={cx("my-auto h-8 w-8 shrink-0", pick === i ? "text-accent" : "text-fg-subtle")} strokeWidth={1.4} />}
              <span>
                {/* The longest one may break after its slashes */}
                {x.startsWith("Agile") ? x.split("/").map((part, k) => <Fragment key={part}>{k > 0 && <>/<wbr /></>}{part}</Fragment>) : x}
              </span>
            </button>
          );
        })}
        {/* Where the core docks */}
        <div ref={signal} aria-hidden data-section="dock" className={cx("pointer-events-none absolute bottom-2 left-1/2 short:bottom-0 h-[5.6rem] w-[5.6rem] -translate-x-1/2 short:h-16 short:w-16 lg:bottom-4 lg:h-[9rem] lg:w-[9rem]", flat && "hidden")} />
      </div>
      <p aria-live="polite" data-section="line" className="mx-auto mt-3 min-h-[3.2em] max-w-[60ch] text-center leading-relaxed text-fg-muted sm:min-h-0">
        <span className="sr-only">{hero.focusAreas[pick]}: </span>
        <span className={draftMark}>{LINES[pick]}</span>
      </p>
    </div>
  );
}
