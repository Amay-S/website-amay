import { ArrowRight } from "lucide-react";
import type { ComponentType } from "react";
import type { Project } from "@/lib/site";
import { btnGhost, btnPrimary, cx } from "../ui";
import { PROBLEM_DRAFTS } from "./drafts";

/** One case study, in the same order for every project: problem, role, how it worked (with its interactive concept), result, stack. */
export default function CaseStudy({ project: p, open, next, Demo }: { project: Project; open: boolean; next: Project; Demo?: ComponentType }) {
  const [summary, ...parts] = p.bullets;
  const draft = process.env.NODE_ENV === "development" && !p.problem ? PROBLEM_DRAFTS[p.id] : "";
  return (
    <article id={`projects/${p.id}`} aria-labelledby={`${p.id}-title`} hidden={!open} className="scroll-mt-3">
      <div className="grid gap-x-12 gap-y-7 lg:grid-cols-2">
        <header>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="font-medium text-accent">{p.subtitle}</span>
            <span aria-hidden className="text-fg-subtle">/</span>
            <span className="text-fg-subtle">{p.dates}</span>
            {p.association && (
              <>
                <span aria-hidden className="text-fg-subtle">/</span>
                <span className="text-fg-subtle">{p.association}</span>
              </>
            )}
          </p>
          <h3 id={`${p.id}-title`} className="mt-2.5 max-w-xl font-display text-[clamp(1.5rem,1.15rem+1.4vw,2.15rem)] font-semibold leading-tight tracking-tight text-fg">
            {p.title}
          </h3>
        </header>
        <div className="space-y-5">
          {(p.problem || draft) && (
            <div className={cx(draft && "rounded-lg outline-1 outline-offset-8 outline-dashed outline-warning")}>
              <h4 className="label text-fg-subtle">
                Problem {draft && <span className="text-warning">(draft for approval, not on the site)</span>}
              </h4>
              <p className="mt-2 leading-relaxed text-fg">{p.problem || draft}</p>
            </div>
          )}
          <div>
            <h4 className="label text-fg-subtle">My role</h4>
            <p className="mt-2 leading-relaxed text-fg">{p.role}</p>
          </div>
        </div>
      </div>

      <h4 className="label mt-12 text-fg-subtle">How it worked</h4>
      <p className="mb-8 mt-2 max-w-3xl leading-relaxed text-fg">{summary}</p>
      {open && Demo && <Demo />}
      <ol className={cx("mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-2", parts.length === 4 ? "lg:grid-cols-4" : parts.length === 3 && "lg:grid-cols-3")}>
        {parts.map((b, i) => (
          <li key={b} className="border-t border-border pt-4 text-[0.93rem] leading-relaxed text-fg-muted">
            <span aria-hidden className="mb-1.5 block font-mono text-xs text-accent">
              {String(i + 1).padStart(2, "0")}
            </span>
            {b}
          </li>
        ))}
      </ol>

      <div className="mt-10 grid gap-x-12 gap-y-7 lg:grid-cols-[1.6fr_1fr]">
        {p.result && (
          <div>
            <h4 className="label text-success">Result</h4>
            <p className="mt-2 max-w-3xl font-medium leading-relaxed text-fg">{p.result}</p>
          </div>
        )}
        <div>
          <h4 className="label text-fg-subtle">Stack</h4>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {p.tags.map((t) => (
              <li key={t} className="rounded-md border border-border bg-surface px-2 py-1 font-mono text-[0.7rem] text-fg-muted">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-2">
        <a href="#contact" className={btnPrimary}>
          Ask me about this project
        </a>
        <a href="#projects" className={btnGhost}>
          All projects
        </a>
        <a href={`#projects/${next.id}`} className={btnGhost}>
          Next: {next.shortTitle}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </a>
      </div>
    </article>
  );
}
