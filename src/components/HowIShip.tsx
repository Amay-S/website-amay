import DeliveryConsole from "./DeliveryConsole";
import ShipStage from "./ShipStage";
import { Container, Eyebrow } from "./ui";

/**
 * "How I ship". The release core leaves the hero and settles beside this panel,
 * changing with each stage. Side by side on desktop and landscape phones;
 * heading, core, panel on everything else.
 */
export default function HowIShip() {
  return (
    <section id="how-i-ship" aria-labelledby="how-i-ship-title" className="relative py-16 sm:py-20 lg:pb-10 lg:pt-24">
      <Container className="grid grid-cols-1 short:grid-cols-12 short:gap-x-6 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-6">
        <header id="how-i-ship-heading" data-reveal className="short:col-span-7 lg:col-span-6">
          <Eyebrow>How I ship</Eyebrow>
          <h2 id="how-i-ship-title" className="mt-4 max-w-2xl font-display text-h2 font-semibold text-fg">
            Six stages, from PRD to production
          </h2>
        </header>
        <div className="my-4 h-[min(40svh,340px)] min-w-0 sm:h-[min(44svh,460px)] short:col-span-5 short:col-start-8 short:row-span-2 short:row-start-1 short:my-0 short:h-auto lg:col-span-6 lg:col-start-7 lg:row-span-2 lg:row-start-1 lg:my-0 lg:h-auto">
          <ShipStage />
        </div>
        <div data-reveal className="min-w-0 short:col-span-7 short:mt-6 lg:col-span-6 lg:mt-12">
          <DeliveryConsole />
        </div>
      </Container>
    </section>
  );
}
