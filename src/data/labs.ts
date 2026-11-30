import type { Bilingual } from "@/lib/i18n";

export interface LabInfo {
  id: "iching" | "wuxing" | "ziwei" | "runtime" | "agency" | "cognition" | "civilization";
  href: string;
  glyph: string;
  name: Bilingual;
  short: Bilingual;
  layer: Bilingual;
  blurb: Bilingual;
}

export const LABS: LabInfo[] = [
  {
    id: "iching",
    href: "/lab/iching",
    glyph: "䷀",
    name: { zh: "易 · 状态引擎", en: "Yi Engine" },
    short: { zh: "易", en: "Yi" },
    layer: { zh: "符号表示层", en: "Symbolic Representation" },
    blurb: {
      zh: "六十四卦作为六维二进制状态空间：变爻即比特翻转，卦与卦之间是超立方体上的路径。",
      en: "The 64 hexagrams as a six-bit state space: a changing line is a bit flip, and transitions are paths on a hypercube.",
    },
  },
  {
    id: "wuxing",
    href: "/lab/wuxing",
    glyph: "五",
    name: { zh: "五行 · 动力学", en: "Wu Xing Dynamics" },
    short: { zh: "五行", en: "Wu Xing" },
    layer: { zh: "符号表示层", en: "Symbolic Representation" },
    blurb: {
      zh: "相生与相克构成有符号有向图；在其上定义一个有界的示意性动力系统，观察反馈、振荡与平衡。",
      en: "Generating and overcoming cycles form a signed directed graph; an illustrative bounded dynamical system runs on top of it.",
    },
  },
  {
    id: "ziwei",
    href: "/lab/ziwei",
    glyph: "紫",
    name: { zh: "紫微 · 多层检视器", en: "Zi Wei Lab · Chart Inspector" },
    short: { zh: "紫微", en: "Zi Wei" },
    layer: { zh: "初始化层", en: "Initialization" },
    blurb: {
      zh: "像调试器一样检视紫微斗数：图层管理、本命/大限/流年宫位重排、多层四化矩阵、三方四正、时间线比较、可追溯的读盘报告与互动课程。",
      en: "Inspect Zi Wei Dou Shu like a debugger: layer manager, natal/decadal/yearly palace remapping, multi-layer transformation matrix, three-way relations, timeline comparison, a rule-traced reading report and guided lessons.",
    },
  },
  {
    id: "runtime",
    href: "/lab/runtime",
    glyph: "运",
    name: { zh: "运限 · 运行时", en: "Life Runtime" },
    short: { zh: "运行时", en: "Runtime" },
    layer: { zh: "运行时层", en: "Runtime" },
    blurb: {
      zh: "运限的精简视图：本命、大限、流年、流月作为叠加的时间上下文；比较两个时间点的符号状态差异。完整工作区见紫微检视器。",
      en: "A compact view of the periods: natal, decadal, yearly and monthly as layered temporal contexts; diff the symbolic state between two dates. The full workspace lives in the Zi Wei Lab.",
    },
  },
  {
    id: "agency",
    href: "/lab/agency",
    glyph: "择",
    name: { zh: "自由意志 · 沙盒", en: "Free Will Sandbox" },
    short: { zh: "沙盒", en: "Agency" },
    layer: { zh: "能动层", en: "Agency" },
    blurb: {
      zh: "相同初始条件、相同外部随机性，不同选择导致分叉的轨迹。包含反事实回放与自适应学习者。",
      en: "Identical initial conditions and identical external randomness; different choices yield divergent trajectories. Counterfactual replay and adaptive learners.",
    },
  },
  {
    id: "cognition",
    href: "/lab/cognition",
    glyph: "识",
    name: { zh: "认知 · 实验室", en: "Cognition Lab" },
    short: { zh: "认知", en: "Cognition" },
    layer: { zh: "经验层", en: "Experience" },
    blurb: {
      zh: "巴纳姆效应、命运与能动性框架效应、表演性预测：解释本身如何改变行动。",
      en: "Barnum effect, fate-versus-agency framing, and performative prediction: how interpretation itself changes action.",
    },
  },
  {
    id: "civilization",
    href: "/lab/civilization",
    glyph: "文",
    name: { zh: "文明运行时", en: "Civilization Runtime" },
    short: { zh: "文明", en: "Civilization" },
    layer: { zh: "能动层 · 集体", en: "Agency · Collective" },
    blurb: {
      zh: "把文明视为一个演化系统：知识、资源、制度、信息、技术与权力分布共同塑造轨迹。一个集成模拟连接权力、议程、治理、AI 经济、复现分析与反事实分支。",
      en: "Civilization as an evolving system shaped by knowledge, resources, institutions, information, technology and the distribution of power. One integrated simulation links power, agenda-setting, governance, the AI economy, recurrence analysis and counterfactual branches.",
    },
  },
];
