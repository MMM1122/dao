"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import type { ReactNode } from "react";
import { useT, type Bilingual } from "@/lib/i18n";
import { LabShell } from "@/components/layout/LabShell";
import type { Epistemic } from "@/components/ui";

export const CIV_ROUTES: { href: string; zh: string; en: string; key: string }[] = [
  { href: "/lab/civilization", zh: "总览", en: "Overview", key: "home" },
  { href: "/lab/civilization/dynamics", zh: "控制台", en: "Control Panel", key: "dynamics" },
  { href: "/lab/civilization/models", zh: "演化模型", en: "Evolution", key: "models" },
  { href: "/lab/civilization/power", zh: "权力", en: "Power", key: "power" },
  { href: "/lab/civilization/narrative", zh: "叙事与信息", en: "Narrative", key: "narrative" },
  { href: "/lab/civilization/governance", zh: "治理", en: "Governance", key: "governance" },
  { href: "/lab/civilization/ai", zh: "AI 与文明", en: "AI", key: "ai" },
  { href: "/lab/civilization/recurrence", zh: "复现", en: "Recurrence", key: "recurrence" },
  { href: "/lab/civilization/history", zh: "历史数据", en: "History", key: "history" },
  { href: "/lab/civilization/counterfactual", zh: "反事实", en: "Counterfactual", key: "counterfactual" },
  { href: "/lab/civilization/research", zh: "研究工作区", en: "Research", key: "research" },
];

export function CivNav() {
  const { t } = useT();
  const path = usePathname();
  return (
    <nav aria-label={t("文明运行时子导航", "Civilization Runtime sections")} className="sticky top-14 z-30 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] gap-0.5 overflow-x-auto px-4 md:px-8">
        <span className="mr-2 shrink-0 self-center font-mono text-[10px] tracking-[0.25em] text-ink2">文明 · CIV</span>
        {CIV_ROUTES.map((r) => {
          const active = path === r.href;
          return (
            <Link key={r.href} href={r.href} aria-current={active ? "page" : undefined} data-testid={`civnav-${r.key}`}
              className={clsx("shrink-0 border-b-2 px-2.5 py-2 text-xs transition-colors", active ? "border-lemon text-lemon" : "border-transparent text-ink2 hover:text-ink")}>
              {t(r.zh, r.en)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function CivShell({ title, subtitle, tags, children, toolbar }: { title: Bilingual; subtitle: Bilingual; tags: Epistemic[]; children: ReactNode; toolbar?: ReactNode }) {
  return (
    <LabShell index="07" title={title} subtitle={subtitle} layer={{ zh: "文明运行时", en: "Civilization Runtime" }} tags={tags} toolbar={toolbar}>
      {children}
    </LabShell>
  );
}

/** Colour roles: knowledge = muted blue, constraints / pressure = muted terracotta. */
export const C = { knowledge: "var(--s4)", pressure: "var(--s1)", resources: "var(--s0)", power: "var(--s2)", info: "var(--s6)", tech: "var(--s3)", lemon: "var(--lemon)" };

export const f2 = (x: number | null | undefined, d = 2) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toFixed(d));
export const pct = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? "—" : `${(100 * x).toFixed(1)}%`);

export function Note({ children, kind = "info" }: { children: ReactNode; kind?: "info" | "warn" | "error" }) {
  return (
    <p role={kind === "error" ? "alert" : undefined} className={clsx("border-l-2 px-3 py-1.5 text-xs leading-relaxed", kind === "info" && "border-line text-ink2", kind === "warn" && "border-gold text-ink2", kind === "error" && "border-danger text-danger")}>
      {children}
    </p>
  );
}

export function Table({ head, rows, testId, dense }: { head: ReactNode[]; rows: ReactNode[][]; testId?: string; dense?: boolean }) {
  return (
    <div className="overflow-x-auto" data-testid={testId}>
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-line text-ink2">{head.map((h, i) => <th key={i} scope="col" className={clsx("font-normal", dense ? "px-1.5 py-1" : "px-2 py-1.5")}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/50">
              {r.map((c, j) => <td key={j} className={clsx("font-mono text-ink", dense ? "px-1.5 py-0.5" : "px-2 py-1")}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function NumberInput({ label, value, onChange, min, max, step = 1, testId }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; testId?: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-ink2">
      {label}
      <input type="number" value={value} min={min} max={max} step={step} data-testid={testId}
        onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange(min !== undefined && max !== undefined ? Math.min(max, Math.max(min, v)) : v); }}
        className="h-7 w-24 border border-line bg-bg px-2 font-mono text-xs text-ink" />
    </label>
  );
}

export function Toggle({ label, checked, onChange, testId }: { label: string; checked: boolean; onChange: (v: boolean) => void; testId?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-ink2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={testId} className="accent-[var(--lemon)]" />
      {label}
    </label>
  );
}

/** Status line for background simulation jobs (worker or main-thread fallback). */
export function JobStatus({ running, done, total, mode, stale, count, testId }: { running: boolean; done: number; total: number; mode: "worker" | "main thread"; stale: boolean; count?: number; testId?: string }) {
  const { t } = useT();
  return (
    <p className="text-[11px] text-ink2" data-testid={testId} aria-live="polite">
      {running ? `${t("计算中", "Running")} ${done}/${total || "…"}…` : `${t("完成", "Done")}${count !== undefined ? `: ${count} ${t("次运行", "runs")}` : ""}`}
      {" · "}
      {mode === "worker" ? t("在 Web Worker 中计算（不阻塞界面）", "computed in a Web Worker (UI stays responsive)") : t("在主线程中计算（Worker 不可用）", "computed on the main thread (worker unavailable)")}
      {stale ? t("；显示的是上一次结果", "; showing the previous result") : ""}
    </p>
  );
}
