"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  ReferenceLine,
  ReferenceArea,
} from "recharts";

/** Distinct series styles: colour AND dash pattern, so meaning never relies on colour alone. */
/* Colours are CSS variables (see globals.css) so they adapt to the light/dark theme. */
export const SERIES_STYLES = [
  { color: "var(--s0)", dash: "" },
  { color: "var(--s1)", dash: "6 3" },
  { color: "var(--s2)", dash: "2 3" },
  { color: "var(--s3)", dash: "10 4 2 4" },
  { color: "var(--s4)", dash: "4 4" },
  { color: "var(--s5)", dash: "1 2" },
  { color: "var(--s6)", dash: "8 2" },
];

export const ELEMENT_COLORS = ["var(--s0)", "var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)"];

const noopSubscribe = () => () => {};
/** true on the client after hydration, false during SSR — avoids chart size warnings on the server. */
function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function ChartFrame({ height = 240, children, label }: { height?: number; children: ReactNode; label: string }) {
  const mounted = useMounted();
  return (
    <figure role="img" aria-label={label} style={{ height }} className="w-full">
      {mounted ? (
        <ResponsiveContainer width="100%" height="100%">
          {children as React.ReactElement}
        </ResponsiveContainer>
      ) : (
        <div className="h-full w-full animate-pulse bg-bg2" />
      )}
    </figure>
  );
}

const axisProps = {
  stroke: "var(--text2)",
  tick: { fill: "var(--text2)", fontSize: 10, fontFamily: "var(--font-mono)" },
  tickLine: false,
  axisLine: { stroke: "var(--border)" },
} as const;

const tooltipProps = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--border)", fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text)" },
  labelStyle: { color: "var(--text2)" },
  itemStyle: { padding: 0 },
} as const;

export interface SeriesDef {
  key: string;
  label: string;
  styleIndex?: number;
  color?: string;
  width?: number;
}

export function TimeSeries({
  data,
  xKey,
  series,
  height,
  yDomain,
  label,
  xLabel,
  refX,
  refArea,
  refXs,
  legend = true,
}: {
  data: Record<string, number | string | null>[];
  xKey: string;
  series: SeriesDef[];
  height?: number;
  yDomain?: [number | "auto", number | "auto"];
  label: string;
  xLabel?: string;
  refX?: number | null;
  refArea?: { x1: number; x2: number } | null;
  refXs?: number[];
  legend?: boolean;
}) {
  return (
    <ChartFrame height={height} label={label}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
        <CartesianGrid stroke="var(--border)" strokeOpacity={0.4} vertical={false} />
        <XAxis dataKey={xKey} {...axisProps} type="number" domain={["dataMin", "dataMax"]} label={xLabel ? { value: xLabel, position: "insideBottomRight", fill: "var(--text2)", fontSize: 10, offset: -2 } : undefined} />
        <YAxis {...axisProps} domain={yDomain ?? ["auto", "auto"]} width={44} />
        <Tooltip {...tooltipProps} formatter={(v) => (typeof v === "number" ? v.toFixed(3) : String(v))} />
        {legend && <Legend wrapperStyle={{ fontSize: 11, color: "var(--text2)" }} iconType="plainline" />}
        {refArea && <ReferenceArea x1={refArea.x1} x2={refArea.x2} fill="var(--gold)" fillOpacity={0.08} />}
        {refXs?.map((x) => <ReferenceLine key={`rx${x}`} x={x} stroke="var(--danger)" strokeOpacity={0.5} strokeDasharray="2 3" />)}
        {refX !== null && refX !== undefined && <ReferenceLine x={refX} stroke="var(--lemon)" strokeDasharray="3 3" />}
        {series.map((s, i) => {
          const st = SERIES_STYLES[(s.styleIndex ?? i) % SERIES_STYLES.length];
          return (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={s.color ?? st.color}
              strokeDasharray={st.dash}
              strokeWidth={s.width ?? 1.5}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
          );
        })}
      </LineChart>
    </ChartFrame>
  );
}

export function Bars({
  data,
  xKey,
  series,
  height,
  label,
  stacked,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  series: SeriesDef[];
  height?: number;
  label: string;
  stacked?: boolean;
}) {
  return (
    <ChartFrame height={height} label={label}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
        <CartesianGrid stroke="var(--border)" strokeOpacity={0.4} vertical={false} />
        <XAxis dataKey={xKey} {...axisProps} />
        <YAxis {...axisProps} width={44} allowDecimals={data.some((row) => series.some((x) => typeof row[x.key] === "number" && !Number.isInteger(row[x.key] as number)))} />
        <Tooltip {...tooltipProps} cursor={{ fill: "var(--lemon-soft)" }} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
        {series.map((s, i) => {
          const st = SERIES_STYLES[(s.styleIndex ?? i) % SERIES_STYLES.length];
          return <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? st.color} fillOpacity={0.75} stackId={stacked ? "a" : undefined} isAnimationActive={false} />;
        })}
      </BarChart>
    </ChartFrame>
  );
}
