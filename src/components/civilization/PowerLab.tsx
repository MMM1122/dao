"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select } from "@/components/ui";
import { Bars, TimeSeries } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv, useTrajectory } from "@/stores/civilization";
import { powerMetrics, normalizeStakeholders, POWER_RATES } from "@/lib/engines/civilization/power";
import { POWER_DIMS, POWER_LABELS, POLICY_KEYS, POLICY_LABELS, type Stakeholder, type FeedbackSwitches } from "@/lib/engines/civilization/types";
import { CivShell, Note, Table, Toggle, f2, pct } from "./common";
import { votingPower, MAX_PLAYERS } from "@/lib/engines/civilization/coalitions";
import { decisionWeights } from "@/lib/engines/civilization/governance";
import { effectiveInfluence } from "@/lib/engines/civilization/power";
import { MECHANISM_LABELS } from "@/lib/engines/civilization/types";
import { PowerArchitecture } from "./Dashboard";

const FEEDBACK_INFO: Record<keyof FeedbackSwitches, { zh: string; en: string; dir: "+" | "−" | "±" }> = {
  resourceToPower: { zh: "资源份额 → 经济权力", en: "resource shares → economic power", dir: "+" },
  technologyToPower: { zh: "AI 所有权 → 技术权力", en: "AI ownership → technological power", dir: "+" },
  narrativeToAgenda: { zh: "叙事权力 → 议程设置权", en: "narrative power → agenda-setting power", dir: "+" },
  competition: { zh: "竞争：各维度向均等份额回归；同时降低集中对创新的拖累", en: "competition: every dimension drifts toward equal shares; concentration also dampens innovation", dir: "−" },
  transparency: { zh: "透明：信息支出把叙事权力拉向人口份额；信息集中降低信任", en: "transparency: information spending pulls narrative power toward population shares; info concentration lowers trust", dir: "−" },
  participation: { zh: "参与：参与能力把制度权力拉向人口份额", en: "participation: participation capacity pulls institutional power toward population shares", dir: "−" },
  oversight: { zh: "独立监督：监督支出把制度与议程权力拉向人口份额", en: "independent oversight: oversight spending pulls institutional and agenda power toward population shares", dir: "−" },
  coordinationBenefit: { zh: "协调收益：集中降低制度协调成本、提高制度目标（权衡：降低问责与信任）", en: "coordination benefit: concentration lowers coordination cost and raises the institutional target (trade-off: less accountability and trust)", dir: "±" },
};

export function PowerLab() {
  const { t, p } = useT();
  const { config, setConfig } = useCiv();
  const tr = useTrajectory();
  const [sel, setSel] = useState(0);
  const sh = config.stakeholders;
  const s = sh[Math.min(sel, sh.length - 1)];
  const m = useMemo(() => powerMetrics(sh, config.powerWeights), [sh, config.powerWeights]);
  const N = useMemo(() => normalizeStakeholders(sh), [sh]);
  const name = (x: Stakeholder) => p({ zh: x.name, en: x.nameEn ?? x.name });
  const edit = (patch: Partial<Stakeholder>) => setConfig((c) => ({ ...c, stakeholders: c.stakeholders.map((x, i) => (i === Math.min(sel, sh.length - 1) ? { ...x, ...patch } : x)) }));
  const lastTick = tr.ticks[tr.ticks.length - 1];
  const popSum = sh.reduce((a, x) => a + x.populationShare, 0);

  const dimData = sh.map((x, i) => ({ name: name(x).slice(0, 10), ...Object.fromEntries(POWER_DIMS.map((d) => [d, +N.dims[d][i].toFixed(4)])) }));
  const cmpData = m.rows.map((r, i) => ({ name: name(sh[i]).slice(0, 10), population: +r.populationShare.toFixed(4), resources: +r.resourceShare.toFixed(4), influence: +r.influenceShare.toFixed(4) }));
  const baData = sh.map((x, i) => ({ name: name(x).slice(0, 10), before: +m.rows[i].influenceShare.toFixed(4), after: lastTick ? +lastTick.stakeholderInfluence[i].toFixed(4) : 0 }));
  const conc = tr.states.map((st, i) => ({ t: i, power: st.powerConcentration, info: st.informationConcentration, inequality: st.inequality }));

  return (
    <CivShell
      title={{ zh: "权力分布实验室", en: "Power Distribution Lab" }}
      subtitle={{ zh: "权力被拆成五个维度分别追踪，再按你设定的权重聚合。经济财富集中不等于政治或叙事集中。所有群体均为虚构的简化类别。", en: "Power is tracked as five separate dimensions, then aggregated with weights you choose. Wealth concentration is not political or narrative concentration. All groups are fictional simplified categories." }}
      tags={["simulation", "hypothesis", "analogy"]}
    >
      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Panel kicker="STAKEHOLDERS" title={t("利益相关者编辑器", "Stakeholder editor")} actions={
            <div className="flex gap-1">
              <Button size="sm" data-testid="sh-add" onClick={() => { setConfig((c) => ({ ...c, stakeholders: [...c.stakeholders, { id: `s${Date.now().toString(36)}`, name: `群体 ${c.stakeholders.length + 1}`, nameEn: `Group ${c.stakeholders.length + 1}`, populationShare: 0.05, resources: 0.05, power: { economicPower: 0.05, institutionalPower: 0.05, technologicalPower: 0.05, narrativePower: 0.05, agendaSettingPower: 0.05 }, preferences: Object.fromEntries(POLICY_KEYS.map((k) => [k, 1])) as Stakeholder["preferences"], informationAccess: 0.5, participationCapacity: 0.5, expertise: 0.5 }] })); setSel(sh.length); }}>+ {t("添加", "Add")}</Button>
              <Button size="sm" variant="danger" disabled={sh.length <= 2} data-testid="sh-remove" onClick={() => { setConfig((c) => ({ ...c, stakeholders: c.stakeholders.filter((_, i) => i !== Math.min(sel, sh.length - 1)) })); setSel(0); }}>{t("删除", "Remove")}</Button>
            </div>
          }>
            <div className="space-y-2 p-3">
              <Select label={t("选择", "Select")} value={String(Math.min(sel, sh.length - 1))} onChange={(v) => setSel(Number(v))} options={sh.map((x, i) => ({ value: String(i), label: name(x) }))} testId="sh-select" />
              <label className="block text-xs text-ink2">{t("名称", "Name")}
                <input value={p({ zh: s.name, en: s.nameEn ?? s.name })} onChange={(e) => edit({ name: e.target.value, nameEn: e.target.value })} className="mt-1 h-8 w-full border border-line bg-bg px-2 text-sm text-ink" data-testid="sh-name" />
              </label>
              <Slider label={t("人口份额", "Population share")} value={s.populationShare} min={0} max={1} onChange={(v) => edit({ populationShare: v })} testId="sh-pop" />
              <Slider label={t("资源", "Resources")} value={s.resources} min={0} max={1} onChange={(v) => edit({ resources: v })} />
              {POWER_DIMS.map((d) => <Slider key={d} label={p(POWER_LABELS[d])} value={s.power[d]} min={0} max={1} onChange={(v) => edit({ power: { ...s.power, [d]: v } })} />)}
              <Slider label={t("信息获取", "Information access")} value={s.informationAccess} min={0} max={1} onChange={(v) => edit({ informationAccess: v })} />
              <Slider label={t("参与能力", "Participation capacity")} value={s.participationCapacity} min={0} max={1} onChange={(v) => edit({ participationCapacity: v })} />
              <Slider label={t("专业知识（仅用于混合治理）", "Expertise (hybrid mechanism only)")} value={s.expertise} min={0} max={1} onChange={(v) => edit({ expertise: v })} />
              <details className="text-xs text-ink2">
                <summary className="cursor-pointer">{t("政策偏好（使用前归一化为和为 1）", "Policy preferences (normalized to sum 1 before use)")}</summary>
                <div className="mt-2 space-y-1">{POLICY_KEYS.map((k) => <Slider key={k} label={p(POLICY_LABELS[k])} value={s.preferences[k]} min={0} max={5} step={0.1} onChange={(v) => edit({ preferences: { ...s.preferences, [k]: v } })} />)}</div>
              </details>
              {Math.abs(popSum - 1) > 1e-6 && (
                <div className="space-y-1">
                  <Note kind="warn">{t("人口份额之和为 ", "Population shares sum to ")}{popSum.toFixed(3)}{t("；模拟会自动归一化。", "; the simulation normalizes them.")}</Note>
                  <Button size="sm" data-testid="sh-normalize" onClick={() => setConfig((c) => ({ ...c, stakeholders: c.stakeholders.map((x) => ({ ...x, populationShare: popSum > 0 ? x.populationShare / popSum : 1 / sh.length })) }))}>{t("归一化人口份额", "Normalize population shares")}</Button>
                </div>
              )}
              {m.warnings.filter((w) => !w.startsWith("population")).map((w) => <Note key={w} kind="warn">{w}</Note>)}
            </div>
          </Panel>
          <Panel kicker="AGGREGATION WEIGHTS" title={t("影响力聚合权重（用户假设）", "Influence aggregation weights (your assumption)")}>
            <div className="space-y-2 p-3">
              {POWER_DIMS.map((d) => <Slider key={d} label={p(POWER_LABELS[d])} value={config.powerWeights[d]} min={0} max={3} step={0.1} onChange={(v) => setConfig((c) => ({ ...c, powerWeights: { ...c.powerWeights, [d]: v } }))} testId={`pw-${d}`} />)}
              <p className="font-mono text-[10px] text-ink2">influence_i = Σ_d w_d·share_i,d / Σ_d w_d</p>
            </div>
          </Panel>
        </div>

        <div className="space-y-4 min-w-0">
          <Panel kicker="STEP 1 · DIMENSIONS" title={t("五个权力维度（各自归一化为份额）", "Five power dimensions (each normalized to shares)")}>
            <div className="p-3"><Bars data={dimData} xKey="name" series={POWER_DIMS.map((d) => ({ key: d, label: p(POWER_LABELS[d]) }))} height={240} label="power dimensions" /></div>
          </Panel>
          <Panel kicker="STEP 2 · AGGREGATE" title={t("人口、资源与有效影响力份额", "Population vs resource vs effective influence shares")}>
            <div className="p-3"><Bars data={cmpData} xKey="name" series={[{ key: "population", label: t("人口份额", "Population share") }, { key: "resources", label: t("资源份额", "Resource share") }, { key: "influence", label: t("影响力份额", "Influence share") }]} height={220} label="comparison" /></div>
          </Panel>
          <Panel kicker="METRICS" title={t("集中度指标", "Concentration metrics")}>
            <div className="space-y-3 p-3">
              <Table testId="power-metrics" head={[t("利益相关者", "Stakeholder"), t("人口", "Population"), t("资源", "Resources"), t("影响力", "Influence"), t("影响力/人口", "Influence ÷ population")]}
                rows={m.rows.map((r, i) => [name(sh[i]), pct(r.populationShare), pct(r.resourceShare), pct(r.influenceShare), f2(r.influenceToPopulation, 2)])} />
              <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                {[
                  [t("最大影响力份额", "Largest influence share"), pct(m.largestInfluenceShare), "max_i s_i"],
                  [t("影响力 HHI", "Influence HHI"), f2(m.hhiInfluence, 3), "Σ s_i²  ∈ [1/n, 1]"],
                  [t("归一化 HHI", "Normalized HHI"), f2(m.hhiInfluenceNormalized, 3), "(HHI − 1/n)/(1 − 1/n)"],
                  [t("资源 HHI", "Resource HHI"), f2(m.hhiResources, 3), "Σ r_i²"],
                  [t("人均资源基尼", "Gini of per-capita resources"), f2(m.giniResourcesPerCapita, 3), "pop-weighted"],
                  [t("人均影响力基尼", "Gini of per-capita influence"), f2(m.giniInfluencePerCapita, 3), "pop-weighted"],
                ].map(([a, b, c]) => <div key={a} className="border border-line p-2"><div className="text-ink2">{a}</div><div className="font-mono text-lg text-ink">{b}</div><div className="font-mono text-[10px] text-ink2">{c}</div></div>)}
              </div>
              <p className="text-[11px] text-ink2">{t("HHI 作用于份额（群体层面）；基尼作用于按人口加权的人均值，仅在数值非负且均值为正时计算。各维度 HHI：", "HHI is computed on shares (group level); Gini on population-weighted per-capita values, only when values are nonnegative with a positive mean. Per-dimension HHI: ")}<span className="font-mono">{POWER_DIMS.map((d) => `${d.replace("Power", "")}=${m.dimHHI[d].toFixed(3)}`).join("  ")}</span></p>
            </div>
          </Panel>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel kicker="NETWORK" title={t("利益相关者影响网络（模拟末期）", "Stakeholder influence network (end of run)")}><div className="p-3"><PowerArchitecture tr={tr} cur={tr.states.length - 1} /></div></Panel>
            <Panel kicker="FLOW" title={t("资源 → 权力流", "Resource → power flow")}><div className="p-3"><FlowDiagram left={N.res} right={m.rows.map((r) => r.influenceShare)} labels={sh.map(name)} /></div></Panel>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel kicker="TIMELINE" title={t("集中度时间线（集成模拟）", "Concentration timeline (integrated simulation)")}>
              <div className="p-3"><TimeSeries data={conc} xKey="t" yDomain={[0, 1]} height={220} label="concentration" series={[{ key: "power", label: t("权力集中", "Power concentration") }, { key: "info", label: t("信息集中", "Information concentration") }, { key: "inequality", label: t("不平等", "Inequality") }]} /></div>
            </Panel>
            <Panel kicker="BEFORE / AFTER" title={t("影响力份额：t=0 与模拟末期", "Influence share: t=0 vs end of run")}>
              <div className="p-3"><Bars data={baData} xKey="name" height={220} label="before after" series={[{ key: "before", label: "t = 0" }, { key: "after", label: `t = ${tr.ticks.length}` }]} /></div>
            </Panel>
          </div>
          <CoalitionPanel />
          <Panel kicker="FEEDBACK" title={t("权力积累与抵消机制（可开关）", "Power accumulation & counteracting mechanisms (switchable)")}>
            <div className="grid gap-2 p-3 md:grid-cols-2">
              {(Object.keys(FEEDBACK_INFO) as (keyof FeedbackSwitches)[]).map((k) => (
                <div key={k} className="border border-line p-2">
                  <Toggle label={`${FEEDBACK_INFO[k].dir} ${t(FEEDBACK_INFO[k].zh, FEEDBACK_INFO[k].en)}`} checked={config.feedback[k]} onChange={(v) => setConfig((c) => ({ ...c, feedback: { ...c.feedback, [k]: v } }))} testId={`fb-${k}`} />
                  {k in POWER_RATES && <div className="mt-1 font-mono text-[10px] text-ink2">rate = {POWER_RATES[k as keyof typeof POWER_RATES]}</div>}
                </div>
              ))}
            </div>
            <div className="px-3 pb-3"><Note>{t("模型不预设“集中必然崩溃”或“分散必然幸福”。集中可降低协调成本、加快决策；也会降低问责、信任与创新激励，并增加对单点的脆弱性。分散提高代表性，但增加协调成本与碎片化风险。关掉开关，观察结果如何依赖这些假设。", "The model does not assume that concentration always produces collapse or that decentralization always produces wellbeing. Concentration can lower coordination costs and speed decisions; it can also reduce accountability, trust and innovation incentives and add single-point vulnerability. Dispersion improves representation but raises coordination costs and fragmentation risk. Toggle the switches to see how outcomes depend on these assumptions.")}</Note></div>
          </Panel>
          <SaveToNotebook module="civilization" title={t("权力分布快照", "Power distribution snapshot")} getConfiguration={() => ({ stakeholders: sh, powerWeights: config.powerWeights, feedback: config.feedback, metrics: m })} />
        </div>
      </div>
    </CivShell>
  );
}

function FlowDiagram({ left, right, labels }: { left: number[]; right: number[]; labels: string[] }) {
  const { t } = useT();
  const H = 260;
  const stack = (xs: number[]) => { let y = 10; return xs.map((v) => { const h = Math.max(1, v * (H - 20 - xs.length * 3)); const r = { y, h }; y += h + 3; return r; }); };
  const L = stack(left), R = stack(right);
  return (
    <svg viewBox={`0 0 360 ${H}`} className="w-full" role="img" aria-label={t("资源份额到影响力份额的流向", "Flow from resource shares to influence shares")}>
      {L.map((l, i) => (
        <g key={i}>
          <path d={`M90,${l.y} C180,${l.y} 180,${R[i].y} 270,${R[i].y} L270,${R[i].y + R[i].h} C180,${R[i].y + R[i].h} 180,${l.y + l.h} 90,${l.y + l.h} Z`} fill={`var(--s${i % 7})`} fillOpacity={0.25} stroke={`var(--s${i % 7})`} strokeOpacity={0.5} />
          <rect x={84} y={l.y} width={6} height={l.h} fill={`var(--s${i % 7})`} />
          <rect x={270} y={R[i].y} width={6} height={R[i].h} fill={`var(--s${i % 7})`} />
          <text x={80} y={l.y + l.h / 2 + 3} textAnchor="end" fontSize="9" fill="var(--text2)">{labels[i].slice(0, 8)}</text>
          <text x={280} y={R[i].y + R[i].h / 2 + 3} fontSize="9" fill="var(--text2)">{(right[i] * 100).toFixed(0)}%</text>
        </g>
      ))}
      <text x={87} y={H - 2} textAnchor="middle" fontSize="9" fill="var(--text2)">{t("资源", "resources")}</text>
      <text x={273} y={H - 2} textAnchor="middle" fontSize="9" fill="var(--text2)">{t("影响力", "influence")}</text>
    </svg>
  );
}

type WeightSource = "population" | "mechanism" | "influence" | "resources";

/** Coalitions & voting power (P2 item): nominal weights vs the power to change outcomes. */
function CoalitionPanel() {
  const { t, p } = useT();
  const { config } = useCiv();
  const sh = config.stakeholders;
  const [source, setSource] = useState<WeightSource>("population");
  const [quota, setQuota] = useState(0.5);
  const N = normalizeStakeholders(sh);
  const weights = source === "population" ? N.pop : source === "resources" ? N.res : source === "influence" ? effectiveInfluence(N.dims, config.powerWeights).influence : decisionWeights(sh, config.governance.mechanism, config.powerWeights, config.governance.hybrid).weights;
  const name = (i: number) => p({ zh: sh[i].name, en: sh[i].nameEn ?? sh[i].name });
  if (sh.length > MAX_PLAYERS) return <Panel kicker="COALITIONS" title={t("联盟与投票权力", "Coalitions & voting power")}><div className="p-3"><Note kind="warn">{t(`精确计算最多支持 ${MAX_PLAYERS} 个群体。`, `Exact computation supports at most ${MAX_PLAYERS} groups.`)}</Note></div></Panel>;
  const v = votingPower(weights, quota);
  const data = sh.map((_, i) => ({ name: name(i).slice(0, 8), weight: +v.weightShares[i].toFixed(4), banzhaf: +v.banzhaf[i].toFixed(4), shapley: +v.shapleyShubik[i].toFixed(4) }));
  return (
    <Panel kicker="COALITIONS · P2" title={t("联盟与投票权力：权重 ≠ 权力", "Coalitions & voting power: weight ≠ power")}>
      <div className="space-y-3 p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label={t("投票权重来源", "Voting weights from")} value={source} onChange={setSource} testId="coal-source" options={[
            { value: "population", label: t("人口份额", "Population shares") },
            { value: "mechanism", label: `${t("当前决策机制", "Current decision mechanism")} (${p(MECHANISM_LABELS[config.governance.mechanism])})` },
            { value: "influence", label: t("有效影响力", "Effective influence") },
            { value: "resources", label: t("资源份额", "Resource shares") },
          ]} />
          <Slider label={t("通过门槛 q（权重份额需 > q）", "Quota q (weight share must exceed q)")} value={quota} min={0.5} max={0.95} step={0.01} onChange={setQuota} testId="coal-quota" />
        </div>
        <Bars data={data} xKey="name" height={220} label="voting power" series={[{ key: "weight", label: t("权重份额", "Weight share") }, { key: "banzhaf", label: "Banzhaf" }, { key: "shapley", label: "Shapley–Shubik" }]} />
        <Table testId="coal-table" dense head={[t("群体", "Group"), t("权重份额", "Weight share"), t("关键票次数", "Swings"), "Banzhaf", "Shapley–Shubik", t("角色", "Role")]}
          rows={sh.map((_, i) => [name(i), pct(v.weightShares[i]), v.swings[i], pct(v.banzhaf[i]), pct(v.shapleyShubik[i]), v.dictator === i ? t("独裁者", "dictator") : v.dummies.includes(i) ? t("虚设（从不关键）", "dummy (never pivotal)") : "—"])} />
        <div className="text-xs text-ink2">
          <div>{t("获胜联盟数：", "Winning coalitions: ")}<span className="font-mono text-ink">{v.winningCount}</span> / {1 << sh.length} · {t("最小获胜联盟：", "Minimal winning coalitions: ")}</div>
          <ul className="mt-1 max-h-36 space-y-0.5 overflow-y-auto font-mono text-[11px]" data-testid="coal-mwc">
            {v.minimalWinning.map((c, k) => <li key={k}>{"{"}{c.map(name).join(", ")}{"}"}</li>)}
          </ul>
        </div>
        <Note>{t("Banzhaf 指数数一个群体有多少次能把输的联盟变成赢的联盟；Shapley–Shubik 指数是在所有加入顺序中它恰好成为关键一票的比例。权重份额相近的群体可能权力完全不同：权重超过门槛者成为独裁者，其他群体则成为虚设。这是关于形式投票规则的计算，不描述真实政治中的结盟、谈判或忠诚。", "The Banzhaf index counts how often a group turns a losing coalition into a winning one; the Shapley–Shubik index is the share of joining orders in which it casts the pivotal vote. Groups with similar weights can hold very different power: a group above the quota becomes a dictator and the others become dummies. This computes formal voting rules only; it does not describe real coalition-building, negotiation or loyalty.")}</Note>
      </div>
    </Panel>
  );
}
