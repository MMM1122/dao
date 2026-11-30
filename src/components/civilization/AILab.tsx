"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select } from "@/components/ui";
import { TimeSeries, Bars } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv, useTrajectory } from "@/stores/civilization";
import { simulate, generateExogenous, cloneConfig, type SimConfig } from "@/lib/engines/civilization/dynamics";
import { oneAtATime } from "@/lib/engines/civilization/counterfactual";
import { AI_PRESETS } from "@/lib/engines/civilization/aiEconomy";
import { quantileSorted } from "@/lib/engines/civilization/statistics";
import { AI_KEYS, AI_LABELS, MECHANISMS, MECHANISM_LABELS, STATE_KEYS, STATE_LABELS, type Mechanism, type StateKey } from "@/lib/engines/civilization/types";
import { downloadCSV, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, f2 } from "./common";

interface BSpec { ownership: number; dividend: number; infoAccessAdd: number; mechanism: Mechanism }

function makeB(a: SimConfig, b: BSpec): SimConfig {
  const c = cloneConfig(a);
  c.ai.ownershipConcentration = b.ownership;
  c.distribution.aiDividend = b.dividend;
  c.ai.knowledgeAccessibility = Math.min(1, c.ai.knowledgeAccessibility + b.infoAccessAdd);
  c.stakeholders = c.stakeholders.map((s) => ({ ...s, informationAccess: Math.min(1, s.informationAccess + b.infoAccessAdd) }));
  c.governance.mechanism = b.mechanism;
  return c;
}

export function AILab() {
  const { t, p } = useT();
  const { config, setConfig } = useCiv();
  const tr = useTrajectory();
  const [step, setStep] = useState(50);
  const [b, setB] = useState<BSpec>({ ownership: 0.2, dividend: 0.5, infoAccessAdd: 0.2, mechanism: "population" });
  const [key, setKey] = useState<StateKey>("inequality");
  const [runs, setRuns] = useState(20);

  const econ = tr.ticks.map((tk) => ({ t: tk.t + 1, laborDemand: tk.aiEconomy.laborDemand, employment: tk.ai.employment, transition: tk.aiEconomy.transitionCosts, adoption: tk.ai.effectiveAdoption, retraining: tk.aiEconomy.retrainingCapacity, workingTime: tk.aiEconomy.workingTime }));
  const income = tr.ticks.map((tk) => ({ t: tk.t + 1, labor: tk.aiEconomy.laborIncome, capital: tk.aiEconomy.capitalIncome, revenue: tk.aiEconomy.publicRevenue, household: tk.aiEconomy.householdResources, output: tk.aiEconomy.totalOutput }));
  const tk = tr.ticks[Math.min(step, tr.ticks.length) - 1];

  const B = useMemo(() => makeB(config, b), [config, b]);
  const pair = useMemo(() => { const exo = generateExogenous(config.seed, config.steps); return { a: simulate(config, [], exo), b: simulate(B, [], exo) }; }, [config, B]);
  const pairData = pair.a.states.map((s, i) => ({ t: i, A: s[key], B: pair.b.states[i]?.[key] ?? null }));
  const attribution = useMemo(() => oneAtATime(config, [
    { id: "ownership", label: t("技术所有权", "Technology ownership"), apply: (c) => { c.ai.ownershipConcentration = b.ownership; return c; } },
    { id: "dividend", label: t("收益分配（AI 红利）", "Distribution of gains (AI dividend)"), apply: (c) => { c.distribution.aiDividend = b.dividend; return c; } },
    { id: "info", label: t("信息可及", "Information accessibility"), apply: (c) => makeB(c, { ownership: c.ai.ownershipConcentration, dividend: c.distribution.aiDividend, infoAccessAdd: b.infoAccessAdd, mechanism: c.governance.mechanism }) },
    { id: "gov", label: t("治理机制", "Governance mechanism"), apply: (c) => { c.governance.mechanism = b.mechanism; return c; } },
  ], key), [config, b, key, t]);
  const seedDiff = useMemo(() => {
    const d: number[] = [];
    for (let r = 0; r < runs; r++) {
      const seed = (config.seed + r * 7919) >>> 0;
      const exo = generateExogenous(seed, config.steps);
      const m = (c: SimConfig) => { const x = simulate({ ...c, seed }, [], exo).states; return x.reduce((s, v) => s + v[key], 0) / x.length; };
      d.push(m(B) - m(config));
    }
    const s = d.slice().sort((x, y) => x - y);
    return { mean: d.reduce((a, v) => a + v, 0) / d.length, p05: quantileSorted(s, 5), p95: quantileSorted(s, 95), pos: d.filter((v) => v > 1e-9).length, neg: d.filter((v) => v < -1e-9).length, n: d.length };
  }, [config, B, key, runs]);

  return (
    <CivShell
      title={{ zh: "AI 与文明", en: "AI & Civilization" }}
      subtitle={{ zh: "自动化、人机互补、采用成本、能源约束、转型、再培训、新任务与收益分配。模型中的自动化不等于永久失业；任何数值都不是对真实劳动力市场的预测。", en: "Automation, complementarity, adoption costs, energy constraints, transitions, retraining, new tasks and the distribution of gains. In this model automation does not equal permanent unemployment; no number is a forecast of real labour markets." }}
      tags={["simulation", "hypothesis"]}
    >
      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Panel kicker="SCENARIOS" title={t("情景预设（透明参数）", "Scenario presets (transparent parameters)")}>
            <div className="space-y-1 p-3">
              {AI_PRESETS.map((pr) => (
                <button key={pr.id} type="button" data-testid={`ai-preset-${pr.id}`} onClick={() => setConfig((c) => ({ ...c, ai: { ...c.ai, ...pr.ai }, distribution: { ...c.distribution, ...(pr.dist ?? {}) } }))}
                  className="block w-full border border-line px-2 py-1.5 text-left text-xs hover:border-gold">
                  <div className="text-ink">{t(pr.zh, pr.en)}</div>
                  <div className="text-[10px] text-ink2">{t(pr.note.zh, pr.note.en)}</div>
                </button>
              ))}
            </div>
          </Panel>
          <Panel kicker="AI TECHNOLOGY" title={t("AI 技术参数", "AI technology parameters")}>
            <div className="space-y-2 p-3">
              {AI_KEYS.map((k) => <Slider key={k} label={p(AI_LABELS[k])} value={config.ai[k]} min={0} max={1} onChange={(v) => setConfig((c) => ({ ...c, ai: { ...c.ai, [k]: v } }))} testId={`ai-${k}`} />)}
              <Slider label={t("AI 红利分享（按人口）", "AI dividend (paid by population share)")} value={config.distribution.aiDividend} min={0} max={1} onChange={(v) => setConfig((c) => ({ ...c, distribution: { ...c.distribution, aiDividend: v } }))} testId="ai-dividend" />
              <Slider label={t("缩短工作时间", "Working-time reduction")} value={config.distribution.workingTimeReduction} min={0} max={0.3} onChange={(v) => setConfig((c) => ({ ...c, distribution: { ...c.distribution, workingTimeReduction: v } }))} />
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel kicker="LABOUR TRANSITION" title={t("劳动需求、就业与转型成本", "Labour demand, employment and transition costs")}>
              <div className="p-3"><TimeSeries data={econ} xKey="t" yDomain={[0, 1]} height={240} label="labour" series={[{ key: "laborDemand", label: t("劳动需求", "Labour demand") }, { key: "employment", label: t("就业匹配", "Employment") }, { key: "transition", label: t("转型成本", "Transition costs") }, { key: "adoption", label: t("有效采用", "Effective adoption") }, { key: "retraining", label: t("再培训能力", "Retraining capacity") }]} /></div>
            </Panel>
            <Panel kicker="DISTRIBUTION" title={t("产出如何分配", "Where output goes")}>
              <div className="p-3"><TimeSeries data={income} xKey="t" height={240} label="income" series={[{ key: "output", label: t("总产出", "Total output"), width: 2 }, { key: "labor", label: t("劳动收入", "Labour income") }, { key: "capital", label: t("资本收入", "Capital income") }, { key: "revenue", label: t("公共收入", "Public revenue") }, { key: "household", label: t("家庭收入流", "Household income flow") }]} /></div>
            </Panel>
          </div>
          <Panel kicker="ACCOUNTING" title={t("生产核算（无凭空产生的资源）", "Production accounting (no unexplained resources)")} actions={<div className="w-56"><Slider label={t("步", "Step")} value={step} min={1} max={tr.ticks.length || 1} step={1} onChange={setStep} /></div>}>
            {tk && (
              <div className="grid gap-3 p-3 md:grid-cols-2">
                <Table testId="ai-accounting" head={[t("项", "Item"), t("值", "Value")]} rows={[
                  [t("总产出 Y", "Total output Y"), f2(tk.aiEconomy.totalOutput, 5)],
                  [t("公共收入 τY（下一步预算）", "Public revenue τY (next step's budget)"), f2(tk.aiEconomy.publicRevenue, 5)],
                  [t("劳动收入 λ(1−τ)Y", "Labour income λ(1−τ)Y"), f2(tk.aiEconomy.laborIncome, 5)],
                  [t("资本收入 (1−λ)(1−τ)Y", "Capital income (1−λ)(1−τ)Y"), f2(tk.aiEconomy.capitalIncome, 5)],
                  [t("残差 Y − Σ", "Residual Y − Σ"), (tk.aiEconomy.totalOutput - tk.aiEconomy.publicRevenue - tk.aiEconomy.laborIncome - tk.aiEconomy.capitalIncome).toExponential(1)],
                ]} />
                <Table head={[t("AI 子模型", "AI submodel"), t("值", "Value")]} rows={[
                  [t("采用资金 / 花费", "Adoption funding spent"), f2(tk.ai.adoptionCost, 5)], [t("能源需求 / 使用", "Energy demand / used"), `${f2(tk.ai.energyDemand, 4)} / ${f2(tk.ai.energyUsed, 4)}`],
                  [t("自动化任务份额", "Automated task share"), f2(tk.ai.automatedShare, 3)], [t("新任务", "New tasks"), f2(tk.ai.newTasks, 3)], [t("劳动份额 λ", "Labour share λ"), f2(tk.ai.laborShare, 3)], [t("AI 归因资本份额 φ", "AI-attributable capital fraction φ"), f2(tk.ai.aiCapitalFraction, 3)],
                ]} />
              </div>
            )}
          </Panel>

          <Panel kicker="KEY EXPERIMENT" title={t("两个社会：相同能力、人口、资源、知识与冲击，只改变四个因素", "Two societies: same capability, population, resources, knowledge and shocks — four factors differ")}>
            <div className="grid gap-4 p-3 lg:grid-cols-[260px_1fr]">
              <div className="space-y-2">
                <p className="text-xs text-ink2">{t("社会 A = 当前配置。社会 B：", "Society A = current configuration. Society B:")}</p>
                <Slider label={t("B · 技术所有权集中度", "B · technology ownership concentration")} value={b.ownership} min={0} max={1} onChange={(v) => setB({ ...b, ownership: v })} testId="ai-b-ownership" />
                <Slider label={t("B · AI 红利分享", "B · AI dividend")} value={b.dividend} min={0} max={1} onChange={(v) => setB({ ...b, dividend: v })} />
                <Slider label={t("B · 信息可及增量", "B · information accessibility increase")} value={b.infoAccessAdd} min={0} max={0.5} onChange={(v) => setB({ ...b, infoAccessAdd: v })} />
                <Select label={t("B · 治理机制", "B · governance mechanism")} value={b.mechanism} onChange={(v) => setB({ ...b, mechanism: v })} options={MECHANISMS.map((m) => ({ value: m, label: p(MECHANISM_LABELS[m]) }))} />
                <Select label={t("比较变量", "Variable")} value={key} onChange={setKey} options={STATE_KEYS.map((k) => ({ value: k, label: p(STATE_LABELS[k]) }))} testId="ai-key" />
                <Slider label={t("种子数（随机变异检验）", "Seeds (random-variation check)")} value={runs} min={5} max={40} step={5} onChange={setRuns} />
              </div>
              <div className="min-w-0 space-y-3">
                <TimeSeries data={pairData} xKey="t" yDomain={[0, 1]} height={220} label="A vs B" series={[{ key: "A", label: t("社会 A", "Society A") }, { key: "B", label: t("社会 B", "Society B") }]} />
                <Bars data={[...attribution.each.map((e) => ({ name: e.label, effect: +e.effect.toFixed(5) })), { name: t("交互项", "interaction"), effect: +attribution.interaction.toFixed(5) }]} xKey="name" height={180} label="attribution" series={[{ key: "effect", label: t("对均值的影响", "Effect on mean") }]} />
                <Table testId="ai-attribution" dense head={[t("来源", "Source"), t("均值差（B − A）", "Mean difference (B − A)")]} rows={[
                  ...attribution.each.map((e) => [t("单独改变：", "Alone: ") + e.label, f2(e.effect, 4)]),
                  [t("全部同时改变", "All together"), f2(attribution.joint, 4)],
                  [t("因素间交互", "Interaction between factors"), f2(attribution.interaction, 4)],
                  [t(`跨 ${seedDiff.n} 个种子：均值 [5%, 95%]`, `Across ${seedDiff.n} seeds: mean [5%, 95%]`), `${f2(seedDiff.mean, 4)} [${f2(seedDiff.p05, 4)}, ${f2(seedDiff.p95, 4)}]`],
                  [t("符号一致性", "Sign consistency"), `+${seedDiff.pos} / −${seedDiff.neg}`],
                ]} />
                <Note>{t("差异来源分三层：①模型假设——方程与系数固定，结果首先取决于它们；②政策与资源分配——上表的单因素与联合效应；③随机变异——若跨种子的差异区间跨越 0，就不能把差异归因于所改变的因素。这些都只是模拟内部的结论。", "Three layers of explanation: (1) model assumptions — equations and coefficients are fixed, and results depend on them first; (2) policy and resource allocation — the one-at-a-time and joint effects above; (3) random variation — if the across-seed interval spans 0, the difference cannot be attributed to the changed factors. All of this is internal to the simulation.")}</Note>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => downloadCSV(`ai-two-societies-${stamp()}.csv`, pair.a.states.map((s, i) => ({ t: i, ...Object.fromEntries(STATE_KEYS.flatMap((k) => [[`A_${k}`, s[k]], [`B_${k}`, pair.b.states[i]?.[k] ?? ""]])), data_type: "synthetic simulation" })))}>CSV</Button>
                  <SaveToNotebook module="civilization" title={t("AI 两社会实验", "AI two-society experiment")} getConfiguration={() => ({ societyA: config, societyBChanges: b, variable: key, attribution, seedDiff })} />
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </CivShell>
  );
}
