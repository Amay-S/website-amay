import { hero } from "@/lib/site";
import FocusArc from "./FocusArc";
import { Section } from "./ui";

export default function About() {
  return (
    <Section id="about" eyebrow="About" title="Where product vision meets engineering execution">
      <div data-reveal className="grid gap-x-14 gap-y-5 lg:grid-cols-2">
        {hero.about.map((p, i) => (
          <p key={i} className={i === 0 ? "max-w-[65ch] text-lead text-fg" : "max-w-[65ch] text-lead text-fg-muted"}>
            {p}
          </p>
        ))}
      </div>
      <div className="mt-12 lg:mt-14">
        <FocusArc />
      </div>
    </Section>
  );
}
