import { pmMetrics } from "@/lib/site";
import Toolkit from "./Toolkit";
import { Console, Section, Signal } from "./ui";

export default function Skills() {
  return (
    <Section
      id="skills"
      eyebrow="Metrics & skills"
      title="Delivery by the numbers"
      intro="The operating metrics behind my programs, and the toolkit I use to run them."
    >
      {/* ── PM metrics ── */}
      <Console
        title="PM metrics · delivery & quality"
        meta={<Signal tone="success">{pmMetrics.length} indicators</Signal>}
        bodyClassName="p-3 sm:p-4"
      >
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {pmMetrics.map((m) => (
            <div key={m.label} className="kpi-pop flex flex-col rounded-xl border border-border bg-surface p-4 sm:p-5">
              <dt className="label min-h-[2.4em] text-fg-subtle lg:min-h-0">{m.label}</dt>
              <dd className="mt-3 font-display text-[clamp(1.75rem,1.4rem+1.2vw,2.4rem)] font-semibold leading-none tracking-tight text-gradient">
                {m.value}
              </dd>
              <dd className="mt-2.5 text-xs font-medium leading-relaxed text-accent">{m.detail}</dd>
            </div>
          ))}
        </dl>
      </Console>

      <Toolkit />
    </Section>
  );
}
