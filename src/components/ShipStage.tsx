"use client";

import { useEffect, useRef } from "react";
import { scene, useScene } from "@/three/store";
import { useLite } from "@/lib/device";
import Loop from "./Loop";
import { cx } from "./ui";

/** What the core is showing, for anyone who cannot see it. */
const PICTURE = [
  "loose requirements gathering into a dim core",
  "the pieces lined up in four ordered lanes, lighting up sprint by sprint",
  "modules locking into place around the core",
  "a scan passing through the core and turning checked modules green",
  "four finished small cores leaving a brightly lit core",
  "bars measuring results around a steady core",
];

/**
 * The place beside the panel where the release core settles. It only tells the
 * canvas where to compose; dragging sideways spins the core, as in the hero.
 */
export default function ShipStage() {
  const ref = useRef<HTMLDivElement>(null);
  const x = useRef<number | null>(null);
  const stage = useScene((s) => s.shipStage);
  const lite = useLite();
  const failed = useScene((s) => s.failed);

  useEffect(() => {
    scene.set({ shipEl: ref.current });
    return () => scene.set({ shipEl: null });
  }, []);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Release core: ${PICTURE[stage]}`}
      onPointerDown={(e) => (x.current = e.clientX)}
      onPointerMove={(e) => {
        if (x.current === null) return;
        const dx = e.clientX - x.current;
        x.current = e.clientX;
        scene.mutate((s) => (s.spinVelocity = dx * 0.006));
      }}
      onPointerUp={() => (x.current = null)}
      onPointerLeave={() => (x.current = null)}
      onPointerCancel={() => (x.current = null)}
      className={cx(
        "h-full w-full touch-pan-y select-none short:top-20 short:h-[76svh] lg:top-24 lg:h-[min(100svh-8rem,660px)]",
        !failed && !lite && "short:sticky lg:sticky", // sticky would lift the still above the page tint
      )}
    >
      {/* Phones: a film of the stage, with the next one already waiting */}
      {lite && (
        <div className="ship-loop behind h-full w-full">
          <Loop name={`ship-${stage + 1}`} next={`ship-${((stage + 1) % PICTURE.length) + 1}`} />
        </div>
      )}
      {/* Without WebGL: a still of the same stage. Only one theme's image is ever fetched. */}
      {failed && (
        <div
          className="scene-still h-full w-full"
          style={{ "--dark": `url(/ship/${stage + 1}-dark.webp)`, "--light": `url(/ship/${stage + 1}-light.webp)` } as React.CSSProperties}
        />
      )}
    </div>
  );
}
