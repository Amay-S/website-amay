"use client";

import { List, Orbit, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { plural, site, skillGroups } from "@/lib/site";
import { useAutoAdvance } from "@/lib/useAutoAdvance";
import { DOMAINS, type SkyData, skyLayout } from "@/three/projects/sky";
import { useScene } from "@/three/store";
import { demoButtonPlain } from "./projects/DemoFrame";
import { useLite } from "@/lib/device";
import { Cube } from "./phone/Art";
import { Cluster, Lines, Star } from "./phone/Sky";
import { useDemo } from "./projects/useDemo";
import { Signal, cx } from "./ui";

const NOUN: Record<string, [string, string]> = {
  cloud: ["platform", "platforms"],
  methodology: ["practice", "practices"],
  target: ["competency", "competencies"],
  tools: ["tool", "tools"],
  aws: ["service", "services"],
  database: ["technology", "technologies"],
};

const projects = site.projects;
const skills = skillGroups.flatMap((g, domain) => g.items.map((name) => ({ name, domain })));
/** Projects whose listed stack names the skill, word for word. Nothing is inferred. */
const usedBy = skills.map((s) => projects.map((p) => p.tags.some((t) => t.toLowerCase() === s.name.toLowerCase())));
const uses = usedBy.map((x) => x.filter(Boolean).length);
const max = Math.max(...skillGroups.map((g) => g.items.length));

/** How long each view stays before the next one: all domains, then each domain in turn. */
const STEP_MS = 4000;

/** The toolkit as a constellation of six domains, with the same content as a plain list. */
export default function Toolkit() {
  // Step 0 is all domains, then one step for each domain
  const { index: step, setIndex: setStep, paused, reduced, userPaused, toggleUserPaused, pause, containerProps } = useAutoAdvance(DOMAINS + 1);
  const open = step ? step - 1 : null;
  const [pick, setPick] = useState<number | null>(null);
  const [asList, setAsList] = useState(false);
  const failed = useScene((s) => s.failed);
  const stage = useRef<HTMLDivElement>(null);
  const list = asList || failed;
  const { mode, area, signal, box, label, put, hide } = useDemo(
    "skills", DOMAINS + skills.length + projects.length,
    { domain: skills.map((s) => s.domain), uses, open, pick, match: projects.map((_, i) => pick !== null && usedBy[pick][i]), list } satisfies SkyData,
    "skills",
  );
  const lite = useLite();
  const m = skyLayout(box.w || 1000, 520);

  // Until the 3D is there, the names of the domains stand in their places
  useEffect(() => {
    if (mode !== "css" || !box.w || list) return;
    const l = skyLayout(box.w, stage.current!.clientHeight);
    skillGroups.forEach((_, i) => (open === null ? put(i, l.cluster(i).x, l.cluster(i).y) : hide(i)));
    let k = 0;
    skills.forEach((s, i) => {
      if (s.domain !== open) return hide(DOMAINS + i);
      const o = l.spread(k++, skillGroups[open].items.length);
      put(DOMAINS + i, o.x, o.y);
    });
  }, [mode, box, open, list, put, hide]);

  // Pointing at a button holds the tour, and so does a picked skill or the plain list
  const { ref: tour, onPointerEnter, onPointerLeave, onFocus, onBlur } = containerProps;
  const hold = { onPointerEnter, onPointerLeave };
  const moving = !paused && !list && pick === null && mode !== "wait";
  useEffect(() => {
    if (!moving) return;
    const t = window.setTimeout(() => setStep((step + 1) % (DOMAINS + 1)), STEP_MS);
    return () => clearTimeout(t);
  }, [moving, step, setStep]);

  /** A domain chosen by hand stays open until the visitor presses play. */
  const choose = (g: number | null) => {
    setStep(g === null ? 0 : g + 1);
    setPick(null);
    pause();
  };
  const toggleTour = () => {
    if (userPaused) setPick(null);
    toggleUserPaused();
  };
  const select = (i: number) => setPick(pick === i ? null : i);
  const line = pick !== null
    ? uses[pick] ? `${skills[pick].name} is in the stack of ${plural(uses[pick], "project")}.` : `${skills[pick].name} · ${skillGroups[skills[pick].domain].label}`
    : open === null ? "Choose a domain to see its skills." : "Select a skill to see the projects that list it.";

  return (
    <div ref={tour} className="mt-14">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <p className="flex items-center gap-4 text-sm font-semibold text-fg">
          Toolkit · {skillGroups.length} domains
          <Signal>{skills.length} skills</Signal>
        </p>
        <div className="flex items-center gap-2">
          {!reduced && !list && (
            <button
              type="button"
              onClick={toggleTour}
              aria-label={userPaused ? "Play toolkit tour" : "Pause toolkit tour"}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border-strong bg-surface text-fg-muted transition-colors hover:border-fg-subtle hover:text-fg"
            >
              {userPaused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
            </button>
          )}
          {!failed && (
            <button type="button" aria-pressed={asList} onClick={() => setAsList(!asList)} className={demoButtonPlain}>
              {asList ? <Orbit className="h-4 w-4" aria-hidden /> : <List className="h-4 w-4" aria-hidden />}
              {asList ? "3D view" : "List view"}
            </button>
          )}
        </div>
      </div>

      <div onFocus={onFocus} onBlur={onBlur} role="group" aria-label="Filter skills by domain" className="mt-4 flex flex-wrap gap-1.5">
        {["All domains", ...skillGroups.map((g) => g.label)].map((x, i) => {
          const g = i ? i - 1 : null, on = open === g;
          return (
            <button
              key={x}
              type="button"
              aria-pressed={on}
              onClick={() => choose(g)}
              {...hold}
              className={cx("inline-flex min-h-11 items-center rounded-xl border px-3.5 text-sm font-medium transition-colors", on ? "border-accent bg-accent-soft text-fg" : "border-border-strong bg-surface/70 text-fg-muted hover:text-fg")}
            >
              {x}
            </button>
          );
        })}
      </div>

      <p aria-live={moving ? "off" : "polite"} data-section="line" className="mt-5 min-h-[1.6em] leading-relaxed text-fg">
        {line}
      </p>

      <div ref={area} onFocus={onFocus} onBlur={onBlur} data-section="area" className="relative mt-2">
        {/* The core: in the middle of the stage, or beside the plain list */}
        <div
          ref={signal}
          aria-hidden
          className={cx(
            "pointer-events-none absolute",
            asList ? "right-1/2 top-2 h-16 w-16 translate-x-1/2 lg:right-6 lg:top-0 lg:translate-x-0" : "left-1/2 top-[16rem] h-16 w-16 -translate-x-1/2 -translate-y-1/2 sm:h-[5rem] sm:w-[5rem] short:top-[10.5rem] short:h-[4rem] short:w-[4rem] lg:top-[17.5rem] lg:h-[7.5rem] lg:w-[7.5rem]",
          )}
        />
        <div ref={stage} hidden={list} className={cx("relative select-none overflow-x-clip", "h-[32rem] short:h-[21rem] lg:h-[35rem]")}>
          {lite && box.w > 0 && <Lines w={box.w} h={innerHeight <= 500 && innerWidth > innerHeight ? 336 : 512} open={open} count={open === null ? 0 : skillGroups[open].items.length} pick={pick === null ? null : skills.filter((s) => s.domain === open).indexOf(skills[pick])} />}
          {skillGroups.map((g, i) => (
            <button
              key={g.id}
              ref={label(i)}
              type="button"
              onClick={() => choose(i)}
              {...hold}
              style={{ width: m.buttonW, visibility: "hidden" }}
              className="absolute left-0 top-0 flex h-[7.4rem] items-end justify-center rounded-2xl text-center text-sm font-semibold leading-tight text-fg-muted transition-colors hover:text-fg short:h-[5.4rem] lg:h-[10rem]"
            >
              {lite && <Cluster count={g.items.length} index={i} />}
              <span className="translate-y-full">{g.label}</span>
            </button>
          ))}
          {skills.map((s, i) => (
            <button
              key={`${s.domain}-${s.name}`}
              ref={label(DOMAINS + i)}
              type="button"
              aria-pressed={pick === i}
              onClick={() => select(i)}
              {...hold}
              style={{ width: m.buttonW, visibility: "hidden" }}
              className={cx("absolute left-0 top-0 flex h-14 items-end justify-center rounded-xl px-1 text-center text-[0.8rem] font-medium leading-tight transition-colors", pick === i ? "text-fg" : "text-fg-muted hover:text-fg")}
            >
              {lite && <Star on={pick === i} linked={uses[i] > 0} />}
              <span>
                {s.name}
                {uses[i] > 0 && <span className="sr-only">, in {plural(uses[i], "project")}</span>}
              </span>
            </button>
          ))}
        </div>

        {/* The same skills as a plain list */}
        <div hidden={!list} className={cx("mt-6", !failed && "pt-20 lg:pt-0")}>
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1fr_17rem]">
            <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {skillGroups.map((g, d) => {
                const [one, many] = NOUN[g.id] ?? ["item", "items"];
                return (
                  <li key={g.id} hidden={open !== null && open !== d} className="border-t border-border pt-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <h4 className={cx("text-sm font-semibold transition-colors", pick !== null && skills[pick].domain === d ? "text-accent" : "text-fg")}>{g.label}</h4>
                      <p className="font-mono text-[0.68rem] text-fg-subtle">{plural(g.items.length, one, many)}</p>
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {skills.map((s, i) => s.domain === d && (
                        <li key={s.name}>
                          <button
                            type="button"
                            aria-pressed={pick === i}
                            onClick={() => select(i)}
                            className={cx("min-h-11 rounded-lg border px-3 text-[0.82rem] font-medium transition-colors", pick === i ? "border-accent bg-accent-soft text-fg" : "border-border bg-surface text-fg-muted hover:text-fg")}
                          >
                            {s.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
            <aside aria-label="Skills by domain">
              <p className="label text-fg-subtle">Coverage by domain</p>
              <p className="mt-3 font-display text-4xl font-semibold leading-none tracking-tight text-fg">{skills.length}</p>
              <p className="mt-1.5 text-xs text-fg-muted">skills across {skillGroups.length} domains</p>
              <ul className="mt-6 space-y-3.5">
                {skillGroups.map((g, i) => (
                  <li key={g.id} className={cx("transition-opacity duration-300", open !== null && open !== i && "opacity-35")}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-fg">{g.label}</span>
                      <span className="font-mono text-xs text-fg-muted">{g.items.length}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(g.items.length / max) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>

        <ul aria-label="Projects" className="mt-6 flex flex-wrap justify-center gap-x-1 gap-y-1">
          {projects.map((p, i) => {
            const on = pick !== null && usedBy[pick][i];
            return (
              <li key={p.id}>
                <a
                  href={`#projects/${p.id}`}
                  data-on={on || undefined}
                  className={cx("flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-[0.82rem] lg:gap-1.5 lg:px-1.5 font-medium transition-[color,opacity] duration-300", on ? "text-fg" : "text-fg-muted hover:text-fg", pick !== null && uses[pick] > 0 && !on && "opacity-70")}
                >
                  <span ref={label(DOMAINS + skills.length + i)} aria-hidden className="grid h-6 w-6 place-items-center">
                    {lite ? <Cube on={on} className="h-4 w-5" /> : (mode === "css" || list) && <span className={cx("h-2.5 w-2.5 rounded-[3px] border", on ? "border-accent bg-accent" : "border-border-strong bg-surface-2")} />}
                  </span>
                  {p.shortTitle}
                  {on && <span className="sr-only">, lists this skill</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
