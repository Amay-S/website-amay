"use client";

import { Play } from "lucide-react";
import { useEffect, useState } from "react";
import { type EtlData, etlLayout, lane, MAX, PIECES, times, total } from "@/three/projects/etl";
import { cx } from "../ui";
import DemoFrame, { Bars, Choice, demoButtonMain } from "./DemoFrame";
import { useDemo, usePreview } from "./useDemo";

const COUNTS = Array.from({ length: MAX }, (_, i) => i + 1);
const crew = (n: number) => `${n} ${n === 1 ? "worker" : "workers"}`;
const secs = (n: number) => `${total(n).toFixed(1)} s`;

/** PySpark ETL: choose how many workers share the job, run it, and compare how long each run took. */
export default function PipelineDesk() {
  const [workers, setWorkers] = useState(2);
  const [start, setStart] = useState<number | null>(null);
  const [placed, setPlaced] = useState(0);
  const [done, setDone] = useState(false);
  const [ran, setRan] = useState<number[]>([]);
  const [preview, setPreview] = useState(false);
  const [said, setSaid] = useState("");
  const { mode, live, area, signal, box, label, put, later, stop, calm } = useDemo("etl-pipeline", MAX, { workers, start, done } satisfies EtlData);

  const m = etlLayout(box.w, box.h), running = start !== null && !done, flat = mode === "css";

  useEffect(() => {
    if (!flat || !box.w) return;
    const l = etlLayout(box.w, box.h);
    COUNTS.forEach((_, i) => put(i, l.left + l.laneW / 2, l.lane(i)));
  }, [flat, box, put]);

  function clear() {
    stop();
    setPreview(false);
    setStart(null);
    setPlaced(0);
    setDone(false);
  }

  function run(n: number, quiet = false) {
    stop();
    setDone(false);
    setPlaced(0);
    setWorkers(n);
    const end = () => {
      setPlaced(PIECES);
      setDone(true);
      if (quiet) return;
      setRan((r) => (r.includes(n) ? r : [...r, n]));
      setSaid(`Run complete. ${crew(n)}, ${total(n).toFixed(1)} seconds.`);
    };
    setStart(performance.now());
    if (calm()) return end();
    if (!quiet) setSaid(`Running with ${crew(n)}.`);
    for (let j = 0; j < PIECES; j++) later(times(j, n).land * 1000, () => setPlaced(j + 1));
    later(total(n) * 1000 + 60, end);
  }

  function choose(n: number) {
    clear();
    setWorkers(n);
    setSaid(`${crew(n)}. Ready to run.`);
  }

  // Preview: one run with every worker
  usePreview(live, area, () => {
    setPreview(true);
    setWorkers(MAX);
  }, () => later(900, () => run(MAX, true)));

  function reset() {
    clear();
    setWorkers(2);
    setRan([]);
    setSaid(`Back to the start with ${crew(2)}.`);
  }

  return (
    <DemoFrame
      draft
      controls={
        <>
          <Choice legend="Workers" name="etl-workers" options={COUNTS.map((n) => ({ value: n, label: String(n) }))} value={workers} onChange={choose} />
          <div className="min-w-0">
            <p className="label mb-2 text-fg-subtle">Demo run time by workers</p>
            <ul className="flex min-h-11 items-center gap-3">
              {COUNTS.map((n) => (
                <li key={n} className={cx("w-[4.2rem] text-xs", ran.includes(n) ? "text-fg" : "text-fg-subtle")}>
                  <span className="block font-mono">
                    <span className="sr-only">{crew(n)}: {ran.includes(n) ? "" : "not run yet"}</span>
                    <span aria-hidden className="mr-2 text-fg-subtle">{n}</span>
                    {ran.includes(n) ? secs(n) : ""}
                  </span>
                  <span aria-hidden className="mt-1.5 block h-1 rounded-full bg-border">
                    <span className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: ran.includes(n) ? `${(total(n) / total(1)) * 100}%` : 0 }} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      }
      areaRef={area}
      signalRef={signal}
      areaLabel="Raw sample blocks and four worker lanes"
      areaClass={cx("h-[380px] short:h-[250px] sm:h-[380px] lg:h-[420px]", flat && "demo-css")}
      signalFallback={flat && <Bars filled={Math.floor(placed / 3)} of={PIECES / 3} ready={done} />}
      status={done ? "Run complete" : running ? "Processing" : "Ready to run"}
      detail={done ? `${crew(workers)}, ${secs(workers)}` : running ? `${placed} of ${PIECES} pieces` : crew(workers)}
      tone={done ? "ready" : "plain"}
      actions={
        preview ? (
          <button type="button" className={demoButtonMain} onClick={reset}>
            Try it yourself
          </button>
        ) : (
          <button type="button" className={demoButtonMain} aria-disabled={running} onClick={() => !running && run(workers)}>
            <Play className="h-3.5 w-3.5" aria-hidden />
            {done ? "Run again" : "Run"}
          </button>
        )
      }
      onReset={reset}
      helpId="etl-help"
      help="Choose how many workers share the job, then press Run. Try another number and compare the run times."
      said={said}
    >
      {flat && box.w > 0 && (
        <div aria-hidden>
          <span className="absolute rounded-xl border border-border bg-surface/40" style={{ left: m.pile.x - m.pile.w / 2, top: m.pile.y - m.pile.h / 2, width: m.pile.w, height: m.pile.h }} />
          {Array.from({ length: PIECES }, (_, j) => {
            const o = m.block(Math.floor(j / 4)), qx = ((j % 2) - 0.5) / 2, qy = ((Math.floor(j / 2) % 2) - 0.5) / 2;
            const x = o.x + qx * o.w * Math.cos(o.r) + qy * o.h * Math.sin(o.r), y = o.y - qx * o.w * Math.sin(o.r) + qy * o.h * Math.cos(o.r);
            return <span key={j} className="absolute border border-border-strong bg-surface-2 transition-opacity duration-300" style={{ left: x - o.w / 4, top: y - o.h / 4, width: o.w / 2, height: o.h / 2, transform: `rotate(${-o.r}rad)`, opacity: j < placed ? 0 : 1 }} />;
          })}
          {COUNTS.map((n, i) => {
            const own = Array.from({ length: PIECES }, (_, j) => j).filter((j) => i < workers && lane(j, workers) === i), got = own.filter((j) => j < placed).length;
            return (
              <span key={n} className={cx("absolute overflow-hidden rounded-lg border", i < workers ? "border-border-strong bg-surface-2" : "border-border opacity-50")} style={{ left: m.left, top: m.lane(i) + 6, width: m.laneW, height: 12 }}>
                <span className={cx("block h-full transition-[width] duration-200", done ? "bg-success" : "bg-accent")} style={{ width: own.length ? `${(got / own.length) * 100}%` : 0 }} />
              </span>
            );
          })}
        </div>
      )}
      {COUNTS.map((n, i) => (
        <button
          key={n}
          ref={label(i)}
          type="button"
          aria-pressed={i < workers}
          aria-label={`Use ${crew(n)}`}
          aria-describedby="etl-help"
          onClick={() => choose(n)}
          style={{ width: m.laneW, height: m.laneH * 0.88, visibility: "hidden" }}
          className="absolute left-0 top-0 flex items-start justify-end rounded-xl px-2 text-xs font-medium text-fg-subtle transition-colors hover:text-fg aria-pressed:text-fg-muted sm:pt-1"
        >
          Worker {n}
        </button>
      ))}
    </DemoFrame>
  );
}
