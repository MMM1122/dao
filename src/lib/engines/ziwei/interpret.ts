/**
 * Explainable, rule-based interpretation layer for Zi Wei Dou Shu.
 *
 * Every output is traceable: rule id, scope, input facts, matched conditions,
 * source attribution, result, limitations, and known conflicts.
 *
 * Categories are kept separate:
 *   calculated  — facts read from the iztro chart
 *   traditional — general associations common in the traditional literature (original paraphrase)
 *   analogy     — modern computational metaphor
 *   assumption  — anything unverified (none are generated today; reserved)
 *
 * No percentages, scores, dates of events, guarantees or diagnoses are produced.
 */
import type { Bilingual } from "@/lib/i18n";
import { PALACE_BY_ALIAS, MAJOR_STARS, BRIGHTNESS_META } from "@/data/stars";
import { ENCYCLOPEDIA } from "@/data/stars/encyclopedia";
import {
  SCOPE_META, relatedPositions, majorStarsAt, borrowedMajorStars, contextFor, allTransformations,
  type ChartScope, type NatalModel, type Workspace, type TransformationRecord, type MutagenType, type TemporalContext,
} from "./adapter";

export type InterpretationCategory = "calculated" | "traditional" | "analogy" | "assumption";

export interface Fact {
  label: Bilingual;
  value: string;
  ref?: { positionId?: string; starId?: string; scope?: ChartScope };
}

export interface Interpretation {
  id: string;
  ruleId: string;
  scope: ChartScope;
  category: InterpretationCategory;
  facts: Fact[];
  conditions: string[];
  source: Bilingual;
  result: Bilingual;
  limitations: Bilingual;
  conflicts?: Bilingual;
  refs: { positionIds: string[]; starIds: string[] };
}

export const RULE_SOURCE: Bilingual = {
  zh: "紫微斗数传统文献中常见的一般性象义（本应用原创简述，非逐字引用；不同流派说法不一）。",
  en: "General associations common in the traditional Zi Wei Dou Shu literature (original paraphrase, not quotation; schools differ).",
};
const ENGINE_SOURCE: Bilingual = { zh: "iztro 排盘结果（计算事实）", en: "iztro chart output (calculated fact)" };
const LIMIT: Bilingual = {
  zh: "这是符号系统内部的传统解读，不预测现实中的事件、性格、健康、财务或关系结果。",
  en: "A traditional reading inside a symbolic system; it does not predict real events, personality, health, finances or relationships.",
};

export const MUTAGEN_THEMES: Record<MutagenType, Bilingual> = {
  禄: { zh: "流通、增益、资源的进入", en: "flow, increase, resources coming in" },
  权: { zh: "掌控、主导、力量的集中", en: "control, initiative, concentration of force" },
  科: { zh: "名声、认可、条理与缓和", en: "recognition, reputation, order and moderation" },
  忌: { zh: "阻滞、执着、需要特别留意之处", en: "obstruction, fixation, a point that draws attention" },
};

const pname = (raw: string | null | undefined, lang: "zh" | "en") => {
  if (!raw) return "—";
  const m = PALACE_BY_ALIAS[raw];
  return m ? m.name[lang] : raw;
};
const ENC_EN: Record<string, string> = Object.fromEntries(ENCYCLOPEDIA.map((e) => [e.zh, e.en.split(" (")[0]]));
/** English display name: encyclopedia/major-star pinyin; otherwise the Chinese name (iztro's minor-star English labels are non-standard). */
const starEn = (zh: string) => ENC_EN[zh] ?? MAJOR_STARS[zh]?.en.split(" (")[0] ?? zh;

function brightnessReading(b: string): Bilingual | null {
  if (b === "庙" || b === "旺") return { zh: "传统上视为得地，星曜特质被认为发挥得较充分。", en: "Traditionally regarded as well placed; the star's qualities are said to express more fully." };
  if (b === "陷" || b === "不") return { zh: "传统上视为失地，星曜特质被认为较难顺畅发挥。", en: "Traditionally regarded as poorly placed; the star's qualities are said to express with more difficulty." };
  if (b === "得" || b === "利" || b === "平") return { zh: "传统上视为中等程度的得地。", en: "Traditionally regarded as moderately placed." };
  return null;
}

/** Interpretations for one physical palace in a given scope context. */
export function interpretPalace(natal: NatalModel, ws: Workspace | null, positionId: string, scopes: ChartScope[]): Interpretation[] {
  const pos = natal.byId[positionId];
  const meta = PALACE_BY_ALIAS[pos.natalName];
  const out: Interpretation[] = [];
  const posFact = (scope: ChartScope = "natal"): Fact[] => [
    { label: { zh: "物理宫位", en: "Physical position" }, value: `${pos.heavenlyStem}${pos.earthlyBranch}`, ref: { positionId } },
    { label: { zh: "本命宫名", en: "Natal palace" }, value: pos.natalName, ref: { positionId, scope } },
  ];

  if (meta)
    out.push({
      id: `${positionId}:domain`,
      ruleId: `R.PALACE.DOMAIN.${meta.key}`,
      scope: "natal",
      category: "traditional",
      facts: posFact(),
      conditions: [`natalPalace == ${pos.natalName}`],
      source: RULE_SOURCE,
      result: meta.domain,
      limitations: LIMIT,
      refs: { positionIds: [positionId], starIds: [] },
    });

  const majors = majorStarsAt(natal, positionId);
  for (const s of majors) {
    const kw = MAJOR_STARS[s.name]?.keywords;
    if (!kw || !meta) continue;
    out.push({
      id: `${positionId}:${s.id}:theme`,
      ruleId: `R.STAR.THEME.${s.name}`,
      scope: "natal",
      category: "traditional",
      facts: [...posFact(), { label: { zh: "主星", en: "Major star" }, value: s.name, ref: { starId: s.id, positionId } }, ...(s.brightness ? [{ label: { zh: "亮度", en: "Brightness" }, value: s.brightness }] : [])],
      conditions: [`majorStar == ${s.name}`, `natalPalace == ${pos.natalName}`],
      source: RULE_SOURCE,
      result: {
        zh: `传统上，${s.name}的象义（${kw.zh}）在此被放到「${meta.name.zh}」所涉领域中阅读。`,
        en: `Traditionally, ${starEn(s.name)}'s themes (${kw.en}) are read here within the domain of the ${meta.name.en} palace.`,
      },
      limitations: LIMIT,
      refs: { positionIds: [positionId], starIds: [s.id] },
    });
    const br = s.brightness ? brightnessReading(s.brightness) : null;
    if (br)
      out.push({
        id: `${positionId}:${s.id}:brightness`,
        ruleId: `R.BRIGHTNESS.${s.brightness}`,
        scope: "natal",
        category: "traditional",
        facts: [{ label: { zh: "主星", en: "Major star" }, value: s.name, ref: { starId: s.id, positionId } }, { label: { zh: "亮度", en: "Brightness" }, value: `${s.brightness} (${BRIGHTNESS_META[s.brightness!]?.en ?? ""})` }],
        conditions: [`brightness ∈ ${s.brightness === "庙" || s.brightness === "旺" ? "{庙,旺}" : s.brightness === "陷" || s.brightness === "不" ? "{不,陷}" : "{得,利,平}"}`],
        source: RULE_SOURCE,
        result: br,
        limitations: LIMIT,
        conflicts: { zh: "各派亮度表并不完全一致。", en: "Brightness tables differ between schools." },
        refs: { positionIds: [positionId], starIds: [s.id] },
      });
  }

  if (!majors.length) {
    const opp = relatedPositions(natal, positionId).opposite;
    const borrowed = borrowedMajorStars(natal, positionId);
    out.push({
      id: `${positionId}:empty`,
      ruleId: "R.PALACE.EMPTY.BORROW",
      scope: "natal",
      category: "traditional",
      facts: [...posFact(), { label: { zh: "本宫主星数", en: "Major stars here" }, value: "0" }, { label: { zh: "对宫", en: "Opposite" }, value: `${natal.byId[opp].natalName} · ${borrowed.map((x) => x.name).join(" ") || "—"}`, ref: { positionId: opp } }],
      conditions: ["count(majorStars) == 0"],
      source: RULE_SOURCE,
      result: {
        zh: `本宫无主星。传统读法常“借对宫主星”参看（此处为 ${borrowed.map((x) => x.name).join("、") || "—"}），但借来的星只作为阅读参考，并不改变实际排盘位置。`,
        en: `No major star here. A common traditional method "borrows" the opposite palace's major stars for reading (here: ${borrowed.map((x) => starEn(x.name)).join(", ") || "—"}); borrowed stars are a reading aid and do not move the actual placement.`,
      },
      limitations: LIMIT,
      conflicts: { zh: "并非所有流派都采用借星法，借星后的力量强弱说法也不一。", en: "Not every school borrows stars, and views on the strength of borrowed stars differ." },
      refs: { positionIds: [positionId, opp], starIds: borrowed.map((x) => x.id) },
    });
  }

  if (pos.isBodyPalace)
    out.push({
      id: `${positionId}:body`,
      ruleId: "R.PALACE.BODY",
      scope: "natal",
      category: "traditional",
      facts: [...posFact(), { label: { zh: "身宫", en: "Body palace" }, value: "true" }],
      conditions: ["isBodyPalace == true"],
      source: RULE_SOURCE,
      result: { zh: "身宫落在此处。传统上身宫被视为后天发展与重心的参照位置；它与“身主”星是两个不同概念。", en: "The Body palace falls here. Traditionally it is a reference point for later development and emphasis; it is a different concept from the Body star (身主)." },
      limitations: LIMIT,
      refs: { positionIds: [positionId], starIds: [] },
    });

  // transformations landing on stars in this palace, from every requested scope
  const here = allTransformations(natal, ws, scopes).filter((t) => t.targetPositionId === positionId);
  for (const t of here) out.push(interpretTransformation(natal, ws, t));

  // stars carrying several transformations
  const byStar = new Map<string, TransformationRecord[]>();
  here.forEach((t) => byStar.set(t.starName, [...(byStar.get(t.starName) ?? []), t]));
  for (const [star, ts] of byStar) {
    if (ts.length < 2) continue;
    out.push({
      id: `${positionId}:${star}:multi`,
      ruleId: "R.MUTAGEN.MULTIPLE",
      scope: ts[ts.length - 1].sourceScope,
      category: "calculated",
      facts: ts.map((t) => ({ label: SCOPE_META[t.sourceScope].mutagenLabel, value: `${t.starName}${t.type} (${t.sourceStem})`, ref: { starId: t.starId ?? undefined, positionId, scope: t.sourceScope } })),
      conditions: [`count(transformations on ${star}) == ${ts.length}`],
      source: ENGINE_SOURCE,
      result: {
        zh: `${star} 同时带有 ${ts.map((t) => SCOPE_META[t.sourceScope].zh + t.type).join("、")}。各层四化分别记录：本应用不会让后一层覆盖前一层，不自动抵消（如权与忌），也不自动叠加加倍。`,
        en: `${starEn(star)} carries ${ts.map((t) => SCOPE_META[t.sourceScope].en + " " + t.type).join(", ")}. Each layer is recorded separately: no later layer overwrites an earlier one, nothing cancels (e.g. Quan vs Ji), and nothing is doubled.`,
      },
      limitations: LIMIT,
      conflicts: { zh: "部分流派讨论多重四化的互动（如禄忌交会），本应用不套用这些规则。", en: "Some schools discuss interactions between stacked transformations (e.g. Lu meeting Ji); this app does not apply them." },
      refs: { positionIds: [positionId], starIds: ts.map((t) => t.starId).filter((x): x is string => !!x) },
    });
  }
  return out;
}

export function interpretTransformation(natal: NatalModel, ws: Workspace | null, t: TransformationRecord): Interpretation {
  const ctx = contextFor(natal, ws, t.sourceScope);
  return {
    id: `mut:${t.id}`,
    ruleId: `R.MUTAGEN.${t.type}`,
    scope: t.sourceScope,
    category: "traditional",
    facts: [
      { label: { zh: "来源", en: "Source" }, value: `${SCOPE_META[t.sourceScope].zh} · ${t.sourceStem}${t.sourceScope === "natal" ? "（生年天干）" : ""}`, ref: { scope: t.sourceScope, positionId: t.sourcePositionId ?? undefined } },
      { label: { zh: "星曜", en: "Star" }, value: t.starName, ref: { starId: t.starId ?? undefined, positionId: t.targetPositionId ?? undefined } },
      { label: { zh: "物理宫位", en: "Physical position" }, value: t.targetPositionId ? natal.byId[t.targetPositionId].earthlyBranch : "—", ref: { positionId: t.targetPositionId ?? undefined } },
      { label: { zh: "本命宫名", en: "Natal palace" }, value: t.targetNatalName ?? "—" },
      { label: { zh: "该层宫名", en: "Palace in this scope" }, value: t.targetScopeName ?? "—" },
    ],
    conditions: [`stem(${t.sourceScope}) == ${t.sourceStem}`, `mutagenTable[${t.sourceStem}].${t.type} == ${t.starName}`],
    source: { zh: `iztro 天干四化表（${ctx?.label ?? ""}；algorithm=${natal.conventions.algorithm}）+ 传统象义`, en: `iztro stem→transformation table (${ctx?.label ?? ""}; algorithm=${natal.conventions.algorithm}) + traditional associations` },
    result: {
      zh: `${SCOPE_META[t.sourceScope].mutagenLabel.zh}：${t.starName}化${t.type}，落在${pname(t.targetNatalName, "zh")}${t.sourceScope !== "natal" ? `（该层称作${pname(t.targetScopeName, "zh")}）` : ""}。传统上化${t.type}与“${MUTAGEN_THEMES[t.type].zh}”相关联。`,
      en: `${SCOPE_META[t.sourceScope].mutagenLabel.en} ${t.type}: ${starEn(t.starName)} lands in the natal ${pname(t.targetNatalName, "en")} palace${t.sourceScope !== "natal" ? ` (called ${pname(t.targetScopeName, "en")} in this scope)` : ""}. Traditionally, ${t.type} is associated with ${MUTAGEN_THEMES[t.type].en}.`,
    },
    limitations: LIMIT,
    refs: { positionIds: [t.targetPositionId, t.sourcePositionId].filter((x): x is string => !!x), starIds: t.starId ? [t.starId] : [] },
  };
}

/* ───────── Chart reading assistant ───────── */
export type Register = "traditional" | "beginner" | "computational";

export interface ReportStatement {
  id: string;
  text: Record<Register, Bilingual>;
  refs: { positionIds: string[]; starIds: string[] };
  ruleId: string;
  category: InterpretationCategory;
}

export interface ReportSection {
  id: string;
  title: Bilingual;
  statements: ReportStatement[];
}

const same = (b: Bilingual): Record<Register, Bilingual> => ({ traditional: b, beginner: b, computational: b });

function sanfangStatement(natal: NatalModel, pid: string, scopeLabel: Bilingual): ReportStatement {
  const r = relatedPositions(natal, pid);
  const list = [r.self, r.opposite, ...r.trines];
  const describe = (id: string, lang: "zh" | "en") => {
    const p = natal.byId[id];
    const majors = p.stars.filter((s) => s.category === "major").map((s) => (lang === "zh" ? s.name : starEn(s.name)));
    return `${pname(p.natalName, lang)}(${p.earthlyBranch}): ${majors.join(lang === "zh" ? "、" : ", ") || (lang === "zh" ? "无主星" : "no major star")}`;
  };
  const zh = list.map((x) => describe(x, "zh")).join("；");
  const en = list.map((x) => describe(x, "en")).join("; ");
  return {
    id: `sanfang:${pid}`,
    ruleId: "R.SANFANG",
    category: "calculated",
    refs: { positionIds: list, starIds: list.flatMap((x) => majorStarsAt(natal, x).map((s) => s.id)) },
    text: {
      traditional: { zh: `${scopeLabel.zh}三方四正 —— ${zh}`, en: `${scopeLabel.en} three directions and four positions — ${en}` },
      beginner: { zh: `看一个宫时要连同它的对面和两个“三角”宫一起看：${zh}`, en: `Read a palace together with its opposite and its two triangle partners: ${en}` },
      computational: { zh: `依赖图：节点 ${natal.byId[pid].earthlyBranch} 的邻接 = {对宫, 三合×2} → ${zh}`, en: `Dependency graph: neighbours of ${natal.byId[pid].earthlyBranch} = {opposite, trine×2} → ${en}` },
    },
  };
}

function mutagenStatements(natal: NatalModel, ctx: TemporalContext): ReportStatement[] {
  return ctx.transformations.map((t) => ({
    id: `stmt:${t.id}`,
    ruleId: `R.MUTAGEN.${t.type}`,
    category: "traditional" as const,
    refs: { positionIds: [t.targetPositionId, t.sourcePositionId].filter((x): x is string => !!x), starIds: t.starId ? [t.starId] : [] },
    text: {
      traditional: { zh: `${t.starName}化${t.type}（${t.sourceStem}干）入${pname(t.targetNatalName, "zh")}${t.sourceScope !== "natal" ? `，即${SCOPE_META[t.sourceScope].zh}${pname(t.targetScopeName, "zh")}` : ""}。`, en: `${starEn(t.starName)} ${t.type} (stem ${t.sourceStem}) enters natal ${pname(t.targetNatalName, "en")}${t.sourceScope !== "natal" ? ` = ${SCOPE_META[t.sourceScope].en} ${pname(t.targetScopeName, "en")}` : ""}.` },
      beginner: { zh: `「${t.starName}」被标记为“化${t.type}”（传统联想：${MUTAGEN_THEMES[t.type].zh}），它位于${pname(t.targetNatalName, "zh")}。`, en: `"${starEn(t.starName)}" is tagged ${t.type} (traditionally: ${MUTAGEN_THEMES[t.type].en}); it sits in the ${pname(t.targetNatalName, "en")} palace.` },
      computational: { zh: `modifier{scope:${t.sourceScope}, type:${t.type}, source:${t.sourceStem}} → object ${t.starName} @ ${t.targetPositionId ? natal.byId[t.targetPositionId].earthlyBranch : "∅"}`, en: `modifier{scope:${t.sourceScope}, type:${t.type}, source:${t.sourceStem}} → object ${t.starName} @ ${t.targetPositionId ? natal.byId[t.targetPositionId].earthlyBranch : "∅"}` },
    },
  }));
}

export function buildReport(natal: NatalModel, ws: Workspace | null, extra: { fiveElementsClass: Bilingual; soulStar: Bilingual; bodyStar: Bilingual; solarDate: string; lunarDate: string }): ReportSection[] {
  const life = natal.positions.find((p) => p.natalKey === "soul")!;
  const body = natal.positions.find((p) => p.isBodyPalace) ?? null;
  const dec = ws?.contexts.decadal ?? null;
  const yr = ws?.contexts.yearly ?? null;
  const sections: ReportSection[] = [];
  const lifeMaj = majorStarsAt(natal, life.id);

  sections.push({
    id: "config",
    title: { zh: "1. 基本配置", en: "1. Basic configuration" },
    statements: [
      {
        id: "cfg", ruleId: "FACT.CONFIG", category: "calculated", refs: { positionIds: [], starIds: [] },
        text: same({
          zh: `排盘引擎 ${natal.engine}；五行局 ${extra.fiveElementsClass.zh}；命主 ${extra.soulStar.zh}，身主 ${extra.bodyStar.zh}；约定：algorithm=${natal.conventions.algorithm}, yearDivide=${natal.conventions.yearDivide}, horoscopeDivide=${natal.conventions.horoscopeDivide}, ageDivide=${natal.conventions.ageDivide}, dayDivide=${natal.conventions.dayDivide}。`,
          en: `Engine ${natal.engine}; bureau ${extra.fiveElementsClass.en}; Soul star ${extra.soulStar.en}, Body star ${extra.bodyStar.en}; conventions: algorithm=${natal.conventions.algorithm}, yearDivide=${natal.conventions.yearDivide}, horoscopeDivide=${natal.conventions.horoscopeDivide}, ageDivide=${natal.conventions.ageDivide}, dayDivide=${natal.conventions.dayDivide}.`,
        }),
      },
    ],
  });

  const lifeInterps = interpretPalace(natal, null, life.id, ["natal"]);
  sections.push({
    id: "life",
    title: { zh: "2. 本命命宫", en: "2. Natal Life palace" },
    statements: [
      {
        id: "life:fact", ruleId: "FACT.LIFE", category: "calculated", refs: { positionIds: [life.id], starIds: lifeMaj.map((s) => s.id) },
        text: {
          traditional: { zh: `命宫在${life.heavenlyStem}${life.earthlyBranch}，主星：${lifeMaj.map((s) => s.name + (s.brightness ?? "")).join("、") || "无（借对宫）"}。`, en: `Life palace at ${life.heavenlyStem}${life.earthlyBranch}; major stars: ${lifeMaj.map((s) => starEn(s.name) + (s.brightness ? ` (${s.brightness})` : "")).join(", ") || "none (borrow opposite)"}.` },
          beginner: { zh: `“命宫”是读盘的起点，这张盘的命宫在 ${life.earthlyBranch} 位，里面的主星是 ${lifeMaj.map((s) => s.name).join("、") || "（没有主星）"}。`, en: `The Life palace is where reading starts. Here it is at the ${life.earthlyBranch} position, with ${lifeMaj.map((s) => starEn(s.name)).join(", ") || "no major star"}.` },
          computational: { zh: `root node = pos:${life.earthlyBranch}; components = [${lifeMaj.map((s) => s.name).join(", ")}]`, en: `root node = pos:${life.earthlyBranch}; components = [${lifeMaj.map((s) => s.name).join(", ")}]` },
        },
      },
      ...lifeInterps.filter((i) => i.ruleId.startsWith("R.STAR") || i.ruleId.startsWith("R.BRIGHT") || i.ruleId === "R.PALACE.EMPTY.BORROW").map((i) => ({ id: i.id, ruleId: i.ruleId, category: i.category, refs: i.refs, text: same(i.result) })),
    ],
  });

  sections.push({
    id: "body",
    title: { zh: "3. 身宫", en: "3. Body palace" },
    statements: body
      ? [{ id: "body", ruleId: "R.PALACE.BODY", category: "traditional" as const, refs: { positionIds: [body.id], starIds: [] }, text: same({ zh: `身宫与本命${pname(body.natalName, "zh")}同位（${body.earthlyBranch}）。身宫 ≠ 身主：身主是一颗星（${extra.bodyStar.zh}），身宫是一个位置。`, en: `The Body palace shares the ${body.earthlyBranch} position with natal ${pname(body.natalName, "en")}. Body palace ≠ Body star: the Body star is a star (${extra.bodyStar.en}); the Body palace is a position.` }) }]
      : [],
  });

  sections.push({ id: "sanfang", title: { zh: "4. 命宫三方四正", en: "4. Life palace three-way relations" }, statements: [sanfangStatement(natal, life.id, { zh: "命宫", en: "Life palace" })] });

  sections.push({
    id: "overview",
    title: { zh: "5. 十二宫概览", en: "5. Twelve-palace overview" },
    statements: natal.positions.slice().sort((a, b) => a.index - b.index).map((p) => {
      const m = majorStarsAt(natal, p.id);
      return {
        id: `ov:${p.id}`, ruleId: "FACT.PALACE", category: "calculated" as const, refs: { positionIds: [p.id], starIds: m.map((s) => s.id) },
        text: {
          traditional: { zh: `${pname(p.natalName, "zh")}（${p.heavenlyStem}${p.earthlyBranch}）：${m.map((s) => s.name + (s.brightness ?? "")).join("、") || "无主星"}`, en: `${pname(p.natalName, "en")} (${p.heavenlyStem}${p.earthlyBranch}): ${m.map((s) => starEn(s.name)).join(", ") || "no major star"}` },
          beginner: { zh: `${pname(p.natalName, "zh")}——${PALACE_BY_ALIAS[p.natalName]?.domain.zh ?? ""} 主星：${m.map((s) => s.name).join("、") || "无"}`, en: `${pname(p.natalName, "en")} — ${PALACE_BY_ALIAS[p.natalName]?.domain.en ?? ""} Major: ${m.map((s) => starEn(s.name)).join(", ") || "none"}` },
          computational: { zh: `pos:${p.earthlyBranch} {name:${p.natalName}, stars:${p.stars.length}, major:[${m.map((s) => s.name).join(",")}]}`, en: `pos:${p.earthlyBranch} {name:${p.natalName}, stars:${p.stars.length}, major:[${m.map((s) => s.name).join(",")}]}` },
        },
      };
    }),
  });

  sections.push({ id: "natal-mut", title: { zh: "6. 生年四化", en: "6. Birth-year transformations" }, statements: mutagenStatements(natal, natal.context) });

  const unavailable = (id: string, title: Bilingual): ReportSection => ({
    id, title, statements: [{ id: `${id}:na`, ruleId: "FACT.UNAVAILABLE", category: "calculated", refs: { positionIds: [], starIds: [] }, text: same({ zh: "所选日期没有可用的运限数据（早于出生或超出支持范围）。", en: "No period data for the selected date (before birth or outside the supported range)." }) }],
  });

  if (dec && ws) {
    const dp = dec.lifePositionId ? natal.byId[dec.lifePositionId] : null;
    sections.push({
      id: "decadal",
      title: { zh: "7. 当前大限结构", en: "7. Current decadal structure" },
      statements: [
        {
          id: "dec:fact", ruleId: ws.childhood ? "FACT.CHILDHOOD" : "FACT.DECADAL", category: "calculated", refs: { positionIds: dp ? [dp.id] : [], starIds: dp ? majorStarsAt(natal, dp.id).map((s) => s.id) : [] },
          text: same(ws.childhood
            ? { zh: `所选日期处于童限（iztro：${dec.label}），尚未进入第一个正式大限。童限命宫落在本命${pname(dp?.natalName, "zh")}（${dp?.earthlyBranch ?? "—"}）。`, en: `The selected date is in the childhood period (iztro: ${dec.label}), before the first formal decade. Its Life palace sits at natal ${pname(dp?.natalName, "en")} (${dp?.earthlyBranch ?? "—"}).` }
            : { zh: `大限命宫落在本命${pname(dp?.natalName, "zh")}（${dec.heavenlyStem}${dec.earthlyBranch}）；十二宫角色在此大限中整体重排。`, en: `The decadal Life palace sits at natal ${pname(dp?.natalName, "en")} (${dec.heavenlyStem}${dec.earthlyBranch}); all twelve palace roles are remapped for this decade.` }),
        },
        ...(dp ? [sanfangStatement(natal, dp.id, { zh: "大限命宫", en: "Decadal Life palace" })] : []),
      ],
    });
    sections.push({ id: "decadal-mut", title: { zh: "8. 大限四化", en: "8. Decadal transformations" }, statements: mutagenStatements(natal, dec) });
  } else {
    sections.push(unavailable("decadal", { zh: "7. 当前大限结构", en: "7. Current decadal structure" }));
    sections.push(unavailable("decadal-mut", { zh: "8. 大限四化", en: "8. Decadal transformations" }));
  }

  if (yr && ws) {
    const yp = yr.lifePositionId ? natal.byId[yr.lifePositionId] : null;
    sections.push({
      id: "yearly",
      title: { zh: "9. 所选流年结构", en: "9. Selected yearly structure" },
      statements: [
        { id: "yr:fact", ruleId: "FACT.YEARLY", category: "calculated", refs: { positionIds: yp ? [yp.id] : [], starIds: [] }, text: same({ zh: `流年 ${yr.heavenlyStem}${yr.earthlyBranch}：流年命宫落在本命${pname(yp?.natalName, "zh")}（${yp?.earthlyBranch ?? "—"}），在大限中称作${pname(dec?.palaceMappings[yp?.id ?? ""], "zh")}。虚岁 ${ws.nominalAge}，周岁 ${ws.chronologicalAge}。`, en: `Year ${yr.heavenlyStem}${yr.earthlyBranch}: the yearly Life palace sits at natal ${pname(yp?.natalName, "en")} (${yp?.earthlyBranch ?? "—"}), called ${pname(dec?.palaceMappings[yp?.id ?? ""], "en")} in the decade. Nominal age ${ws.nominalAge}, chronological age ${ws.chronologicalAge}.` }) },
        ...(yp ? [sanfangStatement(natal, yp.id, { zh: "流年命宫", en: "Yearly Life palace" })] : []),
      ],
    });
    sections.push({ id: "yearly-mut", title: { zh: "10. 流年四化", en: "10. Yearly transformations" }, statements: mutagenStatements(natal, yr) });
  } else {
    sections.push(unavailable("yearly", { zh: "9. 所选流年结构", en: "9. Selected yearly structure" }));
    sections.push(unavailable("yearly-mut", { zh: "10. 流年四化", en: "10. Yearly transformations" }));
  }

  // 11. symbolic interactions: stars carrying transformations from more than one layer
  const scopes: ChartScope[] = ["natal", "decadal", "yearly"];
  const all = allTransformations(natal, ws, scopes).filter((t) => t.starName !== "—");
  const byStar = new Map<string, TransformationRecord[]>();
  all.forEach((t) => byStar.set(t.starName, [...(byStar.get(t.starName) ?? []), t]));
  const multi = [...byStar.entries()].filter(([, ts]) => new Set(ts.map((t) => t.sourceScope)).size > 1);
  sections.push({
    id: "interactions",
    title: { zh: "11. 符号层间交会", en: "11. Cross-layer symbolic interactions" },
    statements: multi.length
      ? multi.map(([star, ts]) => ({
          id: `int:${star}`, ruleId: "R.MUTAGEN.MULTIPLE", category: "calculated" as const,
          refs: { positionIds: [ts[0].targetPositionId].filter((x): x is string => !!x), starIds: [ts[0].starId].filter((x): x is string => !!x) },
          text: same({ zh: `${star}：${ts.map((t) => SCOPE_META[t.sourceScope].zh + "化" + t.type).join(" + ")}（分别记录，不抵消、不加倍）。`, en: `${starEn(star)}: ${ts.map((t) => SCOPE_META[t.sourceScope].en + " " + t.type).join(" + ")} (recorded separately; no cancellation, no doubling).` }),
        }))
      : [{ id: "int:none", ruleId: "FACT.NONE", category: "calculated" as const, refs: { positionIds: [], starIds: [] }, text: same({ zh: "本命、大限、流年之间没有同一颗星被多层四化的情况。", en: "No star carries transformations from more than one of natal / decadal / yearly." }) }],
  });

  sections.push({
    id: "limits",
    title: { zh: "12. 解读局限", en: "12. Interpretation limitations" },
    statements: [{ id: "lim", ruleId: "META.LIMITS", category: "analogy", refs: { positionIds: [], starIds: [] }, text: same({ zh: "以上事实由 iztro 确定性计算；解读句来自一般性传统象义模板。可复现的计算不代表预测效力；不应据此做出重要人生决定。各流派规则与解释不尽相同。", en: "Facts above are computed deterministically by iztro; interpretive sentences come from general traditional templates. Reproducible calculation is not predictive validity; do not base consequential decisions on it. Schools differ in rules and readings." }) }],
  });

  return sections;
}

export function reportToMarkdown(sections: ReportSection[], register: Register, lang: "zh" | "en"): string {
  const lines = [`# ${lang === "zh" ? "紫微读盘报告（符号系统演示）" : "Zi Wei chart reading (symbolic-system demonstration)"}`, ""];
  for (const s of sections) {
    lines.push(`## ${s.title[lang]}`, "");
    for (const st of s.statements) lines.push(`- ${st.text[register][lang]}  \`${st.ruleId}\``);
    lines.push("");
  }
  return lines.join("\n");
}
