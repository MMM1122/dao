"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Slider, Select, Mono, Limitations, Stat, Flash, useFlash, Segmented } from "@/components/ui";
import { TimeSeries, ELEMENT_COLORS } from "@/components/charts";
import { WuxingGraph } from "./WuxingGraph";
import {
  ELEMENTS, PRESETS, DEFAULT_PARAMS, rk4Step, interactionMatrix, stability, terms, oscillationIndex,
  type Vec5, type WuxingParams, type Sample, type Shock,
} from "@/lib/engines/wuxing";
import { useT } from "@/lib/i18n";
import { downloadCSV, downloadJSON, stamp } from "@/lib/storage/export";
import { LABS } from "@/data/labs";
import { fmt } from "@/lib/statistics/stats";

const MAX_SAMPLES = 6000;

export function WuxingLab() {
  const { t, lang } = useT();
  const lab = LABS[1];
  const [presetId, setPresetId] = useState("balanced");
  const [x0, setX0] = useState<Vec5>(PRESETS[0].x0);
  const [params, setParams] = useState<WuxingParams>({ ...DEFAULT_PARAMS, ...PRESETS[0].params });
  const [samples, setSamples] = useState<Sample[]>([{ t: 0, x: PRESETS[0].x0 }]);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [selected, setSelected] = useState<number | null>(null);
  const [logs, setLogs] = useState<string[]>(["[INIT] preset=balanced"]);
  const [clampCount, setClampCount] = useState(0);
  const [view, setView] = useState<"series" | "matrix" | "terms">("series");
  const [msg, flash] = useFlash();

  // live simulation cursor (updated synchronously inside the animation loop)
  const simRef = useRef<{ x: Vec5; t: number }>({ x: PRESETS[0].x0, t: 0 });
  const cfgRef = useRef({ params, speed });
  useEffect(() => {
    cfgRef.current = { params, speed };
  }, [params, speed]);

  const log = useCallback((s: string) => setLogs((l) => [...l.slice(-199), s]), []);

  const resetTo = useCallback((nx0: Vec5, np: WuxingParams, label: string) => {
    setX0(nx0);
    setParams(np);
    setSamples([{ t: 0, x: nx0.slice() as Vec5 }]);
    simRef.current = { x: nx0.slice() as Vec5, t: 0 };
    cfgRef.current = { ...cfgRef.current, params: np };
    setClampCount(0);
    setRunning(false);
    setLogs([`[INIT] ${label}`, `[PARAM] r=${np.growth} α=${np.reinforcement} β=${np.inhibition} δ=${np.decay} dt=${np.dt}`]);
  }, []);

  const loadPreset = (id: string) => {
    setPresetId(id);
    if (id === "custom") return;
    const pr = PRESETS.find((p) => p.id === id)!;
    resetTo(pr.x0, { ...DEFAULT_PARAMS, ...pr.params }, `preset=${id}`);
  };

  const advance = useCallback(
    (n: number) => {
      const p = cfgRef.current.params;
      let x = simRef.current.x;
      let tt = simRef.current.t;
      const added: Sample[] = [];
      let clamped = 0;
      const events: string[] = [];
      for (let i = 0; i < n; i++) {
        const s = p.shock;
        if (s) {
          if (tt < s.start && tt + p.dt >= s.start) events.push(`[EVENT] t=${s.start.toFixed(2)} shock ${s.kind} → ${ELEMENTS[s.element].en} (${s.magnitude})`);
          if (tt < s.end && tt + p.dt >= s.end) events.push(`[EVENT] t=${s.end.toFixed(2)} shock ended`);
        }
        const r = rk4Step(x, tt, p);
        x = r.x;
        tt = +(tt + p.dt).toFixed(10);
        clamped += r.clamped + r.repaired;
        added.push({ t: tt, x });
      }
      simRef.current = { x, t: tt };
      if (clamped) events.push(`[BOUND] ${clamped} value(s) clamped to [0,1]`);
      setSamples((prev) => {
        const next = prev.concat(added);
        return next.length > MAX_SAMPLES ? next.slice(next.length - MAX_SAMPLES) : next;
      });
      if (clamped) setClampCount((c) => c + clamped);
      events.forEach(log);
    },
    [log],
  );

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      advance(cfgRef.current.speed);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, advance]);

  const current = samples[samples.length - 1];
  const W = useMemo(() => interactionMatrix(params), [params]);
  const stab = useMemo(() => (running ? null : stability(current.x, params)), [running, current, params]);
  const tm = useMemo(() => terms(current.x, current.t, params), [current, params]);

  const chartData = useMemo(() => {
    const stride = Math.max(1, Math.ceil(samples.length / 500));
    const out: Record<string, number>[] = [];
    for (let i = 0; i < samples.length; i += stride) {
      const s = samples[i];
      out.push({ t: +s.t.toFixed(3), wood: s.x[0], fire: s.x[1], earth: s.x[2], metal: s.x[3], water: s.x[4] });
    }
    const l = samples[samples.length - 1];
    if (out[out.length - 1]?.t !== +l.t.toFixed(3)) out.push({ t: +l.t.toFixed(3), wood: l.x[0], fire: l.x[1], earth: l.x[2], metal: l.x[3], water: l.x[4] });
    return out;
  }, [samples]);

  const osc = useMemo(() => {
    const recent = samples.slice(-400).map((s) => s.x[0]);
    return oscillationIndex(recent);
  }, [samples]);

  const setP = (patch: Partial<WuxingParams>) => {
    setPresetId("custom");
    setParams((p) => ({ ...p, ...patch }));
  };
  const setShock = (patch: Partial<Shock> | null) => {
    setPresetId("custom");
    setParams((p) => ({ ...p, shock: patch === null ? null : { ...(p.shock ?? { element: 1, start: 5, end: 7, magnitude: 3, kind: "surge" }), ...patch } }));
  };

  const exportRows = () => samples.map((s) => ({ t: s.t, wood: s.x[0], fire: s.x[1], earth: s.x[2], metal: s.x[3], water: s.x[4] }));
  const config = () => ({ module: "wuxing", preset: presetId, x0, params, t: current.t, state: current.x, samples: samples.length });

  const elLabel = (i: number) => (lang === "zh" ? ELEMENTS[i].zh : ELEMENTS[i].en);
  const classLabel = (c: string) =>
    ({
      "stable-node": t("稳定结点（单调收敛）", "stable node (monotone convergence)"),
      "stable-focus": t("稳定焦点（阻尼振荡收敛）", "stable focus (damped oscillation)"),
      unstable: t("不稳定平衡", "unstable equilibrium"),
      "no-equilibrium-found": t("未找到不动点（可能为持续振荡 / 极限环）", "no fixed point reached (possible sustained oscillation / limit cycle)"),
    })[c] ?? c;

  return (
    <LabShell
      index="02"
      title={lab.name}
      subtitle={{
        zh: "相生与相克是一张有符号的有向图。在这张图上我们定义一个有界的示意性动力系统，用来观察正反馈、负反馈、振荡、平衡与参数敏感性。这些数值不是物理能量，也不是任何人的身体状况。",
        en: "The generating and overcoming relations form a signed directed graph. On it we define a bounded, illustrative dynamical system to observe positive and negative feedback, oscillation, equilibrium and sensitivity. The values are not physical energy and not anyone's bodily condition.",
      }}
      layer={lab.layer}
      tags={["traditional", "model"]}
      toolbar={
        <>
          <Button size="sm" variant={running ? "default" : "primary"} onClick={() => { setRunning((r) => !r); log(running ? `[PAUSE] t=${current.t.toFixed(2)}` : `[RUN] t=${current.t.toFixed(2)}`); }} data-testid="wx-play">
            {running ? "❚❚ " + t("暂停", "Pause") : "▶ " + t("运行", "Run")}
          </Button>
          <Button size="sm" onClick={() => advance(1)} disabled={running} data-testid="wx-step">{t("单步", "Step")}</Button>
          <Button size="sm" onClick={() => resetTo(x0, params, "reset")} data-testid="wx-reset">{t("重置", "Reset")}</Button>
          <Button size="sm" onClick={() => { downloadCSV(`wuxing-${stamp()}.csv`, exportRows(), ["t", "wood", "fire", "earth", "metal", "water"]); flash(t("已导出 CSV", "CSV exported")); }} data-testid="wx-export">⇩ CSV</Button>
          <Button size="sm" onClick={() => downloadJSON(`wuxing-${stamp()}.json`, { ...config(), equations: "dx_i/dt = r x_i(1-x_i) - δ x_i + α x_{i-1}(1-x_i) - β x_{i-2} x_i + u_i(t)(1-x_i) - d_i(t) x_i", samples: exportRows() })}>⇩ JSON</Button>
          <SaveToNotebook module="wuxing" title={t("五行模拟", "Wu Xing simulation") + ` · ${presetId}`} getConfiguration={config} onSaved={() => flash(t("已存入笔记", "Saved to notebook"))} />
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        {/* Controls */}
        <div className="min-w-0 space-y-6">
          <Panel kicker="SCENARIO" title={t("预设情景", "Preset scenario")}>
            <Select
              label={t("预设", "Preset")}
              value={presetId}
              onChange={loadPreset}
              testId="wx-preset"
              options={[...PRESETS.map((p) => ({ value: p.id, label: lang === "zh" ? p.zh : p.en })), { value: "custom", label: t("自定义系统", "Custom System") }]}
            />
            <p className="mt-2 text-xs leading-relaxed text-ink2">
              {presetId === "custom" ? t("你已修改参数。按“重置”以从新的初值重新开始。", "You have modified parameters. Press Reset to restart from the initial values.") : (lang === "zh" ? PRESETS.find((p) => p.id === presetId)?.note.zh : PRESETS.find((p) => p.id === presetId)?.note.en)}
            </p>
          </Panel>
          <Panel kicker="INITIAL" title={t("初始值 x(0)", "Initial values x(0)")}>
            <div className="space-y-2">
              {ELEMENTS.map((e, i) => (
                <Slider key={e.id} label={`${e.zh} ${e.en}`} value={x0[i]} min={0} max={1} step={0.01} onChange={(v) => { const n = x0.slice() as Vec5; n[i] = v; setX0(n); setPresetId("custom"); }} />
              ))}
            </div>
            <Button size="sm" className="mt-3 w-full" onClick={() => resetTo(x0, params, "apply x0")}>{t("以此初值重启", "Restart from these values")}</Button>
          </Panel>
          <Panel kicker="PARAMETERS" title={t("模型参数", "Model parameters")}>
            <div className="space-y-3">
              <Slider label={t("相生强度 α（增强）", "Reinforcement α")} value={params.reinforcement} min={0} max={3} onChange={(v) => setP({ reinforcement: v })} testId="wx-alpha" />
              <Slider label={t("相克强度 β（抑制）", "Inhibition β")} value={params.inhibition} min={0} max={3} onChange={(v) => setP({ inhibition: v })} testId="wx-beta" />
              <Slider label={t("自身增长 r", "Growth r")} value={params.growth} min={0} max={1} onChange={(v) => setP({ growth: v })} />
              <Slider label={t("衰减率 δ", "Decay rate δ")} value={params.decay} min={0} max={1.5} onChange={(v) => setP({ decay: v })} />
              <Slider label={t("时间步长 Δt", "Time step Δt")} value={params.dt} min={0.005} max={0.2} step={0.005} onChange={(v) => setP({ dt: v })} format={(v) => v.toFixed(3)} hint={t("RK4 积分；过大的步长会降低精度（数值被钳制并记录）。", "RK4 integration; larger steps reduce accuracy (values are clamped and logged).")} />
              <Slider label={t("模拟速度（步/帧）", "Simulation speed (steps/frame)")} value={speed} min={1} max={30} step={1} onChange={setSpeed} format={(v) => String(v)} />
            </div>
          </Panel>
          <Panel kicker="EXTERNAL" title={t("外部输入与冲击", "External input & shock")}>
            <div className="space-y-3">
              {ELEMENTS.map((e, i) => (
                <Slider key={e.id} label={`${t("持续输入", "Constant input")} u · ${e.zh}`} value={params.input[i]} min={0} max={1} onChange={(v) => { const n = params.input.slice() as Vec5; n[i] = v; setP({ input: n }); }} />
              ))}
              <div className="border-t border-line pt-3">
                <Segmented label={t("冲击", "Shock")} value={params.shock ? params.shock.kind : "none"} onChange={(v) => (v === "none" ? setShock(null) : setShock({ kind: v }))} options={[{ value: "none", label: t("无", "None") }, { value: "surge", label: t("注入", "Surge") }, { value: "drain", label: t("抽离", "Drain") }]} />
              </div>
              {params.shock && (
                <>
                  <Select label={t("冲击对象", "Target element")} value={params.shock.element} onChange={(v) => setShock({ element: v })} options={ELEMENTS.map((e, i) => ({ value: i, label: `${e.zh} ${e.en}` }))} />
                  <Slider label={t("开始时间", "Start t")} value={params.shock.start} min={0} max={50} step={0.5} onChange={(v) => setShock({ start: v, end: Math.max(v + 0.5, params.shock!.end) })} format={(v) => v.toFixed(1)} />
                  <Slider label={t("结束时间", "End t")} value={params.shock.end} min={0.5} max={60} step={0.5} onChange={(v) => setShock({ end: Math.max(v, params.shock!.start + 0.5) })} format={(v) => v.toFixed(1)} />
                  <Slider label={t("强度", "Magnitude")} value={params.shock.magnitude} min={0} max={6} step={0.1} onChange={(v) => setShock({ magnitude: v })} />
                </>
              )}
            </div>
          </Panel>
        </div>

        {/* Visualisation */}
        <div className="min-w-0 space-y-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <Panel kicker={`t = ${current.t.toFixed(2)}`} title={t("五行有向图（实线相生 · 虚线相克）", "Signed digraph (solid generating · dashed overcoming)")}>
              <WuxingGraph x={current.x} params={params} running={running} selected={selected} onSelect={setSelected} />
              <div className="mt-2 grid grid-cols-5 gap-2 text-center">
                {ELEMENTS.map((e, i) => (
                  <div key={e.id}>
                    <div className="text-[11px]" style={{ color: ELEMENT_COLORS[i] }}>{e.zh}</div>
                    <div className="font-mono text-sm text-ink tabular-nums" data-testid={`wx-val-${e.id}`}>{current.x[i].toFixed(3)}</div>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel kicker="STABILITY" title={t("稳定性指标（针对所定义的模型）", "Stability indicators (for the defined model)")}>
              {stab ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Stat label={t("变化速度 ‖f(x)‖", "Rate of change ‖f(x)‖")} value={stab.speed.toExponential(2)} />
                    <Stat label={t("局部最大实部 max Re λ(J)", "Local max Re λ(J)")} value={fmt(stab.maxRe, 3)} highlight={stab.maxRe > 0} />
                    <Stat label={t("近期振荡指数", "Recent oscillation index")} value={osc} sub={t("木的一阶差分符号变化次数", "sign changes of ΔWood")} />
                    <Stat label={t("钳制事件", "Clamp events")} value={clampCount} />
                  </div>
                  <div className="border-t border-line pt-3 text-xs">
                    <div className="text-ink2">{t("自治系统（忽略冲击）的长期行为", "Long-run behaviour of the autonomous system (shock ignored)")}:</div>
                    <div className="mt-1 text-sm text-ink" data-testid="wx-classification">{classLabel(stab.classification)}</div>
                    {stab.equilibrium && (
                      <div className="mt-2 font-mono text-[11px] text-ink2">
                        x* = [{stab.equilibrium.map((v) => v.toFixed(3)).join(", ")}]<br />
                        λ = {stab.eqEigen!.map((e) => `${e.re.toFixed(3)}${e.im ? (e.im > 0 ? "+" : "−") + Math.abs(e.im).toFixed(3) + "i" : ""}`).join(", ")}
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink2">
                    {t("方法：从当前状态积分自治系统 300 个时间单位寻找不动点，在不动点处用中心差分求雅可比矩阵，再由特征多项式求特征值。所有特征值实部为负 ⇒ 局部渐近稳定；出现复数特征值 ⇒ 以振荡方式趋近。",
                       "Method: integrate the autonomous system for 300 time units from the current state to find a fixed point, take a central-difference Jacobian there, and compute eigenvalues from the characteristic polynomial. All Re λ < 0 ⇒ locally asymptotically stable; complex λ ⇒ oscillatory approach.")}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-ink2">{t("运行时暂停计算。暂停或单步以更新稳定性分析。", "Paused while running. Pause or step to update the analysis.")}</p>
              )}
            </Panel>
          </div>

          <Panel
            kicker="OBSERVE"
            title={t("观测", "Observe")}
            actions={<Segmented label={t("视图", "View")} value={view} onChange={setView} options={[{ value: "series", label: t("时间序列", "Time series") }, { value: "matrix", label: t("交互矩阵", "Interaction matrix") }, { value: "terms", label: t("方程分项", "Equation terms") }]} />}
          >
            {view === "series" && (
              <TimeSeries
                data={chartData}
                xKey="t"
                yDomain={[0, 1]}
                height={280}
                label={t("五个变量随时间变化", "Five variables over time")}
                refArea={params.shock ? { x1: params.shock.start, x2: params.shock.end } : null}
                series={ELEMENTS.map((e, i) => ({ key: e.id, label: `${e.zh} ${e.en}`, color: ELEMENT_COLORS[i], styleIndex: i }))}
              />
            )}
            {view === "matrix" && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse font-mono text-xs" data-testid="wx-matrix">
                  <caption className="mb-2 text-left font-sans text-[11px] text-ink2">
                    {t("W[i][j]：变量 j 对变量 i 的直接作用（+α 相生母→子，−β 相克，对角 r−δ）。", "W[i][j]: direct effect of j on i (+α generating mother→child, −β overcoming, diagonal r−δ).")}
                  </caption>
                  <thead>
                    <tr>
                      <th className="p-1.5 text-left text-ink2">i \ j</th>
                      {ELEMENTS.map((e) => <th key={e.id} className="p-1.5 font-serif text-ink">{e.zh}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {W.map((row, i) => (
                      <tr key={i} className="border-t border-line">
                        <th className="p-1.5 text-left font-serif text-ink">{ELEMENTS[i].zh}</th>
                        {row.map((v, j) => (
                          <td key={j} className={`p-1.5 text-center ${v > 0 ? "text-gold" : v < 0 ? "text-danger" : "text-ink2/40"}`}>
                            {v === 0 ? "·" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(2)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {stab && (
                  <div className="mt-4">
                    <div className="mb-1 text-[11px] text-ink2">{t("当前状态处的雅可比矩阵 J = ∂f/∂x", "Jacobian at current state J = ∂f/∂x")}</div>
                    <Mono>{stab.jacobian.map((r) => r.map((v) => (v >= 0 ? " " : "") + v.toFixed(3)).join("  ")).join("\n")}</Mono>
                  </div>
                )}
              </div>
            )}
            {view === "terms" && (
              <div className="overflow-x-auto">
                <Mono className="mb-3">{`dx_i/dt =  r·x_i·(1 − x_i)          growth
         − δ·x_i                     decay
         + α·x_{i−1}·(1 − x_i)       generating (mother → child)
         − β·x_{i−2}·x_i             overcoming (controller ⊣ target)
         + u_i(t)·(1 − x_i) − d_i(t)·x_i   external input / drain`}</Mono>
                <table className="w-full border-collapse font-mono text-xs">
                  <thead>
                    <tr className="text-ink2">
                      <th className="p-1.5 text-left">{t("要素", "Element")}</th>
                      <th className="p-1.5">growth</th><th className="p-1.5">decay</th><th className="p-1.5">gen</th><th className="p-1.5">over</th><th className="p-1.5">ext</th><th className="p-1.5">dx/dt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tm.map((r, i) => {
                      const sum = r.growth + r.decay + r.generating + r.overcoming + r.external;
                      return (
                        <tr key={i} className="border-t border-line text-center">
                          <th className="p-1.5 text-left font-serif text-ink">{elLabel(i)}</th>
                          <td className="p-1.5">{r.growth.toFixed(3)}</td>
                          <td className="p-1.5">{r.decay.toFixed(3)}</td>
                          <td className="p-1.5 text-gold">{r.generating.toFixed(3)}</td>
                          <td className="p-1.5 text-danger">{r.overcoming.toFixed(3)}</td>
                          <td className="p-1.5">{r.external.toFixed(3)}</td>
                          <td className={`p-1.5 ${Math.abs(sum) > 1e-4 ? "text-lemon" : "text-ink2"}`}>{sum.toFixed(4)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel kicker="LOG" title={t("模拟日志", "Simulation log")}>
              <Mono maxH="220px">{logs.join("\n")}</Mono>
            </Panel>
            <Panel kicker="GLOSSARY" title={t("反馈与平衡", "Feedback & equilibrium")}>
              <dl className="space-y-2 text-xs leading-relaxed text-ink2">
                <div><dt className="inline text-ink">{t("正反馈", "Positive feedback")}：</dt><dd className="inline">{t("A 增加使 B 增加，B 又使 A 增加（经由相生环 木→火→土→金→水→木）。会放大变化、推向饱和。", "A raises B which raises A again (through the generating loop Wood→Fire→Earth→Metal→Water→Wood). Amplifies change, pushes toward saturation.")}</dd></div>
                <div><dt className="inline text-ink">{t("负反馈", "Negative feedback")}：</dt><dd className="inline">{t("某变量增加会经由相克边抑制它的目标，形成稳定或振荡的回路。", "An increase suppresses its target via overcoming edges, forming stabilising or oscillating loops.")}</dd></div>
                <div><dt className="inline text-ink">{t("振荡", "Oscillation")}：</dt><dd className="inline">{t("带延迟的负反馈环（如五节点环）常产生阻尼或持续振荡。试试“强相克”预设。", "Negative feedback around a loop with delay (like a 5-cycle) often yields damped or sustained oscillation. Try the High Inhibition preset.")}</dd></div>
                <div><dt className="inline text-ink">{t("平衡", "Equilibrium")}：</dt><dd className="inline">{t("f(x*) = 0 的状态。由于对称性，均衡预设的平衡点五个分量相等。", "A state where f(x*) = 0. By symmetry the balanced preset's equilibrium has five equal components.")}</dd></div>
                <div><dt className="inline text-ink">{t("敏感性", "Sensitivity")}：</dt><dd className="inline">{t("改变 β 跨越某个阈值时，稳定焦点会失稳变为持续振荡（霍普夫分岔的数值迹象）。", "Raising β past a threshold can turn a stable focus into sustained oscillation (a numerical hint of a Hopf bifurcation).")}</dd></div>
              </dl>
            </Panel>
          </div>

          <ConceptExplorer
            title={{ zh: "相生相克 · Signed Directed Graph", en: "Generating & overcoming · Signed directed graph" }}
            concept={{
              traditional: { zh: "传统概念：五行相生（木生火、火生土、土生金、金生水、水生木）与相克（木克土、土克水、水克火、火克金、金克木）。", en: "Traditional concept: the generating cycle (Wood→Fire→Earth→Metal→Water→Wood) and the overcoming cycle (Wood→Earth→Water→Fire→Metal→Wood)." },
              analogy: { zh: "计算类比：带正负权重的有向图；生克即信号在网络中的增强与抑制。", en: "Computational analogy: a directed graph with positive and negative weights; signals are reinforced or inhibited as they propagate." },
              model: { zh: "数学模型：五维常微分方程组，状态被约束在 [0,1]⁵；RK4 数值积分；在平衡点线性化分析稳定性。", en: "Mathematical model: a 5-dimensional ODE system on [0,1]⁵, RK4 integration, and linearisation at equilibria for stability." },
              limits: { zh: "局限：方程形式是本实验室为演示而选择的建模假设，并非传统文献中的公式；数值不代表物理能量、健康状况或命理判断。", en: "Limitations: the equation form is a modelling assumption chosen for demonstration, not a formula from traditional texts; values do not represent physical energy, health or divinatory judgments." },
            }}
          />
          <Limitations
            items={[
              t("同一套相生相克关系可以写成许多不同的方程；此处的行为（例如是否振荡）取决于建模选择。", "The same relations admit many different equations; behaviours here (e.g. oscillation) depend on modelling choices."),
              t("稳定性分析是数值近似，适用于所定义的模型和当前参数。", "Stability analysis is a numerical approximation valid for the defined model and current parameters."),
              t("本模块不涉及中医、风水或任何个人评估。", "This module makes no claims about traditional medicine, feng shui or any personal assessment."),
            ]}
          />
        </div>
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
