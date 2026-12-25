import { Lock, RotateCcw } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { cx } from "../ui";

export const demoButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors duration-200 disabled:cursor-default disabled:opacity-45 aria-disabled:cursor-default aria-disabled:opacity-45";
export const demoButtonPlain = cx(demoButton, "border-border-strong bg-surface text-fg enabled:hover:border-fg-subtle enabled:hover:bg-surface-2");
export const demoButtonMain = cx(demoButton, "border-fg bg-fg text-bg enabled:hover:opacity-90");

/** A small set of choices, one at a time: real radio buttons, so arrow keys and touch just work. */
export function Choice<T extends string | number>({ legend, name, options, value, onChange }: { legend: string; name: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label mb-2 text-fg-subtle">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={cx(
              "relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border px-3.5 text-sm font-medium transition-colors duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
              value === o.value ? "border-accent bg-accent-soft text-fg" : "border-border-strong bg-surface/70 text-fg-muted hover:text-fg",
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="absolute inset-0 cursor-pointer opacity-0" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Props = {
  /** Text still waiting for approval: marked on the development server only. */
  draft?: boolean;
  /** Extra words after the standard label. */
  note?: string;
  controls?: ReactNode;
  areaRef: Ref<HTMLDivElement>;
  signalRef: Ref<HTMLDivElement>;
  areaLabel: string;
  areaClass?: string;
  areaProps?: React.HTMLAttributes<HTMLDivElement>;
  /** What stands in for the outcome when there is no 3D. */
  signalFallback?: ReactNode;
  children: ReactNode;
  status: string;
  detail: string;
  tone: "plain" | "ready" | "warn";
  actions?: ReactNode;
  onReset: () => void;
  help: string;
  helpId: string;
  /** Read out by screen readers after each action. */
  said: string;
};

/** The frame every interactive project shares: labels, main area, outcome with status and Reset, help. */
export default function DemoFrame({ draft: isDraft, note, controls, areaRef, signalRef, areaLabel, areaClass, areaProps, signalFallback, children, status, detail, tone, actions, onReset, help, helpId, said }: Props) {
  const draft = isDraft && process.env.NODE_ENV === "development";
  return (
    <div className={cx("grid gap-x-8 gap-y-3 short:grid-cols-[minmax(0,1fr)_12rem] lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-12", draft && "outline-1 outline-offset-8 outline-dashed outline-warning")}>
      {draft && <p className="label text-warning short:col-span-2 lg:col-span-2">Draft text for approval (this note shows on the development server only)</p>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 short:col-span-2 lg:col-span-2">
        <p className="text-sm font-medium text-fg">
          Interactive concept, sample data{note && <span className="ml-3 rounded-full border border-border-strong px-2.5 py-1 text-xs text-fg-muted">{note}</span>}
        </p>
        <p className="flex items-center gap-2 text-sm text-fg-muted">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Confidential work. Visuals are conceptual.
        </p>
      </div>
      {controls && <div className="mt-2 flex flex-wrap items-end gap-x-8 gap-y-4 short:col-span-2 lg:col-span-2">{controls}</div>}

      <div ref={areaRef} role="group" aria-label={areaLabel} data-demo="area" {...areaProps} className={cx("relative select-none", areaClass ?? "h-[442px] short:h-[260px] sm:h-[470px] lg:h-[500px]")}>
        {children}
      </div>

      <div className="grid grid-cols-2 items-center gap-4 short:flex short:flex-col short:items-stretch short:justify-center short:gap-2 lg:flex lg:flex-col lg:items-stretch lg:justify-center lg:gap-3">
        <div ref={signalRef} aria-hidden data-demo="signal" className="order-2 h-[200px] short:order-none short:h-[150px] sm:h-[240px] lg:order-none lg:h-[350px]">
          {signalFallback}
        </div>
        <div className="flex min-h-[13.5rem] flex-col justify-center short:min-h-0 sm:min-h-0 lg:block lg:text-center">
          <p data-demo="status" className={cx("font-display text-xl font-semibold transition-colors duration-300 sm:text-2xl", tone === "ready" ? "text-success" : tone === "warn" ? "text-warning" : "text-fg")}>
            {status}
          </p>
          <p data-demo="detail" className="mt-1 text-sm text-fg-muted">
            {detail}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 lg:justify-center">
            {actions}
            <button type="button" onClick={onReset} className={demoButtonPlain}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset
            </button>
          </div>
        </div>
      </div>

      <p id={helpId} className="text-sm text-fg-muted short:col-span-2 lg:col-span-2">
        {help}
      </p>
      <p aria-live="polite" data-demo="said" className="sr-only">
        {said}
      </p>
    </div>
  );
}

/** Eight bars filling up, then closing into one: the outcome without 3D. */
export function Bars({ filled, of, ready }: { filled: number; of: number; ready: boolean }) {
  return (
    <div className={cx("mx-auto flex h-full w-28 flex-col-reverse justify-center transition-[gap] duration-500", ready ? "gap-0" : "gap-1.5")}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={cx("h-3 border transition-colors duration-300", ready ? "border-success bg-success" : i < filled ? "border-accent bg-accent" : "border-border-strong")} />
      ))}
    </div>
  );
}
