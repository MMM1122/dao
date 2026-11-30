"use client";

import clsx from "clsx";
import { linesOf } from "@/lib/engines/iching";
import { useT } from "@/lib/i18n";

/**
 * Draws a hexagram top line first. Line k (1 = bottom) is clickable when onToggle is given.
 * Changing lines are marked traditionally: ○ on a changing yang line, × on a changing yin line.
 */
export function HexagramGlyph({
  value,
  changing = [],
  onToggle,
  size = 160,
  highlight,
  testId,
}: {
  value: number;
  changing?: number[];
  onToggle?: (line: number) => void;
  size?: number;
  highlight?: boolean;
  testId?: string;
}) {
  const { t } = useT();
  const lines = linesOf(value);
  const h = size * 0.11;
  const gap = size * 0.06;
  return (
    <div className="flex flex-col items-stretch" style={{ width: size }} data-testid={testId}>
      {[6, 5, 4, 3, 2, 1].map((k) => {
        const yang = lines[k - 1] === 1;
        const ch = changing.includes(k);
        const color = ch ? "bg-lemon" : highlight ? "bg-gold" : "bg-ink";
        const Inner = (
          <div className="relative flex w-full items-center" style={{ height: h, marginBottom: k === 1 ? 0 : gap }}>
            {yang ? (
              <div className={clsx("h-full w-full transition-colors", color)} />
            ) : (
              <div className="flex h-full w-full justify-between">
                <div className={clsx("h-full w-[44%] transition-colors", color)} />
                <div className={clsx("h-full w-[44%] transition-colors", color)} />
              </div>
            )}
            {ch && (
              <span aria-hidden className="absolute -right-6 font-mono text-sm text-lemon">
                {yang ? "○" : "×"}
              </span>
            )}
            <span aria-hidden className="absolute -left-6 font-mono text-[10px] text-ink2">{k}</span>
          </div>
        );
        return onToggle ? (
          <button
            key={k}
            type="button"
            onClick={() => onToggle(k)}
            className="group block w-full opacity-90 hover:opacity-100"
            aria-pressed={ch}
            aria-label={t(`第${k}爻（${yang ? "阳" : "阴"}）${ch ? "，已标为变爻" : ""}`, `Line ${k} (${yang ? "yang" : "yin"})${ch ? ", marked changing" : ""}`)}
            data-testid={testId ? `${testId}-line-${k}` : undefined}
          >
            {Inner}
          </button>
        ) : (
          <div key={k}>{Inner}</div>
        );
      })}
    </div>
  );
}
