"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { useT, type Bilingual } from "@/lib/i18n";
import { Tag, type Epistemic, Button, Checkbox } from "@/components/ui";
import { useNotebook, type ModuleId } from "@/stores/notebook";

export function LabShell({
  index,
  title,
  subtitle,
  layer,
  tags,
  children,
  toolbar,
}: {
  index: string;
  title: Bilingual;
  subtitle: Bilingual;
  layer: Bilingual;
  tags: Epistemic[];
  children: ReactNode;
  toolbar?: ReactNode;
}) {
  const { p } = useT();
  return (
    <div className="lab-grid min-h-[calc(100vh-3.5rem)]">
      <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-8 md:px-8">
        <div className="mb-6 flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-ink2">
              <span>LAB {index}</span>
              <span aria-hidden>·</span>
              <span>{p(layer)}</span>
            </div>
            <h1 className="font-serif text-3xl tracking-wide text-ink md:text-4xl">{p(title)}</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink2">{p(subtitle)}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((k) => (
                <Tag key={k} kind={k} />
              ))}
            </div>
          </div>
          {toolbar && <div className="flex flex-wrap gap-2">{toolbar}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

/* ───────── Concept explorer: four lenses ───────── */
export interface Concept {
  traditional: Bilingual;
  analogy: Bilingual;
  model: Bilingual;
  limits: Bilingual;
}

export function ConceptExplorer({ title, concept, className }: { title: Bilingual; concept: Concept; className?: string }) {
  const { t, p } = useT();
  const tabs: { key: keyof Concept; label: string; kind: Epistemic }[] = [
    { key: "traditional", label: t("传统概念", "Traditional Concept"), kind: "traditional" },
    { key: "analogy", label: t("计算类比", "Computational Analogy"), kind: "analogy" },
    { key: "model", label: t("数学模型", "Mathematical Model"), kind: "model" },
    { key: "limits", label: t("局限", "Limitations"), kind: "speculative" },
  ];
  const [tab, setTab] = useState<keyof Concept>("traditional");
  return (
    <section className={clsx("border border-line bg-bg2/60", className)} aria-label={p(title)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2">
        <h3 className="mr-auto font-serif text-sm text-ink">{p(title)}</h3>
        <div role="tablist" className="flex flex-wrap gap-0.5">
          {tabs.map((x) => (
            <button
              key={x.key}
              role="tab"
              type="button"
              aria-selected={tab === x.key}
              onClick={() => setTab(x.key)}
              className={clsx(
                "px-2 py-1 text-[11px] transition-colors",
                tab === x.key ? "text-lemon underline decoration-lemon underline-offset-4" : "text-ink2 hover:text-ink",
              )}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" className="px-4 py-3 text-sm leading-relaxed text-ink2">
        <div className="mb-1.5">
          <Tag kind={tabs.find((x) => x.key === tab)!.kind} />
        </div>
        <p className="whitespace-pre-line">{p(concept[tab])}</p>
      </div>
    </section>
  );
}

/* ───────── Save to notebook ───────── */
export function SaveToNotebook({
  module,
  title,
  getConfiguration,
  requireOptIn,
  optInLabel,
  onSaved,
  testId,
}: {
  module: ModuleId;
  title: string;
  getConfiguration: () => unknown;
  requireOptIn?: boolean;
  optInLabel?: string;
  onSaved?: () => void;
  testId?: string;
}) {
  const { t } = useT();
  const add = useNotebook((s) => s.add);
  const [open, setOpen] = useState(false);
  const [obs, setObs] = useState("");
  const [name, setName] = useState(title);
  const [tags, setTags] = useState("");
  const [optIn, setOptIn] = useState(false);

  if (!open)
    return (
      <Button size="sm" onClick={() => { setName(title); setOpen(true); }} data-testid={testId}>
        ✎ {t("存入笔记", "Save to notebook")}
      </Button>
    );

  return (
    <div className="w-full max-w-md space-y-2 border border-line bg-surface p-3 text-left">
      <label className="block text-xs text-ink2">
        {t("标题", "Title")}
        <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-8 w-full border border-line bg-bg px-2 text-sm text-ink" />
      </label>
      <label className="block text-xs text-ink2">
        {t("观察记录", "Observations")}
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={3} className="mt-1 w-full border border-line bg-bg px-2 py-1 text-sm text-ink" />
      </label>
      <label className="block text-xs text-ink2">
        {t("标签（逗号分隔）", "Tags (comma-separated)")}
        <input value={tags} onChange={(e) => setTags(e.target.value)} className="mt-1 h-8 w-full border border-line bg-bg px-2 text-sm text-ink" />
      </label>
      {requireOptIn && (
        <Checkbox
          checked={optIn}
          onChange={setOptIn}
          testId="notebook-optin"
          label={optInLabel ?? t("我明确同意把此记录（含出生信息）保存在本浏览器中。", "I explicitly agree to store this record (including birth data) in this browser.")}
        />
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="primary"
          disabled={requireOptIn && !optIn}
          data-testid="notebook-confirm"
          onClick={() => {
            add({
              title: name || title,
              module,
              configuration: getConfiguration(),
              observations: obs,
              tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
            });
            setOpen(false);
            setObs("");
            setTags("");
            setOptIn(false);
            onSaved?.();
          }}
        >
          {t("保存", "Save")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t("取消", "Cancel")}
        </Button>
      </div>
    </div>
  );
}
