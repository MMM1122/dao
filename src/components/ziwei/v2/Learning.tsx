"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useT, type Bilingual } from "@/lib/i18n";
import { Button, Tag } from "@/components/ui";
import { useZiweiWorkspace, type LayerId } from "@/stores/ziweiWorkspace";
import type { ZiweiChart } from "@/lib/engines/ziwei";
import {
  SCOPE_META, CATEGORY_META, relatedPositions, majorStarsAt, borrowedMajorStars, palaceDisplayName,
  type NatalModel, type Workspace, type ChartScope, type StarCategory,
} from "@/lib/engines/ziwei/adapter";
import { EARTHLY_BRANCHES } from "@/data/stars";
import { mulberry32, shuffle, hashSeed } from "@/lib/random/prng";
import { MutagenChip, Term, starName } from "./shared";

const LESSONS: Bilingual[] = [
  { zh: "1 · 什么是紫微命盘", en: "1 · What is a Zi Wei chart?" },
  { zh: "2 · 怎么读数字", en: "2 · How to read the numbers" },
  { zh: "3 · 星曜分类", en: "3 · Star categories" },
  { zh: "4 · 三方四正", en: "4 · Three-way relations" },
  { zh: "5 · 大限与流年", en: "5 · Decades and years" },
  { zh: "6 · 四化", en: "6 · The four transformations" },
  { zh: "7 · 完整读一张盘", en: "7 · Reading a complete chart" },
];

export function LearningMode({ chart, natal, ws }: { chart: ZiweiChart; natal: NatalModel; ws: Workspace | null }) {
  const { t, p, lang } = useT();
  const st = useZiweiWorkspace();
  const [lesson, setLesson] = useState(0);
  const [step, setStep] = useState(0);
  const [anim, setAnim] = useState<number | null>(null);
  const life = natal.positions.find((x) => x.natalKey === "soul")!;
  const body = natal.positions.find((x) => x.isBodyPalace) ?? null;
  const ensure = (...ids: LayerId[]) => ids.forEach((id) => !useZiweiWorkspace.getState().layers[id] && st.toggleLayer(id));
  const show = (pids: string[], starIds: string[] = [], label = "lesson") => {
    st.setHighlight({ positionIds: pids, starIds, label });
    if (pids[0]) st.select(pids[0]);
  };

  // Lesson 5 animation: natal → decadal → yearly → monthly
  const SEQ: ChartScope[] = ["natal", "decadal", "yearly", "monthly"];
  useEffect(() => {
    if (anim === null) return;
    st.setScope(SEQ[anim]);
    const id = window.setTimeout(() => setAnim(anim + 1 < SEQ.length ? anim + 1 : null), 1600);
    return () => window.clearTimeout(id);
  }, [anim]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = (c: StarCategory) => natal.positions.reduce((n, x) => n + x.stars.filter((s) => s.category === c).length, 0);
  const dec = ws?.contexts.decadal ?? null;
  const yr = ws?.contexts.yearly ?? null;

  const READING: { title: Bilingual; text: Bilingual; act: () => void }[] = [
    { title: { zh: "命宫与身宫", en: "Life and Body palaces" }, text: { zh: `命宫在 ${life.earthlyBranch}${body ? `，身宫在 ${body.earthlyBranch}（与${palaceDisplayName(body.natalName, "zh")}同位）` : ""}。`, en: `Life palace at ${life.earthlyBranch}${body ? `, Body palace at ${body.earthlyBranch} (with ${palaceDisplayName(body.natalName, "en")})` : ""}.` }, act: () => show([life.id, ...(body ? [body.id] : [])]) },
    { title: { zh: "命宫三方四正", en: "Life palace three-way relations" }, text: { zh: "连同对宫与两个三合宫一起看。", en: "Read it with its opposite and two trines." }, act: () => { ensure("sanfang"); st.setHighlight(null); st.select(life.id); } },
    { title: { zh: "主星及其他星曜", en: "Major and other stars" }, text: { zh: `命宫主星：${majorStarsAt(natal, life.id).map((s) => s.name).join("、") || "无（借对宫）"}。打开辅星、煞星图层查看其余星曜。`, en: `Life palace major stars: ${majorStarsAt(natal, life.id).map((s) => starName(s.name, s.nameEn, "en")).join(", ") || "none (borrow)"}. Turn on the auxiliary and malefic layers to see the rest.` }, act: () => { ensure("natalAux", "natalMalefic", "brightness"); show([life.id], majorStarsAt(natal, life.id).map((s) => s.id)); } },
    { title: { zh: "生年四化", en: "Birth-year transformations" }, text: { zh: `年干 ${natal.birthYearStem}：${natal.context.transformations.map((x) => x.starName + x.type).join("、")}。`, en: `Year stem ${natal.birthYearStem}: ${natal.context.transformations.map((x) => starName(x.starName, x.starNameEn, "en") + " " + x.type).join(", ")}.` }, act: () => { ensure("natalMutagen"); show(natal.context.transformations.map((x) => x.targetPositionId).filter((x): x is string => !!x), natal.context.transformations.map((x) => x.starId).filter((x): x is string => !!x)); } },
    { title: { zh: "大限结构", en: "Decadal structure" }, text: dec ? { zh: `${ws?.childhood ? "童限" : "大限"} ${dec.heavenlyStem}${dec.earthlyBranch}：大限命宫在 ${dec.lifePositionId ? natal.byId[dec.lifePositionId].earthlyBranch : "—"}，十二宫随之重排。`, en: `${ws?.childhood ? "Childhood period" : "Decade"} ${dec.heavenlyStem}${dec.earthlyBranch}: its Life palace is at ${dec.lifePositionId ? natal.byId[dec.lifePositionId].earthlyBranch : "—"}; all twelve roles are remapped.` } : { zh: "所选日期没有大限数据。", en: "No decadal data for the selected date." }, act: () => { ensure("decadalNames"); st.setScope("decadal"); if (dec?.lifePositionId) show([dec.lifePositionId]); } },
    { title: { zh: "大限四化", en: "Decadal transformations" }, text: dec ? { zh: `大限宫干 ${dec.heavenlyStem}：${dec.transformations.map((x) => x.starName + x.type).join("、")}。`, en: `Decadal stem ${dec.heavenlyStem}: ${dec.transformations.map((x) => starName(x.starName, x.starNameEn, "en") + " " + x.type).join(", ")}.` } : { zh: "—", en: "—" }, act: () => { ensure("decadalMutagen"); if (dec) show(dec.transformations.map((x) => x.targetPositionId).filter((x): x is string => !!x), dec.transformations.map((x) => x.starId).filter((x): x is string => !!x)); } },
    { title: { zh: "流年结构", en: "Yearly structure" }, text: yr ? { zh: `流年 ${yr.heavenlyStem}${yr.earthlyBranch}：流年命宫在 ${yr.lifePositionId ? natal.byId[yr.lifePositionId].earthlyBranch : "—"}。`, en: `Year ${yr.heavenlyStem}${yr.earthlyBranch}: its Life palace is at ${yr.lifePositionId ? natal.byId[yr.lifePositionId].earthlyBranch : "—"}.` } : { zh: "—", en: "—" }, act: () => { ensure("yearlyNames"); st.setScope("yearly"); if (yr?.lifePositionId) show([yr.lifePositionId]); } },
    { title: { zh: "流年四化", en: "Yearly transformations" }, text: yr ? { zh: `流年干 ${yr.heavenlyStem}：${yr.transformations.map((x) => x.starName + x.type).join("、")}。`, en: `Year stem ${yr.heavenlyStem}: ${yr.transformations.map((x) => starName(x.starName, x.starNameEn, "en") + " " + x.type).join(", ")}.` } : { zh: "—", en: "—" }, act: () => { ensure("yearlyMutagen"); if (yr) show(yr.transformations.map((x) => x.targetPositionId).filter((x): x is string => !!x), yr.transformations.map((x) => x.starId).filter((x): x is string => !!x)); } },
    { title: { zh: "整合与局限", en: "Integration and limitations" }, text: { zh: "传统读法把以上各层合看。这里能做的是把每一步的依据摊开——但计算正确不代表能预测现实。", en: "Traditional reading combines all layers above. What this tool can do is lay out the evidence for each step — correct computation still does not predict reality." }, act: () => st.setHighlight(null) },
  ];

  return (
    <div className="space-y-3" data-testid="learning-mode">
      <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("课程", "Lessons")}>
        {LESSONS.map((l, i) => (
          <button key={i} type="button" role="tab" aria-selected={lesson === i} onClick={() => { setLesson(i); setStep(0); }} className={clsx("border px-2 py-1 text-[11px]", lesson === i ? "border-lemon text-lemon" : "border-line text-ink2 hover:text-ink")} data-testid={`lesson-${i + 1}`}>
            {i + 1}
          </button>
        ))}
      </div>
      <h3 className="font-serif text-base text-ink">{p(LESSONS[lesson])}</h3>

      {lesson === 0 && (
        <div className="space-y-2 text-xs leading-relaxed text-ink2">
          <p>{t("一张命盘由 12 个固定的物理位置组成（按地支命名），每个位置有一个宫名、若干星曜和一对天干地支。", "A chart consists of 12 fixed physical positions (named by earthly branch); each has a palace name, some stars and a stem-branch pair.")}</p>
          <ul className="space-y-1">
            {(["lifePalace", "soulStar", "bodyPalace", "bodyStar", "bureau", "stemBranch"] as const).map((k) => <li key={k}>· <Term term={k}>{t({ lifePalace: "命宫", soulStar: "命主", bodyPalace: "身宫", bodyStar: "身主", bureau: "五行局", stemBranch: "天干地支" }[k], { lifePalace: "Life palace", soulStar: "Soul star", bodyPalace: "Body palace", bodyStar: "Body star", bureau: "Bureau", stemBranch: "Stems & branches" }[k])}</Term></li>)}
          </ul>
          <p className="border-l-2 border-gold/60 pl-2"><span className="text-ink">{t("别混淆", "Don't confuse")}</span>：{t(`命宫（位置，本盘在 ${life.earthlyBranch}）≠ 命主（一颗星，本盘为 ${chart.soulStar.zh}）；身宫（位置${body ? `，本盘在 ${body.earthlyBranch}` : ""}）≠ 身主（一颗星，本盘为 ${chart.bodyStar.zh}）。`, `Life palace (a position; here ${life.earthlyBranch}) ≠ Soul star (a star; here ${chart.soulStar.en}); Body palace (a position${body ? `; here ${body.earthlyBranch}` : ""}) ≠ Body star (a star; here ${chart.bodyStar.en}).`)}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => show([life.id])} data-testid="lesson-show-life">{t("指出命宫", "Show Life palace")}</Button>
            {body && <Button size="sm" onClick={() => show([body.id])}>{t("指出身宫", "Show Body palace")}</Button>}
          </div>
        </div>
      )}

      {lesson === 1 && (
        <div className="space-y-2 text-xs leading-relaxed text-ink2">
          <p>{t("盘上的每个数字都可以点开解释：", "Every number on the chart can be clicked for an explanation:")}</p>
          <ul className="space-y-1.5">
            <li>· <Term term="decadalRange">{t("大限年龄范围", "Decadal age range")}</Term> — {t(`例如命宫下方的 ${life.decadalRange.join("–")}`, `e.g. ${life.decadalRange.join("–")} under the Life palace`)}</li>
            <li>· <Term term="smallLimitAges">{t("小限年龄", "Small-limit ages")}</Term> — {t(`命宫：${life.ages.slice(0, 4).join("、")}…`, `Life palace: ${life.ages.slice(0, 4).join(", ")}…`)}</li>
            <li>· <Term term="yearly">{t("流年年份", "Selected year")}</Term> {ws?.date?.slice(0, 4) ?? "—"} · <Term term="nominalAge">{t("虚岁", "nominal age")}</Term> {ws?.nominalAge ?? "—"} · <Term term="chronoAge">{t("周岁", "chronological age")}</Term> {ws?.chronologicalAge ?? "—"}</li>
            <li>· <Term term="palaceIndex">{t("宫位索引", "Palace index")}</Term> — {t(`命宫 = ${life.index}`, `Life palace = ${life.index}`)}</li>
            <li>· <Term term="starCount">{t("星曜数量", "Star count")}</Term> — {t(`命宫有 ${life.stars.length} 颗`, `Life palace lists ${life.stars.length}`)}</li>
          </ul>
          <Button size="sm" onClick={() => show([life.id])}>{t("在盘上看命宫的数字", "Look at the Life palace numbers")}</Button>
        </div>
      )}

      {lesson === 2 && (
        <div className="space-y-2 text-xs leading-relaxed text-ink2">
          <table className="w-full border-collapse">
            <tbody>
              {(["major", "auxiliary", "malefic", "misc"] as StarCategory[]).map((c) => (
                <tr key={c} className="border-t border-line"><td className="py-1 text-ink">{p(CATEGORY_META[c])}</td><td className="font-mono">{counts(c)}</td><td>{t({ major: "十四主星，读盘的骨架", auxiliary: "六吉星（吉星）+ 禄存、天马", malefic: "六煞星", misc: "杂曜、桃花、解神等" }[c], { major: "the fourteen major stars — the skeleton", auxiliary: "six auspicious + Lu Cun, Tian Ma", malefic: "six malefic stars", misc: "minor, peach-blossom, helper stars" }[c])}</td></tr>
              ))}
            </tbody>
          </table>
          <p><Term term="brightness">{t("庙旺利陷", "Brightness")}</Term>{t("：同一颗星在不同地支“得地”程度不同。", ": the same star sits better or worse in different branches.")}</p>
          <p className="border-l-2 border-gold/60 pl-2">{t("“吉”不总是好，“煞”不总是坏：它们是传统分类名称。传统上吉星也可能带来依赖或安逸，煞星也可能代表动力与决断；最终要看组合与语境。", '"Auspicious" is not always good and "malefic" not always bad: they are traditional class names. Tradition notes auspicious stars can bring complacency and malefic stars can signify drive; context decides.')}</p>
          <Button size="sm" onClick={() => st.applyPreset("traditional")}>{t("打开传统图层预设", "Apply the Traditional layer preset")}</Button>
        </div>
      )}

      {lesson === 3 && (
        <div className="space-y-2 text-xs leading-relaxed text-ink2">
          <p>{t("选一个宫位，自动高亮它的对宫（◇）和两个三合宫（△）：", "Pick a palace to highlight its opposite (◇) and two trines (△):")}</p>
          <div className="grid grid-cols-6 gap-1">
            {natal.positions.slice().sort((a, b) => EARTHLY_BRANCHES.indexOf(a.earthlyBranch) - EARTHLY_BRANCHES.indexOf(b.earthlyBranch)).map((x) => (
              <button key={x.id} type="button" onClick={() => { ensure("sanfang"); st.setHighlight(null); st.select(x.id); }} className={clsx("border py-1 font-serif", st.selected === x.id ? "border-lemon text-lemon" : "border-line text-ink hover:border-gold")} data-testid={`lesson4-${x.earthlyBranch}`}>
                {x.earthlyBranch}
              </button>
            ))}
          </div>
          {st.selected && (() => {
            const r = relatedPositions(natal, st.selected!);
            return <p>{[r.self, r.opposite, ...r.trines].map((id, k) => `${["本宫", "对宫", "三合", "三合"][k]}·${natal.byId[id].earthlyBranch}${palaceDisplayName(natal.byId[id].natalName, lang)}`).join("  ")}</p>;
          })()}
          <p>{t("为什么单看一宫不完整？传统认为对宫与三合宫的星曜会“照”入本宫，共同构成这个领域的完整画面。", "Why is one palace incomplete? Tradition holds that stars in the opposite and trine palaces 'shine into' it, together forming the full picture for that domain.")}</p>
          {st.selected && majorStarsAt(natal, st.selected).length === 0 && <p className="border-l-2 border-gold/60 pl-2">{t(`此宫无主星，可“借对宫主星”参看：${borrowedMajorStars(natal, st.selected).map((s) => s.name).join("、")}（不改变实际位置）。`, `No major star here; tradition may borrow the opposite's: ${borrowedMajorStars(natal, st.selected).map((s) => starName(s.name, s.nameEn, "en")).join(", ")} (placements unchanged).`)}</p>}
        </div>
      )}

      {lesson === 4 && (
        <div className="space-y-2 text-xs leading-relaxed text-ink2">
          <div className="flex items-center gap-1 font-mono text-[11px]">
            {SEQ.map((s, i) => (
              <span key={s} className={clsx("border px-1.5 py-0.5", st.activeScope === s ? "border-lemon text-lemon" : "border-line")}>{t(SCOPE_META[s].zh, SCOPE_META[s].en)}{i < SEQ.length - 1 ? " →" : ""}</span>
            ))}
          </div>
          <Button size="sm" onClick={() => { st.setLabelMode("natal+active"); setAnim(0); }} disabled={anim !== null} data-testid="lesson5-animate">▶ {t("演示：本命 → 大限 → 流年 → 流月", "Animate: natal → decade → year → month")}</Button>
          <p>{t("观察：星曜不动；亮框（该层命宫）在物理位置之间移动；每宫下方的宫名随层切换。这就是", "Watch: stars stay put; the bright frame (that layer's Life palace) moves between positions; the names under each palace change with the layer. This is ")}<Term term="remap">{t("宫位重排", "palace remapping")}</Term>。</p>
          <p><Term term="decadal">{t("大限", "Decade")}</Term>{t("十年一换；", " changes every ten years; ")}<Term term="yearly">{t("流年", "the year")}</Term>{t("命宫落在当年地支；", "'s Life palace sits on that year's branch; ")}<Term term="age">{t("小限", "the small limit")}</Term>{t("跟虚岁走。", " follows nominal age.")}</p>
        </div>
      )}

      {lesson === 5 && (
        <div className="space-y-2 text-xs leading-relaxed text-ink2">
          {(["natal", "decadal", "yearly"] as ChartScope[]).map((s) => {
            const ctx = s === "natal" ? natal.context : ws?.contexts[s as "decadal" | "yearly"];
            return (
              <div key={s} className="border-t border-line pt-1.5">
                <div className="text-ink">{t(SCOPE_META[s].mutagenLabel.zh, SCOPE_META[s].mutagenLabel.en)} · {t("天干", "stem")} {s === "natal" ? natal.birthYearStem : ctx?.heavenlyStem}</div>
                <div>{ctx?.transformations.map((x) => <span key={x.id} className="mr-2">{starName(x.starName, x.starNameEn, lang)}<MutagenChip type={x.type} scope={x.sourceScope} /></span>)}</div>
              </div>
            );
          })}
          <p>{t("生年四化终身不变；运限四化随大限宫干、流年干等变化。", "Birth-year transformations are fixed for life; period transformations change with the decadal palace stem, year stem and so on.")} <Term term="flying">{t("宫干飞化", "Palace-stem flights")}</Term>{t("见“系统架构”视图。", " appear in the System Architecture view.")}</p>
          <Button size="sm" onClick={() => { ensure("natalMutagen", "decadalMutagen", "yearlyMutagen"); }}>{t("打开三层四化图层", "Show all three transformation layers")}</Button>
        </div>
      )}

      {lesson === 6 && (
        <div className="space-y-3 text-xs leading-relaxed text-ink2">
          <ol className="space-y-1">
            {READING.map((r, i) => (
              <li key={i}>
                <button type="button" onClick={() => { setStep(i); r.act(); }} className={clsx("w-full border-l-2 py-1 pl-2 text-left", step === i ? "border-lemon text-ink" : "border-line hover:text-ink")} data-testid={`reading-step-${i + 1}`}>
                  <span className="font-mono text-[10px] text-ink2">{i + 1}.</span> {p(r.title)}
                  {step === i && <span className="mt-0.5 block text-ink2">{p(r.text)}</span>}
                </button>
              </li>
            ))}
          </ol>
          <Practice natal={natal} ws={ws} />
        </div>
      )}
      <p className="flex items-center gap-2 border-t border-line pt-2 text-[10.5px] text-ink2"><Tag kind="traditional" />{t("课程使用虚构示例命盘。", "Lessons use a fictional example chart.")}</p>
    </div>
  );
}

/* ───────── Practice questions generated from verified chart facts ───────── */
function Practice({ natal, ws }: { natal: NatalModel; ws: Workspace | null }) {
  const { t, lang } = useT();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const qs = useMemo(() => {
    const rng = mulberry32(hashSeed(natal.birthSolar));
    const branches = natal.positions.map((p) => p.earthlyBranch);
    const life = natal.positions.find((p) => p.natalKey === "soul")!;
    const opts = (correct: string, pool: string[]) => shuffle([correct, ...shuffle([...new Set(pool)].filter((x) => x !== correct), rng).slice(0, 3)], rng);
    const out: { q: Bilingual; options: string[]; correct: string; why: Bilingual; kind: "branch" | "palace" | "star" }[] = [];
    out.push({ q: { zh: "这张盘的命宫在哪个地支？", en: "On which branch is this chart's Life palace?" }, options: opts(life.earthlyBranch, branches), correct: life.earthlyBranch, kind: "branch", why: { zh: `iztro 计算命宫在 ${life.earthlyBranch}。`, en: `iztro places the Life palace on ${life.earthlyBranch}.` } });
    const opp = natal.byId[relatedPositions(natal, life.id).opposite];
    out.push({ q: { zh: "命宫的对宫是哪个本命宫？", en: "Which natal palace is opposite the Life palace?" }, options: opts(opp.natalName, natal.positions.map((p) => p.natalName)), correct: opp.natalName, kind: "palace", why: { zh: "对宫 = 相隔六位（index + 6）。", en: "Opposite = six positions away (index + 6)." } });
    const ji = natal.context.transformations.find((x) => x.type === "忌")!;
    const majors = Object.values(natal.starIndex).filter((s) => s.category === "major" || s.category === "auxiliary").map((s) => s.name);
    out.push({ q: { zh: "生年化忌落在哪颗星上？", en: "Which star carries the birth-year Ji?" }, options: opts(ji.starName, majors), correct: ji.starName, kind: "star", why: { zh: `年干 ${natal.birthYearStem} 查四化表：${ji.starName}化忌。`, en: `Year stem ${natal.birthYearStem} → ${ji.starName} Ji.` } });
    if (ws?.contexts.decadal?.lifePositionId) {
      const d = natal.byId[ws.contexts.decadal.lifePositionId];
      out.push({ q: { zh: "在所选日期，大限命宫位于哪个物理位置？", en: "At the selected date, which physical position is the decadal Life palace?" }, options: opts(d.earthlyBranch, branches), correct: d.earthlyBranch, kind: "branch", why: { zh: "来自 iztro horoscope().decadal.index。", en: "From iztro horoscope().decadal.index." } });
    }
    const empty = natal.positions.find((p) => majorStarsAt(natal, p.id).length === 0);
    if (empty) {
      const o = natal.byId[relatedPositions(natal, empty.id).opposite];
      out.push({ q: { zh: `${empty.earthlyBranch}位（${palaceDisplayName(empty.natalName, "zh")}）没有主星，传统上借哪个宫的主星？`, en: `${empty.earthlyBranch} (${palaceDisplayName(empty.natalName, "en")}) has no major star. Which palace's stars are traditionally borrowed?` }, options: opts(o.natalName, natal.positions.map((p) => p.natalName)), correct: o.natalName, kind: "palace", why: { zh: "借对宫主星；借来的星不改变实际位置。", en: "Borrow from the opposite palace; borrowed stars do not move." } });
    }
    return out;
  }, [natal, ws]);

  return (
    <div className="space-y-3 border-t border-line pt-3" data-testid="practice">
      <h4 className="font-serif text-sm text-ink">{t("练习（由本盘事实生成）", "Practice (generated from this chart's facts)")}</h4>
      {qs.map((q, i) => (
        <fieldset key={i} className="space-y-1">
          <legend className="text-ink">{i + 1}. {q.q[lang]}</legend>
          <div className="flex flex-wrap gap-1">
            {q.options.map((o) => {
              const chosen = answers[i] === o;
              const done = answers[i] !== undefined;
              return (
                <button key={o} type="button" disabled={done} onClick={() => setAnswers((a) => ({ ...a, [i]: o }))} className={clsx("border px-2 py-0.5 font-serif", done && o === q.correct ? "border-lemon text-lemon" : chosen ? "border-danger text-danger" : "border-line text-ink hover:border-gold")} data-testid={`practice-${i}-${o}`} data-correct={o === q.correct ? "true" : undefined}>
                  {q.kind === "palace" ? palaceDisplayName(o, lang) : q.kind === "star" ? starName(o, o, lang) : o}{done && o === q.correct ? " ✓" : chosen ? " ✕" : ""}
                </button>
              );
            })}
          </div>
          {answers[i] !== undefined && <p className="text-ink2" data-testid={`practice-why-${i}`}>{answers[i] === q.correct ? t("正确。", "Correct. ") : t("再看看。", "Not quite. ")}{q.why[lang]}</p>}
        </fieldset>
      ))}
      <Button size="sm" variant="ghost" onClick={() => setAnswers({})}>{t("重做", "Reset answers")}</Button>
    </div>
  );
}
