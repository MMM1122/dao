"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select } from "@/components/ui";
import { Bars, TimeSeries } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv } from "@/stores/civilization";
import { normalizeStakeholders } from "@/lib/engines/civilization/power";
import { decisionWeights, agendaFilter, allocate, nashBargain, pluralityVote, consensusOptions, OBJECTIVES, OBJECTIVE_LABELS, WEIGHT_TEMPLATES, weightedScore, paretoFront, weightSensitivity, type ObjectiveWeights } from "@/lib/engines/civilization/governance";
import { OBJECTIVE_DEFINITIONS } from "@/lib/engines/civilization/evaluation";
import { useSimJob } from "./useSimJob";
import { mulberry32 } from "@/lib/engines/civilization/random";
import { MECHANISMS, MECHANISM_LABELS, POLICY_KEYS, POLICY_LABELS, STATE_KEYS, STATE_LABELS, type StateKey, type HybridWeights } from "@/lib/engines/civilization/types";
import { POLICY_DOCS } from "@/data/civilization/policies";
import { CivShell, Note, Table, Toggle, JobStatus, f2, pct } from "./common";

export function GovernanceLab() {
  const { t, p } = useT();
  const { config, setConfig } = useCiv();
  const g = config.governance;
  const sh = config.stakeholders;
  const N = useMemo(() => normalizeStakeholders(sh), [sh]);
  const [theta, setTheta] = useState(0.5);
  const [ow, setOw] = useState<ObjectiveWeights>(WEIGHT_TEMPLATES[0].w);
  const [cmpVar, setCmpVar] = useState<StateKey>("publicWellbeing");
  const name = (i: number) => p({ zh: sh[i].name, en: sh[i].nameEn ?? sh[i].name });

  // Stage-by-stage decomposition at t = 0 for the current configuration
  const budget0 = config.distribution.taxRate * config.initial.economicOutput;
  const { weights } = decisionWeights(sh, g.mechanism, config.powerWeights, g.hybrid);
  const ag = g.agendaEnabled ? agendaFilter(N.prefs, N.dims.agendaSettingPower, g.agendaCapacity) : { visibility: POLICY_KEYS.map(() => 1), available: POLICY_KEYS.map(() => true) };
  const cons = g.constraintsEnabled ? { min: POLICY_KEYS.map((k) => g.minShare[k]), max: POLICY_KEYS.map((k) => g.maxShare[k]) } : undefined;
  const alloc = allocate(N.prefs, weights, ag.available, budget0, cons, N.pop);
  const vote = pluralityVote(N.prefs, weights, ag.available);
  const consensus = consensusOptions(N.prefs, ag.available, theta);
  const nb = nashBargain(N.prefs, weights, ag.available);

  // Same society, same resources, same technology, different decision rules
  const job = useSimJob({ kind: "govCompare" as const, config });
  const runs = useMemo(() => job.result ?? [], [job.result]);
  const obj = useMemo(() => runs.map((r) => r.objectives), [runs]);
  const util = runs.map((r) => r.utility);
  const scores = obj.map((o) => weightedScore(o, ow));
  const front = paretoFront(obj, OBJECTIVES);
  const sens = useMemo(() => (obj.length ? weightSensitivity(obj, mulberry32(config.seed), 400) : []), [obj, config.seed]);
  const allocData = POLICY_KEYS.map((k) => ({ name: p(POLICY_LABELS[k]).slice(0, 8), ...Object.fromEntries(MECHANISMS.map((m, j) => [m, runs[j]?.policy0 ? +runs[j].policy0![k].toFixed(4) : 0])) }));
  const trajData = (runs[0]?.states ?? []).map((_, i) => ({ t: i, ...Object.fromEntries(MECHANISMS.map((m, j) => [m, runs[j]?.states[i]?.[cmpVar] ?? null])) }));

  const setG = (patch: Partial<typeof g>) => setConfig((c) => ({ ...c, governance: { ...c.governance, ...patch } }));

  return (
    <CivShell
      title={{ zh: "治理与集体决策实验室", en: "Governance & Collective Decision Lab" }}
      subtitle={{ zh: "同一社会、同样资源、同样技术，只改变决策规则。预算分配、排序投票、协商与共识是不同的程序；评价“更好的社会”需要明确的规范性权重。", en: "Same society, same resources, same technology — only the decision rule changes. Budget allocation, voting, negotiation and consensus are different procedures; judging a 'better society' requires explicit normative weights." }}
      tags={["simulation", "hypothesis"]}
    >
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <Panel kicker="MECHANISM" title={t("决策机制（写入集成模拟）", "Decision mechanism (feeds the integrated simulation)")}>
            <div className="space-y-3 p-3">
              <Select label={t("机制", "Mechanism")} value={g.mechanism} onChange={(v) => setG({ mechanism: v })} options={MECHANISMS.map((m) => ({ value: m, label: p(MECHANISM_LABELS[m]) }))} testId="gov-mechanism" />
              <Select label={t("程序", "Procedure")} value={g.procedure} onChange={(v) => setG({ procedure: v })} testId="gov-procedure" options={[{ value: "allocation", label: t("加权预算分配", "Weighted budget allocation") }, { value: "bargaining", label: t("协商：Nash 议价", "Negotiation: Nash bargaining") }]} />
              {g.procedure === "bargaining" && g.constraintsEnabled && <Note kind="error">{t("议价程序不支持份额上下限：集成模拟会报错并停止，而不是忽略约束。", "The bargaining procedure does not support min/max shares: the integrated simulation stops with an error rather than ignoring them.")}</Note>}
              {g.mechanism === "equal" && <Note>{t("群体等权 ≠ 个体等权：一个占 2% 人口的群体与占 75% 的群体权重相同。", "Equal group weight ≠ equal individual representation: a group with 2% of the population weighs the same as one with 75%.")}</Note>}
              {g.mechanism === "hybrid" && (Object.keys(g.hybrid) as (keyof HybridWeights)[]).map((k) => (
                <Slider key={k} label={{ population: t("人口", "Population"), expertise: t("专业知识", "Expertise"), authority: t("制度权威", "Institutional authority"), resources: t("经济资源", "Economic resources"), participation: t("公共参与", "Public participation") }[k]} value={g.hybrid[k]} min={0} max={3} step={0.1} onChange={(v) => setG({ hybrid: { ...g.hybrid, [k]: v } })} />
              ))}
              <Toggle label={t("启用议程过滤", "Enable agenda filtering")} checked={g.agendaEnabled} onChange={(v) => setG({ agendaEnabled: v })} testId="gov-agenda" />
              {g.agendaEnabled && <Slider label={t("进入决策阶段的类目数", "Options reaching the decision stage")} value={g.agendaCapacity} min={1} max={8} step={1} onChange={(v) => setG({ agendaCapacity: v })} />}
              <Select label={t("转移方式", "Transfer mode")} value={config.distribution.transferMode} onChange={(v) => setConfig((c) => ({ ...c, distribution: { ...c.distribution, transferMode: v } }))} options={[{ value: "universal", label: t("普遍（按人口）", "Universal (by population)") }, { value: "targeted", label: t("定向（低于均值者）", "Targeted (below-mean groups)") }]} />
              <Toggle label={t("启用份额上下限", "Enable min/max share constraints")} checked={g.constraintsEnabled} onChange={(v) => setG({ constraintsEnabled: v })} testId="gov-constraints" />
              {g.constraintsEnabled && (
                <div className="space-y-1">
                  {POLICY_KEYS.map((k) => (
                    <div key={k} className="grid grid-cols-[1fr_4rem_4rem] items-center gap-1 text-[11px] text-ink2">
                      <span className="truncate">{p(POLICY_LABELS[k])}</span>
                      <input aria-label={`${k} min`} type="number" step={0.05} min={0} max={1} value={g.minShare[k]} onChange={(e) => setG({ minShare: { ...g.minShare, [k]: Math.max(0, Math.min(1, Number(e.target.value) || 0)) } })} className="h-6 border border-line bg-bg px-1 font-mono text-ink" data-testid={`gov-min-${k}`} />
                      <input aria-label={`${k} max`} type="number" step={0.05} min={0} max={1} value={g.maxShare[k]} onChange={(e) => setG({ maxShare: { ...g.maxShare, [k]: Math.max(0, Math.min(1, Number(e.target.value) || 0)) } })} className="h-6 border border-line bg-bg px-1 font-mono text-ink" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
          <Panel kicker="PROCEDURES" title={t("投票 ≠ 分配 ≠ 共识", "Voting ≠ allocation ≠ consensus")}>
            <div className="space-y-2 p-3 text-xs text-ink2">
              <p><span className="text-ink">{t("连续预算分配：", "Continuous budget allocation: ")}</span><span className="font-mono">Allocation(k) = B·Σ w_i p_i,k / Σ w_i</span></p>
              <p><span className="text-ink">{t("多数票（离散选择）：", "Plurality vote (discrete choice): ")}</span>{t("每个群体把全部权重投给最偏好的可选项 → ", "each group puts its full weight on its top available option → ")}<span className="font-mono text-lemon" data-testid="gov-vote">{vote.winner >= 0 ? p(POLICY_LABELS[POLICY_KEYS[vote.winner]]) : "—"}</span></p>
              <Slider label={t("共识阈值 θ（每个群体对该项的评价 ≥ θ × 自身最高）", "Consensus threshold θ (every group rates it ≥ θ × its own maximum)")} value={theta} min={0} max={1} onChange={setTheta} />
              <p>{t("共识可行项：", "Consensus-feasible options: ")}<span className="font-mono text-ink">{consensus.length ? consensus.map((k) => p(POLICY_LABELS[POLICY_KEYS[k]])).join(", ") : t("无", "none")}</span></p>
              <p><span className="text-ink">{t("协商（Nash 议价）：", "Negotiation (Nash bargaining): ")}</span>{t("见右侧面板；可在上方“程序”中设为集成模拟的决策程序。", "see the panel on the right; select it under 'Procedure' to use it in the integrated simulation.")}</p>
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          <Panel kicker="t = 0 · DECOMPOSITION" title={t("偏好 → 议程 → 权重 → 分配", "Preferences → agenda → weights → allocation")}>
            <div className="space-y-3 p-3">
              <Table dense head={[t("群体", "Group"), t("权重", "Weight"), ...POLICY_KEYS.map((k) => p(POLICY_LABELS[k]).slice(0, 6))]}
                rows={sh.map((_, i) => [name(i), pct(weights[i]), ...N.prefs[i].map((v) => `${(v * 100).toFixed(0)}`)])} />
              <Table dense testId="gov-allocation" head={[t("类目", "Category"), t("议程可见度", "Agenda visibility"), t("进入决策", "Reaches decision"), t("无约束份额", "Unconstrained share"), t("最终份额", "Final share"), t("金额", "Amount")]}
                rows={POLICY_KEYS.map((k, i) => [p(POLICY_LABELS[k]), g.agendaEnabled ? f2(ag.visibility[i], 3) : "—", ag.available[i] ? "✓" : "✗", pct(alloc.raw[i]), alloc.ok ? pct(alloc.shares[i]) : "—", alloc.ok ? f2(alloc.amounts[i], 4) : "—"])} />
              {alloc.ok ? (
                <p className="text-xs text-ink2">{t("预算 B = 税率 × 初始产出 = ", "Budget B = tax rate × initial output = ")}<span className="font-mono text-ink">{budget0.toFixed(4)}</span>; Σ = <span className="font-mono text-ink" data-testid="gov-sum">{alloc.amounts.reduce((a, b) => a + b, 0).toFixed(4)}</span>. {t("被议程排除的偏好（按人口加权）：", "Preferences excluded by the agenda (population-weighted): ")}<span className="font-mono text-lemon">{pct(alloc.unrepresented)}</span></p>
              ) : <Note kind="error"><span data-testid="gov-error">{alloc.error}</span> — {t("预算不会被悄悄改变；请调整约束。", "the budget is not silently changed; adjust the constraints.")}</Note>}
            </div>
          </Panel>

          <Panel kicker="NEGOTIATION" title={t("协商：非对称 Nash 议价（t = 0）", "Negotiation: asymmetric Nash bargaining (t = 0)")}>
            <div className="space-y-3 p-3">
              <p className="font-mono text-[11px] text-ink2">max Σ_i w_i · ln(u_i(s) − d_i),  u_i(s) = Σ_k a_i,k s_k,  a_i = p_i / max p_i,  d_i = min_k a_i,k</p>
              {nb.ok ? (
                <>
                  <Table testId="gov-bargain" dense head={[t("群体", "Group"), t("议价能力 w", "Bargaining power w"), t("威胁点 d", "Threat point d"), t("议价效用 u", "Bargained utility u"), t("增益 u − d", "Gain u − d"), t("加权分配下的效用", "Utility under weighted allocation")]}
                    rows={sh.map((_, i) => [name(i), pct(weights[i]), f2(nb.threat[i], 3), f2(nb.utilities[i], 3), nb.excluded.includes(i) ? t("无差异（排除）", "indifferent (excluded)") : f2(nb.gains[i], 3), alloc.ok ? f2(N.prefs[i].reduce((a, v, k) => a + (v / Math.max(...N.prefs[i])) * alloc.shares[k], 0), 3) : "—"])} />
                  <Table dense head={[t("类目", "Category"), t("加权分配", "Weighted allocation"), t("Nash 议价", "Nash bargaining")]} rows={POLICY_KEYS.map((k, i) => [p(POLICY_LABELS[k]), alloc.ok ? pct(alloc.shares[i]) : "—", pct(nb.shares[i])])} />
                  <p className="text-[11px] text-ink2">{t(`指数梯度法 ${nb.iterations} 次迭代，KKT 间隙 ${nb.kktGap.toExponential(1)}。威胁点 = 若全部预算流向该群体最不偏好的可选项时的效用。加权分配是“平均偏好”；议价最大化加权的增益乘积，更照顾各方都高于威胁点。两者都不代表真实谈判。`, `Exponentiated gradient: ${nb.iterations} iterations, KKT gap ${nb.kktGap.toExponential(1)}. Threat point = utility if the whole budget went to the group's least-preferred available option. Weighted allocation averages preferences; bargaining maximizes the weighted product of gains, keeping every party above its threat point. Neither represents real negotiations.`)}</p>
                </>
              ) : <Note kind="error">{nb.error}</Note>}
            </div>
          </Panel>

          <Panel kicker="COMPARE" title={t("五种机制：分配与长期轨迹（相同种子与冲击）", "Five mechanisms: allocation and long-run trajectories (same seed & shocks)")}>
            <div className="grid gap-4 p-3 lg:grid-cols-2">
              <Bars data={allocData} xKey="name" height={240} label="allocations" series={MECHANISMS.map((m) => ({ key: m, label: p(MECHANISM_LABELS[m]) }))} />
              <div>
                <Select label={t("变量", "Variable")} value={cmpVar} onChange={setCmpVar} options={STATE_KEYS.map((k) => ({ value: k, label: p(STATE_LABELS[k]) }))} />
                <TimeSeries data={trajData} xKey="t" yDomain={[0, 1]} height={220} label="trajectories" series={MECHANISMS.map((m) => ({ key: m, label: p(MECHANISM_LABELS[m]) }))} />
              </div>
            </div>
            <div className="px-3 pb-3"><JobStatus testId="gov-job" running={job.running} done={job.done} total={job.total} mode={job.mode} stale={job.stale} /></div>
            {runs.some((r) => r.error) && <div className="px-3 pb-3"><Note kind="error">{runs.filter((r) => r.error).map((r) => `${r.mechanism}: ${r.error}`).join("; ")}</Note></div>}
          </Panel>

          <Panel kicker="EVALUATION" title={t("多目标评价（规范性选择由你决定）", "Multi-objective evaluation (the normative choice is yours)")}>
            <div className="space-y-3 p-3">
              <div className="flex flex-wrap gap-1">
                {WEIGHT_TEMPLATES.map((w) => <Button key={w.id} size="sm" onClick={() => setOw(w.w)} data-testid={`gov-tpl-${w.id}`}>{t(w.zh, w.en)}</Button>)}
              </div>
              <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-5">
                {OBJECTIVES.map((o) => <Slider key={o} label={p(OBJECTIVE_LABELS[o])} value={ow[o]} min={0} max={5} step={0.5} onChange={(v) => setOw((w) => ({ ...w, [o]: v }))} hint={OBJECTIVE_DEFINITIONS[o]} />)}
              </div>
              <Table testId="gov-eval" dense head={[t("机制", "Mechanism"), ...OBJECTIVES.map((o) => p(OBJECTIVE_LABELS[o]).slice(0, 6)), t("加权分", "Weighted"), "Pareto", t("随机权重下居首", "Ranked 1st under random weights")]}
                rows={runs.map((run, j) => [p(MECHANISM_LABELS[run.mechanism]), ...OBJECTIVES.map((o) => f2(obj[j][o], 2)), <span key="s" className="text-lemon">{f2(scores[j], 3)}</span>, front[j] ? "✓" : "—", pct(sens[j])])} />
              <Note>{t("社会福利的定义涉及规范性选择。同一个模拟社会，不同的人会给出不同评价；“随机权重下居首”的比例显示排名对权重有多敏感。帕累托 ✓ 表示没有其他机制在所有目标上都不差且至少一项更好。", "Defining social welfare involves normative choices. Different people can evaluate the same simulated society differently; 'ranked first under random weights' shows how sensitive the ranking is to the weights. Pareto ✓ means no other mechanism is at least as good on every objective and strictly better on one.")}</Note>
              <Table dense head={[t("群体", "Group"), ...MECHANISMS.map((m) => p(MECHANISM_LABELS[m]).slice(0, 8))]} rows={sh.map((_, i) => [name(i), ...MECHANISMS.map((_, j) => f2(util[j]?.[i], 3))])} />
              <p className="text-[11px] text-ink2">{t("群体效用 = 实现的分配与该群体偏好的平均一致度（0–1）。", "Group utility = mean alignment between realized allocations and the group's preferences (0–1).")}</p>
            </div>
          </Panel>

          <Panel kicker="POLICY MECHANISMS" title={t("社会政策机制：资金来源、成本、机制、时滞与权衡", "Social policy mechanisms: funding, cost, mechanism, delay and trade-offs")}>
            <div className="p-3"><Table dense head={[t("政策", "Policy"), t("资金来源", "Funding"), t("成本", "Cost"), t("机制", "Mechanism"), t("时滞", "Delay"), t("潜在收益", "Benefits"), t("权衡", "Trade-offs")]} rows={POLICY_DOCS.map((d) => [t(d.zh, d.en), d.funding, d.cost, d.mechanism, d.delay, d.benefits, d.tradeoffs])} /></div>
          </Panel>
          <SaveToNotebook module="civilization" title={t("治理比较", "Governance comparison")} getConfiguration={() => ({ governance: g, objectiveWeights: ow, objectives: runs.map((run, j) => ({ mechanism: run.mechanism, ...obj[j], weighted: scores[j] })) })} />
        </div>
      </div>
    </CivShell>
  );
}
