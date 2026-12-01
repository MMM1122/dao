"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select, Segmented, Mono, Tag, Flash, useFlash } from "@/components/ui";
import { Bars, TimeSeries } from "@/components/charts";
import { useNotebook } from "@/stores/notebook";
import { useCiv, useTrajectory } from "@/stores/civilization";
import { simulate, generateExogenous, PIPELINE, INSTITUTIONAL_DELAY, SPEND_HALF_SATURATION, STAKEHOLDER_DEPRECIATION, RETAINED_INVESTMENT, SAVING_CURVATURE, MAX_STEPS } from "@/lib/engines/civilization/dynamics";
import { POWER_RATES } from "@/lib/engines/civilization/power";
import { describe } from "@/lib/engines/civilization/statistics";
import { histogram } from "@/lib/statistics/stats";
import { STATE_KEYS, STATE_LABELS, ENV_KEYS, ENV_LABELS, ENV_RANGES, AI_KEYS, AI_LABELS, type StateKey } from "@/lib/engines/civilization/types";
import { ENCYCLOPEDIA, ENC_GROUPS } from "@/data/civilization/encyclopedia";
import { REFERENCES } from "@/data/references";
import { downloadCSV, downloadJSON, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, f2 } from "./common";
import { useMonteCarlo } from "./useMonteCarlo";

const QUESTIONS: { zh: string; en: string; iv: string; dv: string; controls: string; href: string }[] = [
  { zh: "相似的结构约束能否产生相似的社会结果？", en: "Can similar structural constraints produce similar social outcomes?", iv: "resourceCapacity, resourceRegeneration", dv: "socialPressure, inequality", controls: "seed set, stakeholders, mechanism", href: "/lab/civilization/dynamics" },
  { zh: "在给定假设下，知识积累是否减少反复出现的不稳定？", en: "Does knowledge accumulation reduce recurring instability under the specified assumptions?", iv: "educationInvestment floor, knowledgeDiffusion", dv: "variance of socialPressure; recurrence rate", controls: "seed set, shocks", href: "/lab/civilization/recurrence" },
  { zh: "议程集中如何影响集体决策？", en: "How does agenda concentration affect collective decisions?", iv: "agenda-setting power shares, agendaCapacity", dv: "unrepresented preference mass, selected option", controls: "preferences, voting rule", href: "/lab/civilization/narrative" },
  { zh: "平等的投票权重能否与不平等的议程影响并存？", en: "Can equal voting weights coexist with unequal agenda influence?", iv: "visibility rule", dv: "selected topic vs most-supported topic", controls: "population shares, vote rule", href: "/lab/civilization/narrative" },
  { zh: "AI 所有权如何影响模拟生产率收益的分配？", en: "How does AI ownership affect the distribution of simulated productivity gains?", iv: "ownershipConcentration, aiDividend", dv: "inequality, group resources", controls: "capability, seed, shocks", href: "/lab/civilization/ai" },
  { zh: "技术可及性何时改变有效权力分布？", en: "When does technological accessibility change effective power distribution?", iv: "accessCost, ownershipConcentration, informationAccessibility", dv: "powerConcentration", controls: "power weights, feedback switches", href: "/lab/civilization/power" },
  { zh: "在何种假设下制度适应性提高韧性？", en: "Under what assumptions does institutional adaptability improve resilience?", iv: "institutionalAdaptation floor, volatility", dv: "resilience objective (max drawdown)", controls: "seed set", href: "/lab/civilization/governance" },
  { zh: "不同治理结构能否产生相似结果？", en: "Can different governance structures produce similar outcomes?", iv: "mechanism", dv: "ten objectives, Pareto set", controls: "society, resources, technology, seed", href: "/lab/civilization/governance" },
  { zh: "模拟的社会结果对规范性目标权重有多敏感？", en: "How sensitive are simulated social outcomes to normative objective weights?", iv: "objective weights", dv: "mechanism ranking", controls: "trajectories fixed", href: "/lab/civilization/governance" },
  { zh: "非周期的随机过程能否产生看似复现的模式？", en: "Can recurring patterns emerge from nonperiodic stochastic processes?", iv: "AR(1) vs periodic synthetic series", dv: "RR, DET", controls: "ε by target rate, embedding", href: "/lab/civilization/recurrence" },
];

type Tab = "workspace" | "method" | "encyclopedia";

export function ResearchLab() {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>("workspace");
  return (
    <CivShell
      title={{ zh: "研究工作区", en: "Research Workspace" }}
      subtitle={{ zh: "提出问题、明确变量与假设、改变种子、做敏感性与蒙特卡洛分析、检视方程。合成实验能在假设下演示机制，但不能单独证明这些机制适用于真实社会。", en: "Pose questions, state variables and assumptions, vary seeds, run sensitivity and Monte Carlo analyses, inspect the equations. Synthetic experiments demonstrate mechanisms under assumptions; on their own they cannot establish those mechanisms as true of real societies." }}
      tags={["hypothesis", "simulation", "philosophy", "analogy", "observation"]}
      toolbar={<Segmented label={t("区域", "Section")} value={tab} onChange={setTab} testId="res-tab" options={[{ value: "workspace", label: t("工作区", "Workspace") }, { value: "method", label: t("方法检视器", "Methodology") }, { value: "encyclopedia", label: t("知识百科", "Encyclopedia") }]} />}
    >
      {tab === "workspace" && <Workspace />}
      {tab === "method" && <Methodology />}
      {tab === "encyclopedia" && <Encyclopedia />}
    </CivShell>
  );
}

function Workspace() {
  const { t, p } = useT();
  const { config } = useCiv();
  const add = useNotebook((s) => s.add);
  const [msg, flash] = useFlash();
  const [qi, setQi] = useState(0);
  const [hyp, setHyp] = useState("");
  const [notes, setNotes] = useState("");
  const [runs, setRuns] = useState(20);
  const [key, setKey] = useState<StateKey>("publicWellbeing");
  const [param, setParam] = useState<string>("env:environmentalVolatility");
  const q = QUESTIONS[qi];
  const mcState = useMonteCarlo(config, runs, key);
  const mc = mcState.runs;
  const d = describe(mc.map((r) => r.final));
  const hist = histogram(mc.map((r) => r.final), 10).map((b) => ({ bin: b.x0.toFixed(2), n: b.count }));
  const sens = useMemo(() => {
    const [kind, k] = param.split(":");
    const range: [number, number] = kind === "env" ? ENV_RANGES[k as keyof typeof ENV_RANGES] : [0, 1];
    const exo = generateExogenous(config.seed, config.steps);
    return Array.from({ length: 7 }, (_, i) => {
      const v = range[0] + ((range[1] - range[0]) * i) / 6;
      const c = kind === "env" ? { ...config, env: { ...config.env, [k]: v } } : { ...config, ai: { ...config.ai, [k]: v } };
      const tr = simulate(c, [], exo);
      const xs = tr.states.map((s) => s[key]);
      return { value: +v.toFixed(4), final: xs[xs.length - 1], mean: xs.reduce((a, b) => a + b, 0) / xs.length };
    });
  }, [config, param, key]);
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
      <Panel kicker="DESIGN" title={t("实验设计", "Experiment design")}>
        <div className="space-y-3 p-3">
          <Select label={t("研究问题", "Research question")} value={String(qi)} onChange={(v) => setQi(Number(v))} options={QUESTIONS.map((x, i) => ({ value: String(i), label: `${i + 1}. ${t(x.zh, x.en)}` }))} testId="res-question" />
          <Table head={[t("项", "Item"), t("内容", "Content")]} rows={[
            [t("自变量", "Independent variables"), q.iv], [t("因变量", "Dependent variables"), q.dv], [t("控制变量", "Control variables"), q.controls],
            [t("模型假设", "Model assumptions"), t("集成模型的方程与系数（见方法检视器）", "integrated model equations & coefficients (see Methodology)")],
            [t("模拟种子", "Simulation seed"), config.seed], [t("样本量（蒙特卡洛运行）", "Sample size (Monte Carlo runs)"), runs], [t("结局指标", "Outcome measure"), p(STATE_LABELS[key])],
            [t("局限", "Limitations"), t("合成数据；不是实证检验；结论依赖假设", "synthetic data; not an empirical test; conclusions depend on assumptions")],
          ]} />
          <Link href={q.href} className="text-xs text-gold">{t("去相关实验室 →", "Go to the relevant lab →")}</Link>
          <label className="block text-xs text-ink2">{t("假设（可证伪的表述）", "Hypothesis (falsifiable statement)")}<textarea value={hyp} onChange={(e) => setHyp(e.target.value)} rows={3} className="mt-1 w-full border border-line bg-bg px-2 py-1 text-sm text-ink" data-testid="res-hypothesis" /></label>
          <label className="block text-xs text-ink2">{t("研究笔记", "Research notes")}<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 w-full border border-line bg-bg px-2 py-1 text-sm text-ink" /></label>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" disabled={!hyp.trim() && !notes.trim()} data-testid="res-save" onClick={() => { add({ title: t(q.zh, q.en), module: "civilization", configuration: { question: q.en, config, monteCarlo: { runs, variable: key, ...d }, sensitivity: { param, results: sens } }, observations: `H: ${hyp}\n\n${notes}`, tags: ["civilization", "hypothesis"] }); flash(t("已存入笔记", "Saved to notebook")); }}>{t("存入笔记", "Save to notebook")}</Button>
            <Button size="sm" onClick={() => downloadJSON(`civilization-experiment-${stamp()}.json`, { question: q.en, hypothesis: hyp, notes, config, monteCarlo: mc, sensitivity: { param, results: sens } })}>{t("导出实验", "Export experiment")}</Button>
          </div>
          <Flash msg={msg} />
        </div>
      </Panel>
      <div className="min-w-0 space-y-4">
        <Panel kicker="MONTE CARLO" title={t("跨种子的结果分布（同一配置）", "Outcome distribution across seeds (same configuration)")}>
          <div className="space-y-2 p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Select label={t("变量", "Variable")} value={key} onChange={setKey} options={STATE_KEYS.map((k) => ({ value: k, label: p(STATE_LABELS[k]) }))} testId="res-var" />
              <Slider label={t("运行次数", "Runs")} value={runs} min={5} max={100} step={5} onChange={setRuns} testId="res-runs" />
            </div>
            <p className="text-[11px] text-ink2" data-testid="res-mc-status">{mcState.running ? `${t("计算中", "Running")} ${mcState.done}/${mcState.total}…` : `${t("完成", "Done")}: ${mc.length} ${t("次运行", "runs")}`} · {t("在", "computed in a")} {mcState.mode === "worker" ? t("Web Worker 中计算（不阻塞界面）", "Web Worker (UI stays responsive)") : t("主线程中计算（Worker 不可用）", "main thread (worker unavailable)")}{mcState.stale ? t("；显示的是上一次结果", "; showing the previous result") : ""}</p>
            <Bars data={hist} xKey="bin" height={160} label="mc histogram" series={[{ key: "n", label: t("末值频数", "final-value count") }]} />
            <Table testId="res-mc" dense head={["n", "mean", "median", "variance", "p05", "p25", "p75", "p95"]} rows={[[d.n, f2(d.mean, 4), f2(d.median, 4), f2(d.variance, 6), f2(d.p05, 3), f2(d.p25, 3), f2(d.p75, 3), f2(d.p95, 3)]]} />
            <Button size="sm" onClick={() => downloadCSV(`monte-carlo-${stamp()}.csv`, mc.map((r) => ({ ...r, variable: key, data_type: "synthetic" })))}>CSV</Button>
            <p className="text-[11px] text-ink2">{t("种子 = 基础种子 + r·7919。分布反映模型内的外部随机性，不是真实世界的概率。", "Seeds = base seed + r·7919. The distribution reflects exogenous randomness inside the model, not real-world probabilities.")}</p>
          </div>
        </Panel>
        <Panel kicker="SENSITIVITY" title={t("单参数敏感性（相同种子与冲击）", "One-parameter sensitivity (same seed & shocks)")}>
          <div className="space-y-2 p-3">
            <Select label={t("参数", "Parameter")} value={param} onChange={setParam} testId="res-param" options={[...ENV_KEYS.map((k) => ({ value: `env:${k}`, label: `${t("环境", "Env")} · ${p(ENV_LABELS[k])}` })), ...AI_KEYS.map((k) => ({ value: `ai:${k}`, label: `AI · ${p(AI_LABELS[k])}` }))]} />
            <TimeSeries data={sens} xKey="value" yDomain={[0, 1]} height={180} label="sensitivity" series={[{ key: "final", label: t("末值", "final") }, { key: "mean", label: t("均值", "mean") }]} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

const EQUATIONS = `ENV      shock_t = U_t < 0.02 + 0.08·volatility ? magnitude·(0.5 + V_t) : 0   (U, V, Z pre-generated)
INFO     access = clip(0.25 + 0.3·e_info + 0.2·techAccess + 0.1·(1 − infoConc) + 0.15·meanInfoAccess)
         K_eff  = knowledgeStock · access
POWER    share_i,d = power_i,d / Σ_j power_j,d ;  influence_i = Σ_d w_d share_i,d / Σ_d w_d
AGENDA   visibility_k = Σ_i agendaShare_i · pref_i,k ;  top-c options reach the decision stage
DECIDE   Allocation(k) = B · Σ_i w_i pref_i,k / Σ_i w_i   (with optional [min,max] by bisection)
BUDGET   B_t = τ · Y_{t−1} ;  e_k = s_k / (s_k + ${SPEND_HALF_SATURATION})   (diminishing returns)
PRODUCE  demand = 0.025·P·(0.5 + 0.5·Y)·(1 − 0.5·e_res)/(0.6 + 0.4·K_eff) + energy_AI
         consumption = min(demand, R) ;  shortage = 1 − consumption/demand
         Y = (1 − exp(−1.5·√P·C^0.3·(0.4 + 0.6·K_eff)·(1 + b_AI)·(1 − shortage)·L)) · (1 − 0.3·shock)
DISTRIB  Y = τY + λ(1−τ)Y + (1−λ)(1−τ)Y ;  capital → retained ${RETAINED_INVESTMENT} | AI part φ (dividend d by population, rest by ownership) | rest by resource share
         r_i' = (1 − ${STAKEHOLDER_DEPRECIATION})·r_i + saving_i·(income_i + transfer_i),  saving_i = 0.05 + 0.5·ρ^${SAVING_CURVATURE}/(ρ^${SAVING_CURVATURE} + 1)
SOCIAL   R' = R + r·R(1 − R/K_R) + 0.002 − consumption + 0.03·vol·Z·R − 0.3·shock·R
         P' = P + 0.04·P(1 − P/CC)(1 − shortage) − 0.06·shortage·P − 0.02·S·P − 0.05·shock·P
         C' = C + (0.03 + 0.25·e_inst)·(target_{t−${INSTITUTIONAL_DELAY}} − C) − coordinationCost
         Q  = population-weighted Gini of per-capita stakeholder resources
         T', S', W', A' : partial adjustment toward documented targets (see docs/CIVILIZATION.md)
POWERUP  share vectors mixed toward resource / AI-ownership / population / equal shares (switchable)
RECORD   every variable clipped to [0, 1]; clip events counted`;

function Methodology() {
  const { t } = useT();
  const tr = useTrajectory();
  const clips = Object.entries(tr.clipCounts).filter(([, v]) => v > 0);
  const stages: [string, string][] = [["更新外部环境", "Update external environment"], ["更新可得知识与信息", "Update available knowledge & information"], ["更新利益相关者资源与影响力", "Update stakeholder resources & influence"], ["形成可选政策集合", "Form the set of available policy options"], ["应用集体决策机制", "Apply the collective decision mechanism"], ["分配可用预算", "Allocate the available budget"], ["更新生产与资源消耗", "Update production & resource consumption"], ["分配模拟的经济收益", "Distribute simulated economic benefits"], ["更新制度能力与社会条件", "Update institutional capacity & social conditions"], ["更新权力分布", "Update power distribution"], ["记录模拟事件", "Record simulation events"], ["进入下一时间步", "Continue to the next step"]];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel kicker="PIPELINE" title={t("每个时间步的更新顺序", "Update order within one tick")}>
        <ol className="space-y-1 p-3 text-xs">
          {stages.map(([zh, en], i) => <li key={i} className="grid grid-cols-[2rem_5rem_1fr] gap-2"><span className="font-mono text-ink2">{i + 1}</span><span className="font-mono text-gold">{PIPELINE[i]}</span><span className="text-ink">{t(zh, en)}</span></li>)}
        </ol>
        <div className="px-3 pb-3"><Note>{t("所有方程读取上一时刻状态 S(t)；同一步内只使用更早阶段的计算结果，避免循环依赖。", "All equations read the previous state S(t); within a tick only results of earlier stages are used, so there are no circular dependencies.")}</Note></div>
      </Panel>
      <Panel kicker="EQUATIONS" title={t("核心方程", "Core equations")}>
        <div className="p-3"><Mono maxH="26rem">{EQUATIONS}</Mono></div>
      </Panel>
      <Panel kicker="COEFFICIENTS" title={t("关键系数（建模选择，不是估计值）", "Key coefficients (modelling choices, not estimates)")}>
        <div className="p-3"><Table testId="res-coef" head={[t("名称", "Name"), t("值", "Value"), t("含义", "Meaning")]} rows={[
          ["INSTITUTIONAL_DELAY", INSTITUTIONAL_DELAY, t("制度对信号的反应延迟（步）", "institutional response lag (steps)")],
          ["SPEND_HALF_SATURATION", SPEND_HALF_SATURATION, t("支出收益减半点", "spending half-saturation")],
          ["STAKEHOLDER_DEPRECIATION", STAKEHOLDER_DEPRECIATION, t("群体资源折旧率", "group resource depreciation")],
          ["RETAINED_INVESTMENT", RETAINED_INVESTMENT, t("资本收入留存投资比例", "share of capital income retained for investment")],
          ["SAVING_CURVATURE", SAVING_CURVATURE, t("储蓄率随相对财富上升的曲率", "curvature of saving rate in relative wealth")],
          ["MAX_STEPS", MAX_STEPS, t("性能上限", "performance limit")],
          ...Object.entries(POWER_RATES).map(([k, v]) => [`POWER_RATES.${k}`, v, t("权力反馈速率", "power feedback rate")]),
        ]} /></div>
      </Panel>
      <Panel kicker="CLIPPING & INTEGRITY" title={t("裁剪报告与统计规范", "Clipping report & statistical rules")}>
        <div className="space-y-2 p-3 text-xs text-ink2">
          <p data-testid="res-clips">{t("当前运行中被裁剪到 [0,1] 的变量：", "Variables clipped to [0,1] in the current run: ")}<span className="font-mono text-ink">{clips.length ? clips.map(([k, v]) => `${k}×${v}`).join(", ") : t("无", "none")}</span></p>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t("报告样本量；缺失值保持缺失，不插补进统计。", "Sample sizes are reported; missing values stay missing and are not imputed into statistics.")}</li>
            <li>{t("自相关只在等间隔数据上计算；Pearson 未调整自相关，共享趋势会抬高相关。", "Autocorrelation only on equally spaced data; Pearson is not adjusted for autocorrelation and shared trends inflate it.")}</li>
            <li>{t("零模型（AR(1) 替代序列）只做描述性比较，不报告显著性。", "Null models (AR(1) surrogates) are descriptive comparisons; no significance is claimed.")}</li>
            <li>{t("相关不是因果；模式相似不是历史必然。", "Correlation is not causation; pattern similarity is not historical necessity.")}</li>
            <li>{t("不使用随机的时间顺序训练/测试划分；本 MVP 不做预测评估。", "No random chronological train/test splits; this MVP does no forecast evaluation.")}</li>
          </ul>
          <div className="flex flex-wrap gap-1 pt-1">{(["observation", "hypothesis", "simulation", "philosophy", "analogy"] as const).map((k) => <Tag key={k} kind={k} />)}</div>
        </div>
      </Panel>
    </div>
  );
}

function Encyclopedia() {
  const { t } = useT();
  const [q, setQ] = useState("");
  const refs = REFERENCES.filter((r) => r.topic === "society" || r.id === "marwan-2007" || r.id === "eckmann-1987");
  const match = (e: (typeof ENCYCLOPEDIA)[number]) => !q.trim() || `${e.zh} ${e.en} ${e.dzh} ${e.den}`.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <div className="space-y-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("搜索概念……", "Search concepts…")} aria-label={t("搜索概念", "Search concepts")} className="h-9 w-full max-w-md border border-line bg-bg px-3 text-sm text-ink" data-testid="enc-search" />
      <div className="grid gap-4 lg:grid-cols-2">
        {(Object.keys(ENC_GROUPS) as (keyof typeof ENC_GROUPS)[]).map((g) => (
          <Panel key={g} kicker={g.toUpperCase()} title={t(ENC_GROUPS[g][0], ENC_GROUPS[g][1])}>
            <dl className="divide-y divide-line/60 p-3">
              {ENCYCLOPEDIA.filter((e) => e.group === g && match(e)).map((e) => (
                <div key={e.id} className="py-2" data-testid={`enc-${e.id}`}>
                  <dt className="font-serif text-sm text-ink">{t(e.zh, e.en)} <span className="text-xs text-ink2">{t(e.en, e.zh)}</span></dt>
                  <dd className="mt-0.5 text-xs leading-relaxed text-ink2">{t(e.dzh, e.den)}{e.refs?.length ? <span className="ml-1 font-mono text-[10px] text-gold">[{e.refs.join(", ")}]</span> : null}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        ))}
      </div>
      <Panel kicker="REFERENCES" title={t("参考文献（已核实的真实著作）", "References (verified real works)")}>
        <ul className="space-y-1 p-3 text-xs text-ink2">
          {refs.map((r) => <li key={r.id}><span className="font-mono text-[10px] text-gold">[{r.id}]</span> {r.cite} {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="text-gold">↗</a>}</li>)}
        </ul>
        <div className="px-3 pb-3"><Note>{t("这些著作代表不同、甚至相互竞争的观点；列出它们不代表学者之间达成一致，也不代表它们支持本模型的任何具体假设。", "These works represent different, sometimes competing, perspectives; listing them does not imply scholarly agreement or that they endorse any specific assumption of this model.")}</Note></div>
      </Panel>
    </div>
  );
}
