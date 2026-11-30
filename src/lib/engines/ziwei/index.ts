/**
 * Zi Wei Compiler — a thin, transparent wrapper around the open-source iztro
 * library (MIT, https://github.com/SylarLong/iztro). All chart values below come
 * from iztro; this module only validates input, normalises naming, derives purely
 * geometric palace relationships, and records a compilation trace.
 *
 * Nothing in this module is a prediction. Calculation ≠ predictive validity.
 */
import { astro } from "iztro";
import type FunctionalAstrolabe from "iztro/lib/astro/FunctionalAstrolabe";
import { version as IZTRO_VERSION } from "iztro/lib/version";
import { PALACE_BY_ALIAS, PALACE_BY_KEY, TIME_PERIODS, type PalaceKey, MUTAGEN_ORDER } from "@/data/stars";
import type { Bilingual } from "@/lib/i18n";

export { IZTRO_VERSION };

export type Calendar = "solar" | "lunar";
export type Gender = "male" | "female";

export interface Conventions {
  /** Year boundary for the natal chart: lunar new year (normal) or 立春 (exact). */
  yearDivide: "normal" | "exact";
  /** Year boundary for period (运限) queries. */
  horoscopeDivide: "normal" | "exact";
  /** Small-limit age switch: lunar new year (normal) or birthday. */
  ageDivide: "normal" | "birthday";
  /** Late Zi hour (23:00–24:00): keep the current day (current) or advance to the next day (forward). */
  dayDivide: "current" | "forward";
  /** Star placement school. */
  algorithm: "default" | "zhongzhou";
}

export const DEFAULT_CONVENTIONS: Conventions = {
  yearDivide: "normal",
  horoscopeDivide: "normal",
  ageDivide: "normal",
  dayDivide: "forward",
  algorithm: "default",
};

export interface ZiweiInput {
  calendar: Calendar;
  /** YYYY-MM-DD (solar or lunar, per `calendar`). Interpreted as LOCAL CIVIL time; no true-solar-time correction. */
  date: string;
  timeIndex: number; // 0..12
  gender: Gender;
  isLeapMonth: boolean; // lunar only
  fixLeap: boolean;
  conventions: Conventions;
}

/** Entirely fictional demo person. */
export const DEMO_INPUT: ZiweiInput = {
  calendar: "solar",
  date: "1990-06-15",
  timeIndex: 6,
  gender: "female",
  isLeapMonth: false,
  fixLeap: true,
  conventions: DEFAULT_CONVENTIONS,
};

export interface StarObj {
  name: string;
  nameEn: string;
  type: string;
  scope: string;
  brightness: string | null;
  mutagen: string | null;
}

export interface PalaceObj {
  index: number; // iztro palace index (0 = 寅 position)
  key: PalaceKey;
  rawName: string; // iztro zh-CN name, preserved
  rawNameEn: string;
  name: Bilingual; // normalised display name
  heavenlyStem: string;
  earthlyBranch: string;
  isBodyPalace: boolean;
  isOriginalPalace: boolean;
  majorStars: StarObj[];
  minorStars: StarObj[];
  adjectiveStars: StarObj[];
  changsheng12: string;
  boshi12: string;
  decadalRange: [number, number];
  ages: number[];
  /** Palaces receiving this palace-stem's four transformations (宫干飞化), as reported by iztro. */
  fliesTo: { mutagen: string; target: number | null }[];
}

export interface TraceStep {
  id: string;
  title: Bilingual;
  status: "ok" | "unavailable";
  values: Record<string, unknown>;
  note?: Bilingual;
}

export interface ZiweiChart {
  input: ZiweiInput;
  engine: { library: "iztro"; version: string; license: "MIT" };
  solarDate: string;
  lunarDate: string;
  lunar: { year: number; month: number; day: number; isLeap: boolean };
  pillars: { year: string; month: string; day: string; hour: string };
  chineseDate: string;
  time: { zh: string; en: string; range: string };
  sign: Bilingual;
  zodiac: Bilingual;
  soulBranch: string;
  bodyBranch: string;
  soulStar: Bilingual;
  bodyStar: Bilingual;
  fiveElementsClass: Bilingual;
  palaces: PalaceObj[];
  birthMutagens: { mutagen: string; star: string; starEn: string; palace: number | null }[];
  trace: TraceStep[];
}

export interface ChartBundle {
  chart: ZiweiChart;
  /** live iztro objects for runtime queries (not serialisable) */
  zh: FunctionalAstrolabe;
  en: FunctionalAstrolabe;
}

export type BuildResult = { ok: true; bundle: ChartBundle } | { ok: false; error: Bilingual };

const YMD = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

export function validateInput(input: ZiweiInput): Bilingual | null {
  const m = YMD.exec(input.date.trim());
  if (!m) return { zh: "日期格式应为 YYYY-MM-DD。", en: "Date must be in YYYY-MM-DD format." };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || y > 2100) return { zh: "年份需在 1900–2100 之间（iztro 历法表支持范围）。", en: "Year must be between 1900 and 2100 (supported calendar range)." };
  if (mo < 1 || mo > 12) return { zh: "月份需为 1–12。", en: "Month must be 1–12." };
  if (input.calendar === "solar") {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d)
      return { zh: "该公历日期不存在。", en: "This Gregorian date does not exist." };
  } else if (d < 1 || d > 30) {
    return { zh: "农历日需为 1–30。", en: "Lunar day must be 1–30." };
  }
  if (!Number.isInteger(input.timeIndex) || input.timeIndex < 0 || input.timeIndex > 12)
    return { zh: "时辰序号需为 0–12。", en: "Time index must be 0–12." };
  return null;
}

function dateStr(date: string): string {
  const m = YMD.exec(date.trim())!;
  return `${Number(m[1])}-${Number(m[2])}-${Number(m[3])}`;
}

function generate(input: ZiweiInput, language: "zh-CN" | "en-US"): FunctionalAstrolabe {
  return astro.withOptions<FunctionalAstrolabe>({
    type: input.calendar,
    dateStr: dateStr(input.date),
    timeIndex: input.timeIndex,
    gender: input.gender === "male" ? "男" : "女",
    isLeapMonth: input.calendar === "lunar" ? input.isLeapMonth : false,
    fixLeap: input.fixLeap,
    language,
    config: { ...input.conventions },
  });
}

const starOf = (zhS: { name: string; type: string; scope: string; brightness?: string; mutagen?: string }, enS?: { name: string }): StarObj => ({
  name: zhS.name,
  nameEn: enS?.name ?? zhS.name,
  type: zhS.type,
  scope: zhS.scope,
  brightness: zhS.brightness ? zhS.brightness : null,
  mutagen: zhS.mutagen ? zhS.mutagen : null,
});

export const opposite = (i: number) => (i + 6) % 12;
export const trine = (i: number): [number, number] => [(i + 4) % 12, (i + 8) % 12];
export const flanking = (i: number): [number, number] => [(i + 11) % 12, (i + 1) % 12];

/** Compile a chart. Every value is produced by iztro; failures are reported, never fabricated. */
export function buildChart(input: ZiweiInput): BuildResult {
  const err = validateInput(input);
  if (err) return { ok: false, error: err };
  let zh: FunctionalAstrolabe;
  let en: FunctionalAstrolabe;
  try {
    zh = generate(input, "zh-CN");
    en = generate(input, "en-US");
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: { zh: `排盘引擎报错：${msg}`, en: `Chart engine error: ${msg}` } };
  }
  if (!zh.palaces || zh.palaces.length !== 12) {
    return { ok: false, error: { zh: "引擎未返回十二宫。", en: "Engine did not return twelve palaces." } };
  }

  const palaces: PalaceObj[] = zh.palaces.map((p, i) => {
    const pe = en.palaces[i];
    const meta = PALACE_BY_ALIAS[p.name] ?? PALACE_BY_KEY.soul;
    let fliesTo: PalaceObj["fliesTo"] = [];
    try {
      // zh.palace(i) attaches the astrolabe reference that mutagedPlaces() needs
      const targets = zh.palace(i)?.mutagedPlaces() ?? [];
      fliesTo = MUTAGEN_ORDER.map((m, k) => ({ mutagen: m, target: targets[k] ? targets[k]!.index : null }));
    } catch {
      fliesTo = [];
    }
    return {
      index: p.index,
      key: meta.key,
      rawName: p.name,
      rawNameEn: pe?.name ?? p.name,
      name: meta.name,
      heavenlyStem: p.heavenlyStem,
      earthlyBranch: p.earthlyBranch,
      isBodyPalace: p.isBodyPalace,
      isOriginalPalace: p.isOriginalPalace,
      majorStars: p.majorStars.map((s, k) => starOf(s, pe?.majorStars[k])),
      minorStars: p.minorStars.map((s, k) => starOf(s, pe?.minorStars[k])),
      adjectiveStars: p.adjectiveStars.map((s, k) => starOf(s, pe?.adjectiveStars[k])),
      changsheng12: p.changsheng12,
      boshi12: p.boshi12,
      decadalRange: [p.decadal.range[0], p.decadal.range[1]],
      ages: p.ages.slice(),
      fliesTo,
    };
  });

  const birthMutagens: ZiweiChart["birthMutagens"] = [];
  for (const m of MUTAGEN_ORDER) {
    let found: ZiweiChart["birthMutagens"][number] | null = null;
    for (const p of palaces) {
      for (const s of [...p.majorStars, ...p.minorStars]) {
        if (s.mutagen === m) found = { mutagen: m, star: s.name, starEn: s.nameEn, palace: p.index };
      }
    }
    birthMutagens.push(found ?? { mutagen: m, star: "—", starEn: "—", palace: null });
  }

  const lunar = zh.rawDates.lunarDate;
  const cd = zh.rawDates.chineseDate;
  const tp = TIME_PERIODS[input.timeIndex];
  const soulPalace = palaces.find((p) => p.key === "soul");
  const bodyPalace = palaces.find((p) => p.isBodyPalace);
  const ziweiPalace = palaces.find((p) => p.majorStars.some((s) => s.name === "紫微"));
  const tianfuPalace = palaces.find((p) => p.majorStars.some((s) => s.name === "天府"));

  const trace: TraceStep[] = [
    {
      id: "input",
      title: { zh: "出生输入", en: "Birth Input" },
      status: "ok",
      values: { calendar: input.calendar, date: input.date, timeIndex: input.timeIndex, gender: input.gender, isLeapMonth: input.isLeapMonth, fixLeap: input.fixLeap },
      note: { zh: "按本地民用时间解释；未做真太阳时校正。", en: "Interpreted as local civil time; no true-solar-time correction." },
    },
    {
      id: "calendar",
      title: { zh: "历法转换", en: "Calendar Conversion" },
      status: "ok",
      values: {
        solarDate: zh.solarDate,
        lunarDate: zh.lunarDate,
        lunar: { year: lunar.lunarYear, month: lunar.lunarMonth, day: lunar.lunarDay, isLeap: lunar.isLeap },
        fourPillars: { year: cd.yearly.join(""), month: cd.monthly.join(""), day: cd.daily.join(""), hour: cd.hourly.join("") },
        yearDivide: input.conventions.yearDivide,
        dayDivide: input.conventions.dayDivide,
      },
    },
    {
      id: "init",
      title: { zh: "传统初始化规则", en: "Traditional Initialization Rules" },
      status: "ok",
      values: {
        birthHour: `${zh.time} ${zh.timeRange}`,
        soulPalaceBranch: zh.earthlyBranchOfSoulPalace,
        bodyPalaceBranch: zh.earthlyBranchOfBodyPalace,
        fiveElementsClass: zh.fiveElementsClass,
        soulStar: zh.soul,
        bodyStar: zh.body,
      },
      note: {
        zh: "命宫由生月与时辰推算；iztro 未公开该推算的中间计数值，故此处只显示结果。",
        en: "The Life palace is derived from birth month and hour; iztro does not expose the intermediate counts, so only results are shown.",
      },
    },
    {
      id: "palaces",
      title: { zh: "宫位配置", en: "Palace Configuration" },
      status: "ok",
      values: Object.fromEntries(palaces.map((p) => [p.rawName, `${p.heavenlyStem}${p.earthlyBranch}`])),
    },
    {
      id: "stars",
      title: { zh: "安星", en: "Star Placement" },
      status: "ok",
      values: {
        algorithm: input.conventions.algorithm,
        majorStars: palaces.reduce((s, p) => s + p.majorStars.length, 0),
        minorStars: palaces.reduce((s, p) => s + p.minorStars.length, 0),
        adjectiveStars: palaces.reduce((s, p) => s + p.adjectiveStars.length, 0),
        ziweiAt: ziweiPalace ? `${ziweiPalace.earthlyBranch} (${ziweiPalace.rawName})` : null,
        tianfuAt: tianfuPalace ? `${tianfuPalace.earthlyBranch} (${tianfuPalace.rawName})` : null,
      },
    },
    {
      id: "intermediate",
      title: { zh: "安星中间计算", en: "Star-placement Intermediates" },
      status: "unavailable",
      values: {},
      note: {
        zh: "紫微星定位所用的五行局/生日查表中间值未由库公开——标记为不可用，而不是编造。",
        en: "Lookup intermediates used to place Zi Wei (bureau × birth-day table) are not exposed by the library — marked unavailable rather than fabricated.",
      },
    },
    {
      id: "mutagens",
      title: { zh: "生年四化", en: "Four Transformations (birth year)" },
      status: "ok",
      values: {
        yearStem: cd.yearly[0],
        ...Object.fromEntries(birthMutagens.map((b) => [b.mutagen, b.palace === null ? b.star : `${b.star} @ ${palaces[b.palace].rawName}`])),
      },
    },
    {
      id: "output",
      title: { zh: "结构化命盘", en: "Structured Chart" },
      status: "ok",
      values: {
        palaces: palaces.length,
        soulPalace: soulPalace ? `${soulPalace.heavenlyStem}${soulPalace.earthlyBranch}` : null,
        bodyPalace: bodyPalace ? bodyPalace.rawName : null,
        engine: `iztro@${IZTRO_VERSION}`,
      },
    },
  ];

  const chart: ZiweiChart = {
    input,
    engine: { library: "iztro", version: IZTRO_VERSION, license: "MIT" },
    solarDate: zh.solarDate,
    lunarDate: zh.lunarDate,
    lunar: { year: lunar.lunarYear, month: lunar.lunarMonth, day: lunar.lunarDay, isLeap: lunar.isLeap },
    pillars: { year: cd.yearly.join(""), month: cd.monthly.join(""), day: cd.daily.join(""), hour: cd.hourly.join("") },
    chineseDate: zh.chineseDate,
    time: { zh: tp.zh, en: tp.en, range: tp.range },
    sign: { zh: zh.sign, en: en.sign },
    zodiac: { zh: zh.zodiac, en: en.zodiac },
    soulBranch: zh.earthlyBranchOfSoulPalace,
    bodyBranch: zh.earthlyBranchOfBodyPalace,
    soulStar: { zh: zh.soul, en: en.soul },
    bodyStar: { zh: zh.body, en: en.body },
    fiveElementsClass: { zh: zh.fiveElementsClass, en: en.fiveElementsClass },
    palaces,
    birthMutagens,
    trace,
  };
  return { ok: true, bundle: { chart, zh, en } };
}

/** Index in the 4×4 perimeter grid (row, col) for each iztro palace index (0 = 寅). */
export const GRID_POS: Record<number, [number, number]> = {
  3: [0, 0], 4: [0, 1], 5: [0, 2], 6: [0, 3], // 巳 午 未 申
  2: [1, 0], 7: [1, 3], // 辰 … 酉
  1: [2, 0], 8: [2, 3], // 卯 … 戌
  0: [3, 0], 11: [3, 1], 10: [3, 2], 9: [3, 3], // 寅 丑 子 亥
};

/** JSON-safe export of the chart. */
export function chartToJSON(chart: ZiweiChart) {
  return JSON.parse(JSON.stringify(chart));
}
