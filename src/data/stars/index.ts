/**
 * Descriptive layer for Zi Wei Dou Shu.
 *
 * Source policy: palace domains and the symbolic associations of the fourteen
 * major stars are summarised from the general traditional Zi Wei Dou Shu
 * literature (e.g. the classical 紫微斗数全书 tradition, public domain). All
 * text here is an ORIGINAL concise paraphrase written for this app.
 * These are symbolic associations inside a tradition — not predictions,
 * not personality assessments, and not medical, financial or relationship advice.
 */
import type { Bilingual } from "@/lib/i18n";

export type PalaceKey =
  | "soul" | "siblings" | "spouse" | "children" | "wealth" | "health"
  | "surface" | "friends" | "career" | "property" | "spirit" | "parents";

export interface PalaceMeta {
  key: PalaceKey;
  /** names that iztro (zh-CN) may emit for this palace */
  aliases: string[];
  name: Bilingual;
  domain: Bilingual;
  analogy: Bilingual;
}

export const PALACE_META: PalaceMeta[] = [
  { key: "soul", aliases: ["命宫"], name: { zh: "命宫", en: "Life" },
    domain: { zh: "传统上对应自我、气质与整体格局，是全盘的参照原点。", en: "Traditionally the self, temperament and overall pattern — the reference origin of the chart." },
    analogy: { zh: "main() 入口：全图依赖的根节点。", en: "main() entry point: the root node other palaces are read against." } },
  { key: "siblings", aliases: ["兄弟"], name: { zh: "兄弟宫", en: "Siblings" },
    domain: { zh: "兄弟姐妹、同辈与近距离协作者。", en: "Siblings, peers and close collaborators." },
    analogy: { zh: "同级模块（sibling modules）。", en: "Sibling modules at the same level." } },
  { key: "spouse", aliases: ["夫妻"], name: { zh: "夫妻宫", en: "Spouse" },
    domain: { zh: "伴侣与亲密合作关系。", en: "Partnership and intimate relationships." },
    analogy: { zh: "接口契约（interface contract）。", en: "An interface contract between two parties." } },
  { key: "children", aliases: ["子女"], name: { zh: "子女宫", en: "Children" },
    domain: { zh: "子女、晚辈与创造性产出。", en: "Children, juniors and creative output." },
    analogy: { zh: "子进程 / 构建产物。", en: "Child processes / build artifacts." } },
  { key: "wealth", aliases: ["财帛"], name: { zh: "财帛宫", en: "Wealth" },
    domain: { zh: "传统上对应理财方式与对资源的态度（非财务建议）。", en: "Traditionally one's way of handling money and resources (not financial advice)." },
    analogy: { zh: "资源分配器（allocator）。", en: "The resource allocator." } },
  { key: "health", aliases: ["疾厄"], name: { zh: "疾厄宫", en: "Health" },
    domain: { zh: "传统上对应体质的象征描述。本应用不提供任何健康或医疗判断。", en: "Traditionally a symbolic description of constitution. This app gives no health or medical judgments." },
    analogy: { zh: "运行时诊断面板（diagnostics）。", en: "A runtime diagnostics panel." } },
  { key: "surface", aliases: ["迁移"], name: { zh: "迁移宫", en: "Travel" },
    domain: { zh: "外出、迁动与面对外部世界的方式。与命宫相对。", en: "Travel, movement and facing the outside world. Opposite the Life palace." },
    analogy: { zh: "外部 I/O 与网络边界。", en: "External I/O and the network boundary." } },
  { key: "friends", aliases: ["仆役", "交友", "奴仆"], name: { zh: "交友宫", en: "Friends" },
    domain: { zh: "朋友、同事与社会网络（iztro 原始数据称“仆役”）。", en: "Friends, colleagues and social network (iztro raw name: 仆役)." },
    analogy: { zh: "对等节点（peer network）。", en: "The peer network." } },
  { key: "career", aliases: ["官禄", "事业"], name: { zh: "官禄宫", en: "Career" },
    domain: { zh: "学业、事业与做事的方式。", en: "Study, career and ways of working." },
    analogy: { zh: "任务调度器（job scheduler）。", en: "The job scheduler." } },
  { key: "property", aliases: ["田宅"], name: { zh: "田宅宫", en: "Property" },
    domain: { zh: "居所、家与环境。", en: "Home, dwelling and surroundings." },
    analogy: { zh: "持久化存储（storage）。", en: "Persistent storage." } },
  { key: "spirit", aliases: ["福德"], name: { zh: "福德宫", en: "Fortune" },
    domain: { zh: "内在生活、兴趣与精神享受。", en: "Inner life, interests and enjoyment." },
    analogy: { zh: "后台守护进程（daemon）。", en: "A background daemon." } },
  { key: "parents", aliases: ["父母"], name: { zh: "父母宫", en: "Parents" },
    domain: { zh: "父母、长辈与上级关系。", en: "Parents, elders and authority relationships." },
    analogy: { zh: "上游依赖 / 父进程。", en: "Upstream dependency / parent process." } },
];

export const PALACE_BY_ALIAS: Record<string, PalaceMeta> = Object.fromEntries(
  PALACE_META.flatMap((m) => m.aliases.map((a) => [a, m])),
);
export const PALACE_BY_KEY: Record<PalaceKey, PalaceMeta> = Object.fromEntries(PALACE_META.map((m) => [m.key, m])) as Record<PalaceKey, PalaceMeta>;

export const MAJOR_STARS: Record<string, { en: string; keywords: Bilingual }> = {
  紫微: { en: "Zi Wei (Emperor)", keywords: { zh: "统领、尊贵、主导", en: "leadership, dignity, centrality" } },
  天机: { en: "Tian Ji (Strategist)", keywords: { zh: "思虑、变动、谋划", en: "thought, change, planning" } },
  太阳: { en: "Tai Yang (Sun)", keywords: { zh: "外放、付出、公开", en: "outward energy, giving, visibility" } },
  武曲: { en: "Wu Qu (General)", keywords: { zh: "决断、务实、财务", en: "decisiveness, pragmatism, finance" } },
  天同: { en: "Tian Tong (Harmonizer)", keywords: { zh: "温和、享受、协调", en: "gentleness, enjoyment, harmony" } },
  廉贞: { en: "Lian Zhen (Chastity)", keywords: { zh: "原则、强烈、复杂", en: "principle, intensity, complexity" } },
  天府: { en: "Tian Fu (Treasury)", keywords: { zh: "稳健、保守、积蓄", en: "stability, conservation, storage" } },
  太阴: { en: "Tai Yin (Moon)", keywords: { zh: "内敛、细腻、积累", en: "inwardness, sensitivity, accumulation" } },
  贪狼: { en: "Tan Lang (Wolf)", keywords: { zh: "欲望、多才、交际", en: "desire, versatility, sociability" } },
  巨门: { en: "Ju Men (Gate)", keywords: { zh: "言语、质疑、分析", en: "speech, doubt, analysis" } },
  天相: { en: "Tian Xiang (Minister)", keywords: { zh: "辅佐、规范、协调", en: "assistance, norms, mediation" } },
  天梁: { en: "Tian Liang (Elder)", keywords: { zh: "庇护、原则、长者", en: "protection, principle, seniority" } },
  七杀: { en: "Qi Sha (Marshal)", keywords: { zh: "开创、冲劲、独立", en: "pioneering, drive, independence" } },
  破军: { en: "Po Jun (Vanguard)", keywords: { zh: "破旧、变革、消耗", en: "breaking the old, change, expenditure" } },
};

export const MUTAGEN_META: Record<string, { zh: string; en: string; metaphor: Bilingual; symbol: string }> = {
  禄: { zh: "化禄", en: "Lu", symbol: "◆", metaphor: { zh: "资源 / 增益（Resource / Gain）", en: "Resource / Gain" } },
  权: { zh: "化权", en: "Quan", symbol: "▲", metaphor: { zh: "控制（Control）", en: "Control" } },
  科: { zh: "化科", en: "Ke", symbol: "●", metaphor: { zh: "认可（Recognition）", en: "Recognition" } },
  忌: { zh: "化忌", en: "Ji", symbol: "✕", metaphor: { zh: "约束 / 摩擦（Constraint / Friction）", en: "Constraint / Friction" } },
};
export const MUTAGEN_ORDER = ["禄", "权", "科", "忌"] as const;

export const BRIGHTNESS_META: Record<string, Bilingual & { rank: number }> = {
  庙: { zh: "庙", en: "Temple", rank: 7 },
  旺: { zh: "旺", en: "Prosperous", rank: 6 },
  得: { zh: "得", en: "Favorable", rank: 5 },
  利: { zh: "利", en: "Beneficial", rank: 4 },
  平: { zh: "平", en: "Neutral", rank: 3 },
  不: { zh: "不", en: "Weak", rank: 2 },
  陷: { zh: "陷", en: "Fallen", rank: 1 },
};

/** Traditional two-hour periods (时辰). Index matches iztro's timeIndex. */
export const TIME_PERIODS: { index: number; zh: string; en: string; range: string }[] = [
  { index: 0, zh: "早子时", en: "Early Rat (Zi)", range: "00:00–01:00" },
  { index: 1, zh: "丑时", en: "Ox (Chou)", range: "01:00–03:00" },
  { index: 2, zh: "寅时", en: "Tiger (Yin)", range: "03:00–05:00" },
  { index: 3, zh: "卯时", en: "Rabbit (Mao)", range: "05:00–07:00" },
  { index: 4, zh: "辰时", en: "Dragon (Chen)", range: "07:00–09:00" },
  { index: 5, zh: "巳时", en: "Snake (Si)", range: "09:00–11:00" },
  { index: 6, zh: "午时", en: "Horse (Wu)", range: "11:00–13:00" },
  { index: 7, zh: "未时", en: "Goat (Wei)", range: "13:00–15:00" },
  { index: 8, zh: "申时", en: "Monkey (Shen)", range: "15:00–17:00" },
  { index: 9, zh: "酉时", en: "Rooster (You)", range: "17:00–19:00" },
  { index: 10, zh: "戌时", en: "Dog (Xu)", range: "19:00–21:00" },
  { index: 11, zh: "亥时", en: "Pig (Hai)", range: "21:00–23:00" },
  { index: 12, zh: "晚子时", en: "Late Rat (Zi)", range: "23:00–24:00" },
];

/** Map a local civil clock time "HH:MM" to iztro's time index (0..12). */
export function timeToIndex(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) throw new Error("time must be HH:MM");
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error("time out of range");
  if (h === 0) return 0; // 00:00–00:59 early Zi
  if (h === 23) return 12; // 23:00–23:59 late Zi
  return Math.floor((h + 1) / 2);
}

export const EARTHLY_BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
