/**
 * Zi Wei multi-layer chart adapter (V2).
 *
 * Application-level types wrapped around the INSTALLED iztro API (2.6.5).
 * Everything here is either copied from iztro output or derived by pure
 * geometry/lookup. Nothing is invented: when iztro gives no value, the field
 * is null and the UI says "unavailable".
 *
 * Separation of concerns:
 *   • NatalModel        — immutable (deep-frozen) natal chart, built once per chart
 *   • selected moment   — { date, timeIndex }
 *   • calculation config— lives on the chart input (conventions); never changed here
 *   • Workspace         — derived temporal contexts for the selected moment
 *   • UI visibility     — handled by the UI layer only; never touches this module
 *
 * Identifiers are stable and language-independent:
 *   position id  = "pos:<earthly branch>"      e.g. "pos:子"
 *   natal star   = "star:<zh name>"            e.g. "star:天机"
 *   transit star = "<scope>:<zh name>@<branch>" e.g. "yearly:流禄@午"
 */
import type { ChartBundle } from "@/lib/engines/ziwei";
import { PALACE_BY_ALIAS, MUTAGEN_ORDER, type PalaceKey } from "@/data/stars";
import type { Bilingual } from "@/lib/i18n";

export type ChartScope = "natal" | "decadal" | "age" | "yearly" | "monthly" | "daily" | "hourly";
export type TimeScope = Exclude<ChartScope, "natal">;
export const TIME_SCOPES: TimeScope[] = ["decadal", "age", "yearly", "monthly", "daily", "hourly"];
export const ALL_SCOPES: ChartScope[] = ["natal", ...TIME_SCOPES];
export type MutagenType = "禄" | "权" | "科" | "忌";

export const SCOPE_META: Record<ChartScope, { zh: string; en: string; short: Bilingual; symbol: string; mutagenLabel: Bilingual }> = {
  natal: { zh: "本命", en: "Natal", short: { zh: "命", en: "N" }, symbol: "生", mutagenLabel: { zh: "生年四化", en: "Birth-year" } },
  decadal: { zh: "大限", en: "Decadal", short: { zh: "限", en: "D" }, symbol: "限", mutagenLabel: { zh: "大限四化", en: "Decadal" } },
  age: { zh: "小限", en: "Small limit", short: { zh: "小", en: "A" }, symbol: "小", mutagenLabel: { zh: "小限四化", en: "Small-limit" } },
  yearly: { zh: "流年", en: "Yearly", short: { zh: "年", en: "Y" }, symbol: "年", mutagenLabel: { zh: "流年四化", en: "Yearly" } },
  monthly: { zh: "流月", en: "Monthly", short: { zh: "月", en: "M" }, symbol: "月", mutagenLabel: { zh: "流月四化", en: "Monthly" } },
  daily: { zh: "流日", en: "Daily", short: { zh: "日", en: "Dy" }, symbol: "日", mutagenLabel: { zh: "流日四化", en: "Daily" } },
  hourly: { zh: "流时", en: "Hourly", short: { zh: "时", en: "H" }, symbol: "时", mutagenLabel: { zh: "流时四化", en: "Hourly" } },
};

/* ───────── Star categories ───────── */
export type StarCategory = "major" | "auxiliary" | "malefic" | "misc";

/**
 * iztro star.type → app category.
 *   major                → 主星
 *   soft, lucun, tianma  → 辅星 (six auspicious + 禄存 + 天马)
 *   tough                → 煞星 (six malefic)
 *   adjective, flower, helper → 杂曜
 * Classification of non-major stars differs between schools; this mapping follows iztro's own types.
 */
export function categoryOf(type: string): StarCategory {
  if (type === "major") return "major";
  if (type === "tough") return "malefic";
  if (type === "soft" || type === "lucun" || type === "tianma") return "auxiliary";
  return "misc";
}

export const CATEGORY_META: Record<StarCategory, Bilingual> = {
  major: { zh: "主星", en: "Major star" },
  auxiliary: { zh: "辅星", en: "Auxiliary star" },
  malefic: { zh: "煞星", en: "Malefic star" },
  misc: { zh: "杂曜", en: "Miscellaneous star" },
};

export interface StarRecord {
  id: string;
  name: string; // zh, as returned by iztro
  nameEn: string; // en, as returned by iztro en-US
  type: string; // raw iztro type
  category: StarCategory;
  scope: ChartScope;
  brightness: string | null;
  /** natal (birth-year) transformation carried on the natal star, if any */
  natalMutagen: MutagenType | null;
  positionId: string;
}

export interface PalacePosition {
  id: string; // "pos:<branch>"
  index: number; // iztro index, 0 = 寅
  earthlyBranch: string;
  heavenlyStem: string;
  natalName: string; // raw iztro zh name (e.g. 仆役)
  natalKey: PalaceKey;
  isBodyPalace: boolean;
  isOriginalPalace: boolean;
  decadalRange: [number, number];
  ages: number[];
  stars: StarRecord[];
}

export interface TransformationRecord {
  id: string;
  type: MutagenType;
  starId: string | null; // natal star id, or null if the star is not on the chart
  starName: string;
  starNameEn: string;
  sourceScope: ChartScope;
  sourceStem: string;
  /** palace that supplied the stem (for natal: the birth year pillar, not a palace) */
  sourcePositionId: string | null;
  targetPositionId: string | null;
  targetNatalName: string | null;
  /** palace name of the target within the SOURCE scope */
  targetScopeName: string | null;
  sourceRuleId: string;
}

export interface TemporalContext {
  scope: ChartScope;
  date: string;
  /** iztro's period label, e.g. 大限 / 童限 / 小限 / 流年 */
  label: string;
  /** physical position of this scope's Life palace (null for natal = position of natal Life palace) */
  lifePositionId: string | null;
  heavenlyStem: string;
  earthlyBranch: string;
  /** positionId → palace name (raw iztro zh) in this scope */
  palaceMappings: Record<string, string>;
  transformations: TransformationRecord[];
  transitStars: StarRecord[];
  metadata: Record<string, unknown>;
}

export interface NatalModel {
  positions: readonly PalacePosition[];
  byId: Readonly<Record<string, PalacePosition>>;
  starIndex: Readonly<Record<string, StarRecord>>;
  context: TemporalContext; // the natal "scope" as a context
  birthSolar: string; // YYYY-MM-DD
  birthYearStem: string;
  conventions: ChartBundle["chart"]["input"]["conventions"];
  timeIndex: number;
  gender: "male" | "female";
  engine: string;
}

export const positionId = (branch: string) => `pos:${branch}`;
export const natalStarId = (name: string) => `star:${name}`;

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Normalise iztro's "1990-6-15" to "1990-06-15". */
export function normDate(s: string): string {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
  if (!m) return s;
  return isoDate(+m[1], +m[2], +m[3]);
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}

/* ───────── Natal model (immutable) ───────── */
export function buildNatal(bundle: ChartBundle): NatalModel {
  const c = bundle.chart;
  const positions: PalacePosition[] = c.palaces.map((p) => {
    const pid = positionId(p.earthlyBranch);
    const mk = (s: (typeof p.majorStars)[number]): StarRecord => ({
      id: natalStarId(s.name),
      name: s.name,
      nameEn: s.nameEn,
      type: s.type,
      category: categoryOf(s.type),
      scope: "natal",
      brightness: s.brightness,
      natalMutagen: (s.mutagen as MutagenType) || null,
      positionId: pid,
    });
    return {
      id: pid,
      index: p.index,
      earthlyBranch: p.earthlyBranch,
      heavenlyStem: p.heavenlyStem,
      natalName: p.rawName,
      natalKey: p.key,
      isBodyPalace: p.isBodyPalace,
      isOriginalPalace: p.isOriginalPalace,
      decadalRange: [p.decadalRange[0], p.decadalRange[1]] as [number, number],
      ages: p.ages.slice(),
      stars: [...p.majorStars, ...p.minorStars, ...p.adjectiveStars].map(mk),
    };
  });
  const byId = Object.fromEntries(positions.map((p) => [p.id, p]));
  const starIndex: Record<string, StarRecord> = {};
  positions.forEach((p) => p.stars.forEach((s) => (starIndex[s.id] = s)));
  const yearStem = bundle.zh.rawDates.chineseDate.yearly[0];
  const life = positions.find((p) => p.natalKey === "soul")!;

  const transformations: TransformationRecord[] = [];
  for (const m of MUTAGEN_ORDER) {
    const s = Object.values(starIndex).find((x) => x.natalMutagen === m);
    transformations.push({
      id: `natal:${m}`,
      type: m,
      starId: s?.id ?? null,
      starName: s?.name ?? "—",
      starNameEn: s?.nameEn ?? "—",
      sourceScope: "natal",
      sourceStem: yearStem,
      sourcePositionId: null,
      targetPositionId: s?.positionId ?? null,
      targetNatalName: s ? byId[s.positionId].natalName : null,
      targetScopeName: s ? byId[s.positionId].natalName : null,
      sourceRuleId: `mutagen.birthYearStem.${yearStem}`,
    });
  }

  const context: TemporalContext = {
    scope: "natal",
    date: normDate(c.solarDate),
    label: "本命",
    lifePositionId: life.id,
    heavenlyStem: life.heavenlyStem,
    earthlyBranch: life.earthlyBranch,
    palaceMappings: Object.fromEntries(positions.map((p) => [p.id, p.natalName])),
    transformations,
    transitStars: [],
    metadata: { yearStem, fiveElementsClass: c.fiveElementsClass.zh, soulBranch: c.soulBranch, bodyBranch: c.bodyBranch },
  };

  return deepFreeze({
    positions,
    byId,
    starIndex,
    context,
    birthSolar: normDate(c.solarDate),
    birthYearStem: yearStem,
    conventions: { ...c.input.conventions },
    timeIndex: c.input.timeIndex,
    gender: c.input.gender,
    engine: `iztro@${c.engine.version}`,
  });
}

/* ───────── Dates & ages ───────── */
export const MIN_DATE = "1900-01-01";
export const MAX_DATE = "2100-12-31";

export function parseISO(s: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return [y, mo, d];
}

/** 周岁: completed Gregorian years (increments on the Gregorian birthday). */
export function chronologicalAge(birth: string, date: string): number | null {
  const b = parseISO(birth), d = parseISO(date);
  if (!b || !d) return null;
  let age = d[0] - b[0];
  if (d[1] < b[1] || (d[1] === b[1] && d[2] < b[2])) age--;
  return age;
}

/* ───────── Workspace (derived contexts for a moment) ───────── */
export type WorkspaceStatus =
  | { kind: "ok" }
  | { kind: "invalid-date" }
  | { kind: "before-birth" }
  | { kind: "out-of-range" };

export interface Workspace {
  date: string;
  timeIndex: number;
  status: WorkspaceStatus;
  /** true when iztro reports the 童限 (childhood) period instead of a formal decadal period */
  childhood: boolean;
  solarDate: string | null;
  lunarDate: string | null;
  nominalAge: number | null; // 虚岁, from iztro
  chronologicalAge: number | null; // 周岁, computed
  contexts: Partial<Record<TimeScope, TemporalContext>>;
}

type HoroscopeItem = {
  index: number;
  name: string;
  heavenlyStem: string;
  earthlyBranch: string;
  palaceNames: string[];
  mutagen: string[];
  stars?: { name: string; type: string; scope: string }[][];
};

export function buildWorkspace(bundle: ChartBundle, natal: NatalModel, date: string, timeIndex = 6): Workspace {
  const ymd = parseISO(date);
  const empty = (status: WorkspaceStatus): Workspace => ({
    date, timeIndex, status, childhood: false, solarDate: null, lunarDate: null, nominalAge: null,
    chronologicalAge: ymd ? chronologicalAge(natal.birthSolar, date) : null, contexts: {},
  });
  if (!ymd) return empty({ kind: "invalid-date" });
  const iso = isoDate(...ymd);
  if (iso < MIN_DATE || iso > MAX_DATE) return empty({ kind: "out-of-range" });
  if (iso < natal.birthSolar) return empty({ kind: "before-birth" });

  const ds = `${ymd[0]}-${ymd[1]}-${ymd[2]}`;
  const hz = bundle.zh.horoscope(ds, timeIndex);
  const he = bundle.en.horoscope(ds, timeIndex);
  const byIndex = natal.positions.slice().sort((a, b) => a.index - b.index);
  const pidAt = (i: number) => byIndex[i]?.id ?? null;

  const contexts: Partial<Record<TimeScope, TemporalContext>> = {};
  for (const scope of TIME_SCOPES) {
    const z = hz[scope] as unknown as HoroscopeItem;
    const e = he[scope] as unknown as HoroscopeItem;
    const palaceMappings: Record<string, string> = {};
    z.palaceNames.forEach((n, i) => {
      const pid = pidAt(i);
      if (pid) palaceMappings[pid] = n;
    });
    const sourcePos = pidAt(z.index);
    const transformations: TransformationRecord[] = MUTAGEN_ORDER.map((m, k) => {
      const starName = z.mutagen[k];
      const star = starName ? natal.starIndex[natalStarId(starName)] : undefined;
      return {
        id: `${scope}:${m}`,
        type: m,
        starId: star?.id ?? null,
        starName: starName ?? "—",
        starNameEn: e.mutagen[k] ?? starName ?? "—",
        sourceScope: scope,
        sourceStem: z.heavenlyStem,
        sourcePositionId: sourcePos,
        targetPositionId: star?.positionId ?? null,
        targetNatalName: star ? natal.byId[star.positionId].natalName : null,
        targetScopeName: star ? palaceMappings[star.positionId] ?? null : null,
        sourceRuleId: `mutagen.${scope}Stem.${z.heavenlyStem}`,
      };
    });
    const transitStars: StarRecord[] = [];
    (z.stars ?? []).forEach((list, i) => {
      const pid = pidAt(i);
      if (!pid) return;
      list.forEach((s, k) =>
        transitStars.push({
          id: `${scope}:${s.name}@${natal.byId[pid].earthlyBranch}`,
          name: s.name,
          nameEn: e.stars?.[i]?.[k]?.name ?? s.name,
          type: s.type,
          category: categoryOf(s.type),
          scope,
          brightness: null,
          natalMutagen: null,
          positionId: pid,
        }),
      );
    });
    contexts[scope] = {
      scope,
      date: iso,
      label: z.name,
      lifePositionId: sourcePos,
      heavenlyStem: z.heavenlyStem,
      earthlyBranch: z.earthlyBranch,
      palaceMappings,
      transformations,
      transitStars,
      metadata: {
        iztroIndex: z.index,
        ...(scope === "age" ? { nominalAge: hz.age.nominalAge } : {}),
        ...(scope === "yearly" ? { yearlyDecStar: (hz.yearly as unknown as { yearlyDecStar?: unknown }).yearlyDecStar ?? null } : {}),
      },
    };
  }

  return {
    date: iso,
    timeIndex,
    status: { kind: "ok" },
    childhood: hz.decadal.name === "童限",
    solarDate: normDate(hz.solarDate),
    lunarDate: hz.lunarDate,
    nominalAge: hz.age.nominalAge,
    chronologicalAge: chronologicalAge(natal.birthSolar, iso),
    contexts,
  };
}

export function contextFor(natal: NatalModel, ws: Workspace | null, scope: ChartScope): TemporalContext | null {
  if (scope === "natal") return natal.context;
  return ws?.contexts[scope] ?? null;
}

/* ───────── Relations ───────── */
export function relatedPositions(natal: NatalModel, pid: string) {
  const p = natal.byId[pid];
  const at = (i: number) => natal.positions.find((x) => x.index === ((i % 12) + 12) % 12)!.id;
  return { self: pid, opposite: at(p.index + 6), trines: [at(p.index + 4), at(p.index + 8)] as [string, string] };
}

export function majorStarsAt(natal: NatalModel, pid: string) {
  return natal.byId[pid].stars.filter((s) => s.category === "major");
}

/** 借对宫主星: only a DISPLAY aid; natal placements are never modified. */
export function borrowedMajorStars(natal: NatalModel, pid: string): StarRecord[] {
  if (majorStarsAt(natal, pid).length) return [];
  return majorStarsAt(natal, relatedPositions(natal, pid).opposite);
}

/* ───────── Transformation matrix ───────── */
export interface MatrixRow {
  starName: string;
  starNameEn: string;
  starId: string | null;
  positionId: string | null;
  cells: Partial<Record<ChartScope, TransformationRecord[]>>;
}

/** Multiple transformations on one star coexist; nothing is cancelled or doubled. */
export function transformationMatrix(natal: NatalModel, ws: Workspace | null, scopes: ChartScope[]): MatrixRow[] {
  const rows = new Map<string, MatrixRow>();
  for (const sc of scopes) {
    const ctx = contextFor(natal, ws, sc);
    if (!ctx) continue;
    for (const t of ctx.transformations) {
      if (t.starName === "—") continue;
      const row = rows.get(t.starName) ?? { starName: t.starName, starNameEn: t.starNameEn, starId: t.starId, positionId: t.targetPositionId, cells: {} };
      (row.cells[sc] ??= []).push(t);
      rows.set(t.starName, row);
    }
  }
  return [...rows.values()];
}

export function allTransformations(natal: NatalModel, ws: Workspace | null, scopes: ChartScope[]): TransformationRecord[] {
  return scopes.flatMap((s) => contextFor(natal, ws, s)?.transformations ?? []);
}

/* ───────── Decadal periods ───────── */
export interface DecadalPeriod {
  order: number;
  positionId: string;
  natalName: string;
  ageRange: [number, number];
  yearRange: [number, number];
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: string[];
}

export function decadalPeriods(bundle: ChartBundle, natal: NatalModel): DecadalPeriod[] {
  const byIndex = natal.positions.slice().sort((a, b) => a.index - b.index);
  return bundle.zh.decadalList().map((d, k) => {
    const pos = byIndex[d.index];
    return {
      order: k + 1,
      positionId: pos.id,
      natalName: pos.natalName,
      ageRange: [d.ageRange[0], d.ageRange[1]],
      yearRange: [d.yearRange[0], d.yearRange[1]],
      heavenlyStem: d.heavenlyStem,
      earthlyBranch: d.earthlyBranch,
      majorStars: pos.stars.filter((s) => s.category === "major").map((s) => s.name),
    };
  });
}

const YANG_STEMS = new Set(["甲", "丙", "戊", "庚", "壬"]);

/**
 * Direction of decadal movement.
 *   rule   — the common textbook rule (阳男阴女顺, 阴男阳女逆)
 *   engine — what iztro's decadal sequence actually does for this chart
 */
export function decadalDirection(natal: NatalModel, periods: DecadalPeriod[]) {
  const yang = YANG_STEMS.has(natal.birthYearStem);
  const rule: "forward" | "backward" = (yang && natal.gender === "male") || (!yang && natal.gender === "female") ? "forward" : "backward";
  let engine: "forward" | "backward" | "unknown" = "unknown";
  if (periods.length >= 2) {
    const a = natal.byId[periods[0].positionId].index;
    const b = natal.byId[periods[1].positionId].index;
    engine = (b - a + 12) % 12 === 1 ? "forward" : (a - b + 12) % 12 === 1 ? "backward" : "unknown";
  }
  return { yangYear: yang, rule, engine, agrees: rule === engine };
}

/** Starting age of the first formal decadal period per five-element bureau (traditional table). */
export const BUREAU_START: { zh: string; en: string; start: number }[] = [
  { zh: "水二局", en: "Water 2", start: 2 },
  { zh: "木三局", en: "Wood 3", start: 3 },
  { zh: "金四局", en: "Metal 4", start: 4 },
  { zh: "土五局", en: "Earth 5", start: 5 },
  { zh: "火六局", en: "Fire 6", start: 6 },
];

/* ───────── Mapping table ───────── */
export function mappingTable(natal: NatalModel, ws: Workspace | null, scopes: ChartScope[]) {
  return natal.positions
    .slice()
    .sort((a, b) => a.index - b.index)
    .map((p) => ({
      positionId: p.id,
      branch: p.earthlyBranch,
      stem: p.heavenlyStem,
      names: Object.fromEntries(scopes.map((s) => [s, contextFor(natal, ws, s)?.palaceMappings[p.id] ?? null])) as Partial<Record<ChartScope, string | null>>,
      majorStars: p.stars.filter((s) => s.category === "major").map((s) => s.name),
    }));
}

export const palaceDisplayName = (raw: string | null | undefined, lang: "zh" | "en"): string => {
  if (!raw) return "—";
  const m = PALACE_BY_ALIAS[raw];
  return m ? (lang === "zh" ? m.name.zh : m.name.en) : raw;
};

/* ───────── Context diff (comparison mode) ───────── */
export interface ContextDiff {
  a: { scope: ChartScope; date: string; label: string; stemBranch: string; lifePositionId: string | null };
  b: { scope: ChartScope; date: string; label: string; stemBranch: string; lifePositionId: string | null };
  changedMappings: { positionId: string; before: string; after: string }[];
  unchangedMappings: string[];
  addedTransformations: TransformationRecord[];
  removedTransformations: TransformationRecord[];
  changedSources: { type: MutagenType; starName: string; before: TransformationRecord; after: TransformationRecord }[];
  addedTransit: StarRecord[];
  removedTransit: StarRecord[];
  unchangedNatal: { positions: number; stars: number };
}

const tKey = (t: TransformationRecord) => `${t.type}|${t.starName}`;
const sKey = (s: StarRecord) => `${s.name}|${s.positionId}`;

export function diffContexts(natal: NatalModel, a: TemporalContext, b: TemporalContext): ContextDiff {
  const changedMappings: ContextDiff["changedMappings"] = [];
  const unchangedMappings: string[] = [];
  for (const p of natal.positions) {
    const x = a.palaceMappings[p.id] ?? "—";
    const y = b.palaceMappings[p.id] ?? "—";
    if (x !== y) changedMappings.push({ positionId: p.id, before: x, after: y });
    else unchangedMappings.push(p.id);
  }
  const ta = new Map(a.transformations.filter((t) => t.starName !== "—").map((t) => [tKey(t), t]));
  const tb = new Map(b.transformations.filter((t) => t.starName !== "—").map((t) => [tKey(t), t]));
  const addedTransformations = [...tb.entries()].filter(([k]) => !ta.has(k)).map(([, v]) => v);
  const removedTransformations = [...ta.entries()].filter(([k]) => !tb.has(k)).map(([, v]) => v);
  const changedSources: ContextDiff["changedSources"] = [];
  for (const [k, before] of ta) {
    const after = tb.get(k);
    if (after && (after.sourceStem !== before.sourceStem || after.sourceScope !== before.sourceScope || after.sourcePositionId !== before.sourcePositionId))
      changedSources.push({ type: before.type, starName: before.starName, before, after });
  }
  const sa = new Map(a.transitStars.map((s) => [sKey(s), s]));
  const sb = new Map(b.transitStars.map((s) => [sKey(s), s]));
  const head = (c: TemporalContext) => ({ scope: c.scope, date: c.date, label: c.label, stemBranch: c.heavenlyStem + c.earthlyBranch, lifePositionId: c.lifePositionId });
  return {
    a: head(a),
    b: head(b),
    changedMappings,
    unchangedMappings,
    addedTransformations,
    removedTransformations,
    changedSources,
    addedTransit: [...sb.entries()].filter(([k]) => !sa.has(k)).map(([, v]) => v),
    removedTransit: [...sa.entries()].filter(([k]) => !sb.has(k)).map(([, v]) => v),
    unchangedNatal: { positions: natal.positions.length, stars: Object.keys(natal.starIndex).length },
  };
}
