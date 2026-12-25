import Link from "next/link";
import { ArrowRight, FileText, MapPin } from "lucide-react";
import { hero } from "@/lib/site";
import HeroStage from "./HeroStage";
import { Container, ExternalLink, GitHubIcon, LinkedInIcon, btnPrimary, btnSecondary } from "./ui";

/**
 * Hero / Discover. Text is plain server-rendered HTML, visible immediately
 * (no reveal animation, so it is the fastest paint). The 3D delivery network
 * composes itself against <HeroStage> and fades out behind this text.
 */
export default function Hero() {
  return (
    <section id="top" aria-label="Introduction" className="relative overflow-x-clip pt-20 sm:pt-28 short:pt-20 lg:flex lg:min-h-[100svh] lg:items-center lg:pt-16">
      <Container className="grid items-center gap-2 short:grid-cols-12 lg:grid-cols-12 lg:gap-6">
        <div id="hero-text" className="relative flex min-w-0 flex-col items-start short:col-span-7 lg:col-span-5 lg:py-24 lg:short:py-4">
          <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1.5 text-xs font-medium text-fg-muted shadow-sm backdrop-blur">
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
            <span className="truncate">
              {hero.currentRole.title} at <span className="text-fg">{hero.currentRole.company}</span>
            </span>
          </p>

          <h1 className="mt-4 sm:mt-6 font-display text-display font-semibold text-fg short:mt-3 short:text-[2.5rem]">{hero.name}</h1>

          <p className="mt-3 max-w-[24ch] sm:mt-5 short:mt-2 short:text-xl font-display text-[clamp(1.35rem,1.05rem+1.2vw,2rem)] font-medium leading-snug tracking-tight text-fg">
            I turn product vision into reliable, shipped <span className="text-gradient">AI and FinOps software.</span>
          </p>

          <p className="mt-3 max-w-[52ch] text-base text-fg-muted sm:mt-5 sm:text-lead short:order-last">{hero.intro}</p>

          <div className="mt-5 flex flex-wrap gap-3 sm:mt-8 short:mt-4">
            <Link href="/#contact" className={btnPrimary}>
              Get in touch
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a href={hero.resumePath} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
              <FileText className="h-4 w-4" aria-hidden />
              View resume
            </a>
          </div>

          <ul className="mt-2 flex flex-wrap items-center gap-x-5 sm:mt-8 short:mt-3 gap-y-2 text-sm text-fg-muted">
            <li className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden />
              {hero.location.replace(", USA", "")}
            </li>
            <li>
              <ExternalLink href={hero.linkedin} className="flex min-h-11 items-center gap-1.5 transition-colors hover:text-fg">
                <LinkedInIcon />
                LinkedIn
              </ExternalLink>
            </li>
            <li>
              <ExternalLink href={hero.github} className="flex min-h-11 items-center gap-1.5 transition-colors hover:text-fg">
                <GitHubIcon />
                GitHub
              </ExternalLink>
            </li>
          </ul>
        </div>

        <div className="h-[min(62svh,480px)] min-w-0 sm:h-[min(66svh,600px)] short:col-span-5 short:h-[80svh] short:self-start lg:col-span-7 lg:h-[min(84svh,780px)]">
          <HeroStage />
        </div>
      </Container>
    </section>
  );
}
