"use client";

import { Check, ChevronDown, Lock, Plus, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { site } from "@/lib/site";
import type { CareerData } from "@/three/projects/career";
import { draftMark } from "./draft";
import { demoButtonPlain } from "./projects/DemoFrame";
import { useDemo, usePreview } from "./projects/useDemo";
import { Section, Signal, cx } from "./ui";

const roles = site.experience;
/** The strongest four of each role, shown first (positions in portfolioData.json). The rest keep their order. */
const FIRST: Record<string, number[]> = { finomics: [0, 5, 6, 8], ircc: [2, 3, 4, 0] };
const ordered = roles.map((r) => {
  const first = FIRST[r.id];
  return [...first, ...r.bullets.keys()].filter((x, i, all) => all.indexOf(x) === i).map((i) => r.bullets[i]);
});
const TOP = 4;

/** Two stations on a track. Each achievement is real text with a module that locks into the core. */
export default function Experience() {
  const [role, setRole] = useState(0);
  const [locked, setLocked] = useState<number[][]>(roles.map(() => []));
  const [all, setAll] = useState(roles.map(() => false));
  const [hot, setHot] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const strip = useRef<HTMLDivElement>(null);

  const mine = locked[role], total = ordered[role].length, full = mine.length === total;
  const { mode, live, area, signal, label, later, stop } = useDemo(
    "experience", 2 + Math.max(...ordered.map((x) => x.length)),
    { role, locked: ordered[role].map((_, i) => mine.includes(i)), hot } satisfies CareerData,
    "experience",
  );

  const lock = (r: number, next: number[]) => setLocked((now) => now.map((x, i) => (i === r ? next : x)));
  // A first module locks in by itself, to show what the list does
  usePreview(live, strip, () => {}, () => later(1100, () => setLocked((now) => (now[0].length ? now : now.map((x, i) => (i === 0 ? [0] : x))))));

  function choose(i: number) {
    stop();
    setHot(null);
    setRole(i);
  }
  function toggle(i: number) {
    stop();
    const next = mine.includes(i) ? mine.filter((x) => x !== i) : [...mine, i];
    lock(role, next);
    setSaid(next.length === total ? "All achievements locked in." : `${next.length} of ${total} locked in.`);
  }
  function onKeyDown(e: React.KeyboardEvent) {
    const step = ["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const to = (role + step + roles.length) % roles.length;
    choose(to);
    tabs.current[to]?.focus();
  }

  return (
    <Section
      id="experience"
      eyebrow="Experience"
      title="Shipping programs end to end"
      intro="From enterprise data warehouses in government to AI-powered FinOps platforms in the private sector."
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-fg">Experience · {roles.length} roles</p>
        <Signal tone="success">Current: {roles[0].company}</Signal>
      </div>

      <div ref={area} data-section="area" className="relative">
        {/* The track. The core docks above the chosen station */}
        <div ref={strip} className={cx("relative", mode === "css" ? "h-6" : "h-[13.5rem] short:h-[11rem] lg:h-[18rem]")}>
          <div
            ref={signal}
            aria-hidden
            className="pointer-events-none absolute top-[42%] h-[5rem] w-[5rem] -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700 ease-in-out short:h-[4.2rem] short:w-[4.2rem] lg:h-[7.2rem] lg:w-[7.2rem]"
            style={{ left: `${role ? 75 : 25}%` }}
          />
        </div>
        <div role="tablist" aria-label="Roles" onKeyDown={onKeyDown} className="relative grid grid-cols-2 border-b border-border">
          {roles.map((r, i) => {
            const on = i === role;
            return (
              <button
                key={r.id}
                ref={(el) => {
                  tabs.current[i] = el;
                  label(i)(el);
                }}
                role="tab"
                id={`role-tab-${r.id}`}
                aria-selected={on}
                aria-controls={`role-panel-${r.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => choose(i)}
                className="relative min-h-11 min-w-0 px-2 py-3 text-center transition-colors sm:px-6 sm:py-4"
              >
                <span aria-hidden className={cx("absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-accent-solid to-accent-2 transition-opacity sm:inset-x-16", on ? "opacity-100" : "opacity-0")} />
                <span className={cx("block truncate font-display text-base font-semibold sm:text-lg", on ? "text-fg" : "text-fg-muted")}>
                  {/* Short name on phones ("IRCC"), full name from sm up */}
                  <span className="sm:hidden">{r.company.split(", ")[0]}</span>
                  <span className="hidden sm:inline">{r.company}</span>
                </span>
                <span className="mt-0.5 block text-xs text-fg-muted">
                  {r.startDate} – {r.endDate}
                </span>
              </button>
            );
          })}
        </div>

        {roles.map((r, k) => {
          const open = k === role, more = r.bullets.length - TOP;
          return (
            <div key={r.id} id={`role-panel-${r.id}`} role="tabpanel" aria-labelledby={`role-tab-${r.id}`} hidden={!open} className="mt-8 lg:mt-10">
              <div className="grid gap-x-14 gap-y-7 lg:grid-cols-[17rem_1fr] lg:grid-rows-[auto_1fr] lg:gap-y-0">
                <div>
                  <h3 className="font-display text-h3 font-semibold leading-snug text-fg">{r.role}</h3>
                  <p className="mt-2 text-sm text-fg-muted">
                    <span className="font-medium text-fg">{r.company}</span>
                    <br />
                    {r.location} · {r.type}
                  </p>
                </div>
                {/* On small screens the achievements come right under the track, the numbers after them */}
                <aside className="order-3 lg:order-none lg:col-start-1 lg:row-start-2">
                  <p className="label lg:mt-6 text-fg-subtle">Impact</p>
                  <dl className="mt-2 grid grid-cols-2 gap-x-6 lg:grid-cols-1">
                    {r.metrics.map((m) => (
                      <div key={m.label} className="flex flex-col-reverse justify-end border-t border-border py-3 lg:flex-row lg:items-baseline lg:justify-between">
                        <dt className="text-xs text-fg-muted">{m.label}</dt>
                        <dd className="shrink-0 whitespace-nowrap font-display text-xl font-semibold tracking-tight text-accent">{m.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <ul aria-label="Focus tags" className="mt-4 flex flex-wrap gap-1.5">
                    {r.tags.map((t) => (
                      <li key={t} className="rounded-md border border-border bg-surface px-2 py-1 font-mono text-[0.7rem] text-fg-muted">
                        {t}
                      </li>
                    ))}
                  </ul>
                </aside>

                <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                    <p className="text-sm text-fg-muted">
                      <span className={draftMark}>Select an achievement to lock its module into the core.</span>
                    </p>
                    <p data-section="count" className={cx("text-sm font-semibold", open && full ? "text-success" : "text-fg")}>
                      <span className={draftMark}>{locked[k].length === r.bullets.length ? "All locked in" : `${locked[k].length} of ${r.bullets.length} locked in`}</span>
                    </p>
                  </div>
                  <ol className="mt-3">
                    {ordered[k].map((b, i) => {
                      const on = locked[k].includes(i);
                      return (
                        <li key={b} hidden={i >= TOP && !all[k]} className="border-t border-border">
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggle(i)}
                            onPointerEnter={(e) => e.pointerType === "mouse" && setHot(i)}
                            onPointerLeave={() => setHot(null)}
                            onFocus={() => setHot(i)}
                            onBlur={() => setHot(null)}
                            className={cx("grid w-full grid-cols-[3rem_1fr] items-center gap-x-3 py-3.5 text-left text-[0.95rem] leading-relaxed transition-colors sm:grid-cols-[3.5rem_1fr]", on ? "text-fg" : "text-fg-muted hover:text-fg")}
                          >
                            {/* The module stands here. Without 3D, a plain check box */}
                            <span ref={open ? label(2 + i) : undefined} aria-hidden className="grid h-11 place-items-center">
                              {mode === "css" && (
                                <span className={cx("grid h-7 w-7 place-items-center rounded-md border", on ? "border-accent bg-accent text-bg" : "border-border-strong bg-surface-2 text-fg-subtle")}>
                                  {on ? <Check className="h-4 w-4" /> : <Plus className="h-3.5 w-3.5" />}
                                </span>
                              )}
                            </span>
                            <span className="max-w-[72ch]">{b}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  <div className="flex flex-wrap gap-2 border-t border-border pt-5">
                    <button type="button" aria-expanded={all[k]} onClick={() => setAll(all.map((x, i) => (i === k ? !x : x)))} className={demoButtonPlain}>
                      <ChevronDown className={cx("h-4 w-4 transition-transform", all[k] && "rotate-180")} aria-hidden />
                      <span className={draftMark}>{all[k] ? "Show fewer" : `Show all ${r.bullets.length}`}</span>
                      {!all[k] && <span className="sr-only">, {more} more</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stop();
                        lock(k, full ? [] : [...r.bullets.keys()]);
                        setSaid(full ? "Modules released." : "All achievements locked in.");
                      }}
                      className={demoButtonPlain}
                    >
                      {full ? <RotateCcw className="h-3.5 w-3.5" aria-hidden /> : <Lock className="h-3.5 w-3.5" aria-hidden />}
                      <span className={draftMark}>{full ? "Reset" : "Lock all in"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <p aria-live="polite" className="sr-only">
          {said}
        </p>
      </div>
    </Section>
  );
}
