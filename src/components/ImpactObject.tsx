"use client";

import { useEffect, useRef } from "react";
import { useLite } from "@/lib/device";
import { scene, useScene } from "@/three/store";
import Loop from "./Loop";

/** What each object shows, for anyone who cannot see it. */
const PICTURE = [
  "Forty glowing nodes in four teams of ten, joined at the center",
  "A track of 28 days launching one capsule each week",
  "A rack of 20 servers with the idle ones powered down",
  "A signal line with four breaks becoming steady, with one break repaired",
];

/** The place on the page where one 3D object is drawn. The first one also tells the canvas about the whole section. */
export default function ImpactObject({ index, className }: { index: number; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lite = useLite();
  const failed = useScene((s) => s.failed);

  useEffect(() => {
    if (index) return;
    const all = (kind: string) => [...ref.current!.closest("section")!.querySelectorAll<HTMLElement>(`[data-impact="${kind}"]`)];
    scene.set({ impact: { home: all("home")[0], cells: all("object") } });
    return () => scene.set({ impact: null });
  }, [index]);

  return (
    <div ref={ref} data-impact="object" className={className}>
      <div role="img" aria-label={PICTURE[index]} className="h-full w-full">
        {lite && (
          <div className="behind h-full w-full">
            <Loop name={`impact-${index + 1}`} />
          </div>
        )}
        {failed && (
          <div
            className="scene-still h-full w-full"
            style={{ "--dark": `url(/impact/${index + 1}-dark.webp)`, "--light": `url(/impact/${index + 1}-light.webp)` } as React.CSSProperties}
          />
        )}
      </div>
    </div>
  );
}
