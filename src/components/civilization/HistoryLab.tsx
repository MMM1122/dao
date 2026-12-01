"use client";

import { useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Select, Empty, Slider } from "@/components/ui";
import { TimeSeries } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { useCiv } from "@/stores/civilization";
import { importCSV, extractSeries, interpolate, qualitySummary, syntheticDemoCSV, type SeriesPoint } from "@/lib/engines/civilization/validation";
import { describe, acf, pearson, euclidean, dtw, zscore, periodogram, changePoints } from "@/lib/engines/civilization/statistics";
import { DATA_SOURCES } from "@/data/civilization/sources";
import { downloadCSV, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, Toggle, f2 } from "./common";

export function HistoryLab() {
  const { t } = useT();
  const { dataset, setDataset } = useCiv();
  const fileRef = useRef<HTMLInputElement>(null);
  const [key, setKey] = useState("");
  const [key2, setKey2] = useState("");
  const [interp, setInterp] = useState(false);
  const [standardize, setStandardize] = useState(true);
  const [cpOn, setCpOn] = useState(false);
  const [cpBeta, setCpBeta] = useState(2);
  const [cpMin, setCpMin] = useState(3);

  const keys = useMemo(() => {
    if (!dataset) return [];
    const m = new Map<string, { label: string; unit: string }>();
    for (const o of dataset.observations) { const k = `${o.entityId}|${o.variable}`; if (!m.has(k)) m.set(k, { label: `${o.entityName} · ${o.variable}`, unit: o.unit }); }
    return [...m.entries()].map(([value, v]) => ({ value, label: v.label, unit: v.unit }));
  }, [dataset]);
  const k1 = key || keys[0]?.value || "";
  const k2 = key2 || keys[1]?.value || keys[0]?.value || "";
  const series = (k: string) => { if (!dataset || !k) return [] as SeriesPoint[]; const [e, v] = k.split("|"); return extractSeries(dataset.observations, e, v); };
  const s1 = useMemo(() => series(k1), [dataset, k1]); // eslint-disable-line react-hooks/exhaustive-deps
  const s2 = useMemo(() => series(k2), [dataset, k2]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = interp ? interpolate(s1) : s1;
  const q = qualitySummary(s1);
  const observed = s1.filter((p) => p.value !== null).map((p) => p.value as number);
  const d = describe(s1.map((p) => p.value));
  const ac = q.regular ? acf(s1.map((p) => p.value), Math.min(20, Math.floor(s1.length / 3))) : null;
  const meta = (k: string) => { if (!dataset) return null; const [e, v] = k.split("|"); return dataset.observations.find((o) => o.entityId === e && o.variable === v) ?? null; };
  const m1 = meta(k1), m2 = meta(k2);
  const src = DATA_SOURCES.find((s) => s.id === m1?.sourceId);

  const onFile = async (f: File) => {
    const text = await f.text();
    const r = importCSV(text, f.name);
    setDataset({ ...r, fileName: f.name });
    setKey(""); setKey2("");
  };

  // Comparison on matched years with both values observed (never interpolated)
  const cmp = useMemo(() => {
    const m2map = new Map(s2.filter((p) => p.value !== null).map((p) => [p.year, p.value as number]));
    const years = s1.filter((p) => p.value !== null && m2map.has(p.year)).map((p) => p.year);
    const a = years.map((y) => s1.find((p) => p.year === y)!.value as number);
    const b = years.map((y) => m2map.get(y)!);
    const za = zscore(a).z, zb = zscore(b).z;
    return { years, a, b, za, zb };
  }, [s1, s2]);
  const unitsMatch = !!m1 && !!m2 && m1.unit === m2.unit && m1.unit !== "unspecified";
  const A = standardize ? cmp.za : cmp.a, B = standardize ? cmp.zb : cmp.b;
  const r = pearson(cmp.a, cmp.b);
  const peak = (s: SeriesPoint[]) => { const qq = qualitySummary(s); if (!qq.regular || qq.missing || s.length < 8) return null; const pg = periodogram(s.map((p) => p.value as number)); const best = pg.reduce((x, y) => (y.power > x.power ? y : x), pg[0]); return best ? best.period * (qq.minGap ?? 1) : null; };

  const obsPts = s1.filter((p) => p.value !== null);
  const cp = cpOn && obsPts.length >= 2 * cpMin ? changePoints(obsPts.map((p) => p.value as number), { beta: cpBeta, minSize: cpMin }) : null;
  const cpYears = cp ? cp.changes.map((i) => obsPts[i].year) : [];
  const chart1 = shown.map((p) => ({ year: p.year, observed: p.interpolated ? null : p.value, interpolated: p.interpolated ? p.value : null, lower: p.lower ?? null, upper: p.upper ?? null }));
  const chart2raw = [...new Set([...s1.map((p) => p.year), ...s2.map((p) => p.year)])].sort((a, b) => a - b).map((y) => ({ year: y, a: s1.find((p) => p.year === y)?.value ?? null, b: s2.find((p) => p.year === y)?.value ?? null }));
  const chart2z = cmp.years.map((y, i) => ({ year: y, a: cmp.za[i], b: cmp.zb[i] }));

  return (
    <CivShell
      title={{ zh: "历史数据浏览与比较", en: "Historical Data Explorer & Comparison" }}
      subtitle={{ zh: "在浏览器本地导入 CSV（不上传）。缺失值保持缺失；插值仅用于显示并单独标注；不规则观测不会被当作等间隔。相似不等于因果，也不意味着历史必然。", en: "Import CSV files locally in the browser (nothing is uploaded). Missing values stay missing; interpolation is display-only and marked; irregular observations are never treated as equally spaced. Similarity is not causation and does not imply historical necessity." }}
      tags={["observation", "hypothesis"]}
    >
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <Panel kicker="IMPORT" title={t("导入数据", "Import data")}>
            <div className="space-y-2 p-3 text-xs">
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="primary" onClick={() => fileRef.current?.click()} data-testid="hist-upload">{t("选择 CSV 文件", "Choose CSV file")}</Button>
                <Button size="sm" onClick={() => { setDataset({ ...importCSV(syntheticDemoCSV(), "synthetic-demo.csv"), fileName: "synthetic-demo.csv" }); setKey(""); setKey2(""); }} data-testid="hist-demo">{t("载入合成示例", "Load synthetic demo")}</Button>
                {dataset && <Button size="sm" variant="danger" onClick={() => setDataset(null)} data-testid="hist-clear">{t("清除", "Clear")}</Button>}
              </div>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" data-testid="hist-file" aria-label={t("CSV 文件", "CSV file")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onFile(f); }} />
              <p className="text-ink2">{t("长格式列：", "Long format columns: ")}<span className="font-mono">entityId, entityName, year, variable, value, unit, sourceId[, lowerBound, upperBound, notes]</span>. {t("也接受宽格式：", "Wide format also accepted: ")}<span className="font-mono">Entity, Code, Year, &lt;indicator&gt;</span>.</p>
              {dataset && (
                <div data-testid="hist-status" className="space-y-1">
                  <p className="text-ink">{dataset.fileName} · {dataset.format} · {dataset.rowsRead} {t("行", "rows")} · {dataset.observations.length} {t("条观测", "observations")}</p>
                  {dataset.fileName === "synthetic-demo.csv" && <Note kind="warn">{t("合成示例：不是历史观测。", "Synthetic demo: not historical observations.")}</Note>}
                  {dataset.errors.map((e) => <Note key={e} kind="error">{e}</Note>)}
                  {dataset.warnings.map((w) => <Note key={w} kind="warn">{w}</Note>)}
                </div>
              )}
            </div>
          </Panel>
          <Panel kicker="SOURCES" title={t("候选数据源（未内置）", "Candidate data sources (not bundled)")}>
            <div className="space-y-2 p-3 text-[11px] text-ink2">
              {DATA_SOURCES.map((s) => (
                <details key={s.id} className="border border-line p-2">
                  <summary className="cursor-pointer text-ink">{s.name} · <span className="font-mono">{s.license}</span></summary>
                  <dl className="mt-1 grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-0.5">
                    <dt>{t("版本", "Version")}</dt><dd>{s.version}</dd><dt>{t("覆盖", "Coverage")}</dt><dd>{s.coverage}</dd><dt>{t("变量", "Variables")}</dt><dd>{s.variables}</dd><dt>{t("单位", "Units")}</dt><dd>{s.units}</dd>
                    <dt>{t("再分发", "Redistribution")}</dt><dd>{s.redistribution}</dd><dt>{t("局限", "Limitations")}</dt><dd>{s.limitations}</dd><dt>{t("引用", "Citation")}</dt><dd>{s.citation}</dd>
                    <dt>URL</dt><dd><a href={s.url} target="_blank" rel="noreferrer" className="break-all text-gold">{s.url}</a></dd>
                  </dl>
                </details>
              ))}
              <p>{t("构建环境无法下载这些数据集，且许可各不相同，因此本站不内置任何真实历史数据。请自行下载并导入。", "The build environment could not download these datasets and their licenses differ, so no real historical data ships with this site. Download and import them yourself.")}</p>
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          {!dataset || !keys.length ? (
            <Empty title={t("尚无数据", "No data yet")}>{t("导入一个 CSV，或载入明确标注的合成示例。", "Import a CSV, or load the clearly labelled synthetic demo.")}</Empty>
          ) : (
            <>
              <Panel kicker="EXPLORER" title={t("实体与变量", "Entity & variable")} actions={<Toggle label={t("显示线性插值（仅显示，已标注）", "Show linear interpolation (display only, marked)")} checked={interp} onChange={setInterp} testId="hist-interp" />}>
                <div className="space-y-3 p-3">
                  <Select label={t("序列", "Series")} value={k1} onChange={setKey} options={keys.map((k) => ({ value: k.value, label: k.label }))} testId="hist-series" />
                  <TimeSeries data={chart1} xKey="year" height={240} label="historical series" refXs={cpYears} xLabel={t("年份（按实际间隔）", "year (actual spacing)")} series={[{ key: "observed", label: t("观测值", "Observed"), width: 2 }, { key: "interpolated", label: t("插值（非观测）", "Interpolated (not observed)"), styleIndex: 5 }, { key: "lower", label: t("下界", "Lower bound"), styleIndex: 3 }, { key: "upper", label: t("上界", "Upper bound"), styleIndex: 3 }]} />
                  <MissingStrip points={shown} />
                  <div className="space-y-2 border border-line p-2" data-testid="hist-cp">
                    <div className="flex flex-wrap items-center gap-4">
                      <Toggle label={t("变点检测（均值偏移，P1）", "Change-point detection (mean shifts, P1)")} checked={cpOn} onChange={setCpOn} testId="hist-cp-toggle" />
                      {cpOn && <div className="w-44"><Slider label={t("惩罚 β", "Penalty β")} value={cpBeta} min={0.5} max={8} step={0.5} onChange={setCpBeta} /></div>}
                      {cpOn && <div className="w-44"><Slider label={t("最小段长", "Min segment")} value={cpMin} min={2} max={20} step={1} onChange={setCpMin} /></div>}
                    </div>
                    {cpOn && (cp ? (
                      <>
                        <p className="text-xs text-ink2">{t("检测到的变点（年份）：", "Detected change points (years): ")}<span className="font-mono text-lemon" data-testid="hist-cp-years">{cpYears.length ? cpYears.join(", ") : t("无", "none")}</span> · σ̂ = {f2(cp.sigma, 4)} · {t("门槛", "threshold")} = {f2(cp.penalty, 4)}</p>
                        <Table dense head={[t("段", "Segment"), t("年份", "Years"), "n", t("均值", "Mean")]} rows={cp.segments.map((sg, i) => [i + 1, `${obsPts[sg.start].year}–${obsPts[sg.end - 1].year}`, sg.end - sg.start, f2(sg.mean, 4)])} />
                        <p className="text-[11px] text-ink2">{t("二分分割，平方误差代价；当代价下降 > β·σ̂²·ln n 时接受分割。只用观测值，按顺序而非年份间隔；趋势会被切成多个小段；结果是描述性的，不是显著性检验，也不说明变化的原因。", "Binary segmentation with squared-error cost; a split is accepted when the cost reduction exceeds β·σ̂²·ln n. Uses observed values only, in order (not year spacing); trends get cut into several small steps; results are descriptive, not significance tests, and say nothing about causes.")}</p>
                      </>
                    ) : <p className="text-xs text-ink2">{t("观测值不足。", "Not enough observations.")}</p>)}
                  </div>
                  <div className="grid gap-3 lg:grid-cols-2">
                    <Table testId="hist-quality" head={[t("数据质量", "Data quality"), t("值", "Value")]} rows={[
                      [t("年份范围", "Year range"), `${q.firstYear ?? "—"} – ${q.lastYear ?? "—"}`], [t("观测 / 总数", "Observed / total"), `${q.observed} / ${q.total}`], [t("缺失", "Missing"), q.missing],
                      [t("带不确定区间", "With uncertainty bounds"), q.withBounds], [t("等间隔？", "Equally spaced?"), q.regular ? t("是", "yes") : t(`否（间隔 ${q.minGap}–${q.maxGap}）`, `no (gaps ${q.minGap}–${q.maxGap})`)],
                      [t("单位", "Unit"), m1?.unit ?? "—"], [t("来源 ID", "Source ID"), m1?.sourceId ?? "—"],
                    ]} />
                    <Table head={[t("描述统计（仅观测值）", "Descriptives (observed only)"), t("值", "Value")]} rows={[["n", d.n], ["mean", f2(d.mean, 4)], ["median", f2(d.median, 4)], ["variance", f2(d.variance, 5)], ["p05 / p95", `${f2(d.p05, 3)} / ${f2(d.p95, 3)}`], [t("滞后 1–3 自相关", "ACF lags 1–3"), ac ? (ac.values.length ? ac.values.slice(1, 4).map((v) => f2(v, 2)).join(", ") : ac.reason) : t("不适用：间隔不规则", "n/a: irregular spacing")]]} />
                  </div>
                  <Note>{t("来源：", "Source: ")}{src ? `${src.name} (${src.license})` : m1?.sourceId === "synthetic-demo" ? t("合成示例（非观测）", "synthetic demo (not observations)") : t("用户导入文件；请记录数据集名称、版本与许可。", "user-imported file; record the dataset name, version and license.")} {m1?.notes ? `· ${m1.notes}` : ""} {t("地理边界说明：历史实体的边界随时间变化；把现代国家边界回溯到过去是一种建构。", "Geographic boundaries: historical entities change over time; projecting modern borders backwards is a construction.")}</Note>
                  <div className="flex gap-2">
                    <Button size="sm" data-testid="hist-export" onClick={() => downloadCSV(`historical-series-${stamp()}.csv`, shown.map((p) => ({ year: p.year, value: p.value ?? "", interpolated: p.interpolated, lower: p.lower ?? "", upper: p.upper ?? "", entity_variable: k1, unit: m1?.unit ?? "", sourceId: m1?.sourceId ?? "" })))}>CSV</Button>
                    <SaveToNotebook module="civilization" title={t("历史序列笔记", "Historical series note")} getConfiguration={() => ({ file: dataset.fileName, series: k1, quality: q, descriptives: d })} />
                  </div>
                  <p className="text-[11px] text-ink2">{observed.length} {t("个观测值参与统计；插值点从不参与。", "observed values used in statistics; interpolated points never are.")}</p>
                </div>
              </Panel>

              <Panel kicker="MODULE J · COMPARISON" title={t("轨迹比较", "Trajectory comparison")} actions={<Toggle label={t("标准化（z-score）", "Standardize (z-score)")} checked={standardize} onChange={setStandardize} />}>
                <div className="space-y-3 p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Select label="A" value={k1} onChange={setKey} options={keys.map((k) => ({ value: k.value, label: k.label }))} />
                    <Select label="B" value={k2} onChange={setKey2} options={keys.map((k) => ({ value: k.value, label: k.label }))} testId="hist-series-b" />
                  </div>
                  {!unitsMatch && <Note kind="warn">{t("两条序列的单位不同或未说明（", "Units differ or are unspecified (")}{m1?.unit} / {m2?.unit}{t("）。原始尺度的比较已禁用；只显示标准化后的形状比较。", "). Raw-scale comparison is disabled; only standardized shape comparison is shown.")}</Note>}
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div><p className="text-[11px] text-ink2">{t("原始数据（各自年份）", "Original data (own years)")}</p><TimeSeries data={chart2raw} xKey="year" height={200} label="raw" series={[{ key: "a", label: "A" }, { key: "b", label: "B" }]} /></div>
                    <div><p className="text-[11px] text-ink2">{t("变换后：仅共同观测年份，z-score", "Transformed: shared observed years only, z-score")}</p><TimeSeries data={chart2z} xKey="year" height={200} label="standardized" series={[{ key: "a", label: "A (z)" }, { key: "b", label: "B (z)" }]} /></div>
                  </div>
                  <Table testId="hist-compare" head={[t("指标", "Metric"), t("值", "Value"), t("说明", "Note")]} rows={[
                    [t("共同观测年份 n", "Shared observed years n"), cmp.years.length, t("只用两边都有观测的年份", "years observed in both")],
                    ["Pearson r", r.r === null ? `— (${r.reason})` : f2(r.r, 3), t("未处理自相关；趋势会抬高 r", "not adjusted for autocorrelation; shared trends inflate r")],
                    [t("欧氏距离", "Euclidean distance"), unitsMatch || standardize ? f2(euclidean(A, B), 3) : "—", standardize ? "z-scores" : t("原始单位", "raw units")],
                    [t("DTW 距离（P1）", "DTW distance (P1)"), unitsMatch || standardize ? f2(dtw(A, B), 3) : "—", t("允许时间上的伸缩对齐", "allows elastic alignment in time")],
                    [t("周期图主周期", "Periodogram dominant period"), `${f2(peak(s1), 1)} / ${f2(peak(s2), 1)}`, t("仅等间隔且无缺失时计算（单位：年）", "only for equally spaced, gap-free series (years)")],
                  ]} />
                  <p className="text-[11px] text-ink2">{t("预处理记录：", "Preprocessing log: ")}<span className="font-mono">{[`match years where both observed (n=${cmp.years.length})`, standardize ? "z-score each series" : "no standardization", "no interpolation", "no detrending"].join(" → ")}</span></p>
                  <Note>{t("相似不能确立因果关系，也不能从模式匹配推断历史必然性。", "Similarity does not establish causation, and pattern matching does not imply historical necessity.")}</Note>
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>
    </CivShell>
  );
}

function MissingStrip({ points }: { points: SeriesPoint[] }) {
  const { t } = useT();
  if (!points.length) return null;
  const y0 = points[0].year, y1 = points[points.length - 1].year;
  const x = (y: number) => 10 + (580 * (y - y0)) / (y1 - y0 || 1);
  return (
    <div>
      <svg viewBox="0 0 600 26" className="w-full" role="img" aria-label={t("缺失数据：实心=观测，红色=缺失，空心=插值", "Missing data: filled = observed, red = missing, hollow = interpolated")} data-testid="hist-missing">
        <line x1="10" y1="13" x2="590" y2="13" stroke="var(--border)" />
        {points.map((p) => <rect key={p.year} x={x(p.year) - 1.5} y={6} width={3} height={14} fill={p.interpolated ? "none" : p.value === null ? "var(--danger)" : "var(--s4)"} stroke={p.interpolated ? "var(--lemon)" : "none"} />)}
      </svg>
      <p className="text-[10px] text-ink2">{t("■ 观测 · ■ 缺失（红）· □ 插值（仅显示）— 横轴按真实年份间隔", "■ observed · ■ missing (red) · □ interpolated (display only) — x axis uses true year spacing")}</p>
    </div>
  );
}
