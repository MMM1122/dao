"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select, Segmented } from "@/components/ui";
import { TimeSeries } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv, useTrajectory } from "@/stores/civilization";
import { recurrence, synthetic, epsilonForRate, SYNTHETIC_KINDS, SYNTHETIC_LABELS, MAX_RECURRENCE_N, type SyntheticKind } from "@/lib/engines/civilization/recurrence";
import { ar1Surrogate, describe, acf } from "@/lib/engines/civilization/statistics";
import { extractSeries, qualitySummary } from "@/lib/engines/civilization/validation";
import { STATE_KEYS, STATE_LABELS, type StateKey } from "@/lib/engines/civilization/types";
import { downloadText, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, NumberInput, f2, pct } from "./common";
import { morletCWT, waveletSignificance } from "@/lib/engines/civilization/wavelet";

type Source = "synthetic" | "simulation" | "dataset";

export function RecurrenceLab() {
  const { t, p } = useT();
  const tr = useTrajectory();
  const dataset = useCiv((s) => s.dataset);
  const [source, setSource] = useState<Source>("synthetic");
  const [kind, setKind] = useState<SyntheticKind>("periodic");
  const [n, setN] = useState(300);
  const [seed, setSeed] = useState(3);
  const [vars, setVars] = useState<StateKey[]>(["economicOutput", "socialPressure"]);
  const [dsKey, setDsKey] = useState("");
  const [dim, setDim] = useState(2);
  const [lag, setLag] = useState(3);
  const [normalize, setNormalize] = useState(true);
  const [targetRate, setTargetRate] = useState(0.1);
  const [epsMode, setEpsMode] = useState<"rate" | "fixed">("rate");
  const [epsFixed, setEpsFixed] = useState(0.5);

  const dsOptions = useMemo(() => {
    if (!dataset) return [];
    const keys = new Map<string, string>();
    for (const o of dataset.observations) keys.set(`${o.entityId}|${o.variable}`, `${o.entityName} · ${o.variable}`);
    return [...keys.entries()].map(([value, label]) => ({ value, label }));
  }, [dataset]);

  const input = useMemo((): { series: number[][]; labels: string[]; error?: string } => {
    if (source === "synthetic") return { series: [synthetic(kind, n, seed)], labels: [t(SYNTHETIC_LABELS[kind].zh, SYNTHETIC_LABELS[kind].en)] };
    if (source === "simulation") return { series: vars.map((k) => tr.states.map((s) => s[k])), labels: vars.map((k) => p(STATE_LABELS[k])) };
    const key = dsKey || dsOptions[0]?.value;
    if (!dataset || !key) return { series: [], labels: [], error: t("尚未导入数据集（见历史数据页）。", "No dataset imported yet (see the History page).") };
    const [e, v] = key.split("|");
    const pts = extractSeries(dataset.observations, e, v);
    const q = qualitySummary(pts);
    if (!q.regular) return { series: [], labels: [], error: t("观测年份间隔不规则；复现分析需要等间隔数据，不会把不规则观测当作等间隔处理。", "Observation years are irregularly spaced; recurrence analysis needs equal spacing, and irregular observations are not treated as equally spaced.") };
    if (q.missing > 0) return { series: [], labels: [], error: t(`有 ${q.missing} 个缺失值；复现分析不填补缺失。`, `${q.missing} missing values; recurrence analysis does not fill gaps.`) };
    return { series: [pts.map((x) => x.value as number)], labels: [`${e} · ${v}`] };
  }, [source, kind, n, seed, vars, tr, dataset, dsKey, dsOptions, t, p]);

  const opts = { dim, lag, normalize };
  const eps = useMemo(() => (input.series.length ? (epsMode === "rate" ? epsilonForRate(input.series, opts, targetRate) : epsFixed) : 0), [input, dim, lag, normalize, epsMode, targetRate, epsFixed]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = useMemo(() => (input.series.length && input.series[0].length > (dim - 1) * lag + 1 ? recurrence(input.series, { ...opts, epsilon: eps }) : null), [input, eps, dim, lag, normalize]); // eslint-disable-line react-hooks/exhaustive-deps
  const nullModel = useMemo(() => {
    if (!res || input.series.length !== 1) return null;
    const dets: number[] = [];
    for (let s = 0; s < 19; s++) { const r = recurrence([ar1Surrogate(input.series[0], 1000 + s)], { ...opts, epsilon: eps }); if (r.determinism !== null) dets.push(r.determinism); }
    return { dets, exceed: res.determinism === null ? null : dets.filter((d) => d >= res.determinism!).length };
  }, [res, input, eps, dim, lag, normalize]); // eslint-disable-line react-hooks/exhaustive-deps

  const chart = input.series[0]?.map((_, i) => ({ t: i, ...Object.fromEntries(input.series.map((s, j) => [`v${j}`, s[i]])) })) ?? [];
  const d = describe(input.series[0] ?? []);
  const r1 = acf(input.series[0] ?? [], 1).values[1];

  return (
    <CivShell
      title={{ zh: "历史复现实验室", en: "Historical Recurrence Lab" }}
      subtitle={{ zh: "R(i,j) = 1 当 ‖X_i − X_j‖ ≤ ε。相似的状态不等于相同的历史事件；视觉上相似的图样不能证明确定性的周期。", en: "R(i,j) = 1 if ‖X_i − X_j‖ ≤ ε. Similar states are not identical historical events; visually similar patterns do not prove deterministic cycles." }}
      tags={["simulation", "hypothesis", "observation"]}
    >
      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <Panel kicker="INPUT" title={t("数据与参数", "Data & parameters")}>
          <div className="space-y-2 p-3">
            <Segmented label={t("来源", "Source")} value={source} onChange={setSource} testId="rec-source" options={[{ value: "synthetic", label: t("合成", "Synthetic") }, { value: "simulation", label: t("模拟", "Simulation") }, { value: "dataset", label: t("导入", "Imported") }]} />
            {source === "synthetic" && <>
              <Select label={t("合成示例（明确标注为合成）", "Synthetic example (labelled synthetic)")} value={kind} onChange={setKind} options={SYNTHETIC_KINDS.map((k) => ({ value: k, label: t(SYNTHETIC_LABELS[k].zh, SYNTHETIC_LABELS[k].en) }))} testId="rec-kind" />
              <Slider label={t("长度", "Length")} value={n} min={50} max={MAX_RECURRENCE_N} step={10} onChange={setN} />
              <NumberInput label={t("种子", "Seed")} value={seed} onChange={(v) => setSeed(Math.round(v) >>> 0)} />
            </>}
            {source === "simulation" && <div className="flex flex-wrap gap-1">{STATE_KEYS.map((k) => <Button key={k} size="sm" active={vars.includes(k)} onClick={() => setVars((v) => (v.includes(k) ? (v.length > 1 ? v.filter((x) => x !== k) : v) : [...v, k].slice(-4)))}>{p(STATE_LABELS[k])}</Button>)}</div>}
            {source === "dataset" && dsOptions.length > 0 && <Select label={t("序列", "Series")} value={dsKey || dsOptions[0].value} onChange={setDsKey} options={dsOptions} />}
            <Slider label={t("嵌入维度 m", "Embedding dimension m")} value={dim} min={1} max={6} step={1} onChange={setDim} />
            <Slider label={t("嵌入滞后 τ", "Embedding lag τ")} value={lag} min={1} max={20} step={1} onChange={setLag} />
            <label className="flex items-center gap-2 text-xs text-ink2"><input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} /> {t("z-score 标准化", "z-score normalization")}</label>
            <Segmented label="ε" value={epsMode} onChange={setEpsMode} options={[{ value: "rate", label: t("按目标复现率", "By target rate") }, { value: "fixed", label: t("固定 ε", "Fixed ε") }]} />
            {epsMode === "rate" ? <Slider label={t("目标复现率", "Target recurrence rate")} value={targetRate} min={0.01} max={0.4} onChange={setTargetRate} /> : <Slider label="ε" value={epsFixed} min={0} max={3} onChange={setEpsFixed} testId="rec-eps" />}
            <p className="font-mono text-[10px] text-ink2">ε = {eps.toFixed(4)} · N ≤ {MAX_RECURRENCE_N}</p>
          </div>
        </Panel>

        <div className="min-w-0 space-y-4">
          {input.error && <Note kind="warn">{input.error}</Note>}
          <Panel kicker="ORIGINAL" title={t("原始时间序列", "Original time series")}>
            <div className="p-3"><TimeSeries data={chart} xKey="t" height={180} label="series" series={input.labels.map((l, j) => ({ key: `v${j}`, label: l }))} /></div>
          </Panel>
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            <Panel kicker="RECURRENCE MATRIX" title={t("复现矩阵", "Recurrence matrix")}>
              <div className="p-3">{res ? <RecurrenceCanvas matrix={res.matrix} N={res.N} /> : <p className="text-xs text-ink2">{t("数据不足。", "Not enough data.")}</p>}</div>
            </Panel>
            <Panel kicker="PHASE SPACE" title={t("相空间轨迹", "Phase-space trajectory")}>
              <div className="p-3">{res && <PhasePlot X={res.embedded} />}</div>
            </Panel>
          </div>
          {res && (
            <Panel kicker="SUMMARY" title={t("统计摘要", "Statistical summary")}>
              <div className="space-y-3 p-3">
                <Table testId="rec-stats" head={[t("指标", "Metric"), t("值", "Value"), t("说明", "Definition")]} rows={[
                  ["N", res.N, t("嵌入后的点数", "embedded points")],
                  [t("复现率 RR", "Recurrence rate RR"), pct(res.rate), "Σ_{i≠j} R_ij / (N² − N)"],
                  [t("确定性 DET", "Determinism DET"), f2(res.determinism, 3), t("位于长度 ≥ 2 对角线上的复现点比例", "share of recurrent points on diagonal lines of length ≥ 2")],
                  ["mean / sd", `${f2(d.mean, 3)} / ${f2(d.sd, 3)}`, t("第一个变量", "first variable")],
                  [t("滞后 1 自相关", "Lag-1 autocorrelation"), f2(r1 ?? null, 3), t("高自相关本身就会产生对角结构", "high autocorrelation alone creates diagonal structure")],
                  ...(nullModel ? [[t("AR(1) 零模型：DET ≥ 观测值的替代序列", "AR(1) null: surrogates with DET ≥ observed"), `${nullModel.exceed ?? "—"} / ${nullModel.dets.length}`, t("19 个具有相同均值、方差与滞后 1 自相关的替代序列；描述性比较，不是显著性检验", "19 surrogates with matching mean, variance and lag-1 autocorrelation; descriptive comparison, not a significance test")]] : []),
                ]} />
                {res.warnings.map((w) => <Note key={w} kind="warn">{w}</Note>)}
                <div className="flex gap-2">
                  <Button size="sm" data-testid="rec-export" onClick={() => { const rows: string[] = []; for (let i = 0; i < res.N; i++) rows.push(Array.from(res.matrix.subarray(i * res.N, (i + 1) * res.N)).join(",")); downloadText(`recurrence-matrix-${stamp()}.csv`, rows.join("\n"), "text/csv"); }}>{t("导出矩阵 CSV", "Export matrix CSV")}</Button>
                  <SaveToNotebook module="civilization" title={t("复现分析", "Recurrence analysis")} getConfiguration={() => ({ source, kind, vars, dim, lag, normalize, epsilon: eps, rate: res.rate, determinism: res.determinism, synthetic: source !== "dataset" })} />
                </div>
              </div>
            </Panel>
          )}
          {input.series[0] && input.series[0].length >= 16 && <WaveletPanel xs={input.series[0]} label={input.labels[0]} />}
          <Panel kicker="LIMITATIONS" title={t("方法局限", "Methodological limitations")}>
            <ul className="list-disc space-y-1 p-3 pl-7 text-xs leading-relaxed text-ink2">
              <li>{t("对角线结构可以由周期、也可以由缓慢变化或高自相关产生。", "Diagonal lines can come from periodicity, but also from slow change or strong autocorrelation.")}</li>
              <li>{t("相似的状态向量不意味着相同的历史事件：指数只压缩了少数维度。", "Similar state vectors do not mean identical historical events: indices compress only a few dimensions.")}</li>
              <li>{t("趋势会扭曲复现图（试试“振荡 + 长期漂移”）；分析前应考虑去趋势。", "Trends distort recurrence plots (try 'oscillation with drift'); consider detrending first.")}</li>
              <li>{t("ε 的选择直接改变结果；这里显示 ε 的具体值，并允许按目标复现率设定。", "The choice of ε changes results directly; its value is shown and can be set by a target recurrence rate.")}</li>
              <li>{t("非周期的随机过程（AR(1)）也会出现看似规律的图样。", "Nonperiodic stochastic processes (AR(1)) also produce pattern-like plots.")}</li>
            </ul>
          </Panel>
        </div>
      </div>
    </CivShell>
  );
}

function RecurrenceCanvas({ matrix, N }: { matrix: Uint8Array; N: number }) {
  const { t } = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !N) return;
    cv.width = N; cv.height = N;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const css = getComputedStyle(document.documentElement);
    const hex = (v: string, fb: [number, number, number]) => { const m = css.getPropertyValue(v).trim().match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as [number, number, number] : fb; };
    const on = hex("--text", [229, 232, 221]), off = hex("--bg", [16, 21, 16]);
    const img = ctx.createImageData(N, N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = ((N - 1 - i) * N + j) * 4; // origin bottom-left
      const c = matrix[i * N + j] ? on : off;
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [matrix, N]);
  return <canvas ref={ref} className="aspect-square w-full border border-line [image-rendering:pixelated]" role="img" aria-label={t(`复现矩阵 ${N}×${N}，亮点表示复现`, `Recurrence matrix ${N}×${N}; light pixels are recurrences`)} data-testid="rec-canvas" />;
}

function PhasePlot({ X }: { X: number[][] }) {
  const { t } = useT();
  if (!X.length) return null;
  const xs = X.map((v) => v[0]), ys = X.map((v) => v[1] ?? v[0]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = (v: number) => 20 + (200 * (v - x0)) / (x1 - x0 || 1), sy = (v: number) => 220 - (200 * (v - y0)) / (y1 - y0 || 1);
  const d = X.map((_, i) => `${i ? "L" : "M"}${sx(xs[i]).toFixed(1)},${sy(ys[i]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 240 240" className="w-full" role="img" aria-label={t("嵌入向量前两个分量的轨迹", "Trajectory of the first two embedding coordinates")}>
      <rect x="20" y="20" width="200" height="200" fill="none" stroke="var(--border)" />
      <path d={d} fill="none" stroke="var(--s4)" strokeWidth="0.8" strokeOpacity="0.8" />
      <text x="120" y="236" textAnchor="middle" fontSize="9" fill="var(--text2)">X₁</text>
      <text x="8" y="120" fontSize="9" fill="var(--text2)">X₂</text>
    </svg>
  );
}

function WaveletPanel({ xs, label }: { xs: number[]; label: string }) {
  const { t } = useT();
  const res = useMemo(() => morletCWT(xs), [xs]);
  const sig = useMemo(() => (res.constant ? null : waveletSignificance(xs, res)), [xs, res]);
  const ref = useRef<HTMLCanvasElement>(null);
  const n = xs.length, S = res.periods.length;
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !S) return;
    cv.width = n; cv.height = S;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const css = getComputedStyle(document.documentElement);
    const hex = (v: string, fb: [number, number, number]) => { const m = css.getPropertyValue(v).trim().match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as [number, number, number] : fb; };
    const lo = hex("--bg", [16, 21, 16]), hi = hex("--gold", [184, 163, 106]), top = hex("--lemon", [221, 232, 117]), line = hex("--text", [229, 232, 221]);
    let max = 0;
    for (const row of res.power) for (const v of row) max = Math.max(max, v);
    const img = ctx.createImageData(n, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < n; i++) {
      const v = max > 0 ? Math.log1p(9 * res.power[j][i] / max) / Math.log(10) : 0; // log scale in [0,1]
      const c = v < 0.7 ? lo.map((a, q) => a + (hi[q] - a) * (v / 0.7)) : hi.map((a, q) => a + (top[q] - a) * ((v - 0.7) / 0.3));
      const outside = res.periods[j] > res.coi[i];
      const k = ((S - 1 - j) * n + i) * 4; // long periods at the top
      const sg = sig?.significant;
      // 95 % contour: a significant pixel with a non-significant 4-neighbour
      const edge = !!sg && sg[j][i] && ((j > 0 && !sg[j - 1][i]) || (j < S - 1 && !sg[j + 1][i]) || (i > 0 && !sg[j][i - 1]) || (i < n - 1 && !sg[j][i + 1]));
      const col = edge ? line : c;
      const dim = outside && !edge;
      img.data[k] = dim ? col[0] * 0.35 + lo[0] * 0.65 : col[0]; img.data[k + 1] = dim ? col[1] * 0.35 + lo[1] * 0.65 : col[1]; img.data[k + 2] = dim ? col[2] * 0.35 + lo[2] * 0.65 : col[2]; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [res, sig, n, S]);
  const peaks = res.global.map((g, j) => ({ g, p: res.periods[j], j })).filter((x) => x.j > 0 && x.j < S - 1 && x.g >= res.global[x.j - 1] && x.g >= res.global[x.j + 1]).sort((a, b) => b.g - a.g).slice(0, 3);
  return (
    <Panel kicker="WAVELET (P1)" title={t("Morlet 小波时频图", "Morlet wavelet scalogram")}>
      <div className="space-y-2 p-3">
        {res.constant ? <Note kind="warn">{t("常数序列：没有可分析的变化。", "Constant series: no variation to analyse.")}</Note> : (
          <div className="grid gap-3 lg:grid-cols-[1fr_220px]">
            <div>
              <div className="flex gap-2">
                <div className="flex flex-col justify-between py-0.5 text-right font-mono text-[9px] text-ink2"><span>{res.periods[S - 1]?.toFixed(0)}</span><span>{res.periods[Math.floor(S / 2)]?.toFixed(0)}</span><span>{res.periods[0]?.toFixed(1)}</span></div>
                <canvas ref={ref} className="h-56 w-full border border-line [image-rendering:pixelated]" role="img" aria-label={t(`${label} 的小波功率：横轴为时间，纵轴为周期（对数），暗区为边缘效应影响区`, `Wavelet power of ${label}: x = time, y = period (log scale); dimmed area is affected by edge effects`)} data-testid="wavelet-canvas" />
              </div>
              <p className="mt-1 text-[10px] text-ink2">{t("纵轴：周期（时间单位，对数刻度，上长下短）· 亮 = 高功率 · 浅色轮廓 = 95% 红噪声水平 · 暗区 = 影响锥之外（边缘效应）", "y: period (time units, log scale, long at top) · bright = high power · light contour = 95 % red-noise level · dimmed = outside the cone of influence (edge effects)")}</p>
            </div>
            <div className="text-xs">
              <Table dense testId="wavelet-peaks" head={[t("全局谱峰值周期", "Global-spectrum peak period"), t("平均功率/σ²", "Mean power/σ²"), t("红噪声 95%", "Red noise 95%")]} rows={peaks.map((x) => [f2(x.p, 1), f2(x.g, 2), sig ? (x.g >= sig.globalThreshold[x.j] ? t("超过", "exceeds") : t("未超过", "below")) : "—"])} />
              {sig && <p className="mt-1 font-mono text-[10px] text-ink2" data-testid="wavelet-alpha">AR(1) α = {sig.alpha.toFixed(3)}</p>}
              <p className="mt-2 text-[11px] leading-relaxed text-ink2">{t("Morlet 小波 ω₀ = 6，按方差归一化（Torrence & Compo 1998）。浅色轮廓 = 相对 AR(1) 红噪声背景的逐点 95% 水平（χ²₂）。逐点检验在大量点上约有 5% 会偶然超过，因此轮廓不是对“存在周期”的整体证明，更不是确定性周期。", "Morlet wavelet, ω₀ = 6, normalized by variance (Torrence & Compo 1998). Light contour = pointwise 95 % level against an AR(1) red-noise background (χ²₂). Across many points about 5 % exceed it by chance, so the contour is not overall proof of a cycle, let alone a deterministic one.")}</p>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
