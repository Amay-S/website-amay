import { hero } from "@/lib/site";
import ImpactObject from "./ImpactObject";
import { Container, Eyebrow, cx } from "./ui";

/**
 * Desktop places, one per number: text on the outside, object on the inside, and the
 * core in the middle column between all four.
 */
const PLACES = [
  { text: "lg:col-start-1 lg:row-start-1", object: "lg:col-start-2 lg:row-start-1" },
  { text: "lg:col-start-5 lg:row-start-1", object: "lg:col-start-4 lg:row-start-1" },
  { text: "lg:col-start-1 lg:row-start-2", object: "lg:col-start-2 lg:row-start-2" },
  { text: "lg:col-start-5 lg:row-start-2", object: "lg:col-start-4 lg:row-start-2" },
];

/** Impact numbers: real text, each beside a 3D object that counts it out (src/three/impact.ts). */
export default function Impact() {
  const featured = hero.highlights.filter((h) => h.featured);
  return (
    <section id="impact" aria-labelledby="impact-title" className="relative py-16 sm:py-20 lg:pb-24 lg:pt-14">
      <Container>
        <header data-reveal data-impact="text" className="w-fit">
          <Eyebrow>Impact</Eyebrow>
          <h2 id="impact-title" className="mt-4 font-display text-h2 font-semibold text-fg">
            Impact in numbers
          </h2>
        </header>

        <ul className="relative mt-6 lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1.6fr)_minmax(0,1.1fr)] lg:grid-rows-2 lg:gap-x-4 lg:gap-y-6">
          <li aria-hidden data-impact="home" className="pointer-events-none absolute inset-0 lg:static lg:col-start-3 lg:row-span-2 lg:row-start-1" />
          {featured.map((h, i) => (
            <li
              key={h.label}
              className="flex min-h-[78svh] flex-col justify-center sm:grid sm:min-h-0 sm:grid-cols-2 sm:items-center sm:gap-x-8 sm:py-6 short:min-h-[92svh] lg:contents"
            >
              <div data-reveal data-impact="text" className={cx("order-2 flex w-fit flex-col lg:self-center", PLACES[i].text)}>
                <p className="text-base font-medium text-fg-muted lg:text-sm xl:text-base">{h.label}</p>
                <p className="order-first mb-2 whitespace-nowrap font-display text-[clamp(3.5rem,17vw,4.5rem)] font-semibold leading-none tracking-tight text-gradient sm:text-[4.25rem] lg:text-[clamp(2.75rem,3.5vw,3.75rem)]">
                  {h.value}
                </p>
                <p className="mt-1.5 text-sm font-medium text-success">{h.description}</p>
              </div>
              <ImpactObject index={i} className={cx("order-1 h-[min(50svh,420px)] short:h-[82svh] lg:h-[clamp(240px,37svh,350px)]", PLACES[i].object)} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
