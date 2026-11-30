"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Segmented, Mono, Limitations, Empty, Slider, Select, Checkbox, Flash, useFlash, Stat } from "@/components/ui";
import { PalaceChart, MutagenBadge } from "@/components/ziwei/PalaceChart";
import { ChartCenter } from "@/components/ziwei/ZiweiLab";
import { useZiwei } from "@/stores/ziwei";
import { snapshot, diffSnapshots, logFor, LAYER_NAMES, LAYER_IDS, type LayerId, type RuntimeSnapshot, type LogLine } from "@/lib/engines/runtime";
import { PALACE_BY_ALIAS, MAJOR_STARS } from "@/data/stars";
import { useT } from "@/lib/i18n";
import { downloadJSON, stamp } from "@/lib/storage/export";
import { LABS } from "@/data/labs";

const pad = (n: number) => String(n).padStart(2, "0");
const LAYER_SHORT: Record<LayerId, { zh: string; en: string }> = { decadal: { zh: "限", en: "D" }, age: { zh: "小", en: "A" }, yearly: { zh: "年", en: "Y" }, monthly: { zh: "月", en: "M" } };

export function RuntimeLab() {
  const { t, p, lang } = useT();
  const lab = LABS[3];
  const { result, loadDemo, isDemo } = useZiwei();
  const bundle = result && result.ok ? result.bundle : null;
  const birthYear = bundle ? Number(bundle.chart.solarDate.slice(0, 4)) : 1990;

  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(Math.min(2100, Math.max(birthYear, thisYear)));
  const [month, setMonth] = useState(6);
  const [cmpYear, setCmpYear] = useState(Math.min(2100, Math.max(birthYear, thisYear) + 1));
  const [cmpMonth, setCmpMonth] = useState(6);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({ decadal: true, age: false, yearly: true, monthly: true });
  const [view, setView] = useState<"traditional" | "debugger" | "comparison">("traditional");
  const [playing, setPlaying] = useState(false);
  const [stepUnit, setStepUnit] = useState<"year" | "month">("year");
  const [selected, setSelected] = useState<number | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const prevSnap = useRef<RuntimeSnapshot | null>(null);
  const [msg, flash] = useFlash();

  useEffect(() => {
    if (!result) loadDemo();
  }, [result, loadDemo]);

  const date = `${year}-${pad(month)}-15`;
  const cmpDate = `${cmpYear}-${pad(cmpMonth)}-15`;

  const snap = useMemo(() => {
    if (!bundle) return null;
    try {
      return snapshot(bundle, date);
    } catch {
      return null;
    }
  }, [bundle, date]);
  const cmpSnap = useMemo(() => {
    if (!bundle) return null;
    try {
      return snapshot(bundle, cmpDate);
    } catch {
      return null;
    }
  }, [bundle, cmpDate]);

  const bundleRef = useRef<typeof bundle>(null);
  useEffect(() => {
    if (!snap) return;
    const fresh = bundleRef.current !== bundle;
    bundleRef.current = bundle;
    const lines = logFor(fresh ? null : prevSnap.current, snap);
    prevSnap.current = snap;
    setLog((l) => (fresh ? lines : [...l.slice(-150), ...lines]));
  }, [snap, bundle]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (stepUnit === "year") {
        setYear((y) => {
          if (y >= Math.min(2100, birthYear + 99)) {
            setPlaying(false);
            return y;
          }
          return y + 1;
        });
      } else {
        setMonth((m) => {
          if (m >= 12) {
            setYear((y) => Math.min(2100, y + 1));
            return 1;
          }
          return m + 1;
        });
      }
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, stepUnit, birthYear]);

  const decadals = useMemo(() => (bundle ? bundle.zh.decadalList() : []), [bundle]);
  const diff = useMemo(() => (snap && cmpSnap ? diffSnapshots(snap, cmpSnap) : null), [snap, cmpSnap]);

  if (!bundle) {
    return (
      <LabShell index="04" title={lab.name} subtitle={{ zh: "需要一个命盘。", en: "A chart is required." }} layer={lab.layer} tags={["traditional"]}>
        <Empty title={t("尚无命盘", "No chart loaded")}>
          <div className="mt-3 flex justify-center gap-2">
            <Button onClick={loadDemo}>{t("载入虚构示例", "Load fictional demo")}</Button>
            <Link href="/lab/ziwei" className="inline-flex h-9 items-center border border-line px-3 text-sm text-ink hover:border-gold">{t("去紫微检视器", "Go to the Zi Wei Lab")}</Link>
          </div>
        </Empty>
      </LabShell>
    );
  }

  const chart = bundle.chart;
  const pname = (raw: string) => {
    const m = PALACE_BY_ALIAS[raw];
    return m ? (lang === "zh" ? m.name.zh.replace("宫", "") : m.name.en) : raw;
  };
  const starName = (zh: string, en: string) => (lang === "zh" ? zh : MAJOR_STARS[zh]?.en.split(" (")[0] ?? en);
  const activeLayers = LAYER_IDS.filter((l) => layers[l]);

  const overlay = (pal: { index: number }) => {
    if (!snap) return null;
    return (
      <div className="space-y-0.5">
        {activeLayers.map((l) => {
          const L = snap.layers[l];
          const isLife = L.index === pal.index;
          const muts = L.mutagen.filter((m) => m.natalPalace === pal.index);
          return (
            <div key={l} className={`flex flex-wrap items-center gap-x-1 font-mono text-[9.5px] leading-tight ${isLife ? "text-lemon" : "text-ink2"}`}>
              <span>{lang === "zh" ? LAYER_SHORT[l].zh : LAYER_SHORT[l].en}·{pname(L.palaceNames[pal.index])}</span>
              {muts.map((m) => (
                <span key={m.mutagen} className="whitespace-nowrap">{starName(m.star, m.starEn)}<MutagenBadge m={m.mutagen} scope={l} /></span>
              ))}
            </div>
          );
        })}
      </div>
    );
  };

  const exportSnap = () => ({
    module: "runtime",
    chart: { solarDate: chart.solarDate, timeIndex: chart.input.timeIndex, conventions: chart.input.conventions, engine: chart.engine },
    current: snap,
    comparison: cmpSnap,
    diff,
    note: "Symbolic data updates from iztro horoscope(); not predictions of real-world events.",
  });

  const layerCard = (s: RuntimeSnapshot, l: LayerId) => {
    const L = s.layers[l];
    return (
      <div key={l} className="border border-line p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-serif text-sm text-ink">{p(LAYER_NAMES[l])}</span>
          <span className="font-mono text-ink2">{L.heavenlyStem}{L.earthlyBranch}</span>
        </div>
        <div className="mt-1 text-[11px] text-ink2">
          {t("命宫落于", "Life palace at")} <span className="text-ink">{chart.palaces[L.index]?.earthlyBranch ?? "—"}</span> ({t("本命", "natal")} {chart.palaces[L.index] ? p(chart.palaces[L.index].name) : "—"})
        </div>
        <div className="mt-1 flex flex-wrap gap-x-2 text-[11px]">
          {L.mutagen.map((m) => (
            <span key={m.mutagen}>{starName(m.star, m.starEn)}<MutagenBadge m={m.mutagen} /></span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <LabShell
      index="04"
      title={lab.name}
      subtitle={{
        zh: "运限是叠加在本命盘上的时间上下文：大限（十年）、小限、流年、流月。全部数据直接来自 iztro 的 horoscope() 查询。日志记录的是符号数据的更新，不是对现实事件的预测。",
        en: "Periods are temporal contexts layered on the natal chart: decadal (ten-year), small-limit, yearly and monthly. All data comes directly from iztro's horoscope() queries. Logs record symbolic data updates — not predictions of real-world events.",
      }}
      layer={lab.layer}
      tags={["traditional", "analogy"]}
      toolbar={
        <>
          <Button size="sm" onClick={() => { downloadJSON(`runtime-snapshot-${stamp()}.json`, exportSnap()); flash(t("已导出快照", "Snapshot exported")); }} data-testid="rt-export">⇩ {t("快照", "Snapshot")}</Button>
          <SaveToNotebook module="runtime" title={`${t("运限比较", "Runtime comparison")} ${date} ↔ ${cmpDate}`} getConfiguration={exportSnap} requireOptIn={!isDemo} onSaved={() => flash(t("已存入笔记", "Saved to notebook"))} />
        </>
      }
    >
      <div className="mb-6 flex flex-wrap items-center gap-3 text-xs text-ink2">
        <span>{t("当前命盘", "Chart")}: <span className="font-mono text-ink">{chart.solarDate} · {lang === "zh" ? chart.time.zh : chart.time.en}</span></span>
        {isDemo ? <span className="border border-gold/50 px-2 py-0.5 text-gold">{t("虚构示例", "Fictional demo")}</span> : <span>{t("（你在本会话中编译的命盘，仅存于内存）", "(chart compiled this session, memory only)")}</span>}
        <Link href="/lab/ziwei" className="text-gold hover:underline">{t("更换命盘 →", "Change chart →")}</Link>
        <Link href="/lab/ziwei" className="border border-lemon/60 px-2 py-0.5 text-lemon hover:bg-lemon-soft" data-testid="rt-v2-link">
          {t("打开完整多层工作区（图层、四化矩阵、比较、课程）→", "Open the full multi-layer workspace (layers, transformation matrix, comparison, lessons) →")}
        </Link>
      </div>

      {/* Timeline */}
      <Panel kicker="TIMELINE" title={t("时间线", "Timeline")} className="mb-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <div className="relative h-14" role="group" aria-label={t("大限时间线", "Decadal timeline")}>
              {decadals.map((d) => {
                const span = 120;
                const x0 = ((d.yearRange[0] - birthYear) / span) * 100;
                const w = ((d.yearRange[1] - d.yearRange[0] + 1) / span) * 100;
                const active = year >= d.yearRange[0] && year <= d.yearRange[1];
                if (x0 > 100) return null;
                return (
                  <button
                    key={d.index + "-" + d.yearRange[0]}
                    type="button"
                    onClick={() => setYear(Math.min(2100, Math.max(1900, d.yearRange[0])))}
                    className={`absolute top-0 h-9 border-r border-bg text-[10px] transition-colors ${active ? "bg-lemon-soft text-lemon" : "bg-bg2 text-ink2 hover:text-ink"}`}
                    style={{ left: `${x0}%`, width: `${Math.min(w, 100 - x0)}%` }}
                    title={`${p(PALACE_BY_ALIAS[d.palaceName]?.name ?? { zh: d.palaceName, en: d.palaceName })} · ${d.heavenlyStem}${d.earthlyBranch} · ${d.yearRange[0]}–${d.yearRange[1]} · ${t("虚岁", "nominal age")} ${d.ageRange[0]}–${d.ageRange[1]}`}
                  >
                    <span className="hidden md:inline">{d.ageRange[0]}–{d.ageRange[1]}</span>
                  </button>
                );
              })}
              <div className="absolute top-9 h-5 w-px bg-lemon" style={{ left: `${((year + (month - 0.5) / 12 - birthYear) / 120) * 100}%` }} aria-hidden />
              <div className="absolute top-10 font-mono text-[10px] text-ink2" style={{ left: 0 }}>{birthYear}</div>
              <div className="absolute right-0 top-10 font-mono text-[10px] text-ink2">{birthYear + 120}</div>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
              <Slider label={t("公历年", "Calendar year")} value={year} min={Math.max(1900, birthYear)} max={Math.min(2100, birthYear + 110)} step={1} onChange={setYear} format={(v) => String(v)} testId="rt-year" />
              <Select label={t("月（取 15 日）", "Month (day 15)")} value={month} onChange={setMonth} options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} testId="rt-month" />
            </div>
            <p className="text-[11px] leading-relaxed text-ink2">
              {t("区分：公历年 ≠ 农历年（正月初一前仍属上一干支年）；年龄用虚岁（出生即一岁，过年加一岁）；大限按五行局起运、十年一换。", "Note: Gregorian year ≠ lunar year (dates before Lunar New Year belong to the previous stem-branch year); ages are nominal (1 at birth, +1 at each new year); decadal periods start per the five-element bureau and change every ten years.")}
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:w-56">
            <div className="flex gap-2">
              <Button variant={playing ? "default" : "primary"} onClick={() => setPlaying((x) => !x)} data-testid="rt-play">{playing ? "❚❚ " + t("暂停", "Pause") : "▶ " + t("播放", "Play")}</Button>
              <Button onClick={() => (stepUnit === "year" ? setYear((y) => Math.min(2100, y + 1)) : setMonth((m) => (m >= 12 ? 1 : m + 1)))} data-testid="rt-step">{t("前进", "Step")} →</Button>
            </div>
            <Segmented label={t("步长", "Step unit")} value={stepUnit} onChange={setStepUnit} options={[{ value: "year", label: t("年", "Year") }, { value: "month", label: t("月", "Month") }]} />
            <div className="space-y-1">
              {LAYER_IDS.map((l) => (
                <Checkbox key={l} checked={layers[l]} onChange={(v) => setLayers((x) => ({ ...x, [l]: v }))} label={p(LAYER_NAMES[l])} />
              ))}
            </div>
          </div>
        </div>
      </Panel>

      {snap && (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
          <Stat label={t("选定日期", "Selected date")} value={<span data-testid="rt-date">{snap.solarDate}</span>} />
          <Stat label={t("农历", "Lunar")} value={<span className="text-sm">{snap.lunarDate}</span>} />
          <Stat label={t("虚岁", "Nominal age")} value={snap.nominalAge} />
          <Stat label={t("大限", "Decadal")} value={`${snap.layers.decadal.heavenlyStem}${snap.layers.decadal.earthlyBranch}`} highlight />
          <Stat label={t("流年", "Yearly")} value={<span data-testid="rt-yearly">{snap.layers.yearly.heavenlyStem}{snap.layers.yearly.earthlyBranch}</span>} highlight />
        </div>
      )}

      <div className="mb-4">
        <Segmented
          label={t("视图", "View")}
          value={view}
          onChange={setView}
          testId="rt-view"
          options={[
            { value: "traditional", label: t("传统视图", "Traditional View") },
            { value: "debugger", label: t("运行时调试器", "Runtime Debugger") },
            { value: "comparison", label: t("比较视图", "Comparison View") },
          ]}
        />
      </div>

      {view === "traditional" && snap && (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <div>
            <PalaceChart chart={chart} selected={selected} onSelect={setSelected} overlay={overlay} center={<ChartCenter chart={chart} compact />} />
            <p className="mt-2 text-[11px] text-ink2">
              {t("每宫下方：限/小/年/月 = 该层在此宫对应的宫名；亮色 = 该层命宫所在；徽记 = 该层四化落入此宫的星。", "Under each palace: D/A/Y/M = the period palace name for that layer; highlighted = that layer's Life palace; badges = that layer's transformations landing on stars here.")}
            </p>
          </div>
          <div className="space-y-3">
            {activeLayers.map((l) => layerCard(snap, l))}
            {snap.beforeBirth && <p className="text-xs text-danger">{t("选定日期早于出生日期，运限数据不适用。", "The selected date is before birth; period data does not apply.")}</p>}
            {!snap.beforeBirth && snap.childhood && <p className="text-xs text-gold">{t("童限：尚未进入第一个正式大限。“大限”层显示的是 iztro 的童限宫位。", "Childhood period (童限): before the first formal decade. The decadal layer shows iztro's childhood-period palace.")}</p>}
          </div>
        </div>
      )}

      {view === "debugger" && snap && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel kicker="INSPECTOR" title={t("运行时检视器", "Runtime inspector")}>
            <Mono maxH="420px">
              {JSON.stringify(
                {
                  selectedDate: snap.date,
                  lunarDate: snap.lunarDate,
                  nominalAge: snap.nominalAge,
                  activePeriod: Object.fromEntries(activeLayers.map((l) => [l, { lifePalaceIndex: snap.layers[l].index, stemBranch: snap.layers[l].heavenlyStem + snap.layers[l].earthlyBranch, mutagen: snap.layers[l].mutagen.map((m) => `${m.star}${m.mutagen}`) }])),
                },
                null,
                2,
              )}
            </Mono>
          </Panel>
          <Panel kicker="EVENT LOG" title={t("运行时事件日志", "Runtime event log")} actions={<Button size="sm" variant="ghost" onClick={() => setLog([])}>{t("清空", "Clear")}</Button>}>
            <Mono maxH="420px">
              {log.length ? log.map((l) => `[${l.tag}] ${l.text}`).join("\n") : "[INIT] Natal configuration loaded"}
            </Mono>
            <p className="mt-2 text-[11px] text-ink2">{t("日志描述符号数据的更新，不预测现实事件。", "Logs describe symbolic data updates, not predicted real-world events.")}</p>
          </Panel>
          {diff && (
            <Panel kicker="DIFF" title={t(`结构化差异：${date} → ${cmpDate}`, `Structured diff: ${date} → ${cmpDate}`)} className="lg:col-span-2">
              <Mono maxH="300px">
                {diff.changed.length ? diff.changed.map((c) => `~ ${c.layer}.${c.property}\n    - ${c.before.slice(0, 160)}\n    + ${c.after.slice(0, 160)}`).join("\n") : "(no changes)"}
              </Mono>
            </Panel>
          )}
        </div>
      )}

      {view === "comparison" && snap && cmpSnap && diff && (
        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid grid-cols-2 gap-3">
              <Slider label={t("比较年", "Compare year")} value={cmpYear} min={Math.max(1900, birthYear)} max={Math.min(2100, birthYear + 110)} step={1} onChange={setCmpYear} format={(v) => String(v)} testId="rt-cmp-year" />
              <Select label={t("比较月", "Compare month")} value={cmpMonth} onChange={setCmpMonth} options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} />
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel kicker="PREVIOUS CONTEXT" title={`${t("前一上下文", "Previous context")} · ${date}`}>
              <div className="space-y-2">{activeLayers.map((l) => layerCard(snap, l))}</div>
            </Panel>
            <Panel kicker="CURRENT CONTEXT" title={`${t("当前上下文", "Current context")} · ${cmpDate}`}>
              <div className="space-y-2">{activeLayers.map((l) => layerCard(cmpSnap, l))}</div>
            </Panel>
            <Panel kicker="CHANGED" title={t(`已变化属性（${diff.changed.length}）`, `Changed properties (${diff.changed.length})`)}>
              <ul className="space-y-1 font-mono text-[11px]" data-testid="rt-changed">
                {diff.changed.map((c) => (
                  <li key={c.layer + c.property} className="text-ink">
                    <span className="text-lemon">~</span> {p(LAYER_NAMES[c.layer])}.{c.property}
                    {c.property !== "periodStars" && c.property !== "palaceMapping" && <span className="text-ink2"> : {c.before} → {c.after}</span>}
                  </li>
                ))}
                {!diff.changed.length && <li className="text-ink2">{t("无", "none")}</li>}
              </ul>
            </Panel>
            <Panel kicker="UNCHANGED" title={t(`未变化属性（${diff.unchanged.length}）`, `Unchanged properties (${diff.unchanged.length})`)}>
              <ul className="space-y-1 font-mono text-[11px] text-ink2">
                {diff.unchanged.map((c) => (
                  <li key={c.layer + c.property}>= {p(LAYER_NAMES[c.layer])}.{c.property}</li>
                ))}
                <li className="pt-1">= {t("本命盘（全部宫位与星曜）", "natal chart (all palaces and stars)")}</li>
              </ul>
            </Panel>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ConceptExplorer
          title={{ zh: "运限 · Layered Runtime Context", en: "Periods · Layered runtime context" }}
          concept={{
            traditional: { zh: "传统概念：本命盘之上叠加大限（十年）、小限（一年）、流年、流月等，各层有各自的宫位重排与四化。", en: "Traditional concept: decadal (ten-year), small-limit, yearly and monthly layers sit on top of the natal chart, each with its own palace remapping and transformations." },
            analogy: { zh: "计算类比：静态配置 + 随时间变化的运行时上下文（scope 叠加）。本命盘不变，运行时层改变“读取方式”。", en: "Computational analogy: static configuration plus time-varying runtime contexts (stacked scopes). The natal chart is constant; runtime layers change how it is read." },
            model: { zh: "数学模型：时间到符号状态的确定性函数 S(t) = H(natal, t, conventions)；两个时刻的差异是结构化 diff。", en: "Mathematical model: a deterministic map S(t) = H(natal, t, conventions); the difference between two times is a structured diff." },
            limits: { zh: "局限：这些层是符号系统内部的计算结果，不是事件预报。年龄与年界依约定而变。", en: "Limitations: layers are computations inside a symbolic system, not event forecasts. Ages and year boundaries depend on conventions." },
          }}
        />
        <Limitations
          items={[
            t("只显示 iztro 实际计算出的关系与数据；未实现日、时层的可视化。", "Only relationships actually computed by iztro are shown; daily and hourly layers are not visualised yet."),
            t("日志、差异与动画描述的是符号状态的变化，而非现实世界的事件。", "Logs, diffs and animation describe symbolic state changes, not real-world events."),
            t("所选日期固定取每月 15 日，以避开月初的历法边界。", "Selected dates use day 15 of each month to stay clear of month-boundary edge cases."),
          ]}
        />
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
