"use client";

import { ELEMENTS, GENERATING_EDGES, OVERCOMING_EDGES, motherOf, controllerOf, type WuxingParams } from "@/lib/engines/wuxing";
import { ELEMENT_COLORS } from "@/components/charts";
import { useT } from "@/lib/i18n";

const S = 460;
const C = S / 2;
const R = 165;
const pos = ELEMENTS.map((_, i) => ({ x: C + R * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 5), y: C + R * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 5) }));

export function WuxingGraph({ x, params, running, selected, onSelect }: { x: number[]; params: WuxingParams; running: boolean; selected: number | null; onSelect: (i: number | null) => void }) {
  const { t, lang } = useT();
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto h-auto w-full max-w-[480px]" role="group" aria-label={t("五行有向图：实线为相生，虚线为相克", "Wu Xing directed graph: solid = generating, dashed = overcoming")} data-testid="wuxing-graph">
      <defs>
        <marker id="wx-gen" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--gold)" />
        </marker>
        <marker id="wx-ov" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,1 L10,5 L0,9" fill="none" stroke="var(--danger)" strokeWidth="1.6" />
        </marker>
      </defs>

      {OVERCOMING_EDGES.map(([a, b]) => {
        const p = pos[a], q = pos[b];
        const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy);
        const flow = params.inhibition * x[a] * x[b];
        const dim = selected !== null && selected !== a && selected !== b;
        return (
          <line
            key={`o${a}`}
            x1={p.x + (dx / L) * 40}
            y1={p.y + (dy / L) * 40}
            x2={q.x - (dx / L) * 44}
            y2={q.y - (dy / L) * 44}
            stroke="var(--danger)"
            strokeOpacity={dim ? 0.15 : 0.35 + Math.min(0.6, flow)}
            strokeWidth={0.8 + Math.min(4, flow * 4)}
            strokeDasharray="5 5"
            markerEnd="url(#wx-ov)"
          >
            <title>{`${ELEMENTS[a].zh} ⊣ ${ELEMENTS[b].zh}  β·x_${a}·x_${b} = ${flow.toFixed(3)}`}</title>
          </line>
        );
      })}

      {GENERATING_EDGES.map(([a, b]) => {
        const p = pos[a], q = pos[b];
        const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        const ox = mx - C, oy = my - C, ol = Math.hypot(ox, oy);
        const cx = mx + (ox / ol) * 52, cy = my + (oy / ol) * 52;
        // shorten ends
        const flow = params.reinforcement * x[a] * (1 - x[b]);
        const dim = selected !== null && selected !== a && selected !== b;
        return (
          <path
            key={`g${a}`}
            d={`M${p.x + ((cx - p.x) / Math.hypot(cx - p.x, cy - p.y)) * 40},${p.y + ((cy - p.y) / Math.hypot(cx - p.x, cy - p.y)) * 40} Q${cx},${cy} ${q.x + ((cx - q.x) / Math.hypot(cx - q.x, cy - q.y)) * 44},${q.y + ((cy - q.y) / Math.hypot(cx - q.x, cy - q.y)) * 44}`}
            fill="none"
            stroke="var(--gold)"
            strokeOpacity={dim ? 0.15 : 0.5 + Math.min(0.5, flow)}
            strokeWidth={1 + Math.min(4, flow * 4)}
            strokeDasharray={running ? "8 4" : undefined}
            className={running ? "flow" : undefined}
            markerEnd="url(#wx-gen)"
          >
            <title>{`${ELEMENTS[a].zh} → ${ELEMENTS[b].zh}  α·x_${a}·(1−x_${b}) = ${flow.toFixed(3)}`}</title>
          </path>
        );
      })}

      {ELEMENTS.map((e, i) => {
        const p = pos[i];
        const v = x[i];
        const r = 14 + 22 * v;
        const sel = selected === i;
        return (
          <g
            key={e.id}
            role="button"
            tabIndex={0}
            aria-pressed={sel}
            aria-label={`${e.zh} ${e.en} ${v.toFixed(3)}`}
            onClick={() => onSelect(sel ? null : i)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" || ev.key === " ") {
                ev.preventDefault();
                onSelect(sel ? null : i);
              }
            }}
            style={{ cursor: "pointer" }}
            data-testid={`wx-node-${e.id}`}
          >
            <circle cx={p.x} cy={p.y} r={38} fill="var(--bg)" stroke={sel ? "var(--lemon)" : "var(--border)"} strokeWidth={sel ? 2 : 1} />
            <circle cx={p.x} cy={p.y} r={r} fill={ELEMENT_COLORS[i]} fillOpacity={0.22} stroke={ELEMENT_COLORS[i]} strokeWidth={1.2} />
            <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={22} fill="var(--text)" style={{ fontFamily: "var(--font-serif)" }}>
              {e.zh}
            </text>
            <text x={p.x} y={p.y + 58} textAnchor="middle" fontSize={11} fill="var(--text2)" style={{ fontFamily: "var(--font-mono)" }}>
              {lang === "en" ? `${e.en} ` : ""}
              {v.toFixed(3)}
            </text>
          </g>
        );
      })}
      {selected !== null && (
        <text x={C} y={C + 4} textAnchor="middle" fontSize={11} fill="var(--text2)" style={{ fontFamily: "var(--font-mono)" }}>
          {`${ELEMENTS[motherOf(selected)].zh}→${ELEMENTS[selected].zh}  ${ELEMENTS[controllerOf(selected)].zh}⊣${ELEMENTS[selected].zh}`}
        </text>
      )}
    </svg>
  );
}
