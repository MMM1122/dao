"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { Button, Segmented, Tag } from "@/components/ui";
import { useZiweiWorkspace } from "@/stores/ziweiWorkspace";
import type { ZiweiChart } from "@/lib/engines/ziwei";
import type { NatalModel, Workspace } from "@/lib/engines/ziwei/adapter";
import { buildReport, reportToMarkdown, type Register } from "@/lib/engines/ziwei/interpret";
import { ENCYCLOPEDIA, GROUP_META, BRIGHTNESS_EXPLAINER, ENCYCLOPEDIA_SOURCE, type EncyclopediaGroup } from "@/data/stars/encyclopedia";
import { downloadJSON, downloadText, stamp } from "@/lib/storage/export";

/* ───────── Chart reading assistant ───────── */
export function ReportPanel({ chart, natal, ws }: { chart: ZiweiChart; natal: NatalModel; ws: Workspace | null }) {
  const { t, lang } = useT();
  const { setHighlight, highlight, select } = useZiweiWorkspace();
  const [register, setRegister] = useState<Register>("traditional");
  const sections = useMemo(() => buildReport(natal, ws, { fiveElementsClass: chart.fiveElementsClass, soulStar: chart.soulStar, bodyStar: chart.bodyStar, solarDate: chart.solarDate, lunarDate: chart.lunarDate }), [natal, ws, chart]);

  return (
    <div className="space-y-4" data-testid="report-panel">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Register>
          label={t("术语风格", "Terminology")}
          value={register}
          onChange={setRegister}
          testId="report-register"
          options={[{ value: "traditional", label: t("传统术语", "Traditional") }, { value: "beginner", label: t("入门友好", "Beginner") }, { value: "computational", label: t("计算术语", "Computational") }]}
        />
        <Button size="sm" onClick={() => downloadText(`ziwei-report-${stamp()}.md`, reportToMarkdown(sections, register, lang), "text/markdown")} data-testid="report-md">⇩ Markdown</Button>
        <Button size="sm" onClick={() => downloadJSON(`ziwei-report-${stamp()}.json`, { register, selectedDate: ws?.date ?? null, sections })} data-testid="report-json">⇩ JSON</Button>
        <span className="text-[11px] text-ink2">{t("点击任一句子，在盘上高亮其依据。", "Click any statement to highlight its supporting chart data.")}</span>
      </div>
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
        {sections.map((s) => (
          <section key={s.id} data-testid={`report-${s.id}`}>
            <h4 className="mb-1.5 font-serif text-sm text-ink">{t(s.title.zh, s.title.en)}</h4>
            <ul className="space-y-1">
              {s.statements.map((st) => {
                const on = highlight?.label === st.id;
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setHighlight(on ? null : { ...st.refs, label: st.id });
                        if (!on && st.refs.positionIds[0]) select(st.refs.positionIds[0]);
                      }}
                      className={clsx("w-full border-l-2 py-0.5 pl-2 text-left text-xs leading-relaxed transition-colors", on ? "border-lemon bg-lemon-soft text-ink" : "border-line text-ink2 hover:border-gold hover:text-ink")}
                    >
                      {st.text[register][lang]}
                      <span className="ml-1.5 whitespace-nowrap font-mono text-[9.5px] text-ink2/70">{st.ruleId}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="flex items-center gap-2 text-[11px] text-ink2"><Tag kind="traditional" /><Tag kind="model" />{t("事实来自 iztro；解读句来自透明的规则模板。不生成百分比、性格评分、婚期、财运保证、医疗或寿命判断。", "Facts come from iztro; interpretive sentences come from transparent rule templates. No percentages, personality scores, marriage dates, wealth guarantees, medical or lifespan claims are generated.")}</p>
    </div>
  );
}

/* ───────── 星曜百科 ───────── */
export function Encyclopedia({ natal }: { natal?: NatalModel }) {
  const { t, p } = useT();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<EncyclopediaGroup | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const select = useZiweiWorkspace((s) => s.select);
  const list = ENCYCLOPEDIA.filter(
    (e) => (group === "all" || e.group === group) && (!q.trim() || e.zh.includes(q.trim()) || e.en.toLowerCase().includes(q.trim().toLowerCase()) || p(e.themes).toLowerCase().includes(q.trim().toLowerCase())),
  );
  return (
    <div className="space-y-3" data-testid="encyclopedia">
      <div className="flex flex-wrap items-end gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("搜索星名 / 英文 / 主题", "Search name / English / theme")} aria-label={t("搜索星曜", "Search stars")} className="h-9 w-64 border border-line bg-bg px-2 text-sm text-ink" data-testid="enc-search" />
        <Segmented
          label={t("分组", "Group")}
          value={group}
          onChange={setGroup}
          options={[{ value: "all", label: t("全部", "All") }, ...(Object.keys(GROUP_META) as EncyclopediaGroup[]).map((g) => ({ value: g, label: p(GROUP_META[g]) }))]}
        />
      </div>
      {group !== "all" && <p className="text-[11px] text-ink2">{p(GROUP_META[group].note)}</p>}
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {list.map((e) => {
          const here = natal?.starIndex[`star:${e.zh}`];
          const isOpen = open === e.zh;
          return (
            <article key={e.zh} className={clsx("border p-3 text-xs", isOpen ? "border-lemon/60" : "border-line")} data-testid={`enc-${e.zh}`}>
              <button type="button" onClick={() => setOpen(isOpen ? null : e.zh)} className="w-full text-left" aria-expanded={isOpen}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-serif text-base text-ink">{e.zh}</span>
                  <span className="text-[10px] text-ink2">{p(GROUP_META[e.group])}{e.family ? ` · ${p(e.family)}` : ""}</span>
                </div>
                <div className="text-[11px] text-ink2">{e.en}</div>
                <div className="mt-1 text-ink2">{p(e.themes)}</div>
              </button>
              {isOpen && (
                <dl className="mt-2 space-y-1.5 border-t border-line pt-2 text-ink2">
                  <div><dt className="text-ink">{t("定义", "Definition")}</dt><dd>{p(e.definition)}</dd></div>
                  <div><dt className="text-ink">{t("传统象义", "Traditional symbolism")}</dt><dd>{p(e.symbolic)}</dd></div>
                  <div><dt className="text-ink">{t("亮度含义", "Brightness")}</dt><dd>{p(BRIGHTNESS_EXPLAINER)}</dd></div>
                  <div><dt className="text-ink">{t("宫位相关解读", "Palace-specific reading")}</dt><dd>{t("见宫位检视器“星曜”页：按所在宫位套用传统主题模板（规则 R.STAR.THEME）。", "See the inspector's Stars tab: the traditional theme template is applied per palace (rule R.STAR.THEME).")}</dd></div>
                  <div><dt className="text-ink">{t("常见误解", "Common misconception")}</dt><dd>{p(e.misconception)}</dd></div>
                  <div><dt className="text-ink">{t("计算类比", "Computational analogy")} <Tag kind="analogy" /></dt><dd>{p(e.analogy)}</dd></div>
                  {e.related.length > 0 && <div><dt className="text-ink">{t("相关星曜", "Related stars")}</dt><dd>{e.related.join("、")}</dd></div>}
                  {here && natal && (
                    <div><dt className="text-ink">{t("在当前命盘", "In this chart")}</dt><dd><button className="text-gold hover:underline" onClick={() => select(here.positionId)}>{natal.byId[here.positionId].earthlyBranch} · {natal.byId[here.positionId].natalName}{here.brightness ? ` · ${here.brightness}` : ""}</button></dd></div>
                  )}
                  <div className="text-[10px]">{p(ENCYCLOPEDIA_SOURCE)}</div>
                </dl>
              )}
            </article>
          );
        })}
      </div>
      {!list.length && <p className="text-xs text-ink2">{t("没有匹配的星曜。", "No matching stars.")}</p>}
    </div>
  );
}
