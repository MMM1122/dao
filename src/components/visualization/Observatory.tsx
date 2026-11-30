"use client";

import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import clsx from "clsx";
import { HEXAGRAMS, toBinary } from "@/lib/engines/iching";
import { ELEMENTS, GENERATING_EDGES, OVERCOMING_EDGES } from "@/lib/engines/wuxing";
import { PALACE_META } from "@/data/stars";
import { useT } from "@/lib/i18n";
import { ELEMENT_COLORS } from "@/components/charts";

const C = 400;
const polar = (r: number, a: number) => ({ x: C + r * Math.cos(a), y: C + r * Math.sin(a) });

interface Focus {
  title: string;
  detail: string;
  href: string;
}

export function Observatory() {
  const { t, lang } = useT();
  const router = useRouter();
  const [focus, setFocus] = useState<Focus | null>(null);
  const [hover, setHover] = useState(false);

  const go = (href: string) => router.push(href);
  const keyGo = (href: string) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      go(href);
    }
  };

  const ringLink = (href: string, f: Focus) => ({
    role: "link" as const,
    tabIndex: 0,
    "aria-label": `${f.title} — ${f.detail}`,
    onClick: () => go(href),
    onKeyDown: keyGo(href),
    onFocus: () => setFocus(f),
    onBlur: () => setFocus(null),
    style: { cursor: "pointer" },
  });

  const elPos = ELEMENTS.map((_, i) => polar(150, -Math.PI / 2 + (i * 2 * Math.PI) / 5));

  return (
    <div className="relative">
      <svg
        viewBox="0 0 800 800"
        className={clsx("mx-auto block h-auto w-full max-w-[720px] select-none", hover && "paused")}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => {
          setHover(false);
          setFocus(null);
        }}
        aria-labelledby="obs-title"
        data-testid="observatory"
      >
        <title id="obs-title">{t("观测台：六十四卦、十二宫、五行与中心观察者", "Observatory: 64 hexagrams, 12 palaces, five elements and a central observer")}</title>
        <defs>
          <marker id="arrow-gen" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--gold)" />
          </marker>
          <marker id="arrow-ov" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,1 L10,5 L0,9" fill="none" stroke="var(--text2)" strokeWidth="1.5" />
          </marker>
          <radialGradient id="obs-glow">
            <stop offset="0%" stopColor="var(--lemon)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--lemon)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* time layers → runtime */}
        <g {...ringLink("/lab/runtime", { title: t("时间层 · 运限", "Time layers · Runtime"), detail: t("本命、大限、流年、流月叠加的时间上下文", "Natal, decadal, yearly and monthly contexts"), href: "/lab/runtime" })}
           onMouseEnter={() => setFocus({ title: t("时间层 · 运限", "Time layers · Runtime"), detail: t("本命、大限、流年、流月叠加的时间上下文", "Natal, decadal, yearly and monthly contexts"), href: "/lab/runtime" })}>
          {[388, 318, 232, 110].map((r, i) => (
            <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="var(--border)" strokeWidth={i === 0 ? 1 : 0.8} strokeDasharray={i % 2 ? "2 6" : "1 3"} className={i % 2 ? "spin-slower-rev" : "spin-slow"} />
          ))}
          <circle cx={C} cy={C} r={318} fill="none" stroke="transparent" strokeWidth={14} />
        </g>

        {/* 64 hexagram states */}
        <g className="spin-slow" {...ringLink("/lab/iching", { title: t("六十四卦 · 状态空间", "64 hexagrams · state space"), detail: t("6 位二进制，2⁶ = 64 个状态", "six bits, 2⁶ = 64 states"), href: "/lab/iching" })}>
          {HEXAGRAMS.map((h, i) => {
            const a = -Math.PI / 2 + (i * 2 * Math.PI) / 64;
            const p = polar(355, a);
            return (
              <g key={h.kingWen} transform={`translate(${p.x},${p.y}) rotate(${(a * 180) / Math.PI + 90})`}
                 onMouseEnter={() => setFocus({ title: `${h.kingWen}. ${h.zh} ${h.unicode}`, detail: `${lang === "zh" ? h.imageName : h.en} · ${toBinary(h.value)}`, href: "/lab/iching" })}>
                {h.lines.map((b, k) => (
                  <g key={k} transform={`translate(0, ${8 - k * 3.2})`}>
                    {b ? (
                      <rect x={-5} y={-0.8} width={10} height={1.6} fill="var(--text2)" />
                    ) : (
                      <>
                        <rect x={-5} y={-0.8} width={4} height={1.6} fill="var(--text2)" />
                        <rect x={1} y={-0.8} width={4} height={1.6} fill="var(--text2)" />
                      </>
                    )}
                  </g>
                ))}
                <rect x={-7} y={-12} width={14} height={24} fill="transparent" />
              </g>
            );
          })}
        </g>

        {/* 12 palaces */}
        <g className="spin-slower-rev" {...ringLink("/lab/ziwei", { title: t("十二宫 · 符号结构", "12 palaces · symbolic structure"), detail: t("紫微斗数的宫位作为规则引擎的输出槽位", "Zi Wei palaces as output slots of a rule engine"), href: "/lab/ziwei" })}>
          {PALACE_META.map((meta, i) => {
            // traditional palace order runs counter-clockwise from the Life palace
            const a = -Math.PI / 2 - (i * 2 * Math.PI) / 12;
            const p = polar(275, a);
            const glyph = meta.key === "friends" ? "友" : meta.name.zh[0];
            return (
              <g key={meta.key} onMouseEnter={() => setFocus({ title: lang === "zh" ? meta.name.zh : meta.name.en, detail: lang === "zh" ? meta.domain.zh : meta.domain.en, href: "/lab/ziwei" })}>
                <circle cx={p.x} cy={p.y} r={17} fill="var(--bg)" stroke="var(--mil)" />
                <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={14} fill="var(--text)" style={{ fontFamily: "var(--font-serif)" }}>
                  {glyph}
                </text>
              </g>
            );
          })}
        </g>

        {/* five elements */}
        <g {...ringLink("/lab/wuxing", { title: t("五行 · 有符号有向图", "Wu Xing · signed directed graph"), detail: t("相生（实线）与相克（虚线）", "generating (solid) and overcoming (dashed)"), href: "/lab/wuxing" })}>
          {OVERCOMING_EDGES.map(([a, b]) => {
            const p = elPos[a], q = elPos[b];
            const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy);
            return <line key={`o${a}`} x1={p.x + (dx / L) * 26} y1={p.y + (dy / L) * 26} x2={q.x - (dx / L) * 28} y2={q.y - (dy / L) * 28} stroke="var(--text2)" strokeOpacity={0.6} strokeDasharray="3 4" markerEnd="url(#arrow-ov)" />;
          })}
          {GENERATING_EDGES.map(([a, b]) => {
            const p = elPos[a], q = elPos[b];
            const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
            const ox = mx - C, oy = my - C, ol = Math.hypot(ox, oy);
            const cx = mx + (ox / ol) * 34, cy = my + (oy / ol) * 34;
            return <path key={`g${a}`} d={`M${p.x},${p.y} Q${cx},${cy} ${q.x},${q.y}`} fill="none" stroke="var(--gold)" strokeWidth={1.2} strokeDasharray="6 6" className="flow" markerEnd="url(#arrow-gen)" pathLength={undefined} />;
          })}
          {ELEMENTS.map((e, i) => {
            const p = elPos[i];
            return (
              <g key={e.id} onMouseEnter={() => setFocus({ title: `${e.zh} · ${e.en}`, detail: t(`生 ${ELEMENTS[(i + 1) % 5].zh} · 克 ${ELEMENTS[(i + 2) % 5].zh}`, `generates ${ELEMENTS[(i + 1) % 5].en} · overcomes ${ELEMENTS[(i + 2) % 5].en}`), href: "/lab/wuxing" })}>
                <circle cx={p.x} cy={p.y} r={24} fill="var(--bg2)" stroke={ELEMENT_COLORS[i]} strokeWidth={1.4} />
                <text x={p.x} y={p.y + 7} textAnchor="middle" fontSize={20} fill={ELEMENT_COLORS[i]} style={{ fontFamily: "var(--font-serif)" }}>
                  {e.zh}
                </text>
              </g>
            );
          })}
        </g>

        {/* observer */}
        <g {...ringLink("/lab/agency", { title: t("观察者 · 能动性", "Observer · agency"), detail: t("在规则、环境与随机性之间做出选择的节点", "the node that chooses amid rules, environment and chance"), href: "/lab/agency" })}
           onMouseEnter={() => setFocus({ title: t("观察者 · 能动性", "Observer · agency"), detail: t("在规则、环境与随机性之间做出选择的节点", "the node that chooses amid rules, environment and chance"), href: "/lab/agency" })}>
          <circle cx={C} cy={C} r={60} fill="url(#obs-glow)" className="pulse-soft" />
          <circle cx={C} cy={C} r={9} fill="var(--lemon)" />
          <circle cx={C} cy={C} r={18} fill="none" stroke="var(--lemon)" strokeOpacity={0.5} />
        </g>

        {/* interpretation halo → cognition */}
        <g {...ringLink("/lab/cognition", { title: t("解释 · 认知", "Interpretation · cognition"), detail: t("我们如何读出符号的意义——以及这如何改变行动", "how we read meaning into symbols — and how that changes action"), href: "/lab/cognition" })}
           onMouseEnter={() => setFocus({ title: t("解释 · 认知", "Interpretation · cognition"), detail: t("我们如何读出符号的意义——以及这如何改变行动", "how we read meaning into symbols — and how that changes action"), href: "/lab/cognition" })}>
          <circle cx={C} cy={C} r={396} fill="none" stroke="var(--gold)" strokeOpacity={0.35} strokeWidth={1} />
          <circle cx={C} cy={C} r={396} fill="none" stroke="transparent" strokeWidth={10} />
        </g>
      </svg>

      <div aria-live="polite" className="pointer-events-none mx-auto mt-2 min-h-[3.5rem] max-w-md text-center">
        {focus ? (
          <>
            <div className="font-serif text-base text-lemon">{focus.title}</div>
            <div className="text-xs text-ink2">{focus.detail}</div>
          </>
        ) : (
          <div className="text-xs text-ink2">{t("悬停或聚焦任一层以查看概念；点击进入对应实验室。", "Hover or focus any layer to reveal its concept; click to enter the lab.")}</div>
        )}
      </div>
    </div>
  );
}
