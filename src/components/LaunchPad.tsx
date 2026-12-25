"use client";

import { Rocket } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLite } from "@/lib/device";
import type { LaunchData } from "@/three/projects/launch";
import { Gem, Scene } from "./draw";
import Pad from "./phone/Pad";
import { clock, useDemo } from "./projects/useDemo";
import { btnPrimary, cx } from "./ui";

/** Same numbers as the scene (src/three/projects/launch.ts), kept here so the page does not load the 3D code. */
const FLIGHT = { charge: 0.7, top: 1.55, hold: 2.05, land: 3 };
const REST = 0.52, TOP = 0.2;

/** The core rests over a launch pad. "Ship it" sends it up and back; every way to get in touch stays on the page meanwhile. */
export default function LaunchPad() {
  const [start, setStart] = useState<number | null>(null);
  const [shipped, setShipped] = useState(false);
  const { mode, plain, area, signal, later, calm } = useDemo("contact", 0, { start, shipped } satisfies LaunchData, "contact");
  const lite = useLite();
  const flight = useRef<Animation | null>(null);
  useEffect(() => () => flight.current?.cancel(), []);

  function ship() {
    if (start !== null) return;
    setShipped(false);
    const quiet = calm();
    if (!quiet) {
      // The core follows its dock, so moving the dock flies the core
      const up = -(REST - TOP) * area.current!.clientHeight, at = (s: number) => s / FLIGHT.land;
      flight.current = signal.current!.animate(
        [
          { transform: "translateY(0px)", offset: 0, easing: "ease-in-out" },
          { transform: "translateY(7px)", offset: at(FLIGHT.charge), easing: "cubic-bezier(.5,0,.15,1)" },
          { transform: `translateY(${up}px)`, offset: at(FLIGHT.top), easing: "ease-in-out" },
          { transform: `translateY(${up - 4}px)`, offset: at(FLIGHT.hold), easing: "cubic-bezier(.55,0,.25,1)" },
          { transform: "translateY(0px)", offset: 1 },
        ],
        FLIGHT.land * 1000,
      );
    }
    setStart(clock());
    later(quiet ? 0 : FLIGHT.land * 1000, () => setShipped(true));
    // Ready for another go
    later(quiet ? 400 : (FLIGHT.land + 0.9) * 1000, () => setStart(null));
    later((quiet ? 0 : FLIGHT.land * 1000) + 4500, () => setShipped(false));
  }

  return (
    <div>
      <div ref={area} data-section="area" className={cx("relative", plain ? "h-56" : "h-[19rem] short:h-[15rem] lg:h-[25rem]")}>
        {lite && <Pad flying={start !== null} shipped={shipped} />}
        <div
          ref={signal}
          aria-hidden
          data-section="dock"
          style={{ top: `${REST * 100}%` }}
          className="pointer-events-none absolute left-1/2 grid h-28 w-28 -translate-x-1/2 -translate-y-1/2 place-items-center short:h-20 short:w-20 lg:h-36 lg:w-36"
        >
          {lite && (
            <Scene className={cx("relative grid h-full w-full place-items-center", start !== null && "flame-on")}>
              <i className="flame" />
              <Gem good={shipped} className="hover-gem relative w-[88%]" />
            </Scene>
          )}
          {!lite && mode === "css" && (
            <span className={cx("grid h-20 w-20 place-items-center rounded-full border-2 bg-surface", shipped ? "border-success text-success" : "border-accent text-accent")}>
              <Rocket className="h-8 w-8" />
            </span>
          )}
        </div>
      </div>
      <div className="mt-5 flex min-h-12 flex-col items-center gap-2">
        <button type="button" onClick={ship} aria-disabled={start !== null} className={cx(btnPrimary, start !== null && "opacity-70")}>
          <Rocket className="h-4 w-4" aria-hidden />
          Ship it
        </button>
        <p role="status" data-section="line" className="min-h-[1.5em] text-sm font-medium text-success">
          {shipped && "Shipped."}
        </p>
      </div>
    </div>
  );
}
