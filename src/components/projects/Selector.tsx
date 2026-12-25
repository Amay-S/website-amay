"use client";

import { Boxes, Mail, Map as MapIcon, MessagesSquare, ScanText, SquareKanban, TrendingUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Project } from "@/lib/site";
import { scene, useScene } from "@/three/store";
import { isLite, useLite } from "@/lib/device";
import { ProjectArt } from "../phone/Art";
import { cx } from "../ui";

const ICONS = [SquareKanban, Mail, ScanText, MessagesSquare, TrendingUp, Boxes, MapIcon];

/**
 * The project selector: plain links under seven 3D objects on a curved row
 * (src/three/gallery.ts). On small screens the row scrolls sideways, natively.
 */
export default function Selector({ projects, active }: { projects: Project[]; active: string }) {
  const box = useRef<HTMLDivElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const lite = useLite();
  const live = useScene((s) => s.live);
  const index = projects.findIndex((p) => p.id === active);

  useEffect(() => {
    scene.set({ gallery: { box: box.current!, items: [...box.current!.querySelectorAll<HTMLElement>("[data-object]")], active: index, hover } });
  }, [index, hover]);
  useEffect(() => () => scene.set({ gallery: null }), []);

  // Keep the open project in the middle of the sideways row (never scrolls the page)
  useEffect(() => {
    const row = box.current!, a = links.current[index];
    if (a && row.scrollWidth > row.clientWidth) row.scrollTo({ left: a.offsetLeft + a.offsetWidth / 2 - row.clientWidth / 2, behavior: isLite() ? "instant" : "smooth" });
  }, [index]);

  function onKeyDown(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const at = links.current.findIndex((a) => a === document.activeElement);
    links.current[Math.min(projects.length - 1, Math.max(0, at + step))]?.focus();
  }

  return (
    <nav aria-label="Choose a project" className="-mx-5 mb-14 sm:-mx-8 sm:mb-16 lg:mx-0">
      <div ref={box} onKeyDown={onKeyDown} className="relative overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
        <ul className="flex w-max snap-x px-[calc(50vw-5rem)] lg:grid lg:w-auto lg:grid-cols-7 lg:px-0">
          {projects.map((p, i) => {
            const on = i === index, Icon = ICONS[i];
            return (
              <li key={p.id} className="w-40 shrink-0 snap-center lg:w-auto">
                <a
                  ref={(el) => {
                    links.current[i] = el;
                  }}
                  href={`#projects/${p.id}`}
                  aria-current={on ? "true" : undefined}
                  draggable={false}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(i)}
                  onBlur={() => setHover(null)}
                  className="block rounded-2xl px-1.5 pb-3 pt-1 text-center -outline-offset-2"
                >
                  <span data-object aria-hidden className="grid h-36 place-items-center lg:h-40">
                    {lite ? <ProjectArt index={i} on={on} /> : !live && <Icon className={cx("h-10 w-10", on ? "text-accent" : "text-fg-subtle")} strokeWidth={1.25} />}
                  </span>
                  <span className={cx("block text-sm font-semibold transition-colors duration-200", on || hover === i ? "text-fg" : "text-fg-muted")}>{p.shortTitle}</span>
                  <span className="mt-0.5 block text-xs text-fg-subtle">{p.dates.split(" – ").pop()}</span>
                  <span aria-hidden className={cx("mx-auto mt-2.5 block h-0.5 rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width,opacity] duration-300", on ? "w-10 opacity-100" : "w-0 opacity-0")} />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
