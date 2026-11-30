"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Segmented, Tag } from "@/components/ui";
import { TimeSeries, Bars } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { runEvolution, runMemory, EVOLUTION_MODELS, MEMORY_MODES, DEFAULT_EVOLUTION, DEFAULT_MEMORY, type EvolutionModel, type MemoryMode } from "@/lib/engines/civilization/evolution";
import { CIV_NODES, DEFAULT_NETWORK, NETWORK_PRESETS, GENERATING, OVERCOMING, signedMatrix, simulateNetwork, classifyRun, sweep, type NetworkParams } from "@/lib/engines/civilization/interactions";
import { downloadCSV, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, NumberInput, f2 } from "./common";

const MODEL_TEXT: Record<EvolutionModel, [string, string, string, string]> = {
  linear: ["线性发展", "Linear development", "x_{t+1} = x_t + g + ε。g 可以为负或为零：停滞与倒退同样可表示。", "x_{t+1} = x_t + g + ε. g may be zero or negative: stagnation and regression are representable."],
  cyclical: ["循环发展", "Cyclical development", "x_t = x₀ + A·sin(ωt) + ε：反复出现的状态，没有累积变化。", "x_t = x₀ + A·sin(ωt) + ε: recurring states without cumulative change."],
  spiral: ["螺旋演化", "Spiral evolution", "循环 + 累积分量 K_t；每个低谷保留 retention 比例的上一周期增益。", "Cycle + cumulative component K_t; each trough keeps a `retention` share of the previous cycle's gains."],
  branching: ["分支与网络演化", "Branching & network evolution", "多个社会：异质增长、知识交流 Σ(x_j − x_i)、知识丧失事件与恢复；路径依赖与偶然性。", "Several societies: heterogeneous growth, knowledge exchange Σ(x_j − x_i), knowledge-loss events and recovery; path dependence and contingency."],
};

export function ModelsLab() {
  const { t } = useT();
  return (
    <CivShell
      title={{ zh: "文明演化模型", en: "Civilization Evolution Models" }}
      subtitle={{ zh: "关于历史的四种数学草图、文明记忆，以及受五行结构启发的反馈网络。它们是教学用的对照模型，不拟合任何真实历史，也不假设进步必然发生。", en: "Four mathematical sketches of history, civilization memory, and a feedback network inspired by the Wu Xing structure. Didactic comparison models: none is fitted to real history, and none assumes inevitable progress." }}
      tags={["simulation", "philosophy", "analogy"]}
    >
      <div className="space-y-6">
        <EvolutionVisualizer />
        <MemoryPanel />
        <WuXingNetwork />
      </div>
      <p className="mt-4 text-xs text-ink2">{t("提示：集成文明模拟位于控制台；这里的模型彼此独立。", "Note: the integrated civilization simulation lives in the Control Panel; the models here are independent of it.")}</p>
    </CivShell>
  );
}

function EvolutionVisualizer() {
  const { t } = useT();
  const [model, setModel] = useState<EvolutionModel>("spiral");
  const [prm, setPrm] = useState(DEFAULT_EVOLUTION);
  const [compare, setCompare] = useState(false);
  const res = useMemo(() => runEvolution(model, prm), [model, prm]);
  const all = useMemo(() => (compare ? EVOLUTION_MODELS.filter((m) => m !== "branching").map((m) => runEvolution(m, prm)) : []), [compare, prm]);
  const data = compare
    ? res.t.map((i) => ({ t: i, linear: all[0]?.series[0].values[i], cyclical: all[1]?.series[0].values[i], spiral: all[2]?.series[0].values[i] }))
    : res.t.map((i) => ({ t: i, ...Object.fromEntries(res.series.map((s) => [s.id, s.values[i]])) }));
  const series = compare ? ["linear", "cyclical", "spiral"].map((k) => ({ key: k, label: k })) : res.series.map((s) => ({ key: s.id, label: s.label }));
  const set = (k: keyof typeof prm) => (v: number) => setPrm((x) => ({ ...x, [k]: v }));
  return (
    <Panel kicker="MODULE A" title={t("四种演化模型", "Four evolution models")} actions={
      <Segmented label={t("模型", "Model")} value={model} onChange={setModel} testId="evo-model" options={EVOLUTION_MODELS.map((m) => ({ value: m, label: t(MODEL_TEXT[m][0], MODEL_TEXT[m][1]) }))} />
    }>
      <div className="grid gap-4 p-3 lg:grid-cols-[260px_1fr]">
        <div className="space-y-2">
          <Slider label={t("时长（步）", "Duration (steps)")} value={prm.steps} min={40} max={600} step={10} onChange={set("steps")} />
          <Slider label={t("初始水平", "Initial level")} value={prm.x0} min={0} max={1} onChange={set("x0")} />
          <Slider label={t("趋势 g（可为负）", "Trend g (may be negative)")} value={prm.trend} min={-0.01} max={0.01} step={0.0005} onChange={set("trend")} format={(v) => v.toFixed(4)} />
          <Slider label={t("振幅", "Amplitude")} value={prm.amplitude} min={0} max={0.5} onChange={set("amplitude")} />
          <Slider label={t("周期", "Period")} value={prm.period} min={5} max={120} step={1} onChange={set("period")} />
          <Slider label={t("噪声", "Noise")} value={prm.noise} min={0} max={0.1} step={0.002} onChange={set("noise")} />
          {model === "spiral" && <Slider label={t("低谷时的保留比例", "Retention at troughs")} value={prm.retention} min={0} max={1} onChange={set("retention")} />}
          {model === "branching" && <>
            <Slider label={t("社会数", "Societies")} value={prm.societies} min={2} max={6} step={1} onChange={set("societies")} />
            <Slider label={t("知识交流率", "Knowledge exchange")} value={prm.exchange} min={0} max={0.2} onChange={set("exchange")} />
            <Slider label={t("知识丧失概率", "Knowledge-loss probability")} value={prm.lossProbability} min={0} max={0.1} step={0.002} onChange={set("lossProbability")} />
            <Slider label={t("丧失比例", "Loss size")} value={prm.lossSize} min={0} max={0.9} onChange={set("lossSize")} />
          </>}
          <NumberInput label={t("种子", "Seed")} value={prm.seed} onChange={(v) => setPrm((x) => ({ ...x, seed: Math.round(v) >>> 0 }))} />
          <div className="flex flex-wrap gap-1">
            <Button size="sm" active={compare} onClick={() => setCompare((c) => !c)} data-testid="evo-compare">{t("比较线性/循环/螺旋", "Compare linear/cyclical/spiral")}</Button>
            <Button size="sm" onClick={() => downloadCSV(`evolution-${model}-${stamp()}.csv`, res.t.map((i) => ({ t: i, ...Object.fromEntries(res.series.map((s) => [s.id, s.values[i]])), data_type: "synthetic" })))} data-testid="evo-export">CSV</Button>
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <TimeSeries data={data} xKey="t" height={260} label="evolution" series={series} refXs={compare ? [] : res.events.slice(0, 40).map((e) => e.t)} />
          {model === "spiral" && !compare && res.polar && <SpiralView polar={res.polar} />}
          <p className="text-xs leading-relaxed text-ink2">{t(MODEL_TEXT[model][2], MODEL_TEXT[model][3])}</p>
          {res.events.length > 0 && <p className="text-[11px] text-ink2">{t("状态转移事件：", "State-transition events: ")}<span className="font-mono">{res.events.slice(0, 12).map((e) => `t${e.t}:${e.series}:${e.kind}`).join(" · ")}{res.events.length > 12 ? " …" : ""}</span></p>}
        </div>
      </div>
    </Panel>
  );
}

function SpiralView({ polar }: { polar: { r: number; theta: number }[] }) {
  const { t } = useT();
  const maxR = Math.max(1e-6, ...polar.map((q) => Math.abs(q.r)));
  const d = polar.map((q, i) => `${i ? "L" : "M"}${(120 + (100 * q.r * Math.cos(q.theta)) / maxR).toFixed(1)},${(120 + (100 * q.r * Math.sin(q.theta)) / maxR).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 240 240" className="mx-auto w-56" role="img" aria-label={t("极坐标螺旋：角度为周期相位，半径为累积分量", "Polar spiral: angle = cycle phase, radius = cumulative component")}>
      <circle cx="120" cy="120" r="100" fill="none" stroke="var(--border)" strokeDasharray="2 4" />
      <path d={d} fill="none" stroke="var(--green)" strokeWidth="1.2" />
    </svg>
  );
}

function MemoryPanel() {
  const { t } = useT();
  const [prm, setPrm] = useState(DEFAULT_MEMORY);
  const [mode, setMode] = useState<MemoryMode>("spiral");
  const res = useMemo(() => runMemory(mode, prm), [mode, prm]);
  const all = useMemo(() => MEMORY_MODES.map((m) => runMemory(m, prm)), [prm]);
  const data = res.t.map((i) => ({ t: i, stock: res.paths[0].K[i], accessible: res.paths[0].A[i], ...(res.paths[1] ? { stockB: res.paths[1].K[i], accessibleB: res.paths[1].A[i] } : {}) }));
  const set = (k: keyof typeof prm) => (v: number) => setPrm((x) => ({ ...x, [k]: v }));
  const finals = MEMORY_MODES.map((m, j) => ({ mode: m, stock: +all[j].paths[0].K.at(-1)!.toFixed(3), accessible: +all[j].paths[0].A.at(-1)!.toFixed(3) }));
  const names: Record<MemoryMode, [string, string]> = { circle: ["圆：有限保留", "Circle: limited retention"], spiral: ["螺旋：累积知识", "Spiral: cumulative knowledge"], regression: ["倒退：知识与制度丧失", "Regression: loss of knowledge"], branching: ["分支：不同决策", "Branching: divergent decisions"] };
  return (
    <Panel kicker="CIVILIZATION MEMORY" title={t("文明记忆：存量、保存与可及", "Civilization memory: stock, preservation and access")} actions={
      <Segmented label={t("模式", "Mode")} value={mode} onChange={setMode} testId="mem-mode" options={MEMORY_MODES.map((m) => ({ value: m, label: t(...names[m]) }))} />
    }>
      <div className="grid gap-4 p-3 lg:grid-cols-[260px_1fr_260px]">
        <div className="space-y-2">
          <Slider label={t("教育与文化传承", "Education & transmission")} value={prm.education} min={0} max={1} onChange={set("education")} />
          <Slider label={t("档案保存", "Archival preservation")} value={prm.archive} min={0} max={1} onChange={set("archive")} />
          <Slider label={t("技术支持的知识获取", "Technology-enabled access")} value={prm.access} min={0} max={1} onChange={set("access")} />
          <Slider label={t("扰动强度", "Disruption")} value={prm.disruption} min={0} max={1} onChange={set("disruption")} />
          <Slider label={t("周期", "Cycle period")} value={prm.period} min={10} max={80} step={1} onChange={set("period")} />
        </div>
        <TimeSeries data={data} xKey="t" yDomain={[0, 1]} height={240} label="memory" series={[{ key: "stock", label: t("知识存量", "Knowledge stock"), color: "var(--s4)" }, { key: "accessible", label: t("可及知识", "Accessible knowledge") }, ...(res.paths[1] ? [{ key: "stockB", label: t("分支 B 存量", "Branch B stock"), styleIndex: 2 }, { key: "accessibleB", label: t("分支 B 可及", "Branch B accessible"), styleIndex: 3 }] : [])]} />
        <div>
          <Bars data={finals} xKey="mode" height={200} label="final" series={[{ key: "stock", label: t("末期存量", "Final stock") }, { key: "accessible", label: t("末期可及", "Final accessible") }]} />
          <p className="text-[11px] text-ink2">{t("知识可以存在却不可及；知识积累也不会自动改善治理或福祉——这里只模拟存量与可及。", "Knowledge can exist without being accessible; accumulation does not automatically improve governance or wellbeing — only stock and access are modelled here.")}</p>
        </div>
      </div>
    </Panel>
  );
}

function WuXingNetwork() {
  const { t } = useT();
  const [prm, setPrm] = useState<NetworkParams>(DEFAULT_NETWORK);
  const [x0, setX0] = useState<number[]>([0.5, 0.5, 0.5, 0.5, 0.5]);
  const [steps, setSteps] = useState(800);
  const [phase, setPhase] = useState<[number, number]>([0, 4]);
  const run = useMemo(() => simulateNetwork(x0, prm, steps), [x0, prm, steps]);
  const cls = classifyRun(run);
  const W = signedMatrix(prm);
  const sens = useMemo(() => sweep(x0, prm, "inhibition", [0, 0.5, 1, 1.5, 2, 2.5, 3], steps), [x0, prm, steps]);
  const stride = Math.max(1, Math.floor(run.x.length / 400));
  const data = run.x.filter((_, i) => i % stride === 0).map((r, i) => ({ t: +(i * stride * prm.h).toFixed(2), ...Object.fromEntries(CIV_NODES.map((n, j) => [n.id, r[j]])) }));
  const last = run.x[run.x.length - 1];
  const pos = (i: number) => ({ x: 130 + 95 * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / 5), y: 125 + 95 * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / 5) });
  const set = (k: keyof NetworkParams) => (v: number) => setPrm((x) => ({ ...x, [k]: v }));
  const phaseD = run.x.filter((_, i) => i % stride === 0).map((r, i) => `${i ? "L" : "M"}${(20 + 200 * r[phase[0]]).toFixed(1)},${(220 - 200 * r[phase[1]]).toFixed(1)}`).join(" ");
  return (
    <Panel kicker="MODULE C · WU XING-INSPIRED" title={t("五行文明反馈网络（原创概念模型）", "Wu Xing civilization feedback network (original conceptual model)")} actions={<div className="flex gap-1"><Tag kind="philosophy" /><Tag kind="analogy" /><Tag kind="simulation" /></div>}>
      <div className="space-y-3 p-3">
        <Note kind="warn">{t("映射 木→创新、火→扩张、土→制度、金→约束、水→知识 是本项目的原创创意抽象，不是传统历史科学；只有生克两个循环来自传统。它用来演示反馈与相互作用，不用于解释真实历史结果，也与历史数据分析完全分开。", "The mapping Wood→Innovation, Fire→Expansion, Earth→Institutions, Metal→Constraints, Water→Knowledge is this project's original creative abstraction, not traditional historical science; only the two cycles come from tradition. It illustrates feedback and interaction; it is not used to explain historical outcomes and is kept separate from historical data analysis.")}</Note>
        <div className="flex flex-wrap gap-1">{NETWORK_PRESETS.map((pr) => <Button key={pr.id} size="sm" onClick={() => { setPrm({ ...DEFAULT_NETWORK, ...pr.params }); setX0(pr.x0); }}>{t(pr.zh, pr.en)}</Button>)}</div>
        <div className="grid gap-4 lg:grid-cols-[260px_260px_1fr]">
          <div className="space-y-2">
            {CIV_NODES.map((n, i) => <Slider key={n.id} label={`${n.element} ${t(n.zh, n.en)} x₀`} value={x0[i]} min={0} max={1} onChange={(v) => setX0((x) => x.map((y, j) => (j === i ? v : y)))} />)}
            <Slider label={t("自增长 r", "Growth r")} value={prm.growth} min={0} max={1} onChange={set("growth")} />
            <Slider label={t("相生强度 α", "Reinforcement α")} value={prm.reinforcement} min={0} max={3} onChange={set("reinforcement")} />
            <Slider label={t("相克强度 β", "Inhibition β")} value={prm.inhibition} min={0} max={3} onChange={set("inhibition")} />
            <Slider label={t("衰减 δ", "Decay δ")} value={prm.decay} min={0} max={1.5} onChange={set("decay")} />
            <Slider label={t("反馈延迟 τ", "Feedback delay τ")} value={prm.delay} min={0} max={10} step={0.25} onChange={set("delay")} />
            <Slider label={t("外部输入（木）", "External input (Wood)")} value={prm.input[0]} min={0} max={1} onChange={(v) => setPrm((x) => ({ ...x, input: [v, x.input[1], x.input[2], x.input[3], x.input[4]] }))} />
            <Slider label={t("时长（步）", "Duration (steps)")} value={steps} min={100} max={3000} step={100} onChange={setSteps} />
          </div>
          <div>
            <svg viewBox="0 0 260 260" className="w-full" role="img" aria-label={t("五节点反馈网络：实线箭头为相生，虚线为相克", "Five-node feedback network: solid arrows generate, dashed arrows overcome")} data-testid="wx-civ-svg">
              <defs>
                <marker id="ag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--green)" /></marker>
                <marker id="ao" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--s1)" /></marker>
              </defs>
              {[...GENERATING.map((e) => [...e, 0] as const), ...OVERCOMING.map((e) => [...e, 1] as const)].map(([a, b, kind], i) => {
                const A = pos(a), B = pos(b), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
                const flow = kind === 0 ? run.flows.generating[b] : run.flows.overcoming[b];
                return <line key={i} x1={A.x + (dx / L) * 22} y1={A.y + (dy / L) * 22} x2={B.x - (dx / L) * 24} y2={B.y - (dy / L) * 24} stroke={kind === 0 ? "var(--green)" : "var(--s1)"} strokeDasharray={kind === 1 ? "4 3" : undefined} strokeWidth={0.6 + 2.5 * Math.min(1, flow)} markerEnd={`url(#${kind === 0 ? "ag" : "ao"})`} className="flow" />;
              })}
              {CIV_NODES.map((n, i) => { const P = pos(i); return (
                <g key={n.id}>
                  <circle cx={P.x} cy={P.y} r={20} fill="var(--bg)" stroke="var(--border)" />
                  <circle cx={P.x} cy={P.y} r={3 + 15 * last[i]} fill="var(--gold)" fillOpacity={0.4} />
                  <text x={P.x} y={P.y + 4} textAnchor="middle" fontSize="12" fill="var(--text)">{n.element}</text>
                  <text x={P.x} y={P.y + 33} textAnchor="middle" fontSize="9" fill="var(--text2)">{t(n.zh, n.en)} {last[i].toFixed(2)}</text>
                </g>); })}
            </svg>
            <p className="text-center text-xs" data-testid="wx-civ-class">{t("末段形态：", "Tail behaviour: ")}<span className="text-lemon">{{ equilibrium: t("平衡", "equilibrium"), oscillation: t("持续振荡", "sustained oscillation"), drifting: t("瞬态/漂移", "transient / drifting") }[cls.kind]}</span> · {t("裁剪", "clips")} {run.clipped}</p>
          </div>
          <div className="min-w-0 space-y-2">
            <TimeSeries data={data} xKey="t" yDomain={[0, 1]} height={200} label="network" series={CIV_NODES.map((n) => ({ key: n.id, label: `${n.element} ${t(n.zh, n.en)}` }))} />
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <div className="flex gap-1 text-[10px]">{[0, 1].map((ax) => <select key={ax} aria-label={`phase axis ${ax}`} value={phase[ax]} onChange={(e) => setPhase((ph) => (ax === 0 ? [Number(e.target.value), ph[1]] : [ph[0], Number(e.target.value)]))} className="border border-line bg-bg text-ink">{CIV_NODES.map((n, i) => <option key={n.id} value={i}>{n.element}</option>)}</select>)}</div>
                <svg viewBox="0 0 240 240" className="w-full" role="img" aria-label={t("状态空间轨迹", "State-space trajectory")}><rect x="20" y="20" width="200" height="200" fill="none" stroke="var(--border)" /><path d={phaseD} fill="none" stroke="var(--s4)" strokeWidth="1" /></svg>
              </div>
              <div>
                <Table dense head={["W", ...CIV_NODES.map((n) => n.element)]} rows={W.map((row, i) => [CIV_NODES[i].element, ...row.map((v) => (v === 0 ? "·" : (v > 0 ? "+" : "") + v.toFixed(2)))])} />
                <p className="mt-1 font-mono text-[9px] leading-relaxed text-ink2">dx_i/dt = r·x_i(1−x_i) − δx_i + α·x_mother(t−τ)(1−x_i) − β·x_controller(t−τ)·x_i + u_i(1−x_i)</p>
                <Bars data={sens.map((s) => ({ beta: s.value.toFixed(1), amplitude: +s.amplitude.toFixed(4) }))} xKey="beta" height={120} label="sensitivity" series={[{ key: "amplitude", label: t("末段振幅 vs β", "Tail amplitude vs β") }]} />
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => downloadCSV(`wuxing-civ-network-${stamp()}.csv`, run.x.map((r, i) => ({ t: +(i * prm.h).toFixed(4), ...Object.fromEntries(CIV_NODES.map((n, j) => [n.id, r[j]])), data_type: "synthetic" })))}>CSV</Button>
          <SaveToNotebook module="civilization" title={t("五行文明网络", "Wu Xing civilization network")} getConfiguration={() => ({ x0, params: prm, steps, classification: cls.kind, final: last.map((v) => f2(v, 3)) })} />
        </div>
      </div>
    </Panel>
  );
}
