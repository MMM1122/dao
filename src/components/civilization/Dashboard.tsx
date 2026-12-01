"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select, Segmented, Empty, Flash, useFlash, Mono } from "@/components/ui";
import { TimeSeries } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv, useTrajectory, normalizeConfig } from "@/stores/civilization";
import { SCENARIOS, PIPELINE, MAX_STEPS, type Trajectory, type SimConfig } from "@/lib/engines/civilization/dynamics";
import { runBranches } from "@/lib/engines/civilization/counterfactual";
import { STATE_KEYS, STATE_LABELS, ENV_KEYS, ENV_LABELS, ENV_RANGES, POLICY_KEYS, POLICY_LABELS, MECHANISMS, MECHANISM_LABELS, POWER_DIMS, type StateKey } from "@/lib/engines/civilization/types";
import { describe } from "@/lib/engines/civilization/statistics";
import { downloadJSON, downloadCSV, copyText, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, NumberInput, f2, pct, C } from "./common";

type Mode = "network" | "power" | "timeline" | "universe";
type BottomTab = "debugger" | "logs" | "stats" | "assumptions" | "raw";

export function trajectoryRows(tr: Trajectory) {
  return tr.states.map((s, t) => {
    const tk = t > 0 ? tr.ticks[t - 1] : null;
    return {
      t, ...Object.fromEntries(STATE_KEYS.map((k) => [k, +s[k].toFixed(6)])),
      shock: tk ? +tk.shock.toFixed(6) : "", budget: tk ? +tk.budget.toFixed(6) : "",
      ...Object.fromEntries(POLICY_KEYS.map((k) => [`policy_${k}`, tk ? +tk.policy[k].toFixed(6) : ""])),
      data_type: "synthetic simulation output (not an observation)",
    };
  });
}

export function Dashboard() {
  const { t, p } = useT();
  const { config, scenarioId, cursor, setCursor, setConfig, applyScenario, reset, replaceConfig, branches } = useCiv();
  const tr = useTrajectory();
  const last = tr.states.length - 1;
  const cur = Math.min(cursor, last);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(8);
  const [mode, setMode] = useState<Mode>("network");
  const [tab, setTab] = useState<BottomTab>("debugger");
  const [vars, setVars] = useState<StateKey[]>(["economicOutput", "publicWellbeing", "inequality", "powerConcentration", "knowledgeStock"]);
  const [msg, flash] = useFlash();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const c = useCiv.getState().cursor;
      if (c >= last) { setPlaying(false); return; }
      useCiv.getState().setCursor(c + 1);
    }, 1000 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, last]);

  const S = tr.states[cur];
  const prev = tr.states[Math.max(0, cur - 1)];
  const tick = cur > 0 ? tr.ticks[cur - 1] : null;
  const chart = useMemo(() => tr.states.map((s, i) => ({ t: i, ...Object.fromEntries(STATE_KEYS.map((k) => [k, s[k]])) })), [tr]);
  const shocks = useMemo(() => tr.ticks.filter((k) => k.shock > 0).map((k) => k.t + 1), [tr]);

  return (
    <CivShell
      title={{ zh: "文明控制台 · 集成模拟", en: "Civilization Control Panel · Integrated Simulation" }}
      subtitle={{ zh: "一个模拟，多个入口：利益相关者、权力权重、治理机制、信息可及与 AI 参数都改变同一个状态向量。所有数值均为无量纲指数，不是预测。", en: "One simulation, many entry points: stakeholders, power weights, governance, information access and AI parameters all feed the same state vector. All values are dimensionless indices, not forecasts." }}
      tags={["simulation", "hypothesis", "analogy"]}
    >
      {/* Top bar */}
      <div className="mb-4 flex flex-wrap items-end gap-3 border border-line bg-bg2/60 p-3" data-testid="civ-toolbar">
        <Select label={t("情景", "Scenario")} value={scenarioId.replace("*", "")} onChange={(v) => applyScenario(v)} testId="civ-scenario"
          options={SCENARIOS.map((s) => ({ value: s.id, label: t(s.zh, s.en) }))} />
        {scenarioId.endsWith("*") && <span className="self-center font-mono text-[10px] text-gold">{t("已修改", "modified")}</span>}
        <span className="self-center text-[10px] text-ink2" title={t("配置（虚构、非个人数据）保存在本浏览器；导入的 CSV 不保存。重置会清除保存的配置。", "The configuration (fictional, non-personal) is saved in this browser; imported CSV files are not. Reset clears the saved configuration.")}>{t("● 已保存在本浏览器", "● saved in this browser")}</span>
        <NumberInput label={t("种子", "Seed")} value={config.seed} onChange={(v) => setConfig((c) => ({ ...c, seed: Math.round(v) >>> 0 }))} testId="civ-seed" />
        <NumberInput label={t("步数", "Steps")} value={config.steps} min={20} max={MAX_STEPS} onChange={(v) => setConfig((c) => ({ ...c, steps: Math.round(v) }))} testId="civ-steps" />
        <div className="flex gap-1">
          <Button size="sm" variant="primary" onClick={() => { if (cur >= last) setCursor(0); setPlaying((x) => !x); }} data-testid="civ-play">{playing ? `❚❚ ${t("暂停", "Pause")}` : `▶ ${t("播放", "Play")}`}</Button>
          <Button size="sm" onClick={() => { setPlaying(false); setCursor(Math.min(last, cur + 1)); }} data-testid="civ-step">{t("单步", "Step")} →</Button>
          <Button size="sm" onClick={() => { setPlaying(false); reset(); flash(t("已重置", "Reset")); }} data-testid="civ-reset">{t("重置", "Reset")}</Button>
        </div>
        <div className="w-36"><Slider label={t("速度", "Speed")} value={speed} min={1} max={30} step={1} onChange={setSpeed} format={(v) => `${v}/s`} /></div>
        <div className="ml-auto flex flex-wrap gap-1">
          <Button size="sm" onClick={() => downloadJSON(`civilization-config-${stamp()}.json`, config)} data-testid="civ-export-config">{t("导出配置", "Export config")}</Button>
          <Button size="sm" onClick={() => downloadCSV(`civilization-trajectory-${stamp()}.csv`, trajectoryRows(tr))} data-testid="civ-export-csv">CSV</Button>
          <Button size="sm" onClick={async () => { await copyText(JSON.stringify({ config, final: tr.states[last] }, null, 2)); flash(t("已复制 JSON", "JSON copied")); }} data-testid="civ-copy-json">{t("复制 JSON", "Copy JSON")}</Button>
          <Button size="sm" onClick={() => fileRef.current?.click()}>{t("导入配置", "Import config")}</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label={t("导入配置文件", "Import configuration file")}
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { const j = normalizeConfig(JSON.parse(await f.text())); if (!j) throw new Error("shape"); replaceConfig(j); flash(t("已导入", "Imported")); }
              catch { flash(t("文件不是有效的配置", "Not a valid configuration file")); }
            }} />
        </div>
      </div>
      <Flash msg={msg} />
      {tr.error && <div className="mb-4"><Note kind="error">{t("模拟在第", "Simulation halted at step ")}{tr.haltedAt}{t(" 步停止：", ": ")}{tr.error}. {t("请在治理页修正约束；预算不会被悄悄改动。", "Fix the constraints on the Governance page; the budget is never silently changed.")}</Note></div>}

      <div className="grid gap-4 xl:grid-cols-[280px_1fr_280px]">
        {/* Left: inputs */}
        <div className="space-y-4">
          <Panel kicker="ENVIRONMENT" title={t("环境", "Environment")}>
            <div className="space-y-2 p-3">
              {ENV_KEYS.map((k) => (
                <Slider key={k} label={p(ENV_LABELS[k])} value={config.env[k]} min={ENV_RANGES[k][0]} max={ENV_RANGES[k][1]} step={(ENV_RANGES[k][1] - ENV_RANGES[k][0]) / 100} onChange={(v) => setConfig((c) => ({ ...c, env: { ...c.env, [k]: v } }))} testId={`env-${k}`} />
              ))}
            </div>
          </Panel>
          <Panel kicker="TECHNOLOGY · GOVERNANCE" title={t("技术与治理", "Technology & governance")}>
            <div className="space-y-2 p-3">
              <Slider label={t("AI 能力上限", "AI capability")} value={config.ai.capability} min={0} max={1} onChange={(v) => setConfig((c) => ({ ...c, ai: { ...c.ai, capability: v } }))} />
              <Slider label={t("AI 所有权集中度", "AI ownership concentration")} value={config.ai.ownershipConcentration} min={0} max={1} onChange={(v) => setConfig((c) => ({ ...c, ai: { ...c.ai, ownershipConcentration: v } }))} />
              <Select label={t("决策机制", "Decision mechanism")} value={config.governance.mechanism} onChange={(v) => setConfig((c) => ({ ...c, governance: { ...c.governance, mechanism: v } }))} options={MECHANISMS.map((m) => ({ value: m, label: p(MECHANISM_LABELS[m]) }))} testId="civ-mechanism" />
              <Slider label={t("税率（公共预算份额）", "Tax rate (public budget share)")} value={config.distribution.taxRate} min={0} max={0.5} onChange={(v) => setConfig((c) => ({ ...c, distribution: { ...c.distribution, taxRate: v } }))} />
              <div className="flex flex-wrap gap-1 pt-1 text-xs">
                {[["/lab/civilization/power", "利益相关者与权力", "Stakeholders & power"], ["/lab/civilization/governance", "治理细节", "Governance details"], ["/lab/civilization/narrative", "信息", "Information"], ["/lab/civilization/ai", "AI 参数", "AI parameters"]].map(([h, zh, en]) => (
                  <Link key={h} href={h} className="border border-line px-2 py-0.5 text-ink2 hover:border-gold hover:text-gold">{t(zh, en)} →</Link>
                ))}
              </div>
            </div>
          </Panel>
        </div>

        {/* Center: visual modes */}
        <Panel kicker={`t = ${cur} / ${last}`} title={t("系统视图", "System view")} actions={
          <Segmented label={t("视图", "View")} value={mode} onChange={setMode} testId="civ-mode" options={[
            { value: "network", label: t("文明网络", "Civilization network") }, { value: "power", label: t("权力架构", "Power architecture") },
            { value: "timeline", label: t("历史时间线", "Timeline") }, { value: "universe", label: t("反事实宇宙", "Counterfactual universe") },
          ]} />
        }>
          <div className="p-3">
            {mode === "network" && <CivNetwork tr={tr} cur={cur} />}
            {mode === "power" && <PowerArchitecture tr={tr} cur={cur} />}
            {mode === "timeline" && (
              <div>
                <div className="mb-2 flex flex-wrap gap-1">
                  {STATE_KEYS.map((k) => (
                    <Button key={k} size="sm" active={vars.includes(k)} onClick={() => setVars((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k].slice(-6)))}>{p(STATE_LABELS[k])}</Button>
                  ))}
                </div>
                <TimeSeries data={chart} xKey="t" series={vars.map((k) => ({ key: k, label: p(STATE_LABELS[k]) }))} yDomain={[0, 1]} height={300} refX={cur} refXs={shocks} label={t("状态时间线", "State timeline")} />
                <p className="mt-1 text-[11px] text-ink2">{t("红色虚线：外部冲击；黄线：当前时刻。", "Red dashed: external shocks; yellow: current step.")}</p>
              </div>
            )}
            {mode === "universe" && <Universe config={config} branchesCount={branches.length} />}
          </div>
        </Panel>

        {/* Right: state inspector */}
        <Panel kicker="STATE INSPECTOR" title={t("状态检视", "State inspector")}>
          <ul className="divide-y divide-line/60 p-2" data-testid="civ-state">
            {STATE_KEYS.map((k) => {
              const d = S[k] - prev[k];
              return (
                <li key={k} className="py-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-ink2">{p(STATE_LABELS[k])}</span>
                    <span className="font-mono text-ink">{f2(S[k], 3)} <span className={d > 1e-6 ? "text-green" : d < -1e-6 ? "text-[var(--s1)]" : "text-ink2"}>{d > 1e-6 ? "▲" : d < -1e-6 ? "▼" : "·"}</span></span>
                  </div>
                  <div className="mt-0.5 h-1 bg-line"><div className="h-1" style={{ width: `${S[k] * 100}%`, background: k === "knowledgeStock" ? C.knowledge : k === "socialPressure" || k === "inequality" ? C.pressure : "var(--green)" }} /></div>
                </li>
              );
            })}
          </ul>
          <p className="px-3 pb-3 text-[10px] leading-relaxed text-ink2">{t("指数 ∈ [0,1]。福祉、信任、压力等是模型变量，不是心理或社会测量。", "Indices ∈ [0,1]. Wellbeing, trust and pressure are model variables, not psychological or social measurements.")}</p>
        </Panel>
      </div>

      {/* Timeline scrubber */}
      <div className="mt-4 border border-line bg-bg2/60 p-3">
        <Slider label={t("时间线导航", "Timeline navigation")} value={cur} min={0} max={last} step={1} onChange={(v) => { setPlaying(false); setCursor(v); }} format={(v) => `t = ${v}`} testId="civ-cursor" />
      </div>

      {/* Bottom tabs */}
      <Panel className="mt-4" kicker="INSPECT" title={t("调试器 · 日志 · 统计 · 假设 · 原始数据", "Debugger · Logs · Statistics · Assumptions · Raw data")} actions={
        <Segmented label="tab" value={tab} onChange={setTab} testId="civ-tab" options={[
          { value: "debugger", label: t("调试器", "Debugger") }, { value: "logs", label: t("运行日志", "Runtime logs") }, { value: "stats", label: t("统计", "Statistics") },
          { value: "assumptions", label: t("假设", "Assumptions") }, { value: "raw", label: t("原始数据", "Raw data") },
        ]} />
      }>
        <div className="p-3">
          {!tick && tab !== "stats" && tab !== "assumptions" ? (
            <Empty title={t("t = 0：初始状态", "t = 0: initial state")}>{t("单步前进或拖动时间线以检视一次状态转移。", "Step forward or drag the timeline to inspect a transition.")}</Empty>
          ) : tab === "debugger" && tick ? (
            <div className="grid gap-4 lg:grid-cols-2" data-testid="civ-debugger">
              <div className="space-y-3">
                <Table head={[t("输入", "Input"), t("值", "Value")]} rows={[
                  ["t", `${tick.t} → ${tick.t + 1}`], [t("外部冲击", "External shock"), f2(tick.shock, 3)], ["climate z", f2(tick.climateZ, 3)],
                  [t("预算", "Budget"), f2(tick.budget, 4)], [t("知识可及", "Knowledge access"), f2(tick.knowledgeAccess, 3)], [t("资源消耗 / 短缺", "Consumption / shortage"), `${f2(tick.consumption, 4)} / ${pct(tick.shortage)}`],
                  [t("AI 有效采用", "AI effective adoption"), f2(tick.ai.effectiveAdoption, 3)], [t("未代表的偏好", "Unrepresented preferences"), pct(tick.unrepresented)],
                ]} />
                <Table head={[t("政策类目", "Policy category"), t("议程", "Agenda"), t("份额", "Share"), t("金额", "Amount")]} testId="civ-allocation" dense
                  rows={POLICY_KEYS.map((k, i) => [p(POLICY_LABELS[k]), tick.available[i] ? "✓" : "✗", pct(tick.policy[k]), f2(tick.amounts[k], 4)])} />
              </div>
              <div className="space-y-3">
                <Table head={[t("利益相关者", "Stakeholder"), t("决策权重", "Decision weight"), t("影响力", "Influence"), t("收入", "Income"), t("资源", "Resources")]} dense
                  rows={config.stakeholders.map((s, i) => [p({ zh: s.name, en: s.nameEn ?? s.name }), pct(tick.weights[i]), pct(tick.stakeholderInfluence[i]), f2(tick.incomes[i] + tick.transfers[i], 4), f2(tick.stakeholderResources[i], 3)])} />
                <div className="text-xs">
                  <div className="mb-1 text-ink2">{t("改变的变量", "Changed variables")}</div>
                  <div className="flex flex-wrap gap-1">{STATE_KEYS.filter((k) => Math.abs(S[k] - prev[k]) > 1e-6).map((k) => <span key={k} className="border border-lemon/50 px-1.5 font-mono text-[10px] text-lemon">{k}</span>)}</div>
                  <div className="mb-1 mt-2 text-ink2">{t("未变的变量", "Unchanged variables")}</div>
                  <div className="flex flex-wrap gap-1">{STATE_KEYS.filter((k) => Math.abs(S[k] - prev[k]) <= 1e-6).map((k) => <span key={k} className="border border-line px-1.5 font-mono text-[10px] text-ink2">{k}</span>) }</div>
                  <div className="mt-2 text-ink2">{t("已应用的权力反馈：", "Power feedback applied: ")}<span className="font-mono">{tick.feedbackApplied.join(", ") || "—"}</span></div>
                </div>
              </div>
            </div>
          ) : tab === "logs" && tick ? (
            <Mono maxH="22rem"><span data-testid="civ-logs">{tick.log.map((l) => `[${l.stage}] ${l.text}`).join("\n")}</span></Mono>
          ) : tab === "stats" ? (
            <Table testId="civ-stats" head={[t("变量", "Variable"), "n", "mean", "median", "sd", "min", "max", t("末值", "final"), t("裁剪次数", "clips")]}
              rows={STATE_KEYS.map((k) => { const d = describe(tr.states.map((s) => s[k])); return [p(STATE_LABELS[k]), d.n, f2(d.mean, 3), f2(d.median, 3), f2(d.sd, 3), f2(d.min, 3), f2(d.max, 3), f2(tr.states[last][k], 3), tr.clipCounts[k]]; })} />
          ) : tab === "assumptions" ? (
            <div className="space-y-2 text-xs leading-relaxed text-ink2">
              <p>{t("每个时间步按固定顺序执行：", "Each tick runs in a fixed order: ")}<span className="font-mono text-ink">{PIPELINE.join(" → ")}</span></p>
              <p>{t("所有阶段读取上一时刻状态 S(t)；同一时刻内只使用更早阶段已算出的量，因此没有循环依赖。", "Every stage reads the previous state S(t) and only quantities computed earlier in the same tick, so there are no circular dependencies.")}</p>
              <p>{t("政策不是输入旋钮：每一步由所选决策机制根据利益相关者偏好与权重生成。预算等于上一时刻收取的公共收入，不能凭空支出。", "Policy is not an input knob: each step it is produced by the chosen decision mechanism from stakeholder preferences and weights. The budget equals public revenue collected in the previous step and cannot be spent from nothing.")}</p>
              <p>{t("系数、方程与裁剪规则见研究工作区的方法检视器。", "Coefficients, equations and the clipping rule are listed in the Methodology inspector.")} <Link href="/lab/civilization/research" className="text-gold">→</Link></p>
            </div>
          ) : tab === "raw" && tick ? (
            <Mono maxH="22rem">{JSON.stringify({ state: S, tick: { ...tick, log: undefined } }, (_k, v) => (typeof v === "number" ? +v.toFixed(6) : v), 1)}</Mono>
          ) : null}
        </div>
      </Panel>
      <div className="mt-4">
        <SaveToNotebook module="civilization" title={t("文明模拟配置", "Civilization simulation configuration")} getConfiguration={() => ({ config, final: tr.states[last], note: "synthetic simulation" })} testId="civ-save" />
      </div>
    </CivShell>
  );
}

/* ───────── Civilization network (values from the current tick) ───────── */
function CivNetwork({ tr, cur }: { tr: Trajectory; cur: number }) {
  const { t } = useT();
  const S = tr.states[cur];
  const tick = cur > 0 ? tr.ticks[cur - 1] : tr.ticks[0];
  const pop = useMemo(() => { const s = tr.config.stakeholders.map((x) => x.populationShare); const tot = s.reduce((a, b) => a + b, 0) || 1; return s.map((v) => v / tot); }, [tr]);
  const alignment = tick ? 1 - 0.5 * tick.weights.reduce((a, w, i) => a + Math.abs(w - pop[i]), 0) : 0;
  const nodes = [
    { id: "K", zh: "知识", en: "Knowledge", v: S.knowledgeStock, color: C.knowledge },
    { id: "T", zh: "技术", en: "Technology", v: S.technologyAccessibility, color: C.tech },
    { id: "R", zh: "资源", en: "Resources", v: S.availableResources, color: C.resources },
    { id: "I", zh: "制度", en: "Institutions", v: S.institutionalCapacity, color: "var(--gold)" },
    { id: "P", zh: "权力集中", en: "Power conc.", v: S.powerConcentration, color: C.power },
    { id: "N", zh: "信息集中", en: "Info conc.", v: S.informationConcentration, color: C.info },
    { id: "A", zh: "参与", en: "Participation", v: alignment, color: "var(--green)" },
  ];
  const pos = (i: number) => ({ x: 200 + 140 * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / nodes.length), y: 170 + 130 * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / nodes.length) });
  const idx = (id: string) => nodes.findIndex((n) => n.id === id);
  const e = tick?.intensities;
  const edges = tick && e ? [
    { a: "N", b: "K", w: tick.knowledgeAccess, zh: "信息可及 → 有效知识", en: "information access → effective knowledge" },
    { a: "K", b: "T", w: e.educationInvestment, zh: "教育强度 → 知识积累", en: "education intensity → knowledge growth" },
    { a: "T", b: "P", w: tr.config.ai.ownershipConcentration * tick.ai.effectiveAdoption, zh: "AI 所有权 × 采用 → 技术权力", en: "AI ownership × adoption → technological power" },
    { a: "R", b: "P", w: tr.config.feedback.resourceToPower ? 0.5 : 0, zh: "资源份额 → 经济权力（开关）", en: "resource shares → economic power (switch)" },
    { a: "P", b: "I", w: tr.config.feedback.coordinationBenefit ? S.powerConcentration : 0, zh: "集中 → 协调成本降低（开关）", en: "concentration → lower coordination cost (switch)" },
    { a: "I", b: "R", w: e.resourceManagement, zh: "资源管理强度 → 需求下降", en: "resource-management intensity → lower demand" },
    { a: "A", b: "I", w: alignment * e.institutionalAdaptation, zh: "代表性 × 制度适应", en: "representation × institutional adaptation" },
    { a: "P", b: "N", w: S.informationConcentration, zh: "叙事权力集中 → 信息集中", en: "narrative-power concentration → information concentration" },
  ] : [];
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
      <svg viewBox="0 0 400 340" className="w-full" role="img" aria-label={t("文明网络：节点大小为当前指数，连线粗细为本步计算出的强度", "Civilization network: node size = current index, edge width = strength computed in this tick")} data-testid="civ-network">
        <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--text2)" /></marker></defs>
        {edges.map((ed, i) => {
          const A = pos(idx(ed.a)), B = pos(idx(ed.b));
          const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
          return <line key={i} x1={A.x + (dx / L) * 26} y1={A.y + (dy / L) * 26} x2={B.x - (dx / L) * 30} y2={B.y - (dy / L) * 30} stroke="var(--text2)" strokeOpacity={0.3 + 0.6 * ed.w} strokeWidth={0.5 + 4 * ed.w} markerEnd="url(#arr)" className="flow" />;
        })}
        {nodes.map((n, i) => {
          const P = pos(i);
          return (
            <g key={n.id}>
              <circle cx={P.x} cy={P.y} r={24} fill="var(--bg)" stroke="var(--border)" />
              <circle cx={P.x} cy={P.y} r={4 + 18 * n.v} fill={n.color} fillOpacity={0.55} />
              <text x={P.x} y={P.y + 38} textAnchor="middle" fontSize="10" fill="var(--text)">{t(n.zh, n.en)}</text>
              <text x={P.x} y={P.y + 49} textAnchor="middle" fontSize="9" fill="var(--text2)" fontFamily="var(--font-mono)">{n.v.toFixed(2)}</text>
            </g>
          );
        })}
      </svg>
      <ul className="space-y-1 text-[11px] text-ink2">
        {edges.map((ed, i) => <li key={i} className="flex justify-between gap-2"><span>{t(ed.zh, ed.en)}</span><span className="font-mono text-ink">{ed.w.toFixed(2)}</span></li>)}
        {!edges.length && <li>{t("单步前进以计算连线强度。", "Step forward to compute edge strengths.")}</li>}
      </ul>
    </div>
  );
}

/* ───────── Power architecture: stakeholders → arenas ───────── */
export function PowerArchitecture({ tr, cur }: { tr: Trajectory; cur: number }) {
  const { t, p } = useT();
  const tick = tr.ticks[Math.max(0, Math.min(cur, tr.ticks.length) - 1)];
  if (!tick) return <Empty title={t("无数据", "No data")} />;
  const sh = tr.config.stakeholders;
  const arenas = [
    { zh: "议程形成", en: "Agenda formation", v: tick.powerDims.agendaSettingPower },
    { zh: "资源分配（决策权重）", en: "Resource allocation (decision weight)", v: tick.weights },
    { zh: "技术获取", en: "Technology access", v: tick.powerDims.technologicalPower },
    { zh: "集体决策（有效影响力）", en: "Collective decisions (effective influence)", v: tick.stakeholderInfluence },
  ];
  const H = Math.max(260, sh.length * 36 + 20);
  return (
    <div>
      <svg viewBox={`0 0 520 ${H}`} className="w-full" role="img" aria-label={t("权力架构图", "Power architecture diagram")} data-testid="civ-power-arch">
        {sh.map((s, i) => arenas.map((a, j) => {
          const y1 = 20 + i * ((H - 40) / Math.max(1, sh.length - 1)), y2 = 40 + j * ((H - 80) / 3);
          return <path key={`${i}-${j}`} d={`M150,${y1} C260,${y1} 280,${y2} 370,${y2}`} fill="none" stroke="var(--gold)" strokeOpacity={0.15 + 0.85 * a.v[i]} strokeWidth={0.3 + 14 * a.v[i]} />;
        }))}
        {sh.map((s, i) => { const y = 20 + i * ((H - 40) / Math.max(1, sh.length - 1)); return <text key={s.id} x={145} y={y + 3} textAnchor="end" fontSize="10" fill="var(--text)">{p({ zh: s.name, en: s.nameEn ?? s.name })}</text>; })}
        {arenas.map((a, j) => { const y = 40 + j * ((H - 80) / 3); return <text key={j} x={375} y={y + 3} fontSize="10" fill="var(--text)">{t(a.zh, a.en)}</text>; })}
      </svg>
      <p className="text-[11px] text-ink2">{t("线宽 ∝ 该利益相关者在该领域的份额（本步实际计算值）。类别是简化的虚构群体，同一类别内的个体并不具有相同偏好。", "Line width ∝ the stakeholder's share in that arena (computed this tick). Categories are simplified fictional groups; individuals within a category do not share identical preferences.")}</p>
      <p className="mt-1 font-mono text-[10px] text-ink2">{POWER_DIMS.length} {t("个权力维度分别追踪", "power dimensions tracked separately")}</p>
    </div>
  );
}

function Universe({ config, branchesCount }: { config: SimConfig; branchesCount: number }) {
  const { t, p } = useT();
  const branches = useCiv((s) => s.branches);
  const [key, setKey] = useState<StateKey>("publicWellbeing");
  const res = useMemo(() => (branches.length ? runBranches(config, branches) : null), [config, branches]);
  if (!res) return <Empty title={t("尚无反事实分支", "No counterfactual branches yet")}><Link href="/lab/civilization/counterfactual" className="text-gold">{t("在反事实页创建分支 →", "Create branches on the Counterfactual page →")}</Link></Empty>;
  const data = res.baseline.states.map((s, i) => ({ t: i, base: s[key], ...Object.fromEntries(res.branches.map((b, j) => [`b${j}`, b.trajectory.states[i]?.[key] ?? null])) }));
  return (
    <div>
      <Select label={t("变量", "Variable")} value={key} onChange={setKey} options={STATE_KEYS.map((k) => ({ value: k, label: p(STATE_LABELS[k]) }))} />
      <TimeSeries data={data} xKey="t" yDomain={[0, 1]} height={280} refXs={res.branches.map((b) => b.intervention.fromStep)} label="branches"
        series={[{ key: "base", label: t("原始世界", "Original world"), width: 2 }, ...res.branches.map((b, j) => ({ key: `b${j}`, label: b.intervention.label, styleIndex: j + 1 }))]} />
      <p className="text-[11px] text-ink2">{branchesCount} {t("个分支共享同一外部随机序列。", "branches share the same exogenous random series.")}</p>
    </div>
  );
}
