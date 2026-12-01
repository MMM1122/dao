"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select, Empty } from "@/components/ui";
import { TimeSeries, Bars } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv } from "@/stores/civilization";
import { runBranches, INTERVENTIONS } from "@/lib/engines/civilization/counterfactual";
import { useSimJob } from "./useSimJob";
import { stakeholderUtility } from "@/lib/engines/civilization/evaluation";
import { STATE_KEYS, STATE_LABELS, type StateKey } from "@/lib/engines/civilization/types";
import { downloadCSV, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, JobStatus, f2 } from "./common";

export function CounterfactualLab() {
  const { t, p } = useT();
  const { config, branches, setBranches } = useCiv();
  const [step, setStep] = useState(Math.round(config.steps / 3));
  const [picked, setPicked] = useState<string[]>(["gains", "oversight"]);
  const [key, setKey] = useState<StateKey>("inequality");
  const [runs, setRuns] = useState(15);
  const res = useMemo(() => (branches.length ? runBranches(config, branches) : null), [config, branches]);
  const sensJob = useSimJob(res && res.branches[0] ? { kind: "cfSensitivity" as const, config, intervention: res.branches[0].intervention, key, runs } : null);
  const sens = sensJob.result;
  const util = useMemo(() => (res ? [stakeholderUtility(res.baseline), ...res.branches.map((b) => stakeholderUtility(b.trajectory))] : []), [res]);
  const name = (i: number) => p({ zh: config.stakeholders[i].name, en: config.stakeholders[i].nameEn ?? config.stakeholders[i].name });

  const build = () => setBranches(picked.map((id) => INTERVENTIONS.find((x) => x.id === id)!.build(Math.min(step, config.steps - 1), config)));
  const chart = res ? res.baseline.states.map((s, i) => ({ t: i, base: s[key], ...Object.fromEntries(res.branches.map((b, j) => [`b${j}`, b.trajectory.states[i]?.[key] ?? null])) })) : [];
  const preOk = res ? res.branches.every((b) => b.divergenceStep === null || b.divergenceStep > b.intervention.fromStep) : false;
  const lastInf = (tr: NonNullable<typeof res>["baseline"]) => tr.ticks[tr.ticks.length - 1]?.stakeholderInfluence ?? [];

  return (
    <CivShell
      title={{ zh: "反事实文明", en: "Counterfactual Civilization" }}
      subtitle={{ zh: "同一个虚构文明、同一串外部随机冲击：在某一时刻改变一个决定，比较分支。合成反事实只说明“在这些假设下模型意味着什么”，不说明真实历史本来会怎样。", en: "The same fictional civilization and the same exogenous shocks: change one decision at one moment and compare the branches. Synthetic counterfactuals show what the model implies under its assumptions, not what would have happened in actual history." }}
      tags={["simulation", "hypothesis"]}
    >
      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <Panel kicker="INTERVENTION" title={t("干预设置", "Intervention setup")}>
          <div className="space-y-2 p-3">
            <p className="text-xs text-ink2">{t("初始条件、治理机制与利益相关者来自共享配置（控制台、权力、治理页）。种子 ", "Initial conditions, governance and stakeholders come from the shared configuration (Control Panel, Power, Governance). Seed ")}<span className="font-mono text-ink">{config.seed}</span>.</p>
            <Slider label={t("干预时刻", "Intervention step")} value={step} min={1} max={config.steps - 1} step={1} onChange={setStep} testId="cf-step" />
            <div className="space-y-1">
              {INTERVENTIONS.map((iv) => (
                <label key={iv.id} className="flex items-center gap-2 text-xs text-ink2">
                  <input type="checkbox" checked={picked.includes(iv.id)} disabled={!picked.includes(iv.id) && picked.length >= 4} onChange={(e) => setPicked((x) => (e.target.checked ? [...x, iv.id] : x.filter((y) => y !== iv.id)))} data-testid={`cf-pick-${iv.id}`} />
                  {t(iv.zh, iv.en)}
                </label>
              ))}
            </div>
            <p className="text-[10px] text-ink2">{t("每个勾选项生成一个分支（最多 4 个）。", "Each checked item creates one branch (up to 4).")}</p>
            <div className="flex gap-1">
              <Button variant="primary" size="sm" disabled={!picked.length} onClick={build} data-testid="cf-run">{t("生成分支", "Generate branches")}</Button>
              <Button size="sm" onClick={() => setBranches([])}>{t("清除", "Clear")}</Button>
            </div>
          </div>
        </Panel>

        <div className="min-w-0 space-y-4">
          {!res ? <Empty title={t("尚无分支", "No branches yet")}>{t("选择干预与时刻，然后生成分支。", "Pick interventions and a step, then generate branches.")}</Empty> : (
            <>
              <Panel kicker="BRANCHING TIMELINE" title={t("分支时间线", "Branching timeline")} actions={<Select label={t("变量", "Variable")} value={key} onChange={setKey} options={STATE_KEYS.map((k) => ({ value: k, label: p(STATE_LABELS[k]) }))} testId="cf-var" />}>
                <div className="space-y-2 p-3">
                  <TimeSeries data={chart} xKey="t" yDomain={[0, 1]} height={280} label="branches" refXs={[...new Set(res.branches.map((b) => b.intervention.fromStep))]} series={[{ key: "base", label: t("原始世界", "Original world"), width: 2 }, ...res.branches.map((b, j) => ({ key: `b${j}`, label: b.intervention.label, styleIndex: j + 1 }))]} />
                  <p className="text-xs" data-testid="cf-integrity"><span className={preOk ? "text-green" : "text-danger"}>{preOk ? "✓" : "✗"}</span> {t("干预前历史完全相同；所有分支使用同一外部随机序列（相同种子）。分歧开始于：", "Pre-intervention history identical; every branch uses the same exogenous series (same seed). Divergence begins at: ")}<span className="font-mono">{res.branches.map((b) => (b.divergenceStep === null ? t("无变化", "no change") : `t=${b.divergenceStep}`)).join(" · ")}</span></p>
                  {res.branches.filter((b) => b.trajectory.error).map((b) => <Note key={b.intervention.id} kind="error">{b.intervention.label}: {b.trajectory.error}</Note>)}
                </div>
              </Panel>
              <Panel kicker="DIFFERENCES" title={t("末期变量差异（分支 − 原始）", "Final differences (branch − original)")}>
                <div className="p-3">
                  <Table testId="cf-diff" dense head={[t("变量", "Variable"), ...res.branches.map((b) => b.intervention.label)]} rows={STATE_KEYS.map((k) => [p(STATE_LABELS[k]), ...res.branches.map((b) => { const v = b.finalDiff[k]; return <span key={b.intervention.id} className={v > 1e-4 ? "text-green" : v < -1e-4 ? "text-[var(--s1)]" : ""}>{v > 0 ? "+" : ""}{v.toFixed(4)}</span>; })])} />
                  <p className="mt-1 text-[11px] text-ink2">{t("“更好”取决于你的目标：同一干预可能提高一项、降低另一项（见治理页的多目标评价）。", "Whether a change is 'better' depends on your objectives: one intervention may raise one variable and lower another (see the multi-objective evaluation on the Governance page).")}</p>
                </div>
              </Panel>
              <div className="grid gap-4 lg:grid-cols-2">
                <Panel kicker="POWER" title={t("末期影响力份额", "Final influence shares")}>
                  <div className="p-3"><Bars data={config.stakeholders.map((_, i) => ({ name: name(i).slice(0, 8), base: +(lastInf(res.baseline)[i] ?? 0).toFixed(4), ...Object.fromEntries(res.branches.map((b, j) => [`b${j}`, +(lastInf(b.trajectory)[i] ?? 0).toFixed(4)])) }))} xKey="name" height={220} label="influence" series={[{ key: "base", label: t("原始", "Original") }, ...res.branches.map((b, j) => ({ key: `b${j}`, label: b.intervention.label.slice(0, 18) }))]} /></div>
                </Panel>
                <Panel kicker="STAKEHOLDERS" title={t("群体资源与政策一致度变化", "Group resources & policy alignment changes")}>
                  <div className="p-3"><Table dense head={[t("群体", "Group"), ...res.branches.map((b) => `Δ ${b.intervention.label.slice(0, 14)}`)]} rows={config.stakeholders.map((_, i) => [name(i), ...res.branches.map((b, j) => `${f2(b.resourceChange[i], 3)} / ${f2((util[j + 1]?.[i] ?? 0) - (util[0]?.[i] ?? 0), 3)}`)])} />
                    <p className="mt-1 text-[10px] text-ink2">{t("每格：资源变化 / 政策一致度变化", "Each cell: resource change / policy-alignment change")}</p></div>
                </Panel>
              </div>
              {(sens || sensJob.running) && (
                <Panel kicker="SENSITIVITY" title={t(`对随机种子的敏感性：${res.branches[0].intervention.label}`, `Sensitivity to the random seed: ${res.branches[0].intervention.label}`)} actions={<div className="w-48"><Slider label={t("种子数", "Seeds")} value={runs} min={5} max={40} step={5} onChange={setRuns} /></div>}>
                  <div className="grid gap-3 p-3 lg:grid-cols-2">
                    {sens && <Bars data={sens.diffs.map((d, i) => ({ seed: String(i + 1), diff: +d.toFixed(5) }))} xKey="seed" height={180} label="seed sensitivity" series={[{ key: "diff", label: t("干预后均值差", "Post-intervention mean difference") }]} />}
                    <div className="lg:col-span-2"><JobStatus testId="cf-sens-job" running={sensJob.running} done={sensJob.done} total={sensJob.total} mode={sensJob.mode} stale={sensJob.stale} /></div>
                    {sens && <Table head={[t("统计", "Statistic"), t("值", "Value")]} rows={[["runs", sens.runs], ["mean", f2(sens.mean, 4)], ["p05 / p50 / p95", `${f2(sens.p05, 4)} / ${f2(sens.p50, 4)} / ${f2(sens.p95, 4)}`], [t("正 / 负", "positive / negative"), `${sens.positive} / ${sens.negative}`]]} />}
                  </div>
                </Panel>
              )}
              <div className="flex gap-2">
                <Button size="sm" onClick={() => downloadCSV(`counterfactual-${stamp()}.csv`, res.baseline.states.map((s, i) => ({ t: i, ...Object.fromEntries(STATE_KEYS.map((k) => [`base_${k}`, s[k]])), ...Object.fromEntries(res.branches.flatMap((b, j) => STATE_KEYS.map((k) => [`b${j}_${k}`, b.trajectory.states[i]?.[k] ?? ""]))), data_type: "synthetic counterfactual" })))} data-testid="cf-export">CSV</Button>
                <SaveToNotebook module="civilization" title={t("反事实分支", "Counterfactual branches")} getConfiguration={() => ({ seed: config.seed, interventions: branches, finalDiffs: res.branches.map((b) => ({ label: b.intervention.label, ...b.finalDiff })) })} />
                <Link href="/lab/civilization/dynamics" className="self-center text-xs text-gold">{t("在控制台的“反事实宇宙”视图中查看 →", "View in the Control Panel's Counterfactual universe →")}</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </CivShell>
  );
}
