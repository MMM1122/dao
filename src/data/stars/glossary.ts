/** Explainable terminology and numeric labels for the Zi Wei workspace (original definitions). */
import type { Bilingual } from "@/lib/i18n";

export interface GlossaryEntry {
  term: Bilingual;
  def: Bilingual;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  lifePalace: { term: { zh: "命宫", en: "Life palace" }, def: { zh: "十二宫之一，读盘的起点；由生月与生时推出它落在哪个地支位置。", en: "One of the twelve palaces and the starting point of reading; its branch position is derived from birth month and hour." } },
  soulStar: { term: { zh: "命主", en: "Soul star" }, def: { zh: "一颗星（不是宫），按命宫地支查表得出。命主 ≠ 命宫。", en: "A star (not a palace), looked up from the Life palace's branch. Soul star ≠ Life palace." } },
  bodyPalace: { term: { zh: "身宫", en: "Body palace" }, def: { zh: "一个位置标记，由生月与生时推出，总与某个本命宫同位（标“身”）。", en: "A position marker derived from birth month and hour; it always coincides with one natal palace (marked 'Body')." } },
  bodyStar: { term: { zh: "身主", en: "Body star" }, def: { zh: "一颗星，按出生年支查表得出。身主 ≠ 身宫。", en: "A star looked up from the birth-year branch. Body star ≠ Body palace." } },
  bureau: { term: { zh: "五行局", en: "Five-element bureau" }, def: { zh: "由命宫干支的纳音决定（水二、木三、金四、土五、火六），数字就是第一个大限的起始虚岁。", en: "Set by the Na Yin of the Life palace's stem-branch (Water 2, Wood 3, Metal 4, Earth 5, Fire 6); the number is the nominal age at which the first decade starts." } },
  stemBranch: { term: { zh: "天干地支", en: "Stems and branches" }, def: { zh: "十天干与十二地支。每个宫位固定在一个地支上，宫干由年干推出。", en: "Ten heavenly stems and twelve earthly branches. Each palace is fixed on one branch; palace stems derive from the year stem." } },
  decadal: { term: { zh: "大限", en: "Decadal period" }, def: { zh: "每十年一个时间层；大限命宫逐宫移动，十二宫角色随之整体重排。", en: "A ten-year layer; its Life palace moves one position per decade and all twelve roles are remapped." } },
  childhood: { term: { zh: "童限", en: "Childhood period" }, def: { zh: "第一个正式大限开始之前的年岁，iztro 用固定顺序（命、财、疾、夫、福、官…）给出童限宫位。", en: "Years before the first formal decade; iztro assigns childhood palaces in a fixed order (Life, Wealth, Health, Spouse, Fortune, Career…)." } },
  age: { term: { zh: "小限", en: "Small limit" }, def: { zh: "按虚岁逐年移动的一年期层，与流年不同：小限跟年龄走，流年跟年份干支走。", en: "A one-year layer that moves with nominal age. Unlike the yearly layer, it follows age, not the year's stem-branch." } },
  yearly: { term: { zh: "流年", en: "Yearly layer" }, def: { zh: "由所选年份的干支决定的一年期层；流年命宫落在与该年地支相同的位置。", en: "A one-year layer set by the selected year's stem-branch; the yearly Life palace sits on that year's branch." } },
  monthly: { term: { zh: "流月", en: "Monthly layer" }, def: { zh: "以农历月份推出的一月期层。", en: "A one-month layer derived from the lunar month." } },
  nominalAge: { term: { zh: "虚岁", en: "Nominal age" }, def: { zh: "传统计龄：出生即一岁，之后在年界（默认正月初一，或按配置的生日）加一。数值取自 iztro。", en: "Traditional age: 1 at birth, +1 at each year boundary (Lunar New Year by default, or the configured birthday). Value taken from iztro." } },
  chronoAge: { term: { zh: "周岁", en: "Chronological age" }, def: { zh: "公历生日满一年加一岁；由本应用根据公历日期计算。", en: "Completed Gregorian years since birth; computed by the app from Gregorian dates." } },
  decadalRange: { term: { zh: "大限年龄范围", en: "Decadal age range" }, def: { zh: "宫格下方的“6–15”等数字：该宫作为大限命宫时对应的虚岁区间。它是符号周期编号，不是寿命预测。", en: "Numbers like '6–15' under a palace: the nominal ages during which it is the decadal Life palace. A symbolic period index, not a lifespan prediction." } },
  smallLimitAges: { term: { zh: "小限年龄列表", en: "Small-limit ages" }, def: { zh: "每个宫位作为小限命宫时对应的虚岁（相隔 12 岁）。", en: "Nominal ages at which each palace is the small-limit Life palace (12 years apart)." } },
  palaceIndex: { term: { zh: "宫位索引", en: "Palace index" }, def: { zh: "iztro 内部编号：0 = 寅，按 卯、辰… 逆时针至 11 = 丑。用于计算，不是排名。", en: "iztro's internal number: 0 = 寅, then 卯, 辰 … to 11 = 丑. Used for computation, not ranking." } },
  starCount: { term: { zh: "星曜数量", en: "Star count" }, def: { zh: "宫内所列星曜的个数（主星+辅星+杂曜）；数量多少本身没有吉凶含义。", en: "How many stars are listed in a palace (major + auxiliary + misc). The count itself carries no meaning of good or bad." } },
  brightness: { term: { zh: "庙旺利陷", en: "Brightness" }, def: { zh: "星曜在某地支的“得地”程度：庙 > 旺 > 得 > 利 > 平 > 不 > 陷。各派表格不完全一致。", en: "How well a star sits in a branch: Temple > Prosperous > Favorable > Beneficial > Neutral > Weak > Fallen. Tables differ by school." } },
  sanfang: { term: { zh: "三方四正", en: "Three directions, four positions" }, def: { zh: "本宫 + 对宫 + 两个三合宫（相隔四位）。传统上必须合看，单看一宫是不完整的。", en: "The palace + its opposite + two trine palaces (four apart). Tradition reads them together; one palace alone is incomplete." } },
  mutagen: { term: { zh: "四化", en: "Four transformations" }, def: { zh: "由某个天干触发的四个标记：化禄、化权、化科、化忌，分别附着在四颗星上。每个时间层有自己的天干，因此有自己的四化。", en: "Four markers triggered by a heavenly stem — Lu, Quan, Ke, Ji — each attached to a star. Every time layer has its own stem, hence its own set." } },
  flying: { term: { zh: "宫干飞化", en: "Palace-stem flight" }, def: { zh: "用某一宫的宫干查四化表，看四化“飞入”哪些宫。iztro 提供 mutagedPlaces()；本应用只画库确认的源与目标。", en: "Use one palace's stem to look up transformations and see which palaces they 'fly' into. iztro provides mutagedPlaces(); the app draws only verified sources and targets." } },
  selfMutagen: { term: { zh: "自化", en: "Self-transformation" }, def: { zh: "宫干四化落回本宫星曜的情况；属于进阶研究功能，本版本尚未实现。", en: "When a palace's own stem transforms a star in the same palace; an advanced feature not implemented in this version." } },
  transit: { term: { zh: "流曜", en: "Transit stars" }, def: { zh: "各时间层专属的星（如运禄、流羊、月魁），由 iztro 按该层天干地支安放。", en: "Stars that belong to a time layer (e.g. 运禄, 流羊, 月魁), placed by iztro from that layer's stem-branch." } },
  remap: { term: { zh: "宫位重排", en: "Palace remapping" }, def: { zh: "十二个物理位置与本命星曜都不动；改变的只是“这个位置在此时间层里叫什么宫”。", en: "The twelve physical positions and natal stars stay fixed; only the name each position carries in a given time layer changes." } },
};
