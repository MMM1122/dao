"use client";

import clsx from "clsx";
import { useId, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { useT } from "@/lib/i18n";

/* ───────── Button ───────── */
type Variant = "default" | "primary" | "ghost" | "danger";
export function Button({
  variant = "default",
  size = "md",
  className,
  active,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; active?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      aria-pressed={active === undefined ? undefined : active}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap border transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" ? "h-7 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
        variant === "default" && "border-line bg-transparent text-ink hover:border-gold hover:text-gold",
        variant === "primary" && "border-gold bg-gold/10 text-gold hover:bg-gold/20",
        variant === "ghost" && "border-transparent text-ink2 hover:text-ink",
        variant === "danger" && "border-line text-danger hover:border-danger",
        active && "!border-lemon !text-lemon bg-lemon-soft",
        className,
      )}
    />
  );
}

/* ───────── Panel ───────── */
export function Panel({
  title,
  kicker,
  actions,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: ReactNode;
  kicker?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section id={id} className={clsx("min-w-0 border border-line bg-bg2/60", className)}>
      {(title || actions || kicker) && (
        <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
          <div className="min-w-0 flex-1">
            {kicker && <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink2">{kicker}</div>}
            {title && <h2 className="truncate text-sm font-medium text-ink">{title}</h2>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
        </header>
      )}
      <div className={clsx("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ───────── Slider ───────── */
export function Slider({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
  format,
  hint,
  testId,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
  testId?: string;
}) {
  const id = useId();
  return (
    <div className="space-y-0.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs text-ink2">
          {label}
        </label>
        <span className="font-mono text-xs text-ink tabular-nums">{format ? format(value) : value.toFixed(Number.isInteger(step) && Number.isInteger(min) ? 0 : step < 0.001 ? 4 : step < 0.01 ? 3 : 2)}</span>
      </div>
      <input
        id={id}
        data-testid={testId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-describedby={hint ? id + "-hint" : undefined}
      />
      {hint && (
        <p id={id + "-hint"} className="text-[11px] leading-snug text-ink2/80">
          {hint}
        </p>
      )}
    </div>
  );
}

/* ───────── Select ───────── */
export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  testId,
  className,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  testId?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={clsx("space-y-1", className)}>
      <label htmlFor={id} className="block text-xs text-ink2">
        {label}
      </label>
      <select
        id={id}
        data-testid={testId}
        value={String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          const found = options.find((o) => String(o.value) === raw);
          if (found) onChange(found.value);
        }}
        className="h-9 w-full border border-line bg-bg px-2 text-sm text-ink"
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* ───────── Segmented / Tabs ───────── */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  testId,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  testId?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap border border-line" data-testid={testId}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={clsx(
              "h-8 px-3 text-xs transition-colors",
              active ? "bg-lemon-soft text-lemon" : "text-ink2 hover:text-ink",
            )}
          >
            {active && <span aria-hidden>▸ </span>}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ───────── Epistemic labels ─────────
   Every claim in the app is tagged with what kind of thing it is. */
export type Epistemic = "traditional" | "model" | "analogy" | "empirical" | "speculative" | "observation" | "hypothesis" | "simulation" | "philosophy";

const EPI: Record<Epistemic, { glyph: string; zh: string; en: string; cls: string }> = {
  traditional: { glyph: "傳", zh: "传统规则", en: "Traditional Rule", cls: "text-gold border-gold/50" },
  model: { glyph: "∑", zh: "数学模型", en: "Mathematical Model", cls: "text-green border-green/60" },
  analogy: { glyph: "≈", zh: "创意类比", en: "Creative Analogy", cls: "text-ink2 border-line" },
  empirical: { glyph: "◎", zh: "实证研究", en: "Empirical Research", cls: "text-ink border-ink2/60" },
  speculative: { glyph: "？", zh: "思辨哲学", en: "Speculative Philosophy", cls: "text-ink2 border-dashed border-ink2/60" },
  observation: { glyph: "◉", zh: "历史观察", en: "Historical Observation", cls: "text-[var(--s4)] border-[var(--s4)]/60" },
  hypothesis: { glyph: "H", zh: "研究假设", en: "Research Hypothesis", cls: "text-ink border-dashed border-gold/60" },
  simulation: { glyph: "∿", zh: "数学模拟", en: "Mathematical Simulation", cls: "text-green border-green/60" },
  philosophy: { glyph: "道", zh: "传统哲学", en: "Traditional Philosophy", cls: "text-gold border-gold/50" },
};

export function Tag({ kind, className }: { kind: Epistemic; className?: string }) {
  const { t } = useT();
  const e = EPI[kind];
  return (
    <span
      className={clsx("inline-flex items-center gap-1 border px-1.5 py-[1px] font-mono text-[10px] tracking-wider", e.cls, className)}
      title={t(e.zh, e.en)}
    >
      <span aria-hidden>{e.glyph}</span>
      {t(e.zh, e.en)}
    </span>
  );
}

/* ───────── Stat ───────── */
export function Stat({ label, value, sub, highlight }: { label: string; value: ReactNode; sub?: ReactNode; highlight?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-ink2">{label}</div>
      <div className={clsx("font-mono text-lg tabular-nums", highlight ? "text-lemon" : "text-ink")}>{value}</div>
      {sub && <div className="text-[11px] text-ink2">{sub}</div>}
    </div>
  );
}

/* ───────── Code / log block ───────── */
export function Mono({ children, className, maxH }: { children: ReactNode; className?: string; maxH?: string }) {
  return (
    <pre
      className={clsx("overflow-auto whitespace-pre-wrap break-words border border-line bg-bg p-3 font-mono text-[11.5px] leading-relaxed text-ink2", className)}
      style={maxH ? { maxHeight: maxH } : undefined}
      tabIndex={0}
    >
      {children}
    </pre>
  );
}

/* ───────── Empty state ───────── */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-line px-6 py-10 text-center">
      <div aria-hidden className="font-serif text-2xl text-ink2/60">∅</div>
      <div className="text-sm text-ink">{title}</div>
      {children && <div className="max-w-md text-xs leading-relaxed text-ink2">{children}</div>}
    </div>
  );
}

/* ───────── Callout / Limitations ───────── */
export function Limitations({ items }: { items: string[] }) {
  const { t } = useT();
  return (
    <aside className="border-l-2 border-gold/60 bg-gold/5 px-4 py-3 text-xs leading-relaxed text-ink2" aria-label={t("局限说明", "Limitations")}>
      <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.25em] text-gold">{t("局限 · LIMITATIONS", "LIMITATIONS")}</div>
      <ul className="space-y-1">
        {items.map((x, i) => (
          <li key={i}>— {x}</li>
        ))}
      </ul>
    </aside>
  );
}

/* ───────── Toast-like inline flash ───────── */
export function useFlash(): [string | null, (m: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 2200);
  };
  return [msg, flash];
}

export function Flash({ msg }: { msg: string | null }) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
      {msg && <div className="border border-lemon/50 bg-surface px-4 py-2 text-xs text-ink shadow-lg">{msg}</div>}
    </div>
  );
}

export function Checkbox({ label, checked, onChange, testId }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; testId?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-2 text-xs text-ink2">
      <input id={id} data-testid={testId} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-[var(--gold)]" />
      <span>{label}</span>
    </label>
  );
}
