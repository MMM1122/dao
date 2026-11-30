"use client";

import clsx from "clsx";
import { GRID_POS, opposite, trine, type ZiweiChart, type PalaceObj, type StarObj } from "@/lib/engines/ziwei";
import { MAJOR_STARS, MUTAGEN_META, BRIGHTNESS_META } from "@/data/stars";
import { useT } from "@/lib/i18n";
import type { ReactNode } from "react";

export function starLabel(s: StarObj, lang: "zh" | "en") {
  if (lang === "zh") return s.name;
  return MAJOR_STARS[s.name]?.en.split(" (")[0] ?? s.nameEn;
}

export function MutagenBadge({ m, scope }: { m: string; scope?: string }) {
  const meta = MUTAGEN_META[m];
  if (!meta) return null;
  return (
    <span
      className={clsx("ml-0.5 inline-flex items-center border px-0.5 font-mono text-[9px] leading-tight", m === "忌" ? "border-danger text-danger" : m === "禄" ? "border-lemon text-lemon" : "border-gold text-gold")}
      title={`${meta.zh} · ${meta.metaphor.en}${scope ? " · " + scope : ""}`}
    >
      {meta.symbol}
      {m}
    </span>
  );
}

/** Traditional 4×4 perimeter chart. Palace index 0 = 寅 at bottom-left; branches run counter-clockwise. */
export function PalaceChart({
  chart,
  selected,
  onSelect,
  center,
  overlay,
}: {
  chart: ZiweiChart;
  selected: number | null;
  onSelect: (i: number) => void;
  center: ReactNode;
  /** optional per-palace overlay content (used by Life Runtime) */
  overlay?: (p: PalaceObj) => ReactNode;
}) {
  const { t, lang } = useT();
  const opp = selected !== null ? opposite(selected) : null;
  const tri: number[] = selected !== null ? trine(selected) : [];

  return (
    <div className="grid grid-cols-4 grid-rows-4 gap-px border border-line bg-line" data-testid="palace-chart">
      {chart.palaces.map((p) => {
        const [r, c] = GRID_POS[p.index];
        const isSel = selected === p.index;
        const isOpp = opp === p.index;
        const isTri = tri.includes(p.index);
        const rel = isSel ? t("所选", "selected") : isOpp ? t("对宫", "opposite") : isTri ? t("三合", "trine") : null;
        return (
          <button
            key={p.index}
            type="button"
            onClick={() => onSelect(p.index)}
            style={{
              gridRow: r + 1,
              gridColumn: c + 1,
              // cells must stay opaque (the 1px grid lines are the container background), so highlights are layered as an image
              backgroundImage: isSel || isOpp || isTri ? `linear-gradient(${isSel ? "var(--lemon-soft)" : isOpp ? "color-mix(in oklab, var(--gold) 9%, transparent)" : "color-mix(in oklab, var(--green) 10%, transparent)"}, ${isSel ? "var(--lemon-soft)" : isOpp ? "color-mix(in oklab, var(--gold) 9%, transparent)" : "color-mix(in oklab, var(--green) 10%, transparent)"})` : undefined,
            }}
            aria-pressed={isSel}
            aria-label={`${lang === "zh" ? p.name.zh : p.name.en} ${p.heavenlyStem}${p.earthlyBranch} ${p.majorStars.map((s) => s.name).join(" ")}${rel ? " · " + rel : ""}`}
            data-testid={`palace-${p.index}`}
            className={clsx(
              "relative flex min-h-[132px] flex-col bg-bg p-2 text-left transition-colors hover:bg-bg2 md:min-h-[150px]",
              isSel && "outline outline-1 -outline-offset-1 outline-lemon",
            )}
          >
            <div className="flex flex-wrap gap-x-1 gap-y-0.5">
              {p.majorStars.map((s) => (
                <span key={s.name} className="font-serif text-[13px] leading-tight text-ink md:text-sm">
                  {starLabel(s, lang)}
                  {s.brightness && <sup className="ml-px font-sans text-[9px] text-ink2" title={BRIGHTNESS_META[s.brightness]?.en}>{lang === "zh" ? s.brightness : BRIGHTNESS_META[s.brightness]?.en.slice(0, 3)}</sup>}
                  {s.mutagen && <MutagenBadge m={s.mutagen} />}
                </span>
              ))}
              {!p.majorStars.length && <span className="text-[11px] text-ink2/60">{t("无主星", "no major star")}</span>}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-1 text-[10.5px] leading-tight text-ink2">
              {p.minorStars.map((s) => (
                <span key={s.name}>
                  {starLabel(s, lang)}
                  {s.brightness && lang === "zh" && <sup className="text-[8px]">{s.brightness}</sup>}
                  {s.mutagen && <MutagenBadge m={s.mutagen} />}
                </span>
              ))}
            </div>
            <div className="mt-0.5 hidden flex-wrap gap-x-1 text-[9.5px] leading-tight text-ink2/60 md:flex">
              {p.adjectiveStars.slice(0, 6).map((s) => <span key={s.name}>{starLabel(s, lang)}</span>)}
              {p.adjectiveStars.length > 6 && <span>+{p.adjectiveStars.length - 6}</span>}
            </div>
            {overlay && <div className="mt-1">{overlay(p)}</div>}
            <div className="mt-auto flex items-end justify-between pt-1">
              <div className="font-mono text-[10px] text-ink2">{p.decadalRange[0]}–{p.decadalRange[1]}</div>
              <div className="text-right">
                <div className="flex items-center justify-end gap-1">
                  {p.isBodyPalace && <span className="border border-gold px-0.5 text-[9px] text-gold" title={t("身宫", "Body palace")}>{t("身", "Body")}</span>}
                  {p.isOriginalPalace && <span className="border border-ink2 px-0.5 text-[9px] text-ink2" title={t("来因宫", "Origin palace")}>{t("因", "Orig")}</span>}
                  <span className={clsx("font-serif text-sm", p.key === "soul" ? "text-lemon" : "text-gold")}>{lang === "zh" ? p.name.zh : p.name.en}</span>
                </div>
                <div className="font-mono text-[11px] text-ink2">{p.heavenlyStem}{p.earthlyBranch}</div>
              </div>
            </div>
            {rel && !isSel && <span className="absolute right-1.5 top-1.5 font-mono text-[9px] text-ink2">{isOpp ? "◇" : "△"} {rel}</span>}
          </button>
        );
      })}
      <div style={{ gridRow: "2 / span 2", gridColumn: "2 / span 2" }} className="flex flex-col justify-center bg-bg2 p-3 md:p-5">
        {center}
      </div>
    </div>
  );
}
