import type { Project } from "@/lib/site";
import SprintBoard from "./SprintBoard";
import { btnPrimary } from "./ui";

/**
 * DRAFT, waiting for Amay's approval. Shown while developing only, never in the built
 * site. Once approved, move it to portfolioData.json and drop the condition below.
 */
const PROBLEM_DRAFT = "Sprint reports were put together by hand, and engineering and leadership had no single live view of delivery.";

/** The PMO Tracker case study: problem, role, how it worked (with the interactive board), result, stack. */
export default function PmoTracker({ project: p }: { project: Project }) {
  const [summary, ...parts] = p.bullets;
  return (
    <article id={`projects/${p.id}`} aria-labelledby="pmo-title" className="mb-20 scroll-mt-24 sm:mb-24">
      <div className="grid gap-x-12 gap-y-7 lg:grid-cols-2" data-reveal>
        <header>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="font-medium text-accent">{p.subtitle}</span>
            <span aria-hidden className="text-fg-subtle">/</span>
            <span className="text-fg-subtle">{p.dates}</span>
            <span aria-hidden className="text-fg-subtle">/</span>
            <span className="text-fg-subtle">{p.association}</span>
          </p>
          <h3 id="pmo-title" className="mt-2.5 max-w-xl font-display text-[clamp(1.5rem,1.15rem+1.4vw,2.15rem)] font-semibold leading-tight tracking-tight text-fg">
            {p.title}
          </h3>
        </header>
        <div className="space-y-5">
          {process.env.NODE_ENV === "development" && (
            <div className="rounded-lg outline-1 outline-offset-8 outline-dashed outline-warning">
              <h4 className="label text-fg-subtle">
                Problem <span className="text-warning">(draft for approval, not on the site)</span>
              </h4>
              <p className="mt-2 leading-relaxed text-fg">{PROBLEM_DRAFT}</p>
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
      <SprintBoard />
      <ol className="mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-4" data-reveal>
        {parts.map((b, i) => (
          <li key={b} className="border-t border-border pt-4 text-[0.93rem] leading-relaxed text-fg-muted">
            <span aria-hidden className="mb-1.5 block font-mono text-xs text-accent">
              {String(i + 1).padStart(2, "0")}
            </span>
            {b}
          </li>
        ))}
      </ol>

      <div className="mt-10 grid gap-x-12 gap-y-7 lg:grid-cols-[1.6fr_1fr]" data-reveal>
        <div>
          <h4 className="label text-success">Result</h4>
          <p className="mt-2 max-w-3xl font-medium leading-relaxed text-fg">{p.result}</p>
        </div>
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
      <a href="#contact" className={`${btnPrimary} mt-9`}>
        Ask me about this project
      </a>
    </article>
  );
}
