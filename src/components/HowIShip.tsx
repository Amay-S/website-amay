import DeliveryConsole from "./DeliveryConsole";
import { Section } from "./ui";

/** "How I ship", moved out of the hero. Phase 3 connects each stage to the 3D core. */
export default function HowIShip() {
  return (
    <Section id="how-i-ship" eyebrow="How I ship" title="Six stages, from PRD to production">
      <div data-reveal className="max-w-2xl">
        <DeliveryConsole />
      </div>
    </Section>
  );
}
