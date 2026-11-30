/**
 * Cognition Lab — demonstration experiments (NOT validated instruments,
 * NOT diagnostic). Responses are stored locally only; nothing is uploaded.
 * No participants or results are ever fabricated.
 */
import type { Bilingual } from "@/lib/i18n";
import { mean, sd } from "@/lib/statistics/stats";
import type { RNG } from "@/lib/random/prng";

/* ───────── Experiment 1: Symbolic interpretation (Barnum / Forer) ───────── */
export interface Statement {
  id: string;
  kind: "generic" | "specific";
  text: Bilingual;
}

/** Original statements written for this demo (Forer-style generic vs. concrete specific). */
export const STATEMENTS: Statement[] = [
  { id: "g1", kind: "generic", text: { zh: "你有时外向健谈，有时又更愿意独处、保留自己。", en: "At times you are outgoing and sociable; at other times you prefer to keep to yourself." } },
  { id: "g2", kind: "generic", text: { zh: "你身上有不少尚未充分发挥的潜力。", en: "You have a good deal of potential you have not yet fully used." } },
  { id: "g3", kind: "generic", text: { zh: "你重视独立思考，不会不加证据就接受别人的说法。", en: "You value independent thinking and don't accept claims without evidence." } },
  { id: "s1", kind: "specific", text: { zh: "你在十二岁之前学会了至少两种乐器，现在仍每周练习。", en: "You learned at least two instruments before age twelve and still practise every week." } },
  { id: "s2", kind: "specific", text: { zh: "你几乎每天早上六点前起床，并手写当天的计划。", en: "You get up before 6 a.m. almost every day and hand-write a plan for the day." } },
  { id: "s3", kind: "specific", text: { zh: "你曾在三个以上不同的国家各居住超过一年。", en: "You have lived for more than a year in each of three or more different countries." } },
];

export const BARNUM_DIMS = [
  { id: "relevance", zh: "个人相关性", en: "Personal relevance" },
  { id: "specificity", zh: "具体程度", en: "Specificity" },
  { id: "accuracy", zh: "感知准确度", en: "Perceived accuracy" },
  { id: "resonance", zh: "情感共鸣", en: "Emotional resonance" },
] as const;
export type BarnumDim = (typeof BARNUM_DIMS)[number]["id"];

/* ───────── Experiment 2: Fate vs agency framing ───────── */
export type FramingCondition = "A" | "B" | "C";
export const FRAMING_CONDITIONS: FramingCondition[] = ["A", "B", "C"];
export const FRAMING_LABELS: Record<FramingCondition, Bilingual> = {
  A: { zh: "A · 决定论框架", en: "A · Deterministic framing" },
  B: { zh: "B · 动力系统框架", en: "B · Dynamic-systems framing" },
  C: { zh: "C · 中性框架", en: "C · Neutral framing" },
};

/** Shared scenario (identical across conditions). */
export const SCENARIO: Bilingual = {
  zh: "虚构人物“林”今年三十岁。她所在的项目被取消，手头有一笔可维持六个月的积蓄，正在考虑是继续在本行业找工作，还是用三个月学习一项新技能后转行。",
  en: "A fictional person, Lin, is thirty. Her project was cancelled; she has savings for six months and is weighing whether to keep job-hunting in her field or spend three months learning a new skill and switch fields.",
};

export const FRAMING_TEXT: Record<FramingCondition, Bilingual> = {
  A: {
    zh: "一位命理师告诉林：这一阶段的走向早已由出生时的初始条件决定，无论她怎么做，结果大体已经定了。",
    en: "A fortune-teller tells Lin that the course of this period was fixed by her initial conditions at birth; whatever she does, the outcome is largely settled.",
  },
  B: {
    zh: "一位系统科学家告诉林：初始条件会影响起点，但她的选择、得到的反馈和外部环境会不断改变轨迹，结果仍有很大不确定性。",
    en: "A systems scientist tells Lin that initial conditions shape the starting point, but her choices, feedback and the environment keep reshaping the trajectory; the outcome remains quite uncertain.",
  },
  C: {
    zh: "林把情况整理成了一张清单，准备做决定。",
    en: "Lin writes the situation down as a list before deciding.",
  },
};

export const FRAMING_MEASURES = [
  { id: "control", zh: "林对结果有多大控制力？", en: "How much control does Lin have over the outcome?" },
  { id: "willingness", zh: "如果你是林，你有多愿意采取行动（例如开始学习新技能）？", en: "If you were Lin, how willing would you be to act (e.g., start learning the new skill)?" },
  { id: "confidence", zh: "你有多相信林的行动能改变结果？", en: "How confident are you that Lin's actions can change the outcome?" },
  { id: "uncertainty", zh: "你认为结果有多不确定？", en: "How uncertain do you think the outcome is?" },
] as const;
export type FramingMeasure = (typeof FRAMING_MEASURES)[number]["id"];

/** Uniform random assignment to one of the three conditions. */
export function assignCondition(rng: RNG): FramingCondition {
  const i = Math.floor(rng() * 3);
  return FRAMING_CONDITIONS[Math.min(2, i)];
}

/* ───────── Sessions ───────── */
export interface BarnumSession {
  id: string;
  experiment: "barnum";
  timestamp: string;
  order: string[];
  /** ratings[statementId][dim] = 1..5 or null (missing) */
  ratings: Record<string, Partial<Record<BarnumDim, number | null>>>;
  confidence: number | null; // 1..5 overall confidence in own ratings
}

export interface FramingSession {
  id: string;
  experiment: "framing";
  timestamp: string;
  condition: FramingCondition;
  responses: Partial<Record<FramingMeasure, number | null>>; // 1..7
}

export type Session = BarnumSession | FramingSession;

export interface GroupStat {
  n: number;
  mean: number;
  sd: number;
  missing: number;
}

export function groupStat(values: (number | null | undefined)[]): GroupStat {
  const ok = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return { n: ok.length, mean: mean(ok), sd: sd(ok), missing: values.length - ok.length };
}

export function summarizeFraming(sessions: Session[]) {
  const fr = sessions.filter((s): s is FramingSession => s.experiment === "framing");
  const byCond = Object.fromEntries(
    FRAMING_CONDITIONS.map((c) => {
      const ss = fr.filter((s) => s.condition === c);
      return [c, { sessions: ss.length, measures: Object.fromEntries(FRAMING_MEASURES.map((m) => [m.id, groupStat(ss.map((s) => s.responses[m.id] ?? null))])) as Record<FramingMeasure, GroupStat> }];
    }),
  ) as Record<FramingCondition, { sessions: number; measures: Record<FramingMeasure, GroupStat> }>;
  return { total: fr.length, byCond };
}

export function distribution(values: (number | null | undefined)[], lo: number, hi: number) {
  const out = [];
  for (let v = lo; v <= hi; v++) out.push({ value: v, count: values.filter((x) => x === v).length });
  return out;
}

export function summarizeBarnum(sessions: Session[]) {
  const bs = sessions.filter((s): s is BarnumSession => s.experiment === "barnum");
  const kinds = ["generic", "specific"] as const;
  const byKind = Object.fromEntries(
    kinds.map((k) => {
      const ids = STATEMENTS.filter((s) => s.kind === k).map((s) => s.id);
      return [k, Object.fromEntries(BARNUM_DIMS.map((d) => [d.id, groupStat(bs.flatMap((s) => ids.map((id) => s.ratings[id]?.[d.id] ?? null)))])) as Record<BarnumDim, GroupStat>];
    }),
  ) as Record<"generic" | "specific", Record<BarnumDim, GroupStat>>;
  return { total: bs.length, byKind, confidence: groupStat(bs.map((s) => s.confidence)) };
}

/** Flatten all sessions to rows for CSV. */
export function sessionsToRows(sessions: Session[]): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (const s of sessions) {
    if (s.experiment === "framing") {
      for (const m of FRAMING_MEASURES) rows.push({ session: s.id, timestamp: s.timestamp, experiment: "framing", condition: s.condition, item: m.id, dimension: "", value: s.responses[m.id] ?? "" });
    } else {
      s.order.forEach((id, pos) => {
        const st = STATEMENTS.find((x) => x.id === id);
        for (const d of BARNUM_DIMS) rows.push({ session: s.id, timestamp: s.timestamp, experiment: "barnum", condition: st?.kind ?? "", item: id, position: pos + 1, dimension: d.id, value: s.ratings[id]?.[d.id] ?? "" });
      });
      rows.push({ session: s.id, timestamp: s.timestamp, experiment: "barnum", condition: "", item: "overall", dimension: "confidence", value: s.confidence ?? "" });
    }
  }
  return rows;
}

/* ───────── Experiment 3: Performative prediction ───────── */
export type Response = "motivating" | "discouraging" | "complacent";

export interface PerfParams {
  baseEffort: number; // 0..1
  threshold: number; // effort needed for 50 % success
  steepness: number; // logistic slope
  sensitivity: number; // how strongly the agent reacts to a prediction
  response: Response;
}

export const DEFAULT_PERF: PerfParams = { baseEffort: 0.5, threshold: 0.5, steepness: 10, sensitivity: 0.3, response: "discouraging" };

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const successProb = (effort: number, p: PerfParams) => sigmoid(p.steepness * (Math.min(1, Math.max(0, effort)) - p.threshold));

/**
 * How effort reacts to a published prediction q (predicted success probability).
 *  discouraging: low q lowers effort, high q raises it      → tends to be SELF-FULFILLING
 *  motivating:   low q raises effort (compensation)          → tends to be SELF-DEFEATING
 *  complacent:   high q lowers effort, low q leaves it        → self-defeating for optimistic predictions
 */
export function effortGiven(q: number, p: PerfParams): number {
  const d = q - 0.5;
  let e = p.baseEffort;
  if (p.response === "discouraging") e += p.sensitivity * d * 2;
  if (p.response === "motivating") e -= p.sensitivity * d * 2;
  if (p.response === "complacent") e -= p.sensitivity * Math.max(0, d) * 2;
  return Math.min(1, Math.max(0, e));
}

export function compareConditions(q: number, p: PerfParams) {
  const none = successProb(p.baseEffort, p);
  const ignored = none; // prediction published but behaviour unchanged
  const eff = effortGiven(q, p);
  const changed = successProb(eff, p);
  const errIgnored = Math.abs(q - ignored);
  const errChanged = Math.abs(q - changed);
  const verdict = Math.abs(errChanged - errIgnored) < 0.01 ? "neutral" : errChanged < errIgnored ? "self-fulfilling" : "self-defeating";
  return { none, ignored, changed, effort: eff, verdict: verdict as "neutral" | "self-fulfilling" | "self-defeating" };
}

/** Repeated retraining: the predictor publishes the last realised probability. */
export function feedbackLoop(q0: number, rounds: number, p: PerfParams) {
  const out: { round: number; predicted: number; effort: number; realized: number }[] = [];
  let q = q0;
  for (let r = 0; r < rounds; r++) {
    const e = effortGiven(q, p);
    const real = successProb(e, p);
    out.push({ round: r + 1, predicted: q, effort: e, realized: real });
    q = real;
  }
  return out;
}
