"use client";

import { useMemo } from "react";
import { hypercubeEdges, layeredLayout, projectionLayout, hexagram, neighbors, toBinary } from "@/lib/engines/iching";
import { useT } from "@/lib/i18n";

const W = 720;
const H = 520;

export function HypercubeGraph({
  current,
  target,
  path,
  pathStep,
  layout,
  onSelect,
  selectMode,
}: {
  current: number;
  target: number | null;
  path: number[];
  pathStep: number;
  layout: "layered" | "projection";
  onSelect: (v: number) => void;
  selectMode: "current" | "target";
}) {
  const { t, lang } = useT();
  const pts = useMemo(() => (layout === "layered" ? layeredLayout(W, H, 36) : projectionLayout(W, H, 36)), [layout]);
  const edges = useMemo(() => hypercubeEdges(), []);
  const nb = new Set(neighbors(current));
  const pathEdges = new Set<string>();
  for (let i = 0; i < path.length - 1; i++) {
    const a = Math.min(path[i], path[i + 1]);
    const b = Math.max(path[i], path[i + 1]);
    pathEdges.add(`${a}-${b}`);
  }
  const walker = path.length ? path[Math.min(pathStep, path.length - 1)] : null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={t("六维超立方体 Q6 的二维投影：64 个节点，192 条边", "2-D projection of the 6-cube Q6: 64 nodes, 192 edges")} data-testid="hypercube">
      {edges.map(([a, b]) => {
        const k = `${a}-${b}`;
        const onPath = pathEdges.has(k);
        const nearCur = a === current || b === current;
        return (
          <line
            key={k}
            x1={pts[a].x}
            y1={pts[a].y}
            x2={pts[b].x}
            y2={pts[b].y}
            stroke={onPath ? "var(--lemon)" : nearCur ? "var(--gold)" : "var(--border)"}
            strokeOpacity={onPath ? 1 : nearCur ? 0.8 : 0.55}
            strokeWidth={onPath ? 2.2 : nearCur ? 1.2 : 0.6}
          />
        );
      })}
      {Array.from({ length: 64 }, (_, v) => {
        const isCur = v === current;
        const isTarget = v === target;
        const isNb = nb.has(v);
        const onPath = path.includes(v);
        const h = hexagram(v);
        const r = isCur || isTarget ? 9 : onPath ? 6.5 : isNb ? 5.5 : 4;
        return (
          <g
            key={v}
            transform={`translate(${pts[v].x},${pts[v].y})`}
            onClick={() => onSelect(v)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(v);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`${h.kingWen} ${lang === "zh" ? h.zh : h.en} ${toBinary(v)}${isCur ? " (current)" : ""}${isTarget ? " (target)" : ""}`}
            style={{ cursor: "pointer" }}
            data-testid={`node-${v}`}
          >
            <title>{`${h.kingWen}. ${h.zh} ${h.unicode} · ${toBinary(v)} (${v}) — ${selectMode === "target" ? t("点击设为目标", "click to set target") : t("点击设为当前", "click to set current")}`}</title>
            <circle r={r + 6} fill="transparent" />
            {isTarget && <rect x={-r} y={-r} width={2 * r} height={2 * r} fill="none" stroke="var(--lemon)" strokeWidth={1.5} transform="rotate(45)" />}
            <circle r={r} fill={isCur ? "var(--lemon)" : onPath ? "var(--gold)" : isNb ? "var(--green)" : "var(--surface)"} stroke={isCur ? "var(--lemon)" : "var(--mil)"} strokeWidth={1} />
            {(isCur || isTarget) && (
              <text y={-r - 6} textAnchor="middle" fontSize={12} fill="var(--text)" style={{ fontFamily: "var(--font-serif)" }}>
                {h.zh}
              </text>
            )}
          </g>
        );
      })}
      {walker !== null && (
        <circle cx={pts[walker].x} cy={pts[walker].y} r={14} fill="none" stroke="var(--lemon)" strokeWidth={1.5} className="pulse-soft" />
      )}
      {layout === "layered" &&
        [0, 1, 2, 3, 4, 5, 6].map((k) => (
          <text key={k} x={36 + (k * (W - 72)) / 6} y={H - 6} textAnchor="middle" fontSize={10} fill="var(--text2)" style={{ fontFamily: "var(--font-mono)" }}>
            {t(`${k} 阳`, `${k} yang`)}
          </text>
        ))}
    </svg>
  );
}
