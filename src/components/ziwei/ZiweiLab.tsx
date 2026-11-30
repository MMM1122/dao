"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Segmented, Mono, Limitations, Empty, Tag, Flash, useFlash, Checkbox } from "@/components/ui";
import { BirthForm } from "./BirthForm";
import { PalaceChart, MutagenBadge, starLabel } from "./PalaceChart";
import { ArchitectureGraph } from "./ArchitectureGraph";
import { useZiwei } from "@/stores/ziwei";
import { opposite, trine, flanking, chartToJSON, IZTRO_VERSION, type ZiweiChart } from "@/lib/engines/ziwei";
import { PALACE_BY_KEY, MAJOR_STARS, MUTAGEN_META, BRIGHTNESS_META } from "@/data/stars";
import { useT } from "@/lib/i18n";
import { copyText, downloadJSON, stamp } from "@/lib/storage/export";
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

export function ZiweiLab() {
  const { t, p, lang } = useT();
  const lab = LABS[2];
  const { input, result, isDemo, compile, loadDemo } = useZiwei();
  const [selected, setSelected] = useState<number | null>(null);
  const [view, setView] = useState<"traditional" | "architecture" | "developer">("traditional");
  const [allFlights, setAllFlights] = useState(false);
  const [traceKey, setTraceKey] = useState(0);
  const [devTab, setDevTab] = useState<"input" | "chart" | "rules" | "graph" | "trace">("chart");
  const [msg, flash] = useFlash();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!result) loadDemo();
  }, [result, loadDemo]);

  const chart = result && result.ok ? result.bundle.chart : null;
  // when a new chart compiles, select its Life palace (state adjustment during render)
  const [prevChart, setPrevChart] = useState(chart);
  if (prevChart !== chart) {
    setPrevChart(chart);
    setSelected(chart ? chart.palaces.find((x) => x.key === "soul")?.index ?? null : null);
  }

  const sel = chart && selected !== null ? chart.palaces[selected] : null;
  const json = useMemo(() => (chart ? chartToJSON(chart) : null), [chart]);
  const graph = useMemo(() => {
    if (!chart) return null;
    const edges: { from: string; to: string; type: string }[] = [];
    chart.palaces.forEach((x) => {
      if (x.index < opposite(x.index)) edges.push({ from: x.rawName, to: chart.palaces[opposite(x.index)].rawName, type: "opposite" });
      const [a] = trine(x.index);
      edges.push({ from: x.rawName, to: chart.palaces[a].rawName, type: "trine" });
      x.fliesTo.forEach((f) => f.target !== null && edges.push({ from: x.rawName, to: chart.palaces[f.target].rawName, type: `flies:${f.mutagen}` }));
    });
    return { nodes: chart.palaces.map((x) => ({ id: x.rawName, key: x.key, stemBranch: x.heavenlyStem + x.earthlyBranch, components: [...x.majorStars, ...x.minorStars].map((s) => s.name) })), edges };
  }, [chart]);

  const doCompile = (i: Parameters<typeof compile>[0]) => {
    const r = compile(i, false);
    setTraceKey((k) => k + 1);
    if (r.ok) flash(t("编译完成", "Compiled"));
  };

  return (
    <LabShell
      index="03"
      title={lab.name}
      subtitle={{
        zh: "把紫微斗数当作透明的符号规则引擎：输入 → 历法转换 → 初始化规则 → 宫位 → 安星 → 四化 → 结构化命盘。排盘计算全部来自开源库 iztro；本页只负责呈现、规范化与追踪。计算可复现，不等于有预测效力。",
        en: "Zi Wei Dou Shu as a transparent symbolic rule engine: input → calendar conversion → initialization rules → palaces → star placement → four transformations → structured chart. All chart values come from the open-source iztro library; this page presents, normalises and traces them. Reproducible calculation is not predictive validity.",
      }}
      layer={lab.layer}
      tags={["traditional", "analogy"]}
      toolbar={
        chart ? (
          <>
            <Button size="sm" onClick={() => { downloadJSON(`ziwei-chart-${stamp()}.json`, json); flash(t("已导出 JSON", "JSON exported")); }} data-testid="zw-export">⇩ JSON</Button>
            <SaveToNotebook
              module="ziwei"
              title={isDemo ? t("紫微 · 虚构示例命盘", "Zi Wei · fictional demo chart") : t("紫微命盘快照", "Zi Wei chart snapshot")}
              getConfiguration={() => json}
              requireOptIn={!isDemo}
              onSaved={() => flash(t("已存入笔记", "Saved to notebook"))}
            />
          </>
        ) : undefined
      }
    >
      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel kicker="INPUT" title={t("出生输入", "Birth input")}>
            <BirthForm initial={input} onCompile={doCompile} onDemo={() => { loadDemo(); setTraceKey((k) => k + 1); }} />
          </Panel>
          <Panel kicker="PIPELINE" title={t("编译追踪", "Compilation trace")}>
            {chart ? (
              <ol key={traceKey} className="space-y-2" data-testid="zw-trace">
                {chart.trace.map((s, i) => (
                  <motion.li
                    key={s.id}
                    initial={reduce ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: reduce ? 0 : i * 0.18, duration: 0.35 }}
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
            ) : (
              <p className="text-xs text-ink2">{t("尚未编译。", "Not compiled yet.")}</p>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          {result && !result.ok && (
            <div role="alert" className="border border-danger/60 bg-danger/10 px-4 py-3 text-sm text-danger" data-testid="zw-error">
              {p(result.error)}
            </div>
          )}
          {!chart && !(result && !result.ok) && <Empty title={t("正在载入示例…", "Loading demo…")} />}

          {chart && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Segmented
                  label={t("视图", "View")}
                  value={view}
                  onChange={setView}
                  testId="zw-view"
                  options={[
                    { value: "traditional", label: t("传统命盘", "Traditional Chart") },
                    { value: "architecture", label: t("系统架构", "System Architecture") },
                    { value: "developer", label: t("开发者", "Developer") },
                  ]}
                />
                {isDemo && <span className="border border-gold/50 px-2 py-0.5 text-[11px] text-gold">{t("虚构示例数据", "Fictional demo data")}</span>}
              </div>

              {view === "traditional" && (
                <PalaceChart chart={chart} selected={selected} onSelect={setSelected} center={<ChartCenter chart={chart} />} />
              )}

              {view === "architecture" && (
                <Panel
                  kicker="ARCHITECTURE"
                  title={t("宫位依赖图", "Palace dependency graph")}
                  actions={<><Tag kind="analogy" /><Checkbox checked={allFlights} onChange={setAllFlights} label={t("显示全部宫干飞化", "Show all palace-stem flights")} /></>}
                >
                  <ArchitectureGraph chart={chart} selected={selected} onSelect={setSelected} showAllFlights={allFlights} />
                  <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-ink2">
                    {Object.entries(MUTAGEN_META).map(([k, m]) => (
                      <span key={k}><MutagenBadge m={k} /> {p(m.metaphor)}</span>
                    ))}
                    <span>— — {t("对宫", "opposite")}</span>
                    <span>△ {t("三合", "trine")}</span>
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-ink2">
                    {t("这是一个创意计算隐喻：宫位被画成模块，星曜是模块中的组件，宫干四化被画成模块之间的有向连接（来自 iztro 的 mutagedPlaces）。“化忌 = 约束/摩擦”只是比喻——它不会、也不代表导致任何软件异常、疾病、财务损失或人生失败。",
                       "This is a creative computational metaphor: palaces are drawn as modules, stars as components, and palace-stem transformations as directed links between modules (from iztro's mutagedPlaces). \"Ji = constraint/friction\" is only a metaphor — it does not cause or indicate software exceptions, illness, financial loss or life failure.")}
                  </p>
                </Panel>
              )}

              {view === "developer" && json && graph && (
                <Panel
                  kicker="DEVELOPER"
                  title={t("开发者模式", "Developer mode")}
                  actions={
                    <>
                      <Segmented label="tab" value={devTab} onChange={setDevTab} options={[{ value: "input", label: "input" }, { value: "chart", label: "chart" }, { value: "rules", label: "rules" }, { value: "graph", label: "graph" }, { value: "trace", label: "trace" }]} />
                      <Button size="sm" onClick={async () => flash((await copyText(JSON.stringify(devTab === "input" ? chart.input : devTab === "rules" ? chart.input.conventions : devTab === "graph" ? graph : devTab === "trace" ? chart.trace : json, null, 2))) ? t("已复制", "Copied") : t("复制失败", "Copy failed"))} data-testid="zw-copy">⧉ {t("复制", "Copy")}</Button>
                    </>
                  }
                >
                  <Mono maxH="520px">
                    {JSON.stringify(
                      devTab === "input" ? chart.input
                        : devTab === "rules" ? { library: `iztro@${IZTRO_VERSION}`, license: "MIT", source: "https://github.com/SylarLong/iztro", conventions: chart.input.conventions, fixLeap: chart.input.fixLeap, timeInterpretation: "local civil time; no true-solar-time correction; no TZ conversion" }
                        : devTab === "graph" ? graph
                        : devTab === "trace" ? chart.trace
                        : json,
                      null,
                      2,
                    )}
                  </Mono>
                </Panel>
              )}
            </>
          )}

          {chart && sel && (
            <Panel kicker={`PALACE · ${sel.heavenlyStem}${sel.earthlyBranch}`} title={`${p(sel.name)}${sel.rawName !== sel.name.zh && sel.rawName + "宫" !== sel.name.zh ? ` (${t("iztro 原始名", "iztro raw name")}: ${sel.rawName})` : ""}`}>
              <div className="grid gap-6 lg:grid-cols-2" data-testid="zw-inspector">
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="mb-1 text-ink2">{t("星曜对象", "Star objects")}</div>
                    <table className="w-full border-collapse font-mono text-[11px]">
                      <thead>
                        <tr className="text-left text-ink2"><th className="py-1 pr-2">name</th><th className="pr-2">type</th><th className="pr-2">brightness</th><th>mutagen</th></tr>
                      </thead>
                      <tbody>
                        {[...sel.majorStars, ...sel.minorStars, ...sel.adjectiveStars].map((s) => (
                          <tr key={s.name} className="border-t border-line">
                            <td className="py-1 pr-2 text-ink">{s.name} <span className="text-ink2">{s.nameEn}</span></td>
                            <td className="pr-2 text-ink2">{s.type}</td>
                            <td className="pr-2">{s.brightness ? `${s.brightness} ${BRIGHTNESS_META[s.brightness]?.en ?? ""}` : "—"}</td>
                            <td>{s.mutagen ? <MutagenBadge m={s.mutagen} /> : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-ink2">
                    <div>{t("长生十二神", "changsheng12")}: <span className="text-ink">{sel.changsheng12}</span></div>
                    <div>{t("博士十二神", "boshi12")}: <span className="text-ink">{sel.boshi12}</span></div>
                    <div>{t("大限", "decadal")}: <span className="text-ink">{sel.decadalRange.join("–")}</span></div>
                    <div>{t("小限年龄", "small-limit ages")}: <span className="text-ink">{sel.ages.slice(0, 5).join(",")}…</span></div>
                  </div>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="mb-1 text-ink2">{t("关系", "Relationships")}</div>
                    <ul className="space-y-1">
                      <li>◇ {t("对宫", "Opposite")}: <button className="text-ink underline decoration-line underline-offset-2 hover:text-lemon" onClick={() => setSelected(opposite(sel.index))}>{p(chart.palaces[opposite(sel.index)].name)}</button></li>
                      <li>△ {t("三合", "Three harmonies")}: {trine(sel.index).map((i) => (
                        <button key={i} className="mr-2 text-ink underline decoration-line underline-offset-2 hover:text-lemon" onClick={() => setSelected(i)}>{p(chart.palaces[i].name)}</button>
                      ))}</li>
                      <li>⟷ {t("夹宫", "Flanking")}: {flanking(sel.index).map((i) => p(chart.palaces[i].name)).join(" · ")}</li>
                      <li>
                        ↗ {t("宫干飞化", "Palace-stem flights")} ({sel.heavenlyStem}):{" "}
                        {sel.fliesTo.length ? sel.fliesTo.map((f) => (
                          <span key={f.mutagen} className="mr-2"><MutagenBadge m={f.mutagen} />→{f.target !== null ? p(chart.palaces[f.target].name) : "—"}</span>
                        )) : t("不可用", "unavailable")}
                      </li>
                    </ul>
                  </div>
                  <div className="border-t border-line pt-3">
                    <div className="mb-1 flex items-center gap-2"><Tag kind="traditional" /></div>
                    <p className="leading-relaxed text-ink2">{p(PALACE_BY_KEY[sel.key].domain)}</p>
                    {sel.majorStars.length > 0 && (
                      <p className="mt-1 leading-relaxed text-ink2">
                        {sel.majorStars.map((s) => `${starLabel(s, lang)}: ${MAJOR_STARS[s.name] ? p(MAJOR_STARS[s.name].keywords) : "—"}`).join("；")}
                        <span className="text-ink2/70"> — {t("传统象征联想，不是对任何人的判断", "traditional symbolic associations, not judgments about anyone")}</span>
                      </p>
                    )}
                  </div>
                  <div className="border-t border-line pt-3">
                    <div className="mb-1"><Tag kind="analogy" /></div>
                    <p className="leading-relaxed text-ink2">{p(PALACE_BY_KEY[sel.key].analogy)}</p>
                  </div>
                </div>
              </div>
            </Panel>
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
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
