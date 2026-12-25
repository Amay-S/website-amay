import { hero } from "@/lib/site";
import { Section } from "./ui";

/** Impact numbers, moved out of the hero. Phase 3 adds a 3D instrument for each. */
export default function Impact() {
  const featured = hero.highlights.filter((h) => h.featured);
  return (
    <Section id="impact" eyebrow="Impact" title="Impact in numbers">
      <dl data-reveal className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {featured.map((h) => (
          <div key={h.label} className="kpi-pop relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
            <dt className="label min-h-[2.4em] text-fg-subtle lg:min-h-0">{h.label}</dt>
            <dd className="mt-3 font-display text-[clamp(1.75rem,1.4rem+1.2vw,2.5rem)] font-semibold leading-none tracking-tight text-gradient">{h.value}</dd>
            <dd className="mt-2.5 text-xs font-medium text-success">{h.description}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
