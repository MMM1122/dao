"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Segmented, Slider, Select, Limitations, Empty, Stat, Flash, useFlash, Tag } from "@/components/ui";
import { Bars, TimeSeries } from "@/components/charts";
import {
  STATEMENTS, BARNUM_DIMS, SCENARIO, FRAMING_TEXT, FRAMING_MEASURES, FRAMING_LABELS, FRAMING_CONDITIONS,
  assignCondition, summarizeFraming, summarizeBarnum, distribution, sessionsToRows,
  DEFAULT_PERF, compareConditions, feedbackLoop,
  type BarnumDim, type FramingCondition, type FramingMeasure, type PerfParams, type BarnumSession, type FramingSession,
} from "@/lib/engines/cognition";
import { mulberry32, freshSeed, shuffle } from "@/lib/random/prng";
import { useCognition } from "@/stores/cognition";
import { uid } from "@/stores/notebook";
import { useT } from "@/lib/i18n";
import { downloadCSV, downloadJSON, stamp } from "@/lib/storage/export";
import { fmt } from "@/lib/statistics/stats";
import { LABS } from "@/data/labs";

function Rating({ label, value, onChange, max, anchors, testId }: { label: string; value: number | null; onChange: (v: number | null) => void; max: number; anchors: [string, string]; testId?: string }) {
  return (
    <fieldset className="space-y-1" data-testid={testId}>
      <legend className="text-xs text-ink2">{label}</legend>
      <div className="flex items-center gap-1">
        <span className="hidden w-16 text-right text-[10px] text-ink2 sm:block">{anchors[0]}</span>
        {Array.from({ length: max }, (_, i) => i + 1).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            aria-label={`${label}: ${v}`}
            onClick={() => onChange(value === v ? null : v)}
            className={clsx("h-7 w-7 border font-mono text-xs transition-colors", value === v ? "border-lemon bg-lemon-soft text-lemon" : "border-line text-ink2 hover:border-gold hover:text-ink")}
          >
            {v}
          </button>
        ))}
        <span className="hidden w-16 text-[10px] text-ink2 sm:block">{anchors[1]}</span>
      </div>
    </fieldset>
  );
}

export function CognitionLab() {
  const { t, p, lang } = useT();
  const lab = LABS[5];
  const { sessions, record, remove, clear } = useCognition();
  const [tab, setTab] = useState<"barnum" | "framing" | "performative" | "dashboard">("barnum");
  const [msg, flash] = useFlash();

  /* ── Experiment 1 ── */
  const [bStage, setBStage] = useState<"intro" | "rate" | "reveal">("intro");
  const [bOrder, setBOrder] = useState<string[]>([]);
  const [bRatings, setBRatings] = useState<BarnumSession["ratings"]>({});
  const [bConf, setBConf] = useState<number | null>(null);
  const [bLast, setBLast] = useState<BarnumSession | null>(null);

  const startBarnum = () => {
    setBOrder(shuffle(STATEMENTS.map((s) => s.id), mulberry32(freshSeed())));
    setBRatings({});
    setBConf(null);
    setBStage("rate");
  };
  const submitBarnum = () => {
    const s: BarnumSession = { id: uid(), experiment: "barnum", timestamp: new Date().toISOString(), order: bOrder, ratings: bRatings, confidence: bConf };
    record(s);
    setBLast(s);
    setBStage("reveal");
  };
  const setRating = (id: string, d: BarnumDim, v: number | null) => setBRatings((r) => ({ ...r, [id]: { ...(r[id] ?? {}), [d]: v } }));

  /* ── Experiment 2 ── */
  const [fStage, setFStage] = useState<"intro" | "task" | "reveal">("intro");
  const [cond, setCond] = useState<FramingCondition | null>(null);
  const [fResp, setFResp] = useState<Partial<Record<FramingMeasure, number | null>>>({});
  const startFraming = () => {
    setCond(assignCondition(mulberry32(freshSeed())));
    setFResp({});
    setFStage("task");
  };
  const submitFraming = () => {
    if (!cond) return;
    const s: FramingSession = { id: uid(), experiment: "framing", timestamp: new Date().toISOString(), condition: cond, responses: fResp };
    record(s);
    setFStage("reveal");
  };

  /* ── Experiment 3 ── */
  const [perf, setPerf] = useState<PerfParams>(DEFAULT_PERF);
  const [q, setQ] = useState(0.25);
  const cmp = useMemo(() => compareConditions(q, perf), [q, perf]);
  const loop = useMemo(() => feedbackLoop(q, 15, perf), [q, perf]);

  /* ── Dashboard ── */
  const fr = useMemo(() => summarizeFraming(sessions), [sessions]);
  const br = useMemo(() => summarizeBarnum(sessions), [sessions]);
  const [distMeasure, setDistMeasure] = useState<FramingMeasure>("control");
  const [confirmClear, setConfirmClear] = useState(false);

  const mName = (id: FramingMeasure) => {
    const m = FRAMING_MEASURES.find((x) => x.id === id)!;
    return lang === "zh" ? m.zh : m.en;
  };
  const shortM = (id: FramingMeasure) => ({ control: t("控制感", "Control"), willingness: t("行动意愿", "Willingness"), confidence: t("改变信心", "Confidence"), uncertainty: t("不确定感", "Uncertainty") })[id];

  return (
    <LabShell
      index="06"
      title={lab.name}
      subtitle={{
        zh: "探索解释、不确定性、自我叙事与能动感的心理学。这是研究演示环境，不是诊断工具。你的回答只保存在本浏览器中，从不自动上传。",
        en: "Explore the psychology of interpretation, uncertainty, self-narrative and perceived agency. A research demonstration environment, not a diagnostic tool. Your responses are stored only in this browser and never uploaded automatically.",
      }}
      layer={lab.layer}
      tags={["empirical", "model"]}
      toolbar={
        <>
          <Button size="sm" onClick={() => { downloadCSV(`cognition-responses-${stamp()}.csv`, sessionsToRows(sessions), ["session", "timestamp", "experiment", "condition", "item", "position", "dimension", "value"]); flash(t("已导出 CSV", "CSV exported")); }} disabled={!sessions.length} data-testid="cg-export">⇩ CSV</Button>
          <SaveToNotebook module="cognition" title={t("认知实验结果", "Cognition results")} getConfiguration={() => ({ module: "cognition", framing: fr, barnum: br, sessions: sessions.length })} onSaved={() => flash(t("已存入笔记", "Saved to notebook"))} />
        </>
      }
    >
      <div className="mb-6">
        <Segmented
          label={t("实验", "Experiment")}
          value={tab}
          onChange={setTab}
          testId="cg-tab"
          options={[
            { value: "barnum", label: t("实验一 · 符号解释", "Exp 1 · Interpretation") },
            { value: "framing", label: t("实验二 · 框架效应", "Exp 2 · Framing") },
            { value: "performative", label: t("实验三 · 表演性预测", "Exp 3 · Performative prediction") },
            { value: "dashboard", label: t(`研究面板（${sessions.length}）`, `Dashboard (${sessions.length})`) },
          ]}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          {tab === "barnum" && (
            <Panel kicker="EXPERIMENT 1" title={t("符号解释：这些描述有多像你？", "Symbolic interpretation: how well do these describe you?")}>
              {bStage === "intro" && (
                <div className="space-y-4 text-sm leading-relaxed text-ink2">
                  <p>{t("你将看到 6 条虚构的性格描述（顺序随机），请按 1–5 分评估每一条的个人相关性、具体程度、感知准确度与情感共鸣。可以跳过任何一项。描述背后的实验条件将在结束后揭示。", "You will see 6 fictional personality descriptions in random order. Rate each 1–5 on personal relevance, specificity, perceived accuracy and emotional resonance. You may skip any item. The experimental conditions are revealed at the end.")}</p>
                  <Button variant="primary" onClick={startBarnum} data-testid="cg-b-start">{t("开始", "Start")}</Button>
                </div>
              )}
              {bStage === "rate" && (
                <div className="min-w-0 space-y-6">
                  {bOrder.map((id, i) => {
                    const st = STATEMENTS.find((s) => s.id === id)!;
                    return (
                      <div key={id} className="border-b border-line pb-5">
                        <p className="font-serif text-base text-ink"><span className="mr-2 font-mono text-xs text-ink2">{i + 1}.</span>{p(st.text)}</p>
                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                          {BARNUM_DIMS.map((d) => (
                            <Rating key={d.id} label={lang === "zh" ? d.zh : d.en} max={5} anchors={[t("很低", "very low"), t("很高", "very high")]} value={bRatings[id]?.[d.id] ?? null} onChange={(v) => setRating(id, d.id, v)} testId={`cg-b-${i}-${d.id}`} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <Rating label={t("你对自己这些评分的总体信心", "Overall confidence in your own ratings")} max={5} anchors={[t("很低", "very low"), t("很高", "very high")]} value={bConf} onChange={setBConf} />
                  <Button variant="primary" onClick={submitBarnum} data-testid="cg-b-submit">{t("提交并揭示", "Submit & reveal")}</Button>
                </div>
              )}
              {bStage === "reveal" && bLast && (
                <div className="space-y-4">
                  <div className="grid gap-2">
                    {bLast.order.map((id) => {
                      const st = STATEMENTS.find((s) => s.id === id)!;
                      const acc = bLast.ratings[id]?.accuracy;
                      return (
                        <div key={id} className="flex items-start gap-3 border border-line p-2 text-xs">
                          <span className={clsx("shrink-0 border px-1.5 font-mono text-[10px]", st.kind === "generic" ? "border-gold text-gold" : "border-green text-green")}>{st.kind === "generic" ? t("泛化", "GENERIC") : t("具体", "SPECIFIC")}</span>
                          <span className="flex-1 text-ink2">{p(st.text)}</span>
                          <span className="font-mono text-ink">{acc ?? "—"}</span>
                        </div>
                      );
                    })}
                  </div>
                  {(() => {
                    const avg = (kind: "generic" | "specific") => {
                      const vals = STATEMENTS.filter((s) => s.kind === kind).map((s) => bLast.ratings[s.id]?.accuracy).filter((v): v is number => typeof v === "number");
                      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : NaN;
                    };
                    return (
                      <div className="grid grid-cols-2 gap-4">
                        <Stat label={t("你给泛化描述的平均准确度", "Your mean accuracy · generic")} value={fmt(avg("generic"), 2)} highlight />
                        <Stat label={t("你给具体描述的平均准确度", "Your mean accuracy · specific")} value={fmt(avg("specific"), 2)} />
                      </div>
                    );
                  })()}
                  <div className="space-y-2 text-sm leading-relaxed text-ink2">
                    <p><span className="text-ink">{t("巴纳姆 / 福勒效应", "Barnum / Forer effect")}</span>：{t("人们倾向于把模糊、普遍适用的描述评为高度准确且“专属于自己”。泛化描述几乎对每个人都成立；具体描述只对少数人成立，因而能真正区分个体。", "people tend to rate vague, broadly applicable descriptions as highly accurate and personal. Generic statements are true of almost everyone; specific ones are true of few people and therefore actually discriminate between individuals.")}</p>
                    <p><span className="text-ink">{t("确认偏误", "Confirmation bias")}</span>：{t("我们更容易注意并记住与期待相符的信息，而忽略不符的。读命盘或卦辞时，这两种机制都会让“感觉很准”与“确实有预测力”混为一谈。", "we notice and remember information that fits expectations and overlook what doesn't. When reading charts or oracle texts, both mechanisms blur \"feels accurate\" with \"is predictive\".")}</p>
                  </div>
                  <Button onClick={() => setBStage("intro")}>{t("再做一次", "Run again")}</Button>
                </div>
              )}
            </Panel>
          )}

          {tab === "framing" && (
            <Panel kicker="EXPERIMENT 2" title={t("命运与能动性的框架", "Fate versus agency framing")}>
              {fStage === "intro" && (
                <div className="space-y-4 text-sm leading-relaxed text-ink2">
                  <p>{t("你将读到一个关于虚构人物的简短情景，并回答 4 个问题（1–7 分）。系统会把你随机分配到三种条件之一；条件将在提交后揭示。", "You will read a short scenario about a fictional person and answer 4 questions (1–7). You will be randomly assigned to one of three conditions, revealed after you submit.")}</p>
                  <p className="text-xs">{t("这些是演示性测量，不是经过验证的心理量表。", "These are demonstration measures, not validated psychological scales.")}</p>
                  <Button variant="primary" onClick={startFraming} data-testid="cg-f-start">{t("开始", "Start")}</Button>
                </div>
              )}
              {fStage === "task" && cond && (
                <div className="space-y-5">
                  <div className="space-y-3 border-l-2 border-gold/60 pl-4 font-serif text-base leading-relaxed text-ink">
                    <p>{p(SCENARIO)}</p>
                    <p data-testid="cg-f-frame">{p(FRAMING_TEXT[cond])}</p>
                  </div>
                  <div className="space-y-4">
                    {FRAMING_MEASURES.map((m) => (
                      <Rating key={m.id} label={lang === "zh" ? m.zh : m.en} max={7} anchors={[t("完全没有", "not at all"), t("非常", "extremely")]} value={fResp[m.id] ?? null} onChange={(v) => setFResp((r) => ({ ...r, [m.id]: v }))} testId={`cg-f-${m.id}`} />
                    ))}
                  </div>
                  <Button variant="primary" onClick={submitFraming} data-testid="cg-f-submit">{t("提交", "Submit")}</Button>
                </div>
              )}
              {fStage === "reveal" && cond && (
                <div className="space-y-4 text-sm leading-relaxed text-ink2">
                  <p data-testid="cg-f-revealed">{t("你被分配到", "You were assigned to")} <span className="text-lemon">{p(FRAMING_LABELS[cond])}</span>。</p>
                  <div className="grid gap-2 md:grid-cols-3">
                    {FRAMING_CONDITIONS.map((c) => (
                      <div key={c} className={clsx("border p-3 text-xs", c === cond ? "border-lemon" : "border-line")}>
                        <div className="mb-1 text-ink">{p(FRAMING_LABELS[c])}</div>
                        <div>{p(FRAMING_TEXT[c])}</div>
                      </div>
                    ))}
                  </div>
                  <p>{t("情景的实质信息在三种条件下完全相同，只有“如何讲述”不同。研究问题：决定论式的讲述是否会降低人们感知到的控制力与行动意愿？要回答它，需要大量参与者在三种条件之间比较——单个人的一次回答说明不了什么。", "The substantive scenario is identical across conditions; only the telling differs. Research question: does deterministic framing lower perceived control and willingness to act? Answering it requires many participants compared across conditions — one person's single response tells us nothing.")}</p>
                  <div className="flex gap-2">
                    <Button onClick={() => setFStage("intro")}>{t("再做一次（新的随机分配）", "Again (new random assignment)")}</Button>
                    <Button variant="ghost" onClick={() => setTab("dashboard")}>{t("查看研究面板 →", "View dashboard →")}</Button>
                  </div>
                </div>
              )}
            </Panel>
          )}

          {tab === "performative" && (
            <>
              <Panel kicker="EXPERIMENT 3" title={t("表演性预测：预测改变行动，行动改变结果", "Performative prediction: a prediction changes action, action changes the outcome")}>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-3">
                    <Slider label={t("公布的预测：成功概率 q", "Published prediction: success probability q")} value={q} min={0} max={1} onChange={setQ} testId="cg-p-q" />
                    <Select
                      label={t("能动体如何回应预测", "How the agent responds to predictions")}
                      value={perf.response}
                      onChange={(v) => setPerf({ ...perf, response: v })}
                      testId="cg-p-response"
                      options={[
                        { value: "discouraging", label: t("受挫型：差预测 → 降低努力", "Discouraged: bad forecast → less effort") },
                        { value: "motivating", label: t("激励型：差预测 → 加倍努力", "Motivated: bad forecast → more effort") },
                        { value: "complacent", label: t("松懈型：好预测 → 降低努力", "Complacent: good forecast → less effort") },
                      ]}
                    />
                    <Slider label={t("基线努力", "Baseline effort")} value={perf.baseEffort} min={0} max={1} onChange={(v) => setPerf({ ...perf, baseEffort: v })} />
                    <Slider label={t("对预测的敏感度", "Sensitivity to prediction")} value={perf.sensitivity} min={0} max={0.5} onChange={(v) => setPerf({ ...perf, sensitivity: v })} />
                    <Slider label={t("成功门槛", "Success threshold")} value={perf.threshold} min={0.1} max={0.9} onChange={(v) => setPerf({ ...perf, threshold: v })} />
                  </div>
                  <div>
                    <Bars
                      height={220}
                      label={t("三种条件下的成功概率", "Success probability in three conditions")}
                      xKey="c"
                      data={[
                        { c: t("无预测", "No prediction"), p: +cmp.none.toFixed(3) },
                        { c: t("有预测·行为不变", "Prediction, no change"), p: +cmp.ignored.toFixed(3) },
                        { c: t("有预测·行为改变", "Prediction, behaviour change"), p: +cmp.changed.toFixed(3) },
                      ]}
                      series={[{ key: "p", label: "P(success)", styleIndex: 2 }]}
                    />
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <Stat label={t("预测 q", "Prediction q")} value={q.toFixed(2)} />
                      <Stat label={t("改变后的努力", "Effort after")} value={cmp.effort.toFixed(2)} />
                      <Stat label={t("判定", "Verdict")} value={<span className="text-sm" data-testid="cg-p-verdict">{({ "self-fulfilling": t("自我实现", "self-fulfilling"), "self-defeating": t("自我挫败", "self-defeating"), neutral: t("中性", "neutral") })[cmp.verdict]}</span>} highlight />
                    </div>
                  </div>
                </div>
                <Panel kicker="FEEDBACK LOOP" title={t("反复更新：预测者每轮发布上一轮的实现概率", "Repeated updating: the predictor publishes last round's realised probability")} className="mt-6">
                  <TimeSeries data={loop} xKey="round" height={220} yDomain={[0, 1]} label="feedback loop" series={[{ key: "predicted", label: t("预测", "Predicted"), styleIndex: 2 }, { key: "realized", label: t("实现", "Realised"), styleIndex: 5 }, { key: "effort", label: t("努力", "Effort"), styleIndex: 4 }]} />
                  <p className="mt-2 text-[11px] text-ink2">{t("若曲线收敛到预测 = 实现的点，就达到了“表演性稳定”：一个因被公布而自我维持的预测。激励型回应常导致来回振荡。", "If the curves converge to a point where predicted = realised, the loop reaches performative stability: a prediction that sustains itself because it was published. Motivated responses often produce oscillation.")}</p>
                </Panel>
              </Panel>
              <Panel kicker="CONCEPTS" title={t("概念", "Concepts")}>
                <dl className="grid gap-4 text-xs leading-relaxed text-ink2 md:grid-cols-2">
                  <div><dt className="text-ink">{t("自我实现的预言", "Self-fulfilling prophecy")}</dt><dd>{t("预测引发的行为使预测成真（被告知会失败而放弃努力，于是失败）。", "A prediction triggers behaviour that makes it come true (told you'll fail, you stop trying, and fail).")}</dd></div>
                  <div><dt className="text-ink">{t("自我挫败的预测", "Self-defeating prediction")}</dt><dd>{t("预测引发的行为使预测落空（被警告会失败而加倍努力，于是成功）。", "A prediction triggers behaviour that makes it false (warned of failure, you work harder, and succeed).")}</dd></div>
                  <div><dt className="text-ink">{t("反馈回路", "Feedback loop")}</dt><dd>{t("输出回到输入：预测 → 行为 → 结果 → 新的预测。", "Output returns as input: prediction → behaviour → outcome → new prediction.")}</dd></div>
                  <div><dt className="text-ink">{t("表演性预测", "Performative prediction")}</dt><dd>{t("机器学习中的术语：模型的预测会改变它所预测的数据分布（Perdomo 等，2020）。", "A machine-learning term for predictions that change the distribution they predict (Perdomo et al., 2020).")}</dd></div>
                </dl>
              </Panel>
            </>
          )}

          {tab === "dashboard" && (
            <>
              {!sessions.length ? (
                <Empty title={t("尚无本地数据", "No local data yet")}>
                  {t("完成实验一或实验二后，你的回答会显示在这里。本面板从不生成或补全虚构的参与者数据。", "Complete Experiment 1 or 2 and your responses appear here. This dashboard never generates or imputes fictional participant data.")}
                </Empty>
              ) : (
                <>
                  <Panel kicker="FRAMING" title={t(`实验二 · 各条件汇总（共 ${fr.total} 次）`, `Exp 2 · Condition summaries (${fr.total} sessions)`)}>
                    {fr.total === 0 ? (
                      <p className="text-xs text-ink2">{t("暂无实验二数据。", "No Experiment 2 data yet.")}</p>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse font-mono text-xs" data-testid="cg-framing-table">
                            <thead>
                              <tr className="text-left text-ink2">
                                <th className="py-1 pr-2 font-sans">{t("条件", "Condition")}</th>
                                <th className="px-2 text-right">n</th>
                                {FRAMING_MEASURES.map((m) => <th key={m.id} className="px-2 text-right font-sans">{shortM(m.id)}</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {FRAMING_CONDITIONS.map((c) => (
                                <tr key={c} className="border-t border-line">
                                  <td className="py-1 pr-2 font-sans">{p(FRAMING_LABELS[c])}</td>
                                  <td className="px-2 text-right" data-testid={`cg-n-${c}`}>{fr.byCond[c].sessions}</td>
                                  {FRAMING_MEASURES.map((m) => {
                                    const g = fr.byCond[c].measures[m.id];
                                    return (
                                      <td key={m.id} className="px-2 text-right">
                                        {g.n ? `${fmt(g.mean, 2)}${g.n > 1 ? ` ±${fmt(g.sd, 2)}` : ""}` : "—"}
                                        {g.missing > 0 && <span className="ml-1 text-danger" title={t("缺失", "missing")}>({g.missing}∅)</span>}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {FRAMING_CONDITIONS.some((c) => fr.byCond[c].sessions < 5) && (
                          <p className="mt-2 border-l-2 border-gold/60 pl-3 text-[11px] text-ink2" data-testid="cg-insufficient">
                            {t("样本量不足：至少有一个条件 n < 5。这些数字只能描述你在本浏览器里的回答，不支持任何推断。", "Insufficient sample: at least one condition has n < 5. These numbers only describe responses in this browser and support no inference.")}
                          </p>
                        )}
                        <div className="mt-4">
                          <Select label={t("分布：测量", "Distribution: measure")} value={distMeasure} onChange={setDistMeasure} options={FRAMING_MEASURES.map((m) => ({ value: m.id, label: shortM(m.id) }))} className="w-56" />
                          <Bars
                            height={200}
                            label={mName(distMeasure)}
                            xKey="value"
                            data={distribution([], 1, 7).map((row) => ({
                              value: String(row.value),
                              ...Object.fromEntries(FRAMING_CONDITIONS.map((c) => [c, sessions.filter((s): s is FramingSession => s.experiment === "framing" && s.condition === c && s.responses[distMeasure] === row.value).length])),
                            }))}
                            series={FRAMING_CONDITIONS.map((c, i) => ({ key: c, label: p(FRAMING_LABELS[c]), styleIndex: i * 2 }))}
                          />
                        </div>
                      </>
                    )}
                  </Panel>
                  <Panel kicker="INTERPRETATION" title={t(`实验一 · 泛化 vs 具体（共 ${br.total} 次）`, `Exp 1 · Generic vs specific (${br.total} sessions)`)}>
                    {br.total === 0 ? (
                      <p className="text-xs text-ink2">{t("暂无实验一数据。", "No Experiment 1 data yet.")}</p>
                    ) : (
                      <table className="w-full border-collapse font-mono text-xs">
                        <thead><tr className="text-left text-ink2"><th className="py-1 pr-2 font-sans">{t("维度", "Dimension")}</th><th className="px-2 text-right font-sans">{t("泛化", "Generic")}</th><th className="px-2 text-right font-sans">{t("具体", "Specific")}</th></tr></thead>
                        <tbody>
                          {BARNUM_DIMS.map((d) => (
                            <tr key={d.id} className="border-t border-line">
                              <td className="py-1 pr-2 font-sans">{lang === "zh" ? d.zh : d.en}</td>
                              {(["generic", "specific"] as const).map((k) => {
                                const g = br.byKind[k][d.id];
                                return <td key={k} className="px-2 text-right">{g.n ? fmt(g.mean, 2) : "—"} <span className="text-ink2">n={g.n}{g.missing ? ` ∅${g.missing}` : ""}</span></td>;
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </Panel>
                  <Panel
                    kicker="SESSIONS"
                    title={t("个体会话记录", "Individual sessions")}
                    actions={
                      confirmClear ? (
                        <>
                          <Button size="sm" variant="danger" onClick={() => { clear(); setConfirmClear(false); flash(t("已删除全部本地实验数据", "All local experiment data deleted")); }} data-testid="cg-clear-confirm">{t("确认删除全部", "Confirm delete all")}</Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>{t("取消", "Cancel")}</Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" onClick={() => downloadJSON(`cognition-sessions-${stamp()}.json`, sessions)}>⇩ JSON</Button>
                          <Button size="sm" variant="danger" onClick={() => setConfirmClear(true)} data-testid="cg-clear">{t("删除全部", "Delete all")}</Button>
                        </>
                      )
                    }
                  >
                    <ul className="max-h-64 space-y-1 overflow-auto text-xs" data-testid="cg-sessions">
                      {sessions.slice().reverse().map((s) => (
                        <li key={s.id} className="flex items-center gap-2 border-b border-line py-1">
                          <span className="font-mono text-[10px] text-ink2">{s.timestamp.slice(0, 16).replace("T", " ")}</span>
                          <span className="text-ink">{s.experiment === "framing" ? `${t("框架", "framing")} · ${s.condition}` : t("符号解释", "interpretation")}</span>
                          <span className="font-mono text-ink2">
                            {s.experiment === "framing" ? FRAMING_MEASURES.map((m) => s.responses[m.id] ?? "∅").join(" ") : `${Object.values(s.ratings).reduce((a, r) => a + Object.values(r).filter((v) => typeof v === "number").length, 0)} ratings`}
                          </span>
                          <button className="ml-auto text-ink2 hover:text-danger" onClick={() => remove(s.id)} aria-label={t("删除此会话", "Delete this session")}>✕</button>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </>
              )}
            </>
          )}
        </div>

        <aside className="space-y-6">
          <Panel kicker="ETHICS" title={t("研究伦理说明", "Research ethics note")}>
            <div className="space-y-2 text-xs leading-relaxed text-ink2">
              <div className="flex flex-wrap gap-1"><Tag kind="empirical" /></div>
              <p>{t("正式的人类被试研究需要伦理审查（如机构伦理委员会 / REB / IRB 批准）、知情同意、经过验证的实验程序与预先注册的分析计划。", "Formal human-participant research requires ethics approval (e.g. an REB/IRB), informed consent, validated procedures and a pre-registered analysis plan.")}</p>
              <p>{t("本页只是让你亲身体验这些实验范式。数据不会离开你的浏览器，除非你自己导出。", "This page only lets you experience these paradigms first-hand. Data never leaves your browser unless you export it yourself.")}</p>
              <p>{t("任何时候都可以在研究面板中删除全部本地数据。", "You can delete all local data from the dashboard at any time.")}</p>
            </div>
          </Panel>
          <ConceptExplorer
            title={{ zh: "解释 · Interpretation as Input", en: "Interpretation as input" }}
            concept={{
              traditional: { zh: "传统概念：解卦、论命都依赖解释者与求问者对符号的理解。", en: "Traditional concept: reading hexagrams or charts depends on how interpreter and querent understand the symbols." },
              analogy: { zh: "计算类比：解释是系统的一个输入通道；改变输入的框架会改变下游的决策。", en: "Computational analogy: interpretation is an input channel; changing its framing changes downstream decisions." },
              model: { zh: "数学模型：随机分配 + 组间比较；表演性预测中 q → e(q) → p(e) 的映射及其不动点。", en: "Mathematical model: random assignment + between-group comparison; in performative prediction, the map q → e(q) → p(e) and its fixed points." },
              limits: { zh: "局限：演示性测量未经验证；样本来自单一浏览器，不具代表性；不能用于诊断。", en: "Limitations: demonstration measures are unvalidated; samples come from one browser and are unrepresentative; not for diagnosis." },
            }}
          />
          <Limitations items={[t("不进行任何心理诊断或人格评估。", "No psychological diagnosis or personality assessment is made."), t("所有统计只反映本浏览器中实际记录的回答，不存在虚构参与者。", "All statistics reflect only responses actually recorded in this browser; there are no fictional participants.")]} />
        </aside>
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
