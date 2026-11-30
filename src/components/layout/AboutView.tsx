"use client";

import { LabShell } from "@/components/layout/LabShell";
import { Panel, Tag, type Epistemic } from "@/components/ui";
import { useT, type Bilingual } from "@/lib/i18n";
import { REFERENCES } from "@/data/references";

const CATEGORIES: { kind: Epistemic; d: Bilingual }[] = [
  { kind: "traditional", d: { zh: "按选定的传统规则可复现地计算出的结果（如 iztro 排出的命盘、三钱法的概率结构）。", en: "Reproducible outputs from selected traditional rules (e.g. an iztro chart, the three-coin probabilities)." } },
  { kind: "model", d: { zh: "明确写出方程与假设的示意性计算模型（五行动力学、能动体模拟）。", en: "Explicitly defined illustrative models with stated equations and assumptions (Wu Xing dynamics, agent simulation)." } },
  { kind: "analogy", d: { zh: "把传统概念映射为计算概念的修辞（变爻 ≈ 比特翻转，化忌 ≈ 约束）。帮助理解，不是等价。", en: "Rhetorical mappings from traditional to computational concepts (changing line ≈ bit flip, Ji ≈ constraint). Aids to understanding, not equivalences." } },
  { kind: "empirical", d: { zh: "需要真实数据与合适研究方法的结论。本应用只提供演示，从不编造数据。", en: "Claims that require real data and appropriate methods. The app offers demonstrations only and never fabricates data." } },
  { kind: "speculative", d: { zh: "关于决定论、自由与解释的开放问题。", en: "Open questions about determinism, freedom and interpretation." } },
];

const GLOSSARY: { term: Bilingual; d: Bilingual }[] = [
  { term: { zh: "状态机", en: "State machine" }, d: { zh: "系统在有限个状态之间按规则转移。六十四卦 + 变爻规则就是一个状态机。", en: "A system that moves between a finite set of states by rules. 64 hexagrams + changing-line rules form one." } },
  { term: { zh: "有向图", en: "Directed graph" }, d: { zh: "节点与带方向的边。五行的生克、宫位之间的飞化都可以画成有向图。", en: "Nodes and arrows. Wu Xing relations and palace-stem flights can both be drawn as digraphs." } },
  { term: { zh: "反馈回路", en: "Feedback loop" }, d: { zh: "输出回流成为输入。正反馈放大变化，负反馈抑制变化。", en: "Output flows back as input. Positive feedback amplifies, negative feedback dampens." } },
  { term: { zh: "符号 AI", en: "Symbolic AI" }, d: { zh: "用显式符号与规则进行推理的人工智能传统（相对于从数据中学习的统计方法）。", en: "The AI tradition that reasons with explicit symbols and rules (as opposed to statistical learning from data)." } },
  { term: { zh: "规则引擎", en: "Rule engine" }, d: { zh: "把一组 if-then 规则应用于输入、产出结构化结果的程序。排盘就是这样一个过程。", en: "A program that applies if-then rules to inputs and produces structured output — as chart casting does." } },
  { term: { zh: "信息表示", en: "Information representation" }, d: { zh: "同一信息可有多种编码。阴阳作 0/1 是一种选择，换个约定结论不变、名字会变。", en: "The same information has many encodings. Yin/yang as 0/1 is one choice; change the convention and the labels change, not the structure." } },
  { term: { zh: "动力系统", en: "Dynamical system" }, d: { zh: "用微分或差分方程描述状态随时间演化。关注平衡点、稳定性、振荡与分岔。", en: "State evolving by differential or difference equations. Focus: equilibria, stability, oscillation, bifurcation." } },
  { term: { zh: "反事实推理", en: "Counterfactual reasoning" }, d: { zh: "“如果当时选了另一个，会怎样？”——在保持其他条件不变时比较两个世界。", en: "\"What if I had chosen otherwise?\" — comparing two worlds with everything else held fixed." } },
  { term: { zh: "自适应能动体", en: "Adaptive agent" }, d: { zh: "根据反馈修改自身行为策略的能动体。", en: "An agent that modifies its own policy from feedback." } },
  { term: { zh: "蒙特卡洛模拟", en: "Monte Carlo simulation" }, d: { zh: "用大量随机重复运行估计结果的分布。", en: "Estimating a distribution of outcomes by many randomised runs." } },
  { term: { zh: "决定论", en: "Determinism" }, d: { zh: "每个状态都由先前状态加规律完全决定的观点。", en: "The view that every state is fixed by prior states plus laws." } },
  { term: { zh: "相容论", en: "Compatibilism" }, d: { zh: "认为决定论与有意义的自由意志 / 道德责任可以共存的立场。", en: "The position that determinism and meaningful free will / moral responsibility can coexist." } },
  { term: { zh: "人的能动性", en: "Human agency" }, d: { zh: "基于理由、目标与反馈而行动的能力——无论形而上学如何定论，它在实践中都起作用。", en: "The capacity to act on reasons, goals and feedback — practically operative whatever the metaphysics." } },
  { term: { zh: "认知偏差", en: "Cognitive biases" }, d: { zh: "系统性的判断偏离，如巴纳姆效应、确认偏误、框架效应。", en: "Systematic departures in judgment, e.g. the Barnum effect, confirmation bias, framing effects." } },
];

export function AboutView() {
  const { t, p } = useT();
  return (
    <LabShell
      index="∞"
      title={{ zh: "方法、哲学与局限", en: "Philosophy, Methodology & Limitations" }}
      subtitle={{
        zh: "未定是一座计算哲学实验室，而不是算命网站。它把传统符号系统当作可以被检视的规则与结构，再用模型与实验追问：规则、不确定性、环境与能动性如何共存？",
        en: "UNDEFINED is a computational philosophy lab, not a fortune-telling site. It treats traditional symbolic systems as inspectable rules and structures, then asks with models and experiments how rules, uncertainty, environment and agency coexist.",
      }}
      layer={{ zh: "元层", en: "Meta" }}
      tags={["speculative", "analogy"]}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel kicker="EPISTEMIC LABELS" title={t("五种认识论标签", "Five epistemic labels")}>
          <ul className="space-y-3">
            {CATEGORIES.map((c) => (
              <li key={c.kind} className="flex gap-3 text-sm">
                <div className="w-40 shrink-0"><Tag kind={c.kind} /></div>
                <p className="text-ink2">{p(c.d)}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel kicker="INTEGRITY" title={t("科学诚信与隐私", "Scientific integrity & privacy")}>
          <div className="prose-lab text-sm text-ink2">
            <ul>
              <li>{t("准确计算一个符号系统并不能证明它的预测效力。", "Accurately computing a symbolic system does not establish its predictive validity.")}</li>
              <li>{t("本应用不声称占星或命理能以科学准确度预测性格、疾病、财富、职业或未来事件。已有的受控研究（例如 Carlson, 1985）并未支持这类预测。", "The app does not claim astrology or fate calculation predicts personality, illness, wealth, careers or events with scientific accuracy. Controlled studies (e.g. Carlson, 1985) have not supported such predictions.")}</li>
              <li>{t("不使用恐吓性语言，不给出宿命论建议，不建议仅依据命盘做重大决定。", "No fear-based language, no fatalistic advice, and no recommendation to make consequential decisions from a chart alone.")}</li>
              <li>{t("所有出生信息与实验记录默认留在本浏览器：不使用分析服务，不放入 URL，没有服务器日志，不调用任何第三方 API。紫微输入只保存在内存中，存入笔记需明确同意。", "All birth data and experiment records stay in this browser by default: no analytics, nothing in URLs, no server logs, no third-party APIs. Zi Wei input is kept in memory only; saving it to the notebook requires explicit opt-in.")}</li>
              <li>{t("实验面板只显示真实记录的回答；从不生成虚构参与者。", "The dashboard shows only responses actually recorded; no fictional participants are ever generated.")}</li>
            </ul>
          </div>
        </Panel>
        <Panel kicker="ARCHITECTURE" title={t("五层计算类比", "The five-layer computational analogy")} className="lg:col-span-2">
          <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-ink2">{`Layer 5  ${t("能动", "Agency")}                 ${t("选择、干预、学习", "choice, intervention, learning")}          → /lab/agency
Layer 4  ${t("经验", "Experience")}             ${t("观察与解释", "observations and interpretations")}   → /lab/cognition
Layer 3  ${t("运行时", "Runtime")}               ${t("时间上下文与转移", "temporal contexts and transitions")}  → /lab/runtime
Layer 2  ${t("符号表示", "Symbolic Representation")} ${t("宫位、星曜、卦、图", "palaces, stars, hexagrams, graphs")}  → /lab/iching, /lab/wuxing
Layer 1  ${t("初始化", "Initialization")}         ${t("输入、符号规则、配置", "inputs, symbolic rules, configuration")} → /lab/ziwei`}</pre>
          <p className="mt-3 text-sm leading-relaxed text-ink2">
            {t("这是一个现代的计算类比。它不主张宇宙在字面上是一台计算机，也不主张传统占卜体系已被科学验证。它的用处在于：把“命”拆成可检视的层，问每一层里什么是给定的、什么是可变的。",
               "This is a modern computational analogy. It does not claim the universe is literally a computer, nor that traditional divination is scientifically validated. Its use: break \"fate\" into inspectable layers and ask, at each layer, what is given and what can change.")}
          </p>
        </Panel>
        <Panel kicker="METHOD" title={t("方法", "Methodology")}>
          <div className="prose-lab text-sm text-ink2">
            <h3>{t("易", "Yi")}</h3>
            <p>{t("阴=0、阳=1；第 k 爻存于第 k−1 位（初爻为最低位）；二进制自上而下显示。卦名与上下卦依《周易》传世本，经单元测试核对 64 卦唯一性与已知参照卦。", "Yin=0, yang=1; line k in bit k−1 (bottom line = LSB); binary displayed top-down. Names and trigram composition follow the received Zhou Yi and are unit-tested for uniqueness and known reference hexagrams.")}</p>
            <h3>{t("五行", "Wu Xing")}</h3>
            <p>{t("有界的五维 ODE，RK4 积分，正项带 (1−x) 因子、负项带 x 因子，使 [0,1]⁵ 正向不变。稳定性用数值雅可比与特征多项式求根。", "A bounded 5-D ODE with RK4; positive terms carry (1−x) and negative terms carry x so that [0,1]⁵ is forward-invariant. Stability via numerical Jacobian and characteristic-polynomial roots.")}</p>
            <h3>{t("紫微与运限", "Zi Wei & Runtime")}</h3>
            <p>{t("全部排盘与运限数据来自 iztro（固定版本，MIT 许可）。本应用不自行编造任何中间值；库未公开的中间值标为“不可用”。", "All chart and period data come from iztro (pinned, MIT). The app never fabricates intermediate values; those the library does not expose are marked unavailable.")}</p>
            <p>{t("紫微检视器把本命盘建成不可变的数据模型，所选日期只重新计算时间层（大限、小限、流年、流月）；图层开关只改变显示。各层四化分别记录，不覆盖、不抵消、不加倍。虚岁取自 iztro，周岁按公历生日计算；童限与出生前日期都会明确标出。解读句来自透明的规则模板，每一句都带规则编号、输入事实与来源。", "The Zi Wei Lab builds the natal chart as an immutable model; the selected date recomputes only the time layers (decade, small limit, year, month), and layer toggles change display only. Transformations are kept per layer — never overwritten, cancelled or doubled. Nominal age comes from iztro and chronological age from the Gregorian birthday; the childhood period and pre-birth dates are labelled explicitly. Interpretive sentences come from transparent rule templates, each carrying a rule id, input facts and source.")}</p>
            <h3>{t("能动性", "Agency")}</h3>
            <p>{t("确定性种子伪随机数；环境序列预先生成并由所有能动体共享；能动体内部随机性使用独立派生流，因此反事实回放严格保留外部随机性。", "Seeded PRNG; the environment sequence is pre-generated and shared by all agents; agent-internal randomness uses an independent derived stream, so counterfactual replay preserves external randomness exactly.")}</p>
            <h3>{t("认知", "Cognition")}</h3>
            <p>{t("随机分配、随机呈现顺序、事后揭示条件；只做描述统计并标注样本量与缺失值。", "Random assignment, randomised order, post-hoc reveal; descriptive statistics only, with sample size and missing values shown.")}</p>
          </div>
        </Panel>
        <Panel kicker="LIMITATIONS" title={t("已知局限", "Known limitations")}>
          <div className="prose-lab text-sm text-ink2">
            <ul>
              <li>{t("紫微：未实现真太阳时校正与时区换算；只支持 iztro 提供的两种安星流派。", "Zi Wei: no true-solar-time correction or time-zone conversion; only the two placement schools iztro provides.")}</li>
              <li>{t("运限：流日、流时已计算并可在 JSON 中查看，但盘面尚未提供对应图层。", "Periods: daily and hourly layers are computed and visible in the JSON, but have no chart layers yet.")}</li>
              <li>{t("紫微解读只覆盖宫位、主星、亮度、借星与四化等一般性传统规则，不做格局判断；各流派说法不一。", "Zi Wei interpretations cover only general rules (palaces, major stars, brightness, borrowing, transformations), not pattern (格局) readings; schools differ.")}</li>
              <li>{t("五行与能动体模型的方程与权重是演示性选择，换一套假设会得出不同行为。", "Equations and weights in the Wu Xing and agent models are illustrative choices; different assumptions give different behaviour.")}</li>
              <li>{t("认知实验的测量未经验证，样本仅来自单个浏览器。", "Cognition measures are unvalidated, and samples come from a single browser.")}</li>
              <li>{t("卦与星曜的文字是简短的原创概括，不能替代原典与注疏传统。", "Hexagram and star texts are short original summaries; they do not replace the classics and their commentaries.")}</li>
            </ul>
          </div>
        </Panel>
        <Panel kicker="CONCEPTS" title={t("概念入门", "Concept primer")} className="lg:col-span-2">
          <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
            {GLOSSARY.map((g) => (
              <div key={g.term.en}>
                <dt className="font-serif text-sm text-ink">{p(g.term)}</dt>
                <dd className="mt-0.5 text-xs leading-relaxed text-ink2">{p(g.d)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel kicker="REFERENCES" title={t("参考文献", "References")} className="lg:col-span-2">
          <ol className="space-y-2 text-xs leading-relaxed text-ink2">
            {REFERENCES.map((r) => (
              <li key={r.id} className="flex gap-3">
                <span className="w-20 shrink-0 font-mono text-[10px] uppercase text-ink2/70">{r.topic}</span>
                <span>
                  {r.cite}{" "}
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noreferrer noopener" className="text-gold underline-offset-2 hover:underline">
                      {r.url.replace(/^https:\/\//, "")}
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </LabShell>
  );
}
