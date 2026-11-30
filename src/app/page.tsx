"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Observatory } from "@/components/visualization/Observatory";
import { LABS } from "@/data/labs";
import { useT } from "@/lib/i18n";
import { Tag } from "@/components/ui";

const LAYERS = [
  { n: 5, zh: "能动", en: "Agency", dzh: "选择、干预、学习", den: "Choice, intervention, learning", href: "/lab/agency" },
  { n: 4, zh: "经验", en: "Experience", dzh: "观察与解释", den: "Observations and interpretations", href: "/lab/cognition" },
  { n: 3, zh: "运行时", en: "Runtime", dzh: "时间上下文与状态转移", den: "Temporal contexts and transitions", href: "/lab/runtime" },
  { n: 2, zh: "符号表示", en: "Symbolic Representation", dzh: "宫位、星曜、卦象、图", den: "Palaces, stars, hexagrams, graphs", href: "/lab/iching" },
  { n: 1, zh: "初始化", en: "Initialization", dzh: "输入、符号规则、配置", den: "Inputs, symbolic rules, configuration", href: "/lab/ziwei" },
];

export default function Home() {
  const { t, p } = useT();
  const reduce = useReducedMotion();
  const fade = (d = 0) => (reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay: d } });

  return (
    <div className="lab-grid">
      {/* Hero */}
      <section className="mx-auto grid max-w-[1400px] items-center gap-6 px-4 pb-10 pt-10 md:px-8 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
        <div className="order-2 lg:order-1">
          <motion.div {...fade(0)} className="font-mono text-[11px] tracking-[0.4em] text-ink2">
            A COMPUTATIONAL PHILOSOPHY LAB
          </motion.div>
          <motion.h1 {...fade(0.1)} className="mt-4 font-serif leading-none text-ink">
            <span className="block text-6xl tracking-[0.18em] md:text-8xl">未定</span>
            <span className="mt-3 block text-3xl tracking-[0.32em] text-ink2 md:text-5xl">
              <span aria-hidden className="mr-3 text-gold">·</span>UNDEFINED
            </span>
          </motion.h1>
          <motion.p {...fade(0.25)} className="mt-6 font-serif text-xl text-gold md:text-2xl">
            初始条件已定，未来仍待求解。
          </motion.p>
          <motion.p {...fade(0.35)} className="mt-2 font-serif text-lg text-ink2">
            The future remains undefined.
          </motion.p>
          <motion.p {...fade(0.45)} className="mt-6 max-w-xl text-sm leading-relaxed text-ink2">
            {t(
              "在命运与能动性之间的空间里做实验。这里把易经、五行与紫微斗数呈现为可检视的状态空间、有向图与规则引擎，再用动力系统、决策模拟与认知实验，追问规则、不确定性与选择如何共存。",
              "Explore the space between fate and agency. The I Ching, Wu Xing and Zi Wei Dou Shu appear here as inspectable state spaces, directed graphs and rule engines — then dynamical systems, decision simulations and cognitive experiments ask how rules, uncertainty and choice coexist.",
            )}
          </motion.p>
          <motion.div {...fade(0.55)} className="mt-8 flex flex-wrap gap-3">
            <Link href="/lab/iching" className="inline-flex h-11 items-center border border-lemon bg-lemon-soft px-5 text-sm text-lemon transition-colors hover:bg-lemon/20" data-testid="enter-lab">
              {t("进入实验室", "Enter the Laboratory")} →
            </Link>
            <Link href="/about" className="inline-flex h-11 items-center border border-line px-5 text-sm text-ink transition-colors hover:border-gold hover:text-gold">
              {t("探索其哲学", "Explore the Philosophy")}
            </Link>
          </motion.div>
        </div>
        <div className="order-1 lg:order-2">
          <Observatory />
        </div>
      </section>

      {/* Manifesto */}
      <section className="border-y border-line bg-bg2/50">
        <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-16 md:px-8 lg:grid-cols-[1fr_2fr]">
          <div>
            <div className="font-mono text-[10px] tracking-[0.35em] text-ink2">MANIFESTO · 宣言</div>
            <h2 className="mt-3 font-serif text-3xl text-ink">{t("规则不是判决。", "A rule is not a verdict.")}</h2>
          </div>
          <div className="grid gap-6 text-sm leading-relaxed text-ink2 md:grid-cols-2">
            <p>
              {t(
                "规则可以被精确执行：同样的输入，传统算法会给出同样的命盘。可复现的计算并不等于预测的效力——准确地计算一套符号系统，并不能证明它能预测人生。",
                "Rules can be executed exactly: the same input yields the same traditional chart. But reproducible computation is not predictive validity — computing a symbolic system correctly does not show that it predicts a life.",
              )}
            </p>
            <p>
              {t(
                "不确定性不是噪声的同义词。在动力系统中，微小差异会放大；在能动体模型中，同一组外部随机性下，不同的选择会走向不同的轨迹。",
                "Uncertainty is not just noise. In dynamical systems small differences amplify; in agent models, under the same external randomness, different choices lead to different trajectories.",
              )}
            </p>
            <p>
              {t(
                "环境有分量。约束、支持、冲击与机会塑造可能性的边界，但边界之内仍有空间。",
                "Environment matters. Constraints, support, shocks and opportunities shape the boundary of the possible — and inside that boundary there is still room.",
              )}
            </p>
            <p>
              {t(
                "解释本身就是行动的一部分。人们如何理解一段预言，会改变他们的行为，而行为又反过来改变结果。本实验室邀请你检视每一步，而不是相信任何一步。",
                "Interpretation is part of action. How we read a prophecy changes what we do, and what we do changes the outcome. This lab invites you to inspect every step — not to trust any of them.",
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Layers */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 md:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.35em] text-ink2">ARCHITECTURE · 五层结构</div>
            <h2 className="mt-3 font-serif text-2xl text-ink">{t("一个现代的计算类比", "A modern computational analogy")}</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Tag kind="analogy" />
            <Tag kind="speculative" />
          </div>
        </div>
        <ol className="divide-y divide-line border-y border-line">
          {LAYERS.map((l) => (
            <li key={l.n}>
              <Link href={l.href} className="group grid grid-cols-[3rem_1fr] items-baseline gap-4 py-4 transition-colors hover:bg-lemon-soft md:grid-cols-[4rem_14rem_1fr]">
                <span className="font-mono text-xs text-ink2">L{l.n}</span>
                <span className="font-serif text-lg text-ink group-hover:text-lemon">{t(l.zh, l.en)}</span>
                <span className="col-start-2 text-sm text-ink2 md:col-start-auto">{t(l.dzh, l.den)}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-3xl text-xs leading-relaxed text-ink2">
          {t(
            "这只是一个类比：本项目并不主张宇宙在字面意义上是一台计算机，也不主张传统占卜体系已获科学验证。整个应用用标签区分：传统规则、数学模型、创意类比、实证研究与思辨哲学。",
            "This is an analogy only: the project does not claim the universe is literally a computer, nor that traditional divination systems are scientifically validated. Throughout the app, labels separate Traditional Rules, Mathematical Models, Creative Analogies, Empirical Research and Speculative Philosophy.",
          )}
        </p>
      </section>

      {/* Labs */}
      <section className="mx-auto max-w-[1400px] px-4 pb-8 md:px-8">
        <div className="mb-8">
          <div className="font-mono text-[10px] tracking-[0.35em] text-ink2">LABORATORIES · 七个实验室</div>
        </div>
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {LABS.map((lab, i) => (
            <Link key={lab.id} href={lab.href} className={`group flex min-h-[220px] flex-col bg-bg p-6 transition-colors hover:bg-bg2 ${i === LABS.length - 1 && LABS.length % 3 === 1 ? "sm:col-span-2 lg:col-span-3" : ""}`} data-testid={`lab-card-${lab.id}`}>
              <div className="flex items-start justify-between">
                <span className="font-mono text-[10px] tracking-[0.3em] text-ink2">0{i + 1} · {p(lab.layer)}</span>
                <span aria-hidden className="font-serif text-3xl text-ink2/50 transition-colors group-hover:text-lemon">{lab.glyph}</span>
              </div>
              <h3 className="mt-6 font-serif text-xl text-ink">{p(lab.name)}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink2">{p(lab.blurb)}</p>
              <span className="mt-auto pt-4 text-xs text-gold opacity-70 group-hover:opacity-100">{t("进入", "Enter")} →</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
