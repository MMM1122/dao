"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { Button, Select } from "@/components/ui";
import { useZiweiWorkspace } from "@/stores/ziweiWorkspace";
import { TIME_PERIODS } from "@/data/stars";
import {
  parseISO, isoDate, MIN_DATE, MAX_DATE, SCOPE_META, palaceDisplayName,
  type NatalModel, type Workspace, type DecadalPeriod,
} from "@/lib/engines/ziwei/adapter";
import { Term } from "./shared";

export function todayISO() {
  const d = new Date();
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function clampDate(d: string, natal: NatalModel) {
  if (d < natal.birthSolar) return natal.birthSolar;
  if (d > MAX_DATE) return MAX_DATE;
  return d;
}

function shiftYears(d: string, n: number) {
  const p = parseISO(d);
  if (!p) return d;
  const y = p[0] + n;
  const day = Math.min(p[2], new Date(Date.UTC(y, p[1], 0)).getUTCDate());
  return isoDate(y, p[1], day);
}

const SPEEDS = [
  { value: "1600", label: "0.5×" },
  { value: "800", label: "1×" },
  { value: "400", label: "2×" },
  { value: "200", label: "4×" },
];

export function Timeline({ natal, ws, periods }: { natal: NatalModel; ws: Workspace | null; periods: DecadalPeriod[] }) {
  const { t, lang } = useT();
  const { date, setDate, timeIndex, setTimeIndex, compareA, compareB, setCompare } = useZiweiWorkspace();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState("800");
  const [draft, setDraft] = useState<string | null>(null);
  const current = date ?? natal.birthSolar;

  const birthYear = +natal.birthSolar.slice(0, 4);
  const lastYear = Math.min(2100, periods.length ? periods[periods.length - 1].yearRange[1] : birthYear + 120);
  const span = Math.max(1, lastYear - birthYear + 1);
  const yearPos = (d: string) => {
    const p = parseISO(d);
    if (!p) return 0;
    return Math.max(0, Math.min(100, ((p[0] - birthYear + (p[1] - 0.5) / 12) / span) * 100));
  };

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const next = shiftYears(useZiweiWorkspace.getState().date ?? natal.birthSolar, 1);
      if (next > MAX_DATE || +next.slice(0, 4) > lastYear) {
        setPlaying(false);
        return;
      }
      setDate(next);
    }, Number(speed));
    return () => window.clearInterval(id);
  }, [playing, speed, natal.birthSolar, lastYear, setDate]);

  const go = (d: string) => setDate(clampDate(d, natal));
  const activeIdx = periods.findIndex((x) => +current.slice(0, 4) >= x.yearRange[0] && +current.slice(0, 4) <= x.yearRange[1]);
  const goDecade = (dir: 1 | -1) => {
    const target = periods[Math.max(0, Math.min(periods.length - 1, (activeIdx < 0 ? (dir > 0 ? -1 : 0) : activeIdx) + dir))];
    if (target) go(isoDate(target.yearRange[0], +current.slice(5, 7), Math.min(28, +current.slice(8, 10))));
  };
  const first = periods[0];
  const dec = ws?.contexts.decadal;
  const yr = ws?.contexts.yearly;

  return (
    <div className="space-y-4" data-testid="timeline">
      {/* bar */}
      <div className="relative h-16 select-none" role="group" aria-label={t("人生时间线（符号周期）", "Life timeline (symbolic periods)")}>
        {first && first.yearRange[0] > birthYear && (
          <button
            type="button"
            onClick={() => go(isoDate(birthYear + 1, 6, 15))}
            className="absolute top-0 flex h-9 items-center justify-center border-r border-bg bg-bg2 text-[10px] italic text-ink2 hover:text-ink"
            style={{ left: 0, width: `${((first.yearRange[0] - birthYear) / span) * 100}%` }}
            title={t("童限：第一个正式大限之前", "Childhood period: before the first formal decade")}
          >
            {t("童限", "child")}
          </button>
        )}
        {periods.map((d, k) => {
          const left = ((d.yearRange[0] - birthYear) / span) * 100;
          const width = ((d.yearRange[1] - d.yearRange[0] + 1) / span) * 100;
          if (left >= 100) return null;
          const isActive = k === activeIdx && !ws?.childhood;
          return (
            <button
              key={d.order}
              type="button"
              onClick={() => go(isoDate(d.yearRange[0], +current.slice(5, 7), Math.min(28, +current.slice(8, 10))))}
              data-testid={`tl-decade-${d.order}`}
              aria-pressed={isActive}
              className={clsx("absolute top-0 flex h-9 flex-col items-center justify-center border-r border-bg text-[10px] leading-tight transition-colors", isActive ? "bg-lemon-soft text-lemon" : "bg-bg2 text-ink2 hover:text-ink")}
              style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
              title={`${t("第", "#")}${d.order}${t("大限", " decade")} · ${palaceDisplayName(d.natalName, lang)} · ${d.heavenlyStem}${d.earthlyBranch} · ${d.yearRange[0]}–${d.yearRange[1]} · ${t("虚岁", "nominal")} ${d.ageRange[0]}–${d.ageRange[1]}`}
            >
              <span className="hidden font-mono sm:block">{d.ageRange[0]}–{d.ageRange[1]}</span>
              <span className="hidden font-serif lg:block">{palaceDisplayName(d.natalName, lang).replace("宫", "")}</span>
            </button>
          );
        })}
        <div className="pointer-events-none absolute top-9 h-4 w-0.5 bg-lemon" style={{ left: `${yearPos(current)}%` }} aria-hidden />
        {compareA && <div className="pointer-events-none absolute top-9 font-mono text-[10px] text-gold" style={{ left: `${yearPos(compareA)}%` }} aria-hidden>▲A</div>}
        {compareB && <div className="pointer-events-none absolute top-9 font-mono text-[10px] text-green" style={{ left: `${yearPos(compareB)}%` }} aria-hidden>▲B</div>}
        <div className="absolute left-0 top-12 font-mono text-[10px] text-ink2">{birthYear}</div>
        <div className="absolute right-0 top-12 font-mono text-[10px] text-ink2">{lastYear}</div>
      </div>

      {/* controls */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor="tl-date" className="block text-xs text-ink2">{t("精确日期", "Exact date")}</label>
          <input
            id="tl-date"
            type="date"
            min={natal.birthSolar}
            max={MAX_DATE}
            value={draft ?? current}
            onChange={(e) => {
              setDraft(e.target.value);
              if (parseISO(e.target.value)) {
                setDraft(null);
                setDate(e.target.value);
              }
            }}
            className="h-9 border border-line bg-bg px-2 font-mono text-sm text-ink"
            data-testid="tl-date"
          />
        </div>
        <Select
          className="w-36"
          label={t("时辰（流时）", "Hour (hourly layer)")}
          value={timeIndex}
          onChange={setTimeIndex}
          options={TIME_PERIODS.map((p) => ({ value: p.index, label: `${lang === "zh" ? p.zh : p.en}` }))}
        />
        <div className="flex flex-wrap gap-1">
          <Button size="sm" onClick={() => goDecade(-1)} data-testid="tl-prev-decade" title={t("上一个大限", "Previous decade")}>«</Button>
          <Button size="sm" onClick={() => go(shiftYears(current, -1))} data-testid="tl-prev-year" title={t("上一年", "Previous year")}>‹ {t("年", "yr")}</Button>
          <Button size="sm" onClick={() => go(shiftYears(current, 1))} data-testid="tl-next-year" title={t("下一年", "Next year")}>{t("年", "yr")} ›</Button>
          <Button size="sm" onClick={() => goDecade(1)} data-testid="tl-next-decade" title={t("下一个大限", "Next decade")}>»</Button>
          <Button size="sm" onClick={() => go(todayISO())} data-testid="tl-today">{t("今天", "Today")}</Button>
          <Button size="sm" variant={playing ? "default" : "primary"} onClick={() => setPlaying((x) => !x)} data-testid="tl-play">{playing ? "❚❚" : "▶"}</Button>
          <select aria-label={t("播放速度", "Playback speed")} value={speed} onChange={(e) => setSpeed(e.target.value)} className="h-7 border border-line bg-bg px-1 font-mono text-xs text-ink">
            {SPEEDS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <Button size="sm" variant="ghost" onClick={() => { setPlaying(false); go(todayISO()); setTimeIndex(6); }} data-testid="tl-reset">{t("重置", "Reset")}</Button>
        </div>
        <div className="flex gap-1">
          <Button size="sm" onClick={() => setCompare("A", current)} data-testid="tl-mark-a">▲A</Button>
          <Button size="sm" onClick={() => setCompare("B", current)} data-testid="tl-mark-b">▲B</Button>
        </div>
      </div>

      {/* readout */}
      {ws && ws.status.kind !== "ok" ? (
        <div role="alert" className="border border-gold/60 bg-gold/5 px-3 py-2 text-xs text-ink" data-testid="tl-status">
          {ws.status.kind === "before-birth" && t("所选日期早于出生日期：没有可用的运限数据。", "The selected date is before birth: no period data is available.")}
          {ws.status.kind === "out-of-range" && t(`超出支持范围（${MIN_DATE} – ${MAX_DATE}）。`, `Outside the supported range (${MIN_DATE} – ${MAX_DATE}).`)}
          {ws.status.kind === "invalid-date" && t("日期无效。", "Invalid date.")}
        </div>
      ) : ws ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4 lg:grid-cols-8" data-testid="tl-readout">
          <div><dt className="text-ink2">{t("公历", "Gregorian")}</dt><dd className="font-mono text-ink" data-testid="tl-solar">{ws.solarDate}</dd></div>
          <div className="col-span-2 sm:col-span-1"><dt className="text-ink2">{t("农历", "Lunar")}</dt><dd className="text-ink">{ws.lunarDate ?? "—"}</dd></div>
          <div>
            <dt className="text-ink2"><Term term={ws.childhood ? "childhood" : "decadal"}>{ws.childhood ? t("童限", "Childhood") : t("大限", "Decadal")}</Term></dt>
            <dd className="text-ink" data-testid="tl-decadal">
              {dec ? `${dec.heavenlyStem}${dec.earthlyBranch}` : "—"}
              {!ws.childhood && activeIdx >= 0 && <span className="ml-1 font-mono text-ink2">{periods[activeIdx].ageRange.join("–")}</span>}
            </dd>
          </div>
          <div><dt className="text-ink2"><Term term="nominalAge">{t("虚岁", "Nominal age")}</Term></dt><dd className="font-mono text-lemon" data-testid="tl-nominal">{ws.nominalAge}</dd></div>
          <div><dt className="text-ink2"><Term term="chronoAge">{t("周岁", "Chronological")}</Term></dt><dd className="font-mono text-ink" data-testid="tl-chrono">{ws.chronologicalAge}</dd></div>
          <div><dt className="text-ink2"><Term term="yearly">{t("流年干支", "Year stem-branch")}</Term></dt><dd className="font-mono text-ink" data-testid="tl-yearly">{yr ? yr.heavenlyStem + yr.earthlyBranch : "—"}</dd></div>
          <div><dt className="text-ink2">{t("流月", "Month")}</dt><dd className="font-mono text-ink">{ws.contexts.monthly ? ws.contexts.monthly.heavenlyStem + ws.contexts.monthly.earthlyBranch : "—"}</dd></div>
          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <dt className="text-ink2">{t("年界约定", "Boundaries")}</dt>
            <dd className="font-mono text-[10px] leading-tight text-ink2" data-testid="tl-conventions">
              year:{natal.conventions.yearDivide} · horo:{natal.conventions.horoscopeDivide} · age:{natal.conventions.ageDivide}
            </dd>
          </div>
        </dl>
      ) : null}
      <p className="text-[10.5px] leading-relaxed text-ink2">
        {t(
          `年龄范围是符号周期编号，不是寿命预测。虚岁取自 iztro（默认正月初一加岁${natal.conventions.ageDivide === "birthday" ? "；当前设置为按农历生日" : ""}），周岁按公历生日计算；二者不必相差 1。${SCOPE_META.age.zh}跟虚岁走，${SCOPE_META.yearly.zh}跟年份干支走。`,
          `Age ranges are symbolic period indexes, not lifespan predictions. Nominal age comes from iztro (+1 at Lunar New Year by default${natal.conventions.ageDivide === "birthday" ? "; currently set to the lunar birthday" : ""}); chronological age uses the Gregorian birthday — they need not differ by exactly 1. The small limit follows age; the yearly layer follows the year's stem-branch.`,
        )}
      </p>
    </div>
  );
}
