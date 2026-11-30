"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";
import { Tag, type Epistemic } from "@/components/ui";

const AREAS = [
  { href: "/lab/civilization/models", zh: "文明演化", en: "Civilization Evolution", dzh: "线性、循环、螺旋与分支：四种关于历史的数学草图，以及文明记忆。", den: "Linear, cyclical, spiral and branching sketches of history, plus civilization memory.", node: "spiral" },
  { href: "/lab/civilization/dynamics", zh: "文明动力学", en: "Civilization Dynamics", dzh: "14 维状态向量、12 阶段时间步、可检视的调试器与日志。", den: "A 14-dimensional state vector, a 12-stage tick, an inspectable debugger and logs.", node: "resources" },
  { href: "/lab/civilization/recurrence", zh: "历史复现", en: "Historical Recurrence", dzh: "复现图：相似的状态不等于相同的事件。", den: "Recurrence plots: similar states are not identical events.", node: "knowledge" },
  { href: "/lab/civilization/power", zh: "权力分布", en: "Power Distribution", dzh: "五个权力维度、集中度指标与可开关的权力积累反馈。", den: "Five power dimensions, concentration metrics and switchable accumulation feedback.", node: "power" },
  { href: "/lab/civilization/narrative", zh: "叙事与信息", en: "Narrative & Information", dzh: "信息网络扩散与议程设置实验：谁决定哪些选项可见。", den: "Information diffusion and an agenda-setting experiment: who decides which options are visible.", node: "information" },
  { href: "/lab/civilization/governance", zh: "治理与集体决策", en: "Governance & Collective Decisions", dzh: "同一社会、同样资源，不同的决策规则与评价权重。", den: "Same society, same resources: different decision rules and evaluation weights.", node: "institutions" },
  { href: "/lab/civilization/ai", zh: "AI 与文明", en: "AI & Civilization", dzh: "自动化、互补、所有权与收益分配；两个社会的对照实验。", den: "Automation, complementarity, ownership and the distribution of gains; a two-society experiment.", node: "technology" },
  { href: "/lab/civilization/counterfactual", zh: "反事实历史", en: "Counterfactual History", dzh: "在同一随机世界中改变一个决定，比较分支。", den: "Change one decision inside the same random world and compare branches.", node: "agency" },
];

const NODES: { id: string; zh: string; en: string; href: string; r: number; a: number; color: string }[] = [
  { id: "knowledge", zh: "知识积累", en: "Knowledge", href: "/lab/civilization/recurrence", r: 70, a: -90, color: "var(--s4)" },
  { id: "resources", zh: "资源流", en: "Resources", href: "/lab/civilization/dynamics", r: 120, a: -30, color: "var(--s0)" },
  { id: "institutions", zh: "制度结构", en: "Institutions", href: "/lab/civilization/governance", r: 150, a: 25, color: "var(--gold)" },
  { id: "power", zh: "权力节点", en: "Power", href: "/lab/civilization/power", r: 100, a: 80, color: "var(--s2)" },
  { id: "information", zh: "信息网络", en: "Information", href: "/lab/civilization/narrative", r: 165, a: 135, color: "var(--s6)" },
  { id: "technology", zh: "技术", en: "Technology", href: "/lab/civilization/ai", r: 130, a: 190, color: "var(--s3)" },
  { id: "spiral", zh: "历史螺旋", en: "Historical spiral", href: "/lab/civilization/models", r: 45, a: 220, color: "var(--green)" },
  { id: "agency", zh: "人的能动", en: "Human agency", href: "/lab/civilization/counterfactual", r: 0, a: 0, color: "var(--lemon)" },
];

const CATEGORIES: { kind: Epistemic; zh: string; en: string }[] = [
  { kind: "observation", zh: "有来源的历史数据（仅限用户导入并标注来源）。", en: "Sourced historical data (only user-imported, with sources recorded)." },
  { kind: "hypothesis", zh: "研究者提出、尚待检验的命题。", en: "Claims proposed by researchers, still to be tested." },
  { kind: "simulation", zh: "显式方程在假设下的输出，不是预测。", en: "Outputs of explicit equations under assumptions; not forecasts." },
  { kind: "philosophy", zh: "易、五行等思想资源。", en: "Ideas from traditions such as the Yi and Wu Xing." },
  { kind: "analogy", zh: "现代创意映射，例如四化 → 资源/权力/认可/约束。", en: "Modern creative mappings, e.g. the Four Transformations → resources / authority / recognition / constraint." },
];

function spiralPath() {
  const pts: string[] = [];
  for (let i = 0; i <= 720; i += 4) {
    const th = (i * Math.PI) / 180;
    const r = 8 + 0.21 * i;
    pts.push(`${(200 + r * Math.cos(th)).toFixed(1)},${(200 + r * Math.sin(th)).toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
}

export function CivilizationHome() {
  const { t } = useT();
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const hovered = NODES.find((n) => n.id === hover);
  return (
    <div className="lab-grid">
      <section className="mx-auto grid max-w-[1400px] items-center gap-8 px-4 pb-10 pt-10 md:px-8 lg:grid-cols-[1fr_1fr]">
        <div>
          <div className="font-mono text-[10px] tracking-[0.35em] text-ink2">LAB 07 · CIVILIZATION RUNTIME</div>
          <h1 className="mt-3 font-serif text-4xl tracking-wide text-ink md:text-5xl">文明运行时</h1>
          <p className="mt-2 font-serif text-lg text-ink2">A Computational Laboratory for Civilization, Power &amp; Human Agency</p>
          <p className="mt-8 font-serif text-2xl leading-snug text-ink">文明不仅由变化推动，也由决定变化方向的权力塑造。</p>
          <p className="mt-2 text-sm text-ink2">Civilization is shaped not only by change, but also by the distribution of power over change.</p>
          <div className="mt-6 space-y-1 text-sm text-gold">
            <p>{t("历史未必重复，但其底层结构可能重现。", "History does not necessarily repeat. Its underlying structures might.")}</p>
            <p>{t("谁来定义未来？", "Who gets to define the future?")}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            <Link href="/lab/civilization/dynamics" className="border border-gold bg-gold/10 px-4 py-2 text-sm text-gold hover:bg-gold/20" data-testid="civ-enter">{t("打开控制台", "Open the control panel")} →</Link>
            <Link href="/lab/civilization/research" className="border border-line px-4 py-2 text-sm text-ink hover:border-gold">{t("方法与假设", "Methods & assumptions")}</Link>
          </div>
        </div>
        <figure className="relative">
          <svg viewBox="0 0 400 400" className="mx-auto w-full max-w-[520px]" role="group" aria-label={t("文明观测台：点击节点进入对应实验室", "Civilization observatory: select a node to open its laboratory")}>
            <g className="spin-slower-rev" style={{ transformOrigin: "200px 200px" }}>
              {[60, 110, 160, 190].map((r) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="var(--border)" strokeDasharray={r === 190 ? "2 6" : undefined} />)}
            </g>
            <path d={spiralPath()} fill="none" stroke="var(--green)" strokeOpacity="0.55" strokeWidth="1" />
            {NODES.filter((n) => n.id !== "agency").map((n) => {
              const x = 200 + n.r * Math.cos((n.a * Math.PI) / 180), y = 200 + n.r * Math.sin((n.a * Math.PI) / 180);
              return <line key={`l-${n.id}`} x1="200" y1="200" x2={x} y2={y} stroke="var(--border)" strokeDasharray="1 4" />;
            })}
            {NODES.map((n) => {
              const x = 200 + n.r * Math.cos((n.a * Math.PI) / 180), y = 200 + n.r * Math.sin((n.a * Math.PI) / 180);
              const active = hover === n.id;
              return (
                <g key={n.id} role="link" tabIndex={0} aria-label={t(n.zh, n.en)} className="cursor-pointer outline-none" data-testid={`civ-node-${n.id}`}
                  onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}
                  onClick={() => router.push(n.href)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); router.push(n.href); } }}>
                  <circle cx={x} cy={y} r={n.id === "agency" ? 16 : 11} fill="var(--bg)" stroke={active ? "var(--lemon)" : n.color} strokeWidth={active ? 2 : 1.2} />
                  <circle cx={x} cy={y} r={n.id === "agency" ? 5 : 3.5} fill={active ? "var(--lemon)" : n.color} className={n.id === "agency" ? "pulse-soft" : undefined} />
                  <text x={x} y={y + (n.id === "agency" ? 30 : 24)} textAnchor="middle" fontSize="10" fill={active ? "var(--lemon)" : "var(--text2)"}>{t(n.zh, n.en)}</text>
                </g>
              );
            })}
          </svg>
          <figcaption className="mt-2 h-5 text-center text-xs text-ink2" aria-live="polite">{hovered ? `${t(hovered.zh, hovered.en)} → ${hovered.href.split("/").pop()}` : t("悬停或聚焦节点", "Hover or focus a node")}</figcaption>
        </figure>
      </section>

      <section className="border-y border-line bg-bg2/50">
        <div className="mx-auto grid max-w-[1400px] gap-8 px-4 py-12 md:px-8 lg:grid-cols-[1fr_2fr]">
          <div>
            <div className="font-mono text-[10px] tracking-[0.35em] text-ink2">MANIFESTO · 宣言</div>
            <h2 className="mt-3 font-serif text-2xl text-ink">{t("结构会重现，历史不必重演。", "Structures recur; histories need not repeat.")}</h2>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-ink2">
            <p>{t("文明可能呈现反复出现的结构，却不重复相同的历史。其轨迹取决于知识、物质约束、制度、集体决策、不确定性，以及权力的分布。", "Civilizations may exhibit recurring structures without repeating identical histories. Their trajectories depend on knowledge, material constraints, institutions, collective decisions, uncertainty, and the distribution of power.")}</p>
            <p>{t("这里的一切数值都来自显式、可修改的假设。模拟展示的是“在这些假设下会发生什么”，而不是“真实社会将会怎样”。", "Every number here comes from explicit, editable assumptions. A simulation shows what follows under those assumptions, not what real societies will do.")}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-4 py-12 md:px-8">
        <div className="mb-6 font-mono text-[10px] tracking-[0.35em] text-ink2">EXPLORATION · 八个探索区域</div>
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {AREAS.map((a, i) => (
            <Link key={a.href} href={a.href} className="group flex min-h-[170px] flex-col bg-bg p-5 transition-colors hover:bg-bg2" data-testid={`civ-area-${i + 1}`}>
              <span className="font-mono text-[10px] tracking-[0.3em] text-ink2">0{i + 1}</span>
              <h3 className="mt-3 font-serif text-lg text-ink group-hover:text-lemon">{t(a.zh, a.en)}</h3>
              <p className="mt-2 text-xs leading-relaxed text-ink2">{t(a.dzh, a.den)}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1400px] gap-8 px-4 pb-14 md:px-8 lg:grid-cols-2">
        <div>
          <div className="mb-3 font-mono text-[10px] tracking-[0.35em] text-ink2">EPISTEMIC CATEGORIES · 五类知识标签</div>
          <ul className="space-y-2">
            {CATEGORIES.map((c) => <li key={c.kind} className="flex items-start gap-3 text-xs text-ink2"><Tag kind={c.kind} className="shrink-0" /><span>{t(c.zh, c.en)}</span></li>)}
          </ul>
        </div>
        <div>
          <div className="mb-3 font-mono text-[10px] tracking-[0.35em] text-ink2">CONNECTIONS · 与其他实验室</div>
          <ul className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1.5 text-xs">
            {[["/lab/iching", "易引擎", "Yi Engine", "状态与变换", "State and transformation"], ["/lab/wuxing", "五行动力学", "Wu Xing Dynamics", "相互作用与反馈", "Interaction and feedback"], ["/lab/ziwei", "紫微", "Zi Wei Lab", "传统的个人符号结构（不用于初始化社会）", "Traditional personal symbolic structure (never used to initialize societies)"], ["/lab/cognition", "认知实验室", "Cognition Lab", "人的解释与信念", "Human interpretation and belief"], ["/lab/agency", "自由意志沙盒", "Free Will Sandbox", "个体决策与适应", "Individual decisions and adaptation"], ["/lab/civilization/dynamics", "文明运行时", "Civilization Runtime", "集体演化", "Collective evolution"], ["/lab/civilization/governance", "权力与治理", "Power & Governance", "对集体演化方向的影响力分布", "Distribution of influence over collective evolution"]].map(([h, zh, en, dzh, den]) => (
              <li key={h} className="contents"><Link href={h} className="text-gold hover:text-lemon">{t(zh, en)}</Link><span className="text-ink2">{t(dzh, den)}</span></li>
            ))}
          </ul>
          <div className="mt-5 border border-dashed border-line p-3 text-xs text-ink2">
            <div className="mb-1 flex items-center gap-2"><Tag kind="analogy" /><span>{t("四化的现代创意类比", "A modern creative analogy for the Four Transformations")}</span></div>
            <p className="font-mono">禄 → {t("资源", "Resources")} · 权 → {t("决策权威", "Decision authority")} · 科 → {t("认可与知识权威", "Recognition & knowledge authority")} · 忌 → {t("约束与冲突", "Constraints & conflict")}</p>
            <p className="mt-1">{t("这既不是传统方法，也不是经过科学验证的分析政府或文明的方法；本实验室从不使用命理初始化社会或判断真实政治结果。", "This is neither a traditional method nor a scientifically validated way to analyze governments or civilizations; the lab never uses astrology to initialize societies or judge real political outcomes.")}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
