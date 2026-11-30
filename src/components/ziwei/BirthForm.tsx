"use client";

import { useState } from "react";
import { Button, Select, Checkbox } from "@/components/ui";
import { TIME_PERIODS, timeToIndex } from "@/data/stars";
import { DEMO_INPUT, type ZiweiInput, type Conventions } from "@/lib/engines/ziwei";
import { useT } from "@/lib/i18n";

export function BirthForm({ initial, onCompile, onDemo, busy }: { initial: ZiweiInput; onCompile: (i: ZiweiInput) => void; onDemo: () => void; busy?: boolean }) {
  const { t, lang } = useT();
  const [f, setF] = useState<ZiweiInput>(initial);
  const [hourMode, setHourMode] = useState<"period" | "clock">("period");
  const [clock, setClock] = useState("12:00");
  const [clockErr, setClockErr] = useState<string | null>(null);
  const [showConv, setShowConv] = useState(false);
  const set = (patch: Partial<ZiweiInput>) => setF((x) => ({ ...x, ...patch }));
  const setC = (patch: Partial<Conventions>) => setF((x) => ({ ...x, conventions: { ...x.conventions, ...patch } }));

  const submit = () => {
    let input = f;
    if (hourMode === "clock") {
      try {
        input = { ...f, timeIndex: timeToIndex(clock) };
        setClockErr(null);
      } catch {
        setClockErr(t("时间格式应为 HH:MM（00:00–23:59）", "Time must be HH:MM (00:00–23:59)"));
        return;
      }
    }
    onCompile(input);
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      aria-label={t("出生信息（只在本浏览器内存中处理）", "Birth input (processed in browser memory only)")}
    >
      <div className="grid grid-cols-2 gap-3">
        <Select label={t("历法", "Calendar")} value={f.calendar} onChange={(v) => set({ calendar: v })} options={[{ value: "solar", label: t("公历", "Gregorian") }, { value: "lunar", label: t("农历", "Lunar") }]} testId="zw-calendar" />
        <div className="space-y-1">
          <label htmlFor="zw-date" className="block text-xs text-ink2">{f.calendar === "solar" ? t("公历日期", "Gregorian date") : t("农历日期", "Lunar date")}</label>
          <input
            id="zw-date"
            data-testid="zw-date"
            value={f.date}
            onChange={(e) => set({ date: e.target.value })}
            placeholder="YYYY-MM-DD"
            inputMode="numeric"
            className="h-9 w-full border border-line bg-bg px-2 font-mono text-sm text-ink"
          />
        </div>
      </div>
      {f.calendar === "lunar" && (
        <Checkbox checked={f.isLeapMonth} onChange={(v) => set({ isLeapMonth: v })} label={t("闰月（若该年此月无闰月则不生效）", "Leap month (ignored if that month has no leap)")} />
      )}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-ink2">{t("出生时间", "Birth time")}</span>
          <div className="flex gap-2 text-[11px]">
            <button type="button" className={hourMode === "period" ? "text-lemon" : "text-ink2 hover:text-ink"} onClick={() => setHourMode("period")}>{t("时辰", "Two-hour period")}</button>
            <span className="text-ink2">/</span>
            <button type="button" className={hourMode === "clock" ? "text-lemon" : "text-ink2 hover:text-ink"} onClick={() => setHourMode("clock")}>{t("钟表时间", "Clock time")}</button>
          </div>
        </div>
        {hourMode === "period" ? (
          <Select
            label={t("时辰（本地民用时间）", "Period (local civil time)")}
            value={f.timeIndex}
            onChange={(v) => set({ timeIndex: v })}
            testId="zw-hour"
            options={TIME_PERIODS.map((p) => ({ value: p.index, label: `${lang === "zh" ? p.zh : p.en} · ${p.range}` }))}
          />
        ) : (
          <div>
            <input value={clock} onChange={(e) => setClock(e.target.value)} placeholder="HH:MM" className="h-9 w-full border border-line bg-bg px-2 font-mono text-sm text-ink" aria-label={t("钟表时间 HH:MM", "Clock time HH:MM")} />
            {clockErr ? <p className="mt-1 text-[11px] text-danger">{clockErr}</p> : (
              <p className="mt-1 text-[11px] text-ink2">
                {(() => { try { const i = timeToIndex(clock); return `→ ${lang === "zh" ? TIME_PERIODS[i].zh : TIME_PERIODS[i].en} (${TIME_PERIODS[i].range})`; } catch { return "—"; } })()}
              </p>
            )}
          </div>
        )}
      </div>
      <Select
        label={t("性别参数（传统算法要求的输入）", "Gender parameter (required by the traditional algorithm)")}
        value={f.gender}
        onChange={(v) => set({ gender: v })}
        testId="zw-gender"
        options={[{ value: "female", label: t("女", "Female") }, { value: "male", label: t("男", "Male") }]}
      />
      <button type="button" onClick={() => setShowConv((s) => !s)} className="text-xs text-gold hover:underline" aria-expanded={showConv}>
        {showConv ? "▾" : "▸"} {t("计算约定", "Calculation conventions")}
      </button>
      {showConv && (
        <div className="space-y-3 border-l border-line pl-3">
          <Select label={t("本命年界", "Natal year boundary")} value={f.conventions.yearDivide} onChange={(v) => setC({ yearDivide: v })} options={[{ value: "normal", label: t("正月初一", "Lunar New Year") }, { value: "exact", label: t("立春", "Lichun (start of spring)") }]} />
          <Select label={t("运限年界", "Period year boundary")} value={f.conventions.horoscopeDivide} onChange={(v) => setC({ horoscopeDivide: v })} options={[{ value: "normal", label: t("正月初一", "Lunar New Year") }, { value: "exact", label: t("立春", "Lichun") }]} />
          <Select label={t("小限分界", "Small-limit boundary")} value={f.conventions.ageDivide} onChange={(v) => setC({ ageDivide: v })} options={[{ value: "normal", label: t("自然年（年界）", "Calendar year boundary") }, { value: "birthday", label: t("生日", "Birthday") }]} />
          <Select label={t("晚子时", "Late Zi hour (23:00–24:00)")} value={f.conventions.dayDivide} onChange={(v) => setC({ dayDivide: v })} options={[{ value: "forward", label: t("算作次日（早晚子分）", "Counts as next day") }, { value: "current", label: t("仍算当日", "Stays on current day") }]} />
          <Select label={t("安星流派", "Placement school")} value={f.conventions.algorithm} onChange={(v) => setC({ algorithm: v })} options={[{ value: "default", label: t("通行（全书）", "Default (Quanshu)") }, { value: "zhongzhou", label: t("中州派", "Zhongzhou school") }]} />
          <Checkbox checked={f.fixLeap} onChange={(v) => set({ fixLeap: v })} label={t("闰月修正：闰月前半月算上月，后半月算下月", "Leap-month fix: first half counts as previous month, second half as next")} />
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" variant="primary" disabled={busy} data-testid="zw-compile">{t("编译命盘", "Compile chart")}</Button>
        <Button
          onClick={() => {
            setF(DEMO_INPUT);
            setHourMode("period");
            onDemo();
          }}
          data-testid="zw-demo"
        >
          {t("载入虚构示例", "Load fictional demo")}
        </Button>
      </div>
      <p className="text-[11px] leading-relaxed text-ink2">
        {t("隐私：输入只在本页内存中计算，不写入 localStorage、URL 或任何服务器；关闭页面即消失。时间按本地民用时间解释，未做真太阳时校正，也未做时区换算。",
           "Privacy: input is computed in page memory only — never written to localStorage, URLs or any server; it disappears when you close the tab. Time is interpreted as local civil time, with no true-solar-time correction and no time-zone conversion.")}
      </p>
    </form>
  );
}
