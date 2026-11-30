"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { GLOSSARY } from "@/data/stars/glossary";
import { SCOPE_META, type ChartScope, type MutagenType } from "@/lib/engines/ziwei/adapter";
import { MUTAGEN_META, MAJOR_STARS } from "@/data/stars";
import { ENCYCLOPEDIA } from "@/data/stars/encyclopedia";

/**
 * Accessible explainer: opens on hover, keyboard focus or click; Esc closes.
 * Use `term` for a GLOSSARY key, or pass title/body directly.
 */
export function Term({ term, children, title, body, className, testId }: { term?: string; children: ReactNode; title?: string; body?: string; className?: string; testId?: string }) {
  const { p } = useT();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const g = term ? GLOSSARY[term] : undefined;
  const heading = title ?? (g ? p(g.term) : "");
  const text = body ?? (g ? p(g.def) : "");

  useEffect(() => {
    if (!pinned) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [pinned]);

  return (
    <span ref={ref} className="relative inline-block" onMouseEnter={() => setOpen(true)} onMouseLeave={() => !pinned && setOpen(false)}>
      <button
        type="button"
        className={clsx("cursor-help border-b border-dotted border-ink2/60 text-left hover:border-lemon", className)}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => !pinned && setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((x) => !x);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            setPinned(false);
          }
        }}
        data-testid={testId}
      >
        {children}
      </button>
      {open && (
        <span role="tooltip" id={id} className="absolute left-0 top-full z-50 mt-1 block w-64 border border-line bg-surface p-2.5 text-left text-[11px] font-normal leading-relaxed text-ink2 shadow-xl">
          {heading && <span className="mb-0.5 block font-serif text-xs text-ink">{heading}</span>}
          {text}
        </span>
      )}
    </span>
  );
}

export const MUTAGEN_VAR: Record<MutagenType, string> = { 禄: "var(--m-lu)", 权: "var(--m-quan)", 科: "var(--m-ke)", 忌: "var(--m-ji)" };
const SCOPE_BORDER: Record<ChartScope, string> = { natal: "solid", decadal: "dashed", age: "double", yearly: "dotted", monthly: "solid", daily: "dashed", hourly: "dotted" };

/** Transformation chip: colour = type, border style + glyph = source scope (never colour alone). */
export function MutagenChip({ type, scope, onClick, active, title }: { type: MutagenType; scope: ChartScope; onClick?: () => void; active?: boolean; title?: string }) {
  const { t, p } = useT();
  const label = `${p(SCOPE_META[scope].mutagenLabel)} · ${MUTAGEN_META[type].zh} · ${p(MUTAGEN_META[type].metaphor)}`;
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onClick(); } } : {})}
      title={title ?? label}
      aria-label={title ?? label}
      className={clsx("ml-0.5 inline-flex items-center whitespace-nowrap px-0.5 font-mono text-[9px] leading-[1.15]", active && "outline outline-1 outline-lemon")}
      style={{ color: MUTAGEN_VAR[type], borderColor: MUTAGEN_VAR[type], borderWidth: scope === "age" ? 3 : 1, borderStyle: SCOPE_BORDER[scope], opacity: scope === "monthly" || scope === "daily" || scope === "hourly" ? 0.85 : 1 }}
    >
      <span className="mr-px opacity-75">{t(SCOPE_META[scope].symbol, SCOPE_META[scope].short.en)}</span>
      {type}
    </Comp>
  );
}

const ENC_EN: Record<string, string> = Object.fromEntries(ENCYCLOPEDIA.map((e) => [e.zh, e.en.split(" (")[0]]));

/**
 * Display name. English uses the encyclopedia's pinyin names; stars without one keep
 * their Chinese name (iztro's own English labels for minor stars are not standard terms).
 */
export function starName(zh: string, _en: string, lang: "zh" | "en") {
  if (lang === "zh") return zh;
  return ENC_EN[zh] ?? MAJOR_STARS[zh]?.en.split(" (")[0] ?? zh;
}

export function ScopeLegend() {
  const { t, p } = useT();
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-ink2">
      {(["禄", "权", "科", "忌"] as MutagenType[]).map((m) => (
        <span key={m} className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2" style={{ background: MUTAGEN_VAR[m] }} aria-hidden />
          {m} {p(MUTAGEN_META[m].metaphor).split("（")[0]}
        </span>
      ))}
      <span className="w-full" />
      {(["natal", "decadal", "age", "yearly", "monthly"] as ChartScope[]).map((s) => (
        <span key={s} className="inline-flex items-center gap-1">
          <MutagenChip type="科" scope={s} title={p(SCOPE_META[s].mutagenLabel)} />
          {t(SCOPE_META[s].zh, SCOPE_META[s].en)}
        </span>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs, label, testId, size = "md" }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string }[]; label: string; testId?: string; size?: "sm" | "md" }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-0.5 border-b border-line" data-testid={testId}>
      {tabs.map((tb) => (
        <button
          key={tb.id}
          type="button"
          role="tab"
          aria-selected={value === tb.id}
          onClick={() => onChange(tb.id)}
          className={clsx("-mb-px border-b-2 px-2.5 transition-colors", size === "sm" ? "py-1 text-[11px]" : "py-1.5 text-xs", value === tb.id ? "border-lemon text-lemon" : "border-transparent text-ink2 hover:text-ink")}
        >
          {tb.label}
        </button>
      ))}
    </div>
  );
}
