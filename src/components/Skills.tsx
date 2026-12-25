import { pmMetrics } from "@/lib/site";
import Metrics from "./Metrics";
import Toolkit from "./Toolkit";
import { Section, Signal } from "./ui";

export default function Skills() {
  return (
    <Section
      id="skills"
      eyebrow="Metrics & skills"
      title="Delivery by the numbers"
      intro="The operating metrics behind my programs, and the toolkit I use to run them."
    >
      {/* ── PM metrics ── */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-fg">PM metrics · delivery & quality</p>
        <Signal tone="success">{pmMetrics.length} indicators</Signal>
      </div>
      <Metrics />

      <Toolkit />
    </Section>
  );
}
