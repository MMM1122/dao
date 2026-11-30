"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Limitations, Empty, Flash, useFlash } from "@/components/ui";
import { BirthForm } from "./BirthForm";
import { MutagenBadge } from "./PalaceChart";
import { ZiweiWorkspace } from "./v2/Workspace";
import { useZiwei } from "@/stores/ziwei";
import { chartToJSON, IZTRO_VERSION, type ZiweiChart } from "@/lib/engines/ziwei";
import { MAJOR_STARS } from "@/data/stars";
import { useT } from "@/lib/i18n";
import { downloadJSON, stamp } from "@/lib/storage/export";
import { LABS } from "@/data/labs";

export function ChartCenter({ chart, compact }: { chart: ZiweiChart; compact?: boolean }) {
  const { t, p, lang } = useT();
  return (
    <div className="space-y-1.5 text-center text-xs text-ink2">
      <div className="font-serif text-lg text-ink">{p(chart.fiveElementsClass)}</div>
      <div className="font-mono">{chart.solarDate} · {lang === "zh" ? chart.time.zh : chart.time.en}</div>
      <div>{chart.lunarDate}</div>
      <div className="font-mono">{chart.pillars.year} {chart.pillars.month} {chart.pillars.day} {chart.pillars.hour}</div>
      {!compact && (
        <>
          <div>{t("命主", "Soul star")} {p(chart.soulStar)} · {t("身主", "Body star")} {p(chart.bodyStar)}</div>
          <div className="flex flex-wrap justify-center gap-1 pt-1">
            {chart.birthMutagens.map((b) => (
              <span key={b.mutagen} className="whitespace-nowrap">
                {lang === "zh" ? b.star : MAJOR_STARS[b.star]?.en.split(" (")[0] ?? b.starEn}
                <MutagenBadge m={b.mutagen} />
              </span>
            ))}
          </div>
          <div className="pt-1 font-mono text-[10px] text-ink2/80">
            {t("约定", "conv")}: {chart.input.conventions.algorithm} · year={chart.input.conventions.yearDivide} · zi={chart.input.conventions.dayDivide}
          </div>
          <div className="font-mono text-[10px] text-ink2/80">iztro@{chart.engine.version}</div>
        </>
      )}
    </div>
  );
}


function TracePanel({ chart, traceKey }: { chart: ZiweiChart; traceKey: number }) {
  const { t, p } = useT();
  const reduce = useReducedMotion();
  return (
    <ol key={traceKey} className="grid gap-x-6 gap-y-2 md:grid-cols-2" data-testid="zw-trace">
      {chart.trace.map((s, i) => (
        <motion.li
          key={s.id}
          initial={reduce ? false : { opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: reduce ? 0 : i * 0.12, duration: 0.3 }}
          className="border-l-2 pl-3"
          style={{ borderColor: s.status === "ok" ? "var(--green)" : "var(--border)" }}
        >
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-ink2">{String(i + 1).padStart(2, "0")}</span>
            <span className="text-ink">{p(s.title)}</span>
            <span className={`ml-auto font-mono text-[10px] ${s.status === "ok" ? "text-green" : "text-ink2"}`}>{s.status === "ok" ? "✓ OK" : "∅ " + t("不可用", "UNAVAILABLE")}</span>
          </div>
          {Object.keys(s.values).length > 0 && (
            <div className="mt-1 space-y-0.5 font-mono text-[10.5px] text-ink2">
              {Object.entries(s.values).slice(0, 8).map(([k, v]) => (
                <div key={k} className="truncate" title={typeof v === "object" ? JSON.stringify(v) : String(v)}>
                  {k}: <span className="text-ink">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                </div>
              ))}
              {Object.keys(s.values).length > 8 && <div>… +{Object.keys(s.values).length - 8}</div>}
            </div>
          )}
          {s.note && <p className="mt-1 text-[10.5px] leading-snug text-ink2/80">{p(s.note)}</p>}
        </motion.li>
      ))}
    </ol>
  );
}

export function ZiweiLab() {
  const { t, p } = useT();
  const lab = LABS[2];
  const { input, result, isDemo, compile, loadDemo } = useZiwei();
  const [traceKey, setTraceKey] = useState(0);
  const [showInput, setShowInput] = useState(false);
  const [msg, flash] = useFlash();

  useEffect(() => {
    if (!result) loadDemo();
  }, [result, loadDemo]);

  const chart = result && result.ok ? result.bundle.chart : null;

  const doCompile = (i: Parameters<typeof compile>[0]) => {
    const r = compile(i, false);
    setTraceKey((k) => k + 1);
    if (r.ok) {
      flash(t("编译完成", "Compiled"));
      setShowInput(false);
    }
  };

  return (
    <LabShell
      index="03"
      title={lab.name}
      subtitle={{
        zh: "本命看结构，大限看阶段，流年看年度，四化看变化，三方四正看关联。这里把紫微斗数呈现为可检视的多层符号系统：排盘来自开源库 iztro，本页负责分层、重排、追踪与解释。计算可复现，不等于有预测效力。",
        en: "Natal shows structure, decades show stages, years show the annual layer, transformations show change, three-way relations show connections. Zi Wei Dou Shu as an inspectable multi-layer symbolic system: charts come from the open-source iztro library; this page layers, remaps, traces and explains them. Reproducible calculation is not predictive validity.",
      }}
      layer={lab.layer}
      tags={["traditional", "model", "analogy"]}
      toolbar={
        <>
          <Button size="sm" variant={showInput ? "primary" : "default"} onClick={() => setShowInput((x) => !x)} data-testid="zw-toggle-input" aria-expanded={showInput}>
            {showInput ? "▾" : "▸"} {t("出生输入与约定", "Birth input & conventions")}
          </Button>
          {chart && (
            <>
              <Button size="sm" onClick={() => { downloadJSON(`ziwei-chart-${stamp()}.json`, chartToJSON(chart)); flash(t("已导出 JSON", "JSON exported")); }} data-testid="zw-export">⇩ JSON</Button>
              <SaveToNotebook
                module="ziwei"
                title={isDemo ? t("紫微 · 虚构示例命盘", "Zi Wei · fictional demo chart") : t("紫微命盘快照", "Zi Wei chart snapshot")}
                getConfiguration={() => chartToJSON(chart)}
                requireOptIn={!isDemo}
                onSaved={() => flash(t("已存入笔记", "Saved to notebook"))}
              />
            </>
          )}
        </>
      }
    >
      <div className="space-y-6">
        {(showInput || (result && !result.ok)) && (
          <Panel kicker="INPUT" title={t("出生输入（只在本页内存中处理）", "Birth input (processed in page memory only)")}>
            <div className="max-w-xl">
              <BirthForm initial={input} onCompile={doCompile} onDemo={() => { loadDemo(); setTraceKey((k) => k + 1); }} />
            </div>
          </Panel>
        )}
        {result && !result.ok && (
          <div role="alert" className="border border-danger/60 bg-danger/10 px-4 py-3 text-sm text-danger" data-testid="zw-error">
            {p(result.error)}
          </div>
        )}
        {!chart && !(result && !result.ok) && <Empty title={t("正在载入示例…", "Loading demo…")} />}
        {chart && result && result.ok && (
          <ZiweiWorkspace bundle={result.bundle} isDemo={isDemo} traceSlot={<TracePanel chart={chart} traceKey={traceKey} />} />
        )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ConceptExplorer
          title={{ zh: "排盘 · Rule Engine", en: "Chart casting · Rule engine" }}
          concept={{
            traditional: { zh: "传统概念：依出生年月日时，按定局、起命宫、安十四主星与辅星、定四化等规则排出十二宫命盘。不同流派在闰月、子时、年界与部分星曜上有差异。", en: "Traditional concept: from birth year, month, day and hour, rules fix the bureau, locate the Life palace, place the fourteen major and auxiliary stars, and assign the four transformations. Schools differ on leap months, the Zi hour, year boundaries and some stars." },
            analogy: { zh: "计算类比：一个确定性的规则引擎 / 编译器。同样输入 + 同样配置 ⇒ 同样输出。", en: "Computational analogy: a deterministic rule engine / compiler. Same input + same configuration ⇒ same output." },
            model: { zh: "数学模型：从（历法日期 × 时辰 × 性别参数 × 约定）到符号结构的确定性映射；命盘空间是有限的。", en: "Mathematical model: a deterministic map from (calendar date × hour × gender parameter × conventions) to a symbolic structure; the space of charts is finite." },
            limits: { zh: "局限：计算的正确性只说明规则被忠实执行，并不说明它能预测性格、健康、财富或事件。本应用不提供个人预测、医疗、财务或关系建议。", en: "Limitations: computational correctness shows only that rules were executed faithfully, not that they predict personality, health, wealth or events. The app gives no personal predictions or medical, financial or relationship advice." },
          }}
        />
        <Panel kicker="CONVENTIONS" title={t("日期与时辰约定", "Date & hour conventions")}>
          <ul className="space-y-2 text-xs leading-relaxed text-ink2">
            <li><span className="text-ink">{t("时辰", "Two-hour periods")}</span>：{t("一日分十二时辰，每个两小时；子时跨越午夜。iztro 用 0–12 编号：0 = 早子（00–01），12 = 晚子（23–24）。", "the day has twelve two-hour periods; Zi straddles midnight. iztro numbers them 0–12: 0 = early Zi (00–01), 12 = late Zi (23–24).")}</li>
            <li><span className="text-ink">{t("早晚子时", "Early/late Zi")}</span>：{t("晚子时是否算作次日，各家不同；在“计算约定”中切换。", "schools differ on whether late Zi belongs to the next day; switch it under Calculation conventions.")}</li>
            <li><span className="text-ink">{t("年界", "Year boundary")}</span>：{t("以正月初一或立春换年，会影响年干与四化。", "changing year at Lunar New Year vs. Lichun affects the year stem and transformations.")}</li>
            <li><span className="text-ink">{t("闰月", "Leap months")}</span>：{t("农历输入可选闰月；“闰月修正”把闰月前半归上月、后半归下月。", "lunar input can mark a leap month; the leap-month fix splits it between neighbouring months.")}</li>
            <li><span className="text-ink">{t("时区", "Time zone")}</span>：{t("时间视为出生地本地民用时间；未实现真太阳时校正，也不做 UTC 换算。", "time is treated as local civil time at the birthplace; no true-solar-time correction and no UTC conversion.")}</li>
          </ul>
          <p className="mt-3 font-mono text-[10px] text-ink2">
            {t("排盘引擎", "Engine")}: iztro@{IZTRO_VERSION} · MIT · github.com/SylarLong/iztro
          </p>
        </Panel>
      </div>
      <Limitations
        items={[
          t("准确地计算一个符号系统并不能证明其预测效力。", "Accurately computing a symbolic system does not establish predictive validity."),
          t("宫位与星曜描述是对传统象征联想的原创简述，不是对你或任何人的评估。", "Palace and star descriptions are original summaries of traditional symbolic associations, not assessments of you or anyone."),
          t("若排盘结果与你熟悉的流派不同，请检查“计算约定”。本应用不替任何流派背书。", "If the chart differs from a school you know, check Calculation conventions. The app endorses no school."),
          t("不要仅依据命盘做出重要的人生决定。", "Do not make consequential decisions based solely on a symbolic chart."),
        ]}
      />
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
