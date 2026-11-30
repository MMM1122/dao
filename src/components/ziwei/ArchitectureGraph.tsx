"use client";

import { opposite, trine, type ZiweiChart } from "@/lib/engines/ziwei";
import { MUTAGEN_META } from "@/data/stars";
import { useT } from "@/lib/i18n";
import { starLabel } from "./PalaceChart";

const S = 640;
const C = S / 2;
const R = 235;

/**
 * "System Architecture" view — a CREATIVE COMPUTATIONAL METAPHOR.
 * Nodes = palaces; edges = geometric relations (opposite, trine) and the
 * palace-stem four-transformation links (宫干飞化) reported by iztro.
 */
export function ArchitectureGraph({ chart, selected, onSelect, showAllFlights }: { chart: ZiweiChart; selected: number | null; onSelect: (i: number) => void; showAllFlights: boolean }) {
  const { t, lang } = useT();
  // place palace index i at angle so that 寅(0) sits bottom-left like the chart; counter-clockwise order
  const pos = (i: number) => {
    const a = Math.PI * 0.75 - (i * 2 * Math.PI) / 12;
    return { x: C + R * Math.cos(a), y: C + R * Math.sin(a) };
  };
  const birthBy = new Map(chart.birthMutagens.filter((b) => b.palace !== null).map((b) => [b.palace!, b]));

  const flights = chart.palaces.flatMap((p) =>
    p.fliesTo.filter((f) => f.target !== null).map((f) => ({ from: p.index, to: f.target as number, m: f.mutagen })),
  ).filter((f) => showAllFlights || f.from === selected);

  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto h-auto w-full max-w-[640px]" role="group" aria-label={t("系统架构视图：宫位依赖图", "System architecture view: palace dependency graph")} data-testid="architecture-graph">
      <defs>
        {(["禄", "权", "科", "忌"] as const).map((m) => (
          <marker key={m} id={`fl-${m}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={m === "忌" ? "var(--danger)" : m === "禄" ? "var(--lemon)" : "var(--gold)"} />
          </marker>
        ))}
      </defs>
      {/* trines */}
      {[0, 1, 2, 3].map((k) => {
        const a = pos(k), b = pos(k + 4), c = pos(k + 8);
        const hot = selected !== null && [k, k + 4, k + 8].includes(selected);
        return <polygon key={k} points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y}`} fill="none" stroke="var(--green)" strokeOpacity={hot ? 0.9 : 0.18} strokeWidth={hot ? 1.4 : 0.8} />;
      })}
      {/* opposites */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = pos(i), b = pos(opposite(i));
        const hot = selected === i || selected === opposite(i);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--gold)" strokeDasharray="4 5" strokeOpacity={hot ? 0.9 : 0.15} />;
      })}
      {/* flying transformations */}
      {flights.map((f, k) => {
        const a = pos(f.from), b = pos(f.to);
        if (f.from === f.to) {
          return <circle key={k} cx={a.x} cy={a.y - 44} r={10} fill="none" stroke={f.m === "忌" ? "var(--danger)" : "var(--gold)"} strokeOpacity={0.8} />;
        }
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const off = (["禄", "权", "科", "忌"].indexOf(f.m) - 1.5) * 18;
        const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
        const cx = mx + (nx / nl) * off, cy = my + (ny / nl) * off;
        const dx = b.x - cx, dy = b.y - cy, dl = Math.hypot(dx, dy);
        const ex = b.x - (dx / dl) * 34, ey = b.y - (dy / dl) * 34;
        const col = f.m === "忌" ? "var(--danger)" : f.m === "禄" ? "var(--lemon)" : "var(--gold)";
        return (
          <g key={k}>
            <path d={`M${a.x},${a.y} Q${cx},${cy} ${ex},${ey}`} fill="none" stroke={col} strokeOpacity={showAllFlights && selected === null ? 0.35 : 0.85} strokeWidth={1.2} strokeDasharray={f.m === "忌" ? "3 3" : undefined} markerEnd={`url(#fl-${f.m})`} />
            {(!showAllFlights || selected !== null) && (
              <text x={cx} y={cy} fontSize={11} fill={col} textAnchor="middle" style={{ fontFamily: "var(--font-mono)" }}>{MUTAGEN_META[f.m].symbol}{f.m}</text>
            )}
          </g>
        );
      })}
      {/* nodes */}
      {chart.palaces.map((p) => {
        const q = pos(p.index);
        const sel = selected === p.index;
        const b = birthBy.get(p.index);
        return (
          <g key={p.index} transform={`translate(${q.x},${q.y})`} role="button" tabIndex={0} aria-pressed={sel} onClick={() => onSelect(p.index)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.index); } }} style={{ cursor: "pointer" }}>
            <rect x={-48} y={-30} width={96} height={60} fill="var(--bg)" stroke={sel ? "var(--lemon)" : p.key === "soul" ? "var(--gold)" : "var(--border)"} strokeWidth={sel ? 2 : 1} />
            <text y={-12} textAnchor="middle" fontSize={13} fill={p.key === "soul" ? "var(--lemon)" : "var(--text)"} style={{ fontFamily: "var(--font-serif)" }}>
              {lang === "zh" ? p.name.zh : p.name.en}
            </text>
            <text y={4} textAnchor="middle" fontSize={10} fill="var(--text2)" style={{ fontFamily: "var(--font-mono)" }}>
              {p.heavenlyStem}{p.earthlyBranch} · {p.majorStars.length + p.minorStars.length} {t("组件", "comp")}
            </text>
            <text y={19} textAnchor="middle" fontSize={10.5} fill="var(--text)" style={{ fontFamily: "var(--font-serif)" }}>
              {p.majorStars.map((s) => starLabel(s, lang)).join(" ").slice(0, 14) || "∅"}
            </text>
            {b && (
              <text x={44} y={-34} textAnchor="end" fontSize={11} fill={b.mutagen === "忌" ? "var(--danger)" : "var(--lemon)"} style={{ fontFamily: "var(--font-mono)" }}>
                {MUTAGEN_META[b.mutagen].symbol}{b.mutagen}
              </text>
            )}
          </g>
        );
      })}
      <text x={C} y={C - 6} textAnchor="middle" fontSize={11} fill="var(--text2)" style={{ fontFamily: "var(--font-mono)" }}>
        {selected !== null ? `${t("对宫", "opp")} ${chart.palaces[opposite(selected)].name[lang]} · ${t("三合", "trine")} ${trine(selected).map((i) => chart.palaces[i].name[lang]).join("/")}` : t("点击节点查看依赖", "click a node")}
      </text>
      <text x={C} y={C + 12} textAnchor="middle" fontSize={10} fill="var(--text2)" style={{ fontFamily: "var(--font-mono)" }}>
        {t("创意计算隐喻", "creative computational metaphor")}
      </text>
    </svg>
  );
}
