"use client";

import { ArrowUpRight, GraduationCap, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { plural, site } from "@/lib/site";
import type { HonoursData } from "@/three/projects/honours";
import { useLite } from "@/lib/device";
import { Gem, Scene } from "./draw";
import { useDemo } from "./projects/useDemo";
import { ExternalLink, Section, Signal, cx } from "./ui";

const { active, inProgress } = site.certifications;
const edu = site.education;
const issuers = new Set(active.map((c) => c.issuer)).size;

type Medal = { name: string; issuer: string; logo: string | null; url?: string; open?: boolean; note?: string };
const medals: Medal[] = [
  ...active.map((c) => ({ name: c.name, issuer: c.issuer, logo: c.logo, url: c.credentialUrl })),
  ...inProgress.map((c) => ({ name: c.name, issuer: c.issuer.replace(" (PMI)", ""), logo: c.logo, open: true })),
  { name: edu.degree, issuer: edu.institution, logo: null, note: edu.years },
];
const EDU = medals.length - 1;
const data = { open: medals.map((m) => !!m.open), logos: medals.map((m) => m.logo) };

/** Medallions of glass and metal. Each one is a button that turns over to its issuer and verification link. */
export default function Credentials() {
  const [flipped, setFlipped] = useState<number | null>(null);
  const { mode, area, signal, label } = useDemo("credentials", medals.length * 2, { flipped, ...data } satisfies HonoursData, "credentials");

  const lite = useLite();

  const medal = (i: number) => {
    const m = medals[i], on = flipped === i;
    return (
      <div className="relative mx-auto aspect-square w-full max-w-[10.5rem]">
        <button
          ref={label(i)}
          type="button"
          aria-pressed={on}
          aria-label={`${m.name}: turn over`}
          onClick={() => setFlipped(on ? null : i)}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.dataset.tx = (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2);
            e.currentTarget.dataset.ty = (1 - ((e.clientY - r.top) / r.height) * 2).toFixed(2);
          }}
          onPointerLeave={(e) => {
            delete e.currentTarget.dataset.tx;
            delete e.currentTarget.dataset.ty;
          }}
          className="absolute inset-0 grid place-items-center rounded-full"
        >
          {lite && (
            <Scene className="medal" data-turned={on} data-open={m.open}>
              <span>
                {m.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- static export; pre-sized WebP
                  <img src={m.logo} alt="" width={88} height={88} loading="lazy" className={cx("h-[62%] w-[62%] object-contain", m.open && "opacity-75")} />
                ) : (
                  <GraduationCap className="h-[45%] w-[45%] text-[#1d4ed8]" strokeWidth={1.5} />
                )}
                <i className="sheen" style={{ animationDelay: `${i * 700}ms` }} />
              </span>
              <span />
            </Scene>
          )}
          {!lite && mode === "css" && (
            <span className={cx("grid h-full w-full place-items-center rounded-full border-4", m.open ? "border-dashed border-border-strong" : "border-accent", on ? "bg-surface" : "bg-logo-plate")}>
              {!on && (m.logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- static export; pre-sized WebP
                <img src={m.logo} alt="" width={80} height={80} className={cx("h-[52%] w-[52%] object-contain", m.open && "opacity-60")} />
              ) : (
                <GraduationCap className="h-[45%] w-[45%] text-[#1d4ed8]" strokeWidth={1.5} aria-hidden />
              ))}
            </span>
          )}
        </button>
        {/* The words on the back */}
        <div ref={label(medals.length + i)} className={cx("pointer-events-none absolute inset-[13%] flex flex-col items-center justify-center text-center", lite && "transition-[opacity,visibility] duration-200", lite && (on ? "delay-300" : "opacity-0"), !on && "invisible")}>
          <p className="text-[0.8rem] font-semibold leading-tight text-fg">{m.issuer}</p>
          {m.url && (
            <ExternalLink href={m.url} aria-label={`View credential: ${m.name}`} className="pointer-events-auto inline-flex min-h-11 items-center gap-1 whitespace-nowrap text-[0.78rem] font-medium text-accent hover:underline">
              View credential
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </ExternalLink>
          )}
          {m.open && <p className="mt-1.5 text-[0.78rem] font-medium text-warning">In progress</p>}
          {m.note && <p className="mt-1.5 text-[0.78rem] text-fg-muted">{m.note}</p>}
        </div>
      </div>
    );
  };
  const badge = (open?: boolean) => (
    <p className={cx("mt-2 inline-flex items-center gap-1 label", open ? "text-warning" : "text-success")}>
      {!open && <ShieldCheck className="h-3 w-3" aria-hidden />}
      {open ? "In progress" : "Verified"}
    </p>
  );
  const card = (i: number) => (
    <article key={medals[i].name} className="text-center">
      {medal(i)}
      <h4 className="mx-auto mt-4 max-w-[13rem] text-balance font-display text-[0.95rem] font-semibold leading-snug text-fg">{medals[i].name}</h4>
      {badge(medals[i].open)}
    </article>
  );

  return (
    <Section
      id="credentials"
      eyebrow="Credentials"
      title="Certifications & education"
      intro={`${plural(active.length, "active certification")} across AWS, Microsoft Azure, and the FinOps Foundation.`}
    >
      <div ref={area} data-section="area" className="relative grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-8 lg:gap-y-7">
        <div className="col-span-full flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-fg">Certifications · {plural(issuers, "issuer")}</h3>
          <Signal tone="success">{active.length} verified</Signal>
          <p className="w-full text-sm text-fg-muted">
            Select a medallion to turn it over.
          </p>
        </div>
        {active.map((_, i) => card(i))}

        {/* The core docks beside the last one, or between the two groups on wide screens */}
        <div className="grid place-items-center lg:col-start-3 lg:row-start-4">
          <div ref={signal} aria-hidden className={cx("pointer-events-none h-24 w-24 lg:h-[7.5rem] lg:w-[7.5rem]", mode !== "css" && "-mt-20 lg:mt-0")}>{lite && <Scene className="grid h-full place-items-center"><Gem className="hover-gem relative w-[4.5rem]" /></Scene>}</div>
        </div>

        <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-6 lg:col-span-2 lg:row-start-3 lg:mt-6">
          <h3 className="text-sm font-semibold text-fg">In progress</h3>
          <Signal tone="warning">{inProgress.length} underway</Signal>
        </div>
        {inProgress.map((_, i) => (
          <div key={i} className="lg:row-start-4">
            {card(active.length + i)}
          </div>
        ))}

        <div className="col-span-full flex items-center justify-between gap-4 border-t border-border pt-6 lg:col-span-2 lg:col-start-4 lg:row-start-3 lg:mt-6">
          <h3 className="text-sm font-semibold text-fg">Education</h3>
          <span className="font-mono text-xs text-fg-muted">{edu.years}</span>
        </div>
        <article className="col-span-full grid items-start gap-x-8 gap-y-5 sm:grid-cols-[10.5rem_1fr] lg:col-span-2 lg:col-start-4 lg:row-start-4 lg:grid-cols-2">
          {medal(EDU)}
          <div className="text-center sm:text-left">
            <p className="label text-fg-subtle">{edu.location}</p>
            <h4 className="mt-1.5 font-display text-base font-semibold leading-snug text-fg">{edu.institution}</h4>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="label text-fg-subtle">Degree</dt>
                <dd className="mt-0.5 font-medium text-fg">{edu.degree}</dd>
              </div>
              <div>
                <dt className="label text-fg-subtle">Minor</dt>
                <dd className="mt-0.5 font-medium text-fg">{edu.minor}</dd>
              </div>
            </dl>
          </div>
        </article>
        <div className="col-span-full flex flex-wrap items-center justify-center gap-x-4 gap-y-2.5 sm:justify-start lg:justify-end">
          <p className="label text-fg-subtle">Relevant coursework</p>
          <ul className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
            {edu.coursework.map((c) => (
              <li key={c} className="rounded-md border border-border bg-surface-2 px-2 py-1 font-mono text-[0.7rem] text-fg-muted">
                {c}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
