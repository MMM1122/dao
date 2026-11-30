"use client";

import { useMemo, useState } from "react";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Segmented, Slider, Select, Checkbox, Limitations, Stat, Flash, useFlash, Mono } from "@/components/ui";
import { TimeSeries, Bars, SERIES_STYLES } from "@/components/charts";
import {
  DEFAULT_ENV, STATE_KEYS, ACTION_KEYS, STRATEGIES, FIXED_ACTIONS, DEFAULT_LEARNER, MAX_RUNS, LEARNER_ARMS,
  parallelLives, counterfactual, monteCarlo, sensitivity, composite, generateEnv, simulate,
  type StrategyId, type EnvParams, type Action, type AgentState, type MCResult, type LearnerConfig,
} from "@/lib/engines/agency";
import { histogram, fmt } from "@/lib/statistics/stats";
import { freshSeed, hashSeed } from "@/lib/random/prng";
import { useT } from "@/lib/i18n";
import { downloadCSV, downloadJSON, stamp } from "@/lib/storage/export";
import { LABS } from "@/data/labs";

type Var = keyof AgentState | "composite";
const ALL: StrategyId[] = ["explorer", "optimizer", "riskTaker", "stability", "adaptive", "learner", "custom"];
const styleOf = (id: StrategyId) => ALL.indexOf(id);

export function AgencyLab() {
  const { t, lang } = useT();
  const lab = LABS[4];
  const [seed, setSeed] = useState(20261130);
  const [steps, setSteps] = useState(40);
  const [env, setEnv] = useState<EnvParams>(DEFAULT_ENV);
  const [custom, setCustom] = useState<Action>({ learning: 0.2, rest: 0.25, adapt: 0.1, explore: 0.4, risk: 0.3, allocation: 0.3 });
  const [learner, setLearner] = useState<LearnerConfig>(DEFAULT_LEARNER);
  const [chosen, setChosen] = useState<StrategyId[]>(["explorer", "optimizer", "riskTaker", "stability", "adaptive", "learner"]);
  const [mode, setMode] = useState<"parallel" | "counterfactual" | "montecarlo" | "learning">("parallel");
  const [variable, setVariable] = useState<Var>("composite");
  const [inspect, setInspect] = useState<StrategyId>("explorer");
  // counterfactual
  const [cfStrategy, setCfStrategy] = useState<StrategyId>("optimizer");
  const [cfStep, setCfStep] = useState(10);
  const [cfAlt, setCfAlt] = useState<"explorer" | "optimizer" | "riskTaker" | "stability" | "custom">("stability");
  const [cfMode, setCfMode] = useState<"single" | "onward">("onward");
  // monte carlo
  const [runs, setRuns] = useState(300);
  const [mc, setMc] = useState<MCResult | null>(null);
  const [sensParam, setSensParam] = useState<keyof EnvParams>("volatility");
  const [sens, setSens] = useState<({ value: number } & Record<string, number>)[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, flash] = useFlash();

  const opts = useMemo(() => ({ seed, steps, env, customAction: custom, learner }), [seed, steps, env, custom, learner]);
  const sName = (id: StrategyId) => {
    const s = STRATEGIES.find((x) => x.id === id)!;
    return lang === "zh" ? s.zh : s.en;
  };
  const varName = (v: Var) =>
    v === "composite" ? t("综合指数", "Composite index") : ({ knowledge: t("知识", "Knowledge"), resources: t("资源", "Resources"), wellbeing: t("身心状态", "Wellbeing"), relationships: t("关系", "Relationships"), adaptability: t("适应力", "Adaptability") } as Record<string, string>)[v];
  const actName = (k: keyof Action) => ({ learning: t("学习投入", "Learning"), rest: t("休息恢复", "Rest & recovery"), adapt: t("适应练习", "Adaptability practice"), explore: t("探索↔利用", "Explore ↔ exploit"), risk: t("风险容忍", "Risk tolerance"), allocation: t("风险资产配置", "Risky allocation") })[k];

  const lives = useMemo(() => parallelLives(chosen, opts), [chosen, opts]);
  const envSeries = useMemo(() => generateEnv(seed, steps, env), [seed, steps, env]);
  const shockSteps = envSeries.filter((e) => e.shock !== 0).map((e) => e.t + 1);
  const get = (s: AgentState, v: Var) => (v === "composite" ? composite(s) : s[v]);

  const seriesData = useMemo(
    () => Array.from({ length: steps + 1 }, (_, i) => ({ t: i, ...Object.fromEntries(lives.map((l) => [l.strategy, +get(l.states[i], variable).toFixed(2)])) })),
    [lives, variable, steps],
  );

  const cf = useMemo(() => {
    const alt = cfAlt === "custom" ? custom : FIXED_ACTIONS[cfAlt];
    return counterfactual(cfStrategy, opts, { fromStep: Math.min(cfStep, steps - 1), mode: cfMode, action: alt });
  }, [cfStrategy, cfStep, cfAlt, cfMode, opts, custom, steps]);

  const learnRun = useMemo(() => simulate("learner", opts), [opts]);
  const fixedForCompare = useMemo(() => parallelLives(["optimizer", "stability", "adaptive", "learner"], opts), [opts]);

  const runMC = () => {
    setBusy(true);
    setTimeout(() => {
      const r = monteCarlo(chosen, seed, runs, { steps, env, customAction: custom, learner });
      setMc(r);
      setBusy(false);
      flash(t(`完成 ${r.runs} 次运行`, `Completed ${r.runs} runs`));
    }, 20);
  };
  const runSens = () => {
    setBusy(true);
    setTimeout(() => {
      const values = sensParam === "shockSize" ? [0, 6, 12, 18, 24] : [0, 0.25, 0.5, 0.75, 1].map((v) => (sensParam === "shockRate" ? v * 0.3 : v));
      setSens(sensitivity(chosen, sensParam, values, seed, Math.min(runs, 200), { steps, env, customAction: custom, learner }));
      setBusy(false);
    }, 20);
  };

  const config = () => ({ module: "agency", seed, steps, env, customPolicy: custom, learner, strategies: chosen, finals: Object.fromEntries(lives.map((l) => [l.strategy, l.states[l.states.length - 1]])) });

  const exportRows = () =>
    lives.flatMap((l) =>
      l.states.map((s, i) => ({
        strategy: l.strategy,
        t: i,
        ...s,
        composite: composite(s),
        ...(i > 0 ? Object.fromEntries(ACTION_KEYS.map((k) => [`a_${k}`, l.actions[i - 1][k]])) : {}),
        arm: i > 0 ? l.arms[i - 1] ?? "" : "",
        shock: i > 0 ? l.env[i - 1].shock : "",
        opportunity: i > 0 ? l.env[i - 1].opportunity : "",
      })),
    );

  const inspected = lives.find((l) => l.strategy === inspect) ?? lives[0];

  return (
    <LabShell
      index="05"
      title={lab.name}
      subtitle={{
        zh: "相同的初始条件，相同的外部随机冲击，不同的选择。这个抽象模型独立于紫微引擎，不从任何命盘推导数值。它展示的是权衡、机会成本、资源约束、恢复与边际递减——而不是“越努力越好”。",
        en: "Identical initial conditions, identical external shocks, different choices. This abstract model is independent of the Zi Wei engine and derives nothing from any chart. It shows trade-offs, opportunity cost, resource constraints, recovery and diminishing returns — not \"more effort is always better\".",
      }}
      layer={lab.layer}
      tags={["model", "speculative"]}
      toolbar={
        <>
          <Button size="sm" onClick={() => { downloadCSV(`parallel-lives-${seed}-${stamp()}.csv`, exportRows()); flash(t("已导出 CSV", "CSV exported")); }} data-testid="ag-export">⇩ CSV</Button>
          <Button size="sm" onClick={() => downloadJSON(`agency-${seed}-${stamp()}.json`, { ...config(), trajectories: lives, counterfactual: { strategy: cfStrategy, step: cfStep, alt: cfAlt, mode: cfMode, baselineFinal: cf.baseline.states[steps], alternativeFinal: cf.alternative.states[steps] }, monteCarlo: mc ? Object.fromEntries(Object.entries(mc.byStrategy).map(([k, v]) => [k, v.summary])) : null })}>⇩ JSON</Button>
          <SaveToNotebook module="agency" title={`${t("平行人生", "Parallel lives")} · seed ${seed}`} getConfiguration={config} onSaved={() => flash(t("已存入笔记", "Saved to notebook"))} />
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel kicker="RANDOMNESS" title={t("随机种子", "Random seed")}>
            <div className="flex gap-2">
              <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) >>> 0)} className="h-9 min-w-0 flex-1 border border-line bg-bg px-2 font-mono text-sm text-ink" aria-label={t("种子", "Seed")} data-testid="ag-seed" />
              <Button onClick={() => setSeed(freshSeed())} data-testid="ag-reseed">↻</Button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink2">{t("确定性伪随机数（mulberry32）。同一种子 ⇒ 同一环境序列；所有能动体共享同一组外部冲击。", "Deterministic PRNG (mulberry32). Same seed ⇒ same environment sequence; every agent faces the same external shocks.")}</p>
            <div className="mt-3"><Slider label={t("时间步数", "Time steps")} value={steps} min={10} max={100} step={1} onChange={setSteps} format={(v) => String(v)} /></div>
          </Panel>
          <Panel kicker="ENVIRONMENT E(t)" title={t("环境变量", "Environment")}>
            <div className="space-y-3">
              <Slider label={t("机会水平", "Opportunity level")} value={env.opportunity} min={0.05} max={1} onChange={(v) => setEnv({ ...env, opportunity: v })} />
              <Slider label={t("环境支持", "Environmental support")} value={env.support} min={0} max={1} onChange={(v) => setEnv({ ...env, support: v })} />
              <Slider label={t("经济波动", "Economic volatility")} value={env.volatility} min={0} max={1} onChange={(v) => setEnv({ ...env, volatility: v })} testId="ag-vol" />
              <Slider label={t("外部约束", "External constraints")} value={env.constraints} min={0} max={1} onChange={(v) => setEnv({ ...env, constraints: v })} />
              <Slider label={t("随机冲击概率 / 步", "Random shock rate / step")} value={env.shockRate} min={0} max={0.4} step={0.01} onChange={(v) => setEnv({ ...env, shockRate: v })} />
              <Slider label={t("冲击幅度", "Shock size")} value={env.shockSize} min={0} max={30} step={0.5} onChange={(v) => setEnv({ ...env, shockSize: v })} format={(v) => v.toFixed(1)} />
            </div>
          </Panel>
          <Panel kicker="CUSTOM POLICY A(t)" title={t("自定义决策变量", "Custom decision variables")}>
            <div className="space-y-3">
              {ACTION_KEYS.map((k) => (
                <Slider key={k} label={actName(k)} value={custom[k]} min={0} max={1} onChange={(v) => setCustom({ ...custom, [k]: v })} />
              ))}
              <p className="text-[11px] text-ink2">{t(`工作时间 = 1 − 学习 − 休息 − 适应练习 = ${Math.max(0, 1 - custom.learning - custom.rest - custom.adapt).toFixed(2)}（若三者和 > 1 则按比例缩放）`, `Work time = 1 − learning − rest − practice = ${Math.max(0, 1 - custom.learning - custom.rest - custom.adapt).toFixed(2)} (rescaled if the three exceed 1)`)}</p>
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Segmented
            label={t("模式", "Mode")}
            value={mode}
            onChange={setMode}
            testId="ag-mode"
            options={[
              { value: "parallel", label: t("平行人生", "Parallel Lives") },
              { value: "counterfactual", label: t("反事实", "Counterfactual") },
              { value: "montecarlo", label: t("蒙特卡洛", "Monte Carlo") },
              { value: "learning", label: t("元学习", "Meta-Learning") },
            ]}
          />

          {mode === "parallel" && (
            <>
              <Panel
                kicker="PARALLEL LIVES"
                title={t("分叉轨迹（同一环境）", "Branching trajectories (same environment)")}
                actions={<Select label={t("变量", "Variable")} value={variable} onChange={setVariable} options={(["composite", ...STATE_KEYS] as Var[]).map((v) => ({ value: v, label: varName(v) }))} />}
              >
                <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
                  {ALL.map((id) => (
                    <Checkbox key={id} checked={chosen.includes(id)} onChange={(v) => setChosen((c) => (v ? [...c, id] : c.filter((x) => x !== id)))} label={sName(id)} testId={`ag-strat-${id}`} />
                  ))}
                </div>
                <TimeSeries
                  data={seriesData}
                  xKey="t"
                  height={300}
                  yDomain={variable === "composite" ? ["auto", "auto"] : [0, 100]}
                  label={t("各策略的变量轨迹", "Variable trajectories per strategy")}
                  refXs={shockSteps}
                  series={lives.map((l) => ({ key: l.strategy, label: sName(l.strategy), styleIndex: styleOf(l.strategy) }))}
                />
                <p className="mt-2 text-[11px] text-ink2">{t(`红色虚线 = 外部冲击发生的步（共 ${shockSteps.length} 次），对所有能动体相同。`, `Red dashed lines = steps with an external shock (${shockSteps.length} total), identical for every agent.`)}</p>
              </Panel>
              <div className="grid gap-6 lg:grid-cols-2">
                <Panel kicker="FINAL STATES" title={t("终态比较", "Final state comparison")}>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs" data-testid="ag-finals">
                      <thead>
                        <tr className="text-left text-ink2">
                          <th className="py-1 pr-2">{t("策略", "Strategy")}</th>
                          {STATE_KEYS.map((k) => <th key={k} className="px-1 text-right">{varName(k).slice(0, lang === "zh" ? 2 : 5)}</th>)}
                          <th className="px-1 text-right">Σ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lives.map((l) => {
                          const f = l.states[l.states.length - 1];
                          return (
                            <tr key={l.strategy} className="border-t border-line font-mono">
                              <td className="py-1 pr-2 font-sans"><span className="mr-1 inline-block h-0.5 w-4 align-middle" style={{ background: SERIES_STYLES[styleOf(l.strategy)].color }} />{sName(l.strategy)}</td>
                              {STATE_KEYS.map((k) => <td key={k} className="px-1 text-right">{f[k].toFixed(0)}</td>)}
                              <td className="px-1 text-right text-lemon">{composite(f).toFixed(1)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Panel>
                <Panel kicker="TRADE-OFFS" title={t("权衡：各维度终值", "Trade-offs: final value per dimension")}>
                  <Bars
                    height={220}
                    label={t("各策略在五个维度的终值", "Final values per dimension")}
                    xKey="v"
                    data={STATE_KEYS.map((k) => ({ v: varName(k), ...Object.fromEntries(lives.map((l) => [l.strategy, +l.states[l.states.length - 1][k].toFixed(1)])) }))}
                    series={lives.map((l) => ({ key: l.strategy, label: sName(l.strategy), styleIndex: styleOf(l.strategy) }))}
                  />
                </Panel>
              </div>
              <Panel kicker="DECISION HISTORY" title={t("决策历史", "Decision history")} actions={<Select label={t("能动体", "Agent")} value={inspect} onChange={setInspect} options={lives.map((l) => ({ value: l.strategy, label: sName(l.strategy) }))} />}>
                {inspected && (
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full border-collapse font-mono text-[11px]">
                      <thead className="sticky top-0 bg-bg2">
                        <tr className="text-ink2"><th className="p-1 text-left">t</th>{ACTION_KEYS.map((k) => <th key={k} className="p-1 text-right">{k.slice(0, 5)}</th>)}<th className="p-1 text-right">arm</th><th className="p-1 text-right">shock</th><th className="p-1 text-right">income</th><th className="p-1 text-right">Σ</th></tr>
                      </thead>
                      <tbody>
                        {inspected.actions.map((a, i) => (
                          <tr key={i} className={`border-t border-line ${inspected.env[i].shock ? "text-danger" : "text-ink2"}`}>
                            <td className="p-1">{i}</td>
                            {ACTION_KEYS.map((k) => <td key={k} className="p-1 text-right">{a[k].toFixed(2)}</td>)}
                            <td className="p-1 text-right">{inspected.arms[i] ?? "—"}</td>
                            <td className="p-1 text-right">{inspected.env[i].shock ? inspected.env[i].shock.toFixed(1) : ""}</td>
                            <td className="p-1 text-right">{inspected.info[i].income.toFixed(2)}</td>
                            <td className="p-1 text-right text-ink">{inspected.utility[i + 1].toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </>
          )}

          {mode === "counterfactual" && (
            <>
              <Panel kicker="COUNTERFACTUAL" title={t("反事实回放：改变一个选择，保留同样的外部随机性", "Counterfactual replay: change one choice, keep the same external randomness")}>
                <div className="grid gap-4 md:grid-cols-4">
                  <Select label={t("原策略", "Baseline strategy")} value={cfStrategy} onChange={setCfStrategy} options={ALL.map((id) => ({ value: id, label: sName(id) }))} testId="ag-cf-strategy" />
                  <Slider label={t("干预时间步 k", "Intervention step k")} value={cfStep} min={0} max={steps - 1} step={1} onChange={setCfStep} format={(v) => String(v)} testId="ag-cf-step" />
                  <Select label={t("替代行动", "Alternative action")} value={cfAlt} onChange={setCfAlt} options={(["explorer", "optimizer", "riskTaker", "stability", "custom"] as const).map((id) => ({ value: id, label: sName(id) }))} />
                  <Select label={t("范围", "Scope")} value={cfMode} onChange={setCfMode} options={[{ value: "single", label: t("仅第 k 步", "Only step k") }, { value: "onward", label: t("从第 k 步起", "From step k onward") }]} />
                </div>
                <div className="mt-4">
                  <TimeSeries
                    data={cf.baseline.states.map((s, i) => ({ t: i, baseline: +get(s, variable).toFixed(2), alternative: +get(cf.alternative.states[i], variable).toFixed(2) }))}
                    xKey="t"
                    height={280}
                    yDomain={[0, 100]}
                    refX={cfStep}
                    refXs={shockSteps}
                    label={t("基线与反事实轨迹", "Baseline vs counterfactual trajectory")}
                    series={[{ key: "baseline", label: t("基线", "Baseline"), styleIndex: 2 }, { key: "alternative", label: t("反事实", "Counterfactual"), styleIndex: 5, width: 2 }]}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <Select label={t("变量", "Variable")} value={variable} onChange={setVariable} options={(["composite", ...STATE_KEYS] as Var[]).map((v) => ({ value: v, label: varName(v) }))} className="w-48" />
                </div>
              </Panel>
              <div className="grid gap-6 lg:grid-cols-2">
                <Panel kicker="OUTCOME" title={t("终态差异（反事实 − 基线）", "Final difference (counterfactual − baseline)")}>
                  <div className="grid grid-cols-3 gap-4" data-testid="ag-cf-diff">
                    {(["composite", ...STATE_KEYS] as Var[]).map((v) => {
                      const d = get(cf.alternative.states[steps], v) - get(cf.baseline.states[steps], v);
                      return <Stat key={v} label={varName(v)} value={(d >= 0 ? "+" : "") + d.toFixed(1)} highlight={Math.abs(d) > 5} />;
                    })}
                  </div>
                </Panel>
                <Panel kicker="INTEGRITY" title={t("外部随机性检查", "External randomness check")}>
                  <ul className="space-y-1 text-xs text-ink2">
                    <li>{t("环境序列指纹", "Environment fingerprint")}: <span className="font-mono text-ink">{hashSeed(JSON.stringify(cf.baseline.env)).toString(16)}</span> = <span className="font-mono text-ink">{hashSeed(JSON.stringify(cf.alternative.env)).toString(16)}</span></li>
                    <li>{t("干预前状态一致", "States identical before k")}: <span className="font-mono text-ink" data-testid="ag-cf-prefix">{cf.baseline.states.slice(0, cfStep + 1).every((s, i) => JSON.stringify(s) === JSON.stringify(cf.alternative.states[i])) ? "true" : "false"}</span></li>
                    <li>{t("冲击步", "Shock steps")}: <span className="font-mono text-ink">{shockSteps.join(", ") || "—"}</span></li>
                  </ul>
                  <p className="mt-3 text-[11px] leading-relaxed text-ink2">{t("反事实只改变能动体在 k 时刻（或之后）的行动；环境序列 E(t) 完全相同。因此两条轨迹的差异只能归因于行动的改变及其在系统中的传播。", "The counterfactual changes only the agent's action at step k (or onward); the environment sequence E(t) is identical. Any divergence is attributable to the changed action and its propagation through the system.")}</p>
                </Panel>
              </div>
            </>
          )}

          {mode === "montecarlo" && (
            <>
              <Panel kicker="MONTE CARLO" title={t("多次随机环境下的结果分布", "Outcome distributions across random environments")}>
                <div className="flex flex-wrap items-end gap-4">
                  <div className="w-64"><Slider label={t("运行次数", "Number of runs")} value={runs} min={20} max={MAX_RUNS} step={10} onChange={setRuns} format={(v) => String(v)} testId="ag-runs" /></div>
                  <Button variant="primary" onClick={runMC} disabled={busy || !chosen.length} data-testid="ag-run-mc">{busy ? t("计算中…", "Running…") : t("运行蒙特卡洛", "Run Monte Carlo")}</Button>
                  <span className="text-[11px] text-ink2">{t(`每次运行用种子 hash(${seed}:r) 生成新环境；同一次运行内各策略共享环境。`, `Each run r uses seed hash(${seed}:r); strategies share the environment within a run.`)}</span>
                </div>
                {mc ? (
                  <div className="mt-5 space-y-5">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse font-mono text-xs" data-testid="ag-mc-table">
                        <thead>
                          <tr className="text-left text-ink2"><th className="py-1 pr-2 font-sans">{t("策略", "Strategy")}</th><th className="px-2 text-right">n</th><th className="px-2 text-right">mean</th><th className="px-2 text-right">median</th><th className="px-2 text-right">P10</th><th className="px-2 text-right">P90</th><th className="px-2 text-right">sd</th></tr>
                        </thead>
                        <tbody>
                          {Object.entries(mc.byStrategy).map(([id, v]) => (
                            <tr key={id} className="border-t border-line">
                              <td className="py-1 pr-2 font-sans">{sName(id as StrategyId)}</td>
                              <td className="px-2 text-right">{v.summary.n}</td>
                              <td className="px-2 text-right text-lemon">{fmt(v.summary.mean, 1)}</td>
                              <td className="px-2 text-right">{fmt(v.summary.median, 1)}</td>
                              <td className="px-2 text-right">{fmt(v.summary.p10, 1)}</td>
                              <td className="px-2 text-right">{fmt(v.summary.p90, 1)}</td>
                              <td className="px-2 text-right">{fmt(v.summary.sd, 2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-1 text-[11px] text-ink2">{t("指标：终态综合指数（五维等权平均——一个任意的汇总，不是“好人生”的度量）。分位数采用线性插值（R type 7）。", "Metric: final composite index (equal-weight mean of five dimensions — an arbitrary summary, not a measure of a good life). Percentiles use linear interpolation (R type 7).")}</p>
                    </div>
                    <Bars
                      height={240}
                      label={t("终态综合指数直方图", "Histogram of final composite")}
                      xKey="bin"
                      data={(() => {
                        const all = Object.values(mc.byStrategy).flatMap((v) => v.composite);
                        const lo = Math.floor(Math.min(...all)), hi = Math.ceil(Math.max(...all));
                        const hs = Object.fromEntries(Object.entries(mc.byStrategy).map(([k, v]) => [k, histogram(v.composite, 16, lo, hi)]));
                        return hs[Object.keys(hs)[0]].map((b, i) => ({ bin: b.mid.toFixed(0), ...Object.fromEntries(Object.entries(hs).map(([k, h]) => [k, h[i].count])) }));
                      })()}
                      series={Object.keys(mc.byStrategy).map((id) => ({ key: id, label: sName(id as StrategyId), styleIndex: styleOf(id as StrategyId) }))}
                    />
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse font-mono text-[11px]">
                        <caption className="mb-1 text-left font-sans text-xs text-ink2">{t("各维度终值均值 [P10, P90]", "Per-dimension final mean [P10, P90]")}</caption>
                        <tbody>
                          {Object.entries(mc.byStrategy).map(([id, v]) => (
                            <tr key={id} className="border-t border-line">
                              <td className="py-1 pr-2 font-sans">{sName(id as StrategyId)}</td>
                              {STATE_KEYS.map((k) => <td key={k} className="px-1">{varName(k).slice(0, lang === "zh" ? 2 : 4)} {v.perVar[k].mean.toFixed(0)} <span className="text-ink2">[{v.perVar[k].p10.toFixed(0)},{v.perVar[k].p90.toFixed(0)}]</span></td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-ink2">{t("尚未运行。", "Not run yet.")}</p>
                )}
              </Panel>
              <Panel kicker="SENSITIVITY" title={t("参数敏感性", "Parameter sensitivity")}>
                <div className="flex flex-wrap items-end gap-3">
                  <Select label={t("环境参数", "Environment parameter")} value={sensParam} onChange={setSensParam} className="w-56" options={(["volatility", "opportunity", "support", "constraints", "shockRate", "shockSize"] as (keyof EnvParams)[]).map((k) => ({ value: k, label: k }))} />
                  <Button onClick={runSens} disabled={busy || !chosen.length} data-testid="ag-run-sens">{t("扫描", "Sweep")}</Button>
                  <span className="text-[11px] text-ink2">{t(`每个取值 ${Math.min(runs, 200)} 次运行`, `${Math.min(runs, 200)} runs per value`)}</span>
                </div>
                {sens && (
                  <div className="mt-4">
                    <TimeSeries data={sens} xKey="value" height={240} label={t("均值随参数变化", "Mean vs parameter")} xLabel={sensParam} series={chosen.map((id) => ({ key: id, label: sName(id), styleIndex: styleOf(id) }))} />
                  </div>
                )}
              </Panel>
              <p className="text-[11px] text-ink2">{t("模拟结果不是现实世界的概率。它们只描述这个人为设定的模型在这些参数下的行为。", "Simulated outcomes are not real-world probabilities. They describe only how this artificial model behaves under these parameters.")}</p>
            </>
          )}

          {mode === "learning" && (
            <>
              <Panel kicker="META-LEARNING" title={t("ε-贪心学习者", "ε-greedy learner")}>
                <div className="grid gap-4 md:grid-cols-2">
                  <Slider label={t("探索率 ε", "Exploration rate ε")} value={learner.epsilon} min={0} max={1} onChange={(v) => setLearner({ ...learner, epsilon: v })} testId="ag-eps" />
                  <Slider label={t("学习步长 α", "Learning rate α")} value={learner.alpha} min={0.01} max={1} onChange={(v) => setLearner({ ...learner, alpha: v })} />
                </div>
                <Mono className="mt-3">{`arms = [${LEARNER_ARMS.join(", ")}]
each step:
  with prob ε: arm = random(arms)        # explore
  else:        arm = argmax_a Q[a]        # exploit
  S' = F(S, E(t), action(arm))
  r  = composite(S') − composite(S)        # simulated feedback
  Q[arm] ← Q[arm] + α (r − Q[arm])        # value update`}</Mono>
                <div className="mt-4 grid gap-6 lg:grid-cols-2">
                  <div>
                    <div className="mb-1 text-xs text-ink2">{t("Q 值随时间变化", "Q-values over time")}</div>
                    <TimeSeries data={learnRun.q.map((q, i) => ({ t: i + 1, ...q }))} xKey="t" height={220} label="Q values" series={LEARNER_ARMS.map((a) => ({ key: a, label: sName(a), styleIndex: styleOf(a) }))} />
                  </div>
                  <div>
                    <div className="mb-1 text-xs text-ink2">{t("与固定 / 规则策略比较（综合指数）", "Versus fixed / rule-based policies (composite)")}</div>
                    <TimeSeries data={Array.from({ length: steps + 1 }, (_, i) => ({ t: i, ...Object.fromEntries(fixedForCompare.map((l) => [l.strategy, +l.utility[i].toFixed(2)])) }))} xKey="t" height={220} label="compare" series={fixedForCompare.map((l) => ({ key: l.strategy, label: sName(l.strategy), styleIndex: styleOf(l.strategy) }))} />
                  </div>
                </div>
                <div className="mt-4">
                  <div className="mb-1 text-xs text-ink2">{t("每一步选择的策略", "Arm chosen at each step")}</div>
                  <div className="flex flex-wrap gap-0.5" data-testid="ag-arms">
                    {learnRun.arms.map((a, i) => (
                      <span key={i} title={`t=${i} ${a}`} className="inline-flex h-5 w-5 items-center justify-center font-mono text-[9px]" style={{ background: a ? `color-mix(in oklab, ${SERIES_STYLES[styleOf(a)].color} 35%, transparent)` : "transparent", color: "var(--text)" }}>
                        {a ? a[0].toUpperCase() : "·"}
                      </span>
                    ))}
                  </div>
                </div>
              </Panel>
              <Panel kicker="CONCEPTS" title={t("四种行为方式", "Four kinds of behaviour")}>
                <dl className="grid gap-4 text-xs leading-relaxed text-ink2 md:grid-cols-2">
                  <div><dt className="text-ink">{t("固定行为", "Fixed behaviour")}</dt><dd>{t("无论状态与反馈如何，每一步都做同样的事（探索者、优化者……）。", "Does the same thing every step regardless of state or feedback (Explorer, Optimizer…).")}</dd></div>
                  <div><dt className="text-ink">{t("自适应行为", "Adaptive behaviour")}</dt><dd>{t("根据当前状态执行预先写好的条件规则（“自适应规则”）。规则本身不变。", "Executes a pre-written conditional rule based on current state (Adaptive Rule). The rule itself never changes.")}</dd></div>
                  <div><dt className="text-ink">{t("从反馈中学习", "Learning from feedback")}</dt><dd>{t("用观测到的结果更新对各选项价值的估计 Q。", "Updates value estimates Q from observed outcomes.")}</dd></div>
                  <div><dt className="text-ink">{t("改变决策策略", "Changing the policy")}</dt><dd>{t("由于 Q 改变，argmax 选择的策略随之改变——这就是策略（policy）本身的改变，而非只是行动的改变。", "As Q changes, the argmax choice changes — the policy itself changes, not just the action.")}</dd></div>
                </dl>
              </Panel>
            </>
          )}

          <ConceptExplorer
            title={{ zh: "选择 · State Transition with Agency", en: "Choice · State transition with agency" }}
            concept={{
              traditional: { zh: "传统问题：命与运、天与人。许多传统同时强调既定条件与修身、行动的作用。", en: "Traditional question: destiny versus fortune, heaven versus human effort. Many traditions stress both given conditions and the role of cultivation and action." },
              analogy: { zh: "计算类比：S(t+1) = F(S(t), E(t), A(t), noise)。初始条件与环境给定，A(t) 是可选择的输入。", en: "Computational analogy: S(t+1) = F(S(t), E(t), A(t), noise). Initial conditions and environment are given; A(t) is a chosen input." },
              model: { zh: "数学模型：有界离散时间系统，含时间预算、边际递减、资源硬约束、二次过劳惩罚与共享的外生冲击；蒙特卡洛估计分布。", en: "Mathematical model: a bounded discrete-time system with a time budget, diminishing returns, a hard resource constraint, quadratic overwork penalty and shared exogenous shocks; Monte Carlo estimates distributions." },
              limits: { zh: "局限：所有权重都是演示性的假设。模型能展示“选择在结构上可以造成差异”，但不能告诉你现实中哪个选择更好。相容论者会说：决定论与有意义的选择并不矛盾——这是哲学问题，不是模拟能裁决的。", en: "Limitations: all weights are illustrative assumptions. The model shows that choices can structurally make a difference, not which real choice is better. A compatibilist would say determinism and meaningful choice are not in conflict — a philosophical question no simulation can settle." },
            }}
          />
          <Limitations
            items={[
              t("变量是抽象的模拟量，不是对人的测量；结果不是现实概率。", "Variables are abstract simulation quantities, not measurements of people; results are not real-world probabilities."),
              t("本模块与紫微引擎完全独立，不从任何命盘推导数值。", "This module is fully independent of the Zi Wei engine and derives nothing from any chart."),
              t("方程与权重见 docs/MATH.md；修改它们会改变哪种策略“更好”。", "Equations and weights are documented in docs/MATH.md; changing them changes which strategy looks \"better\"."),
            ]}
          />
        </div>
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
