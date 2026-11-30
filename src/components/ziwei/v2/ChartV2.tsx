"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { GRID_POS, type ZiweiChart } from "@/lib/engines/ziwei";
import {
  SCOPE_META, relatedPositions, borrowedMajorStars, contextFor, palaceDisplayName,
  type NatalModel, type Workspace, type ChartScope, type StarRecord, type TransformationRecord,
} from "@/lib/engines/ziwei/adapter";
import { BRIGHTNESS_META } from "@/data/stars";
import type { LayerId, LabelMode, Highlight } from "@/stores/ziweiWorkspace";
import { MutagenChip, Term, starName, ScopeLegend } from "./shared";

const NAME_SCOPES: { scope: ChartScope; layer: LayerId }[] = [
  { scope: "decadal", layer: "decadalNames" },
  { scope: "age", layer: "age" },
  { scope: "yearly", layer: "yearlyNames" },
  { scope: "monthly", layer: "monthly" },
];
const MUT_SCOPES: { scope: ChartScope; layer: LayerId }[] = [
  { scope: "natal", layer: "natalMutagen" },
  { scope: "decadal", layer: "decadalMutagen" },
  { scope: "age", layer: "age" },
  { scope: "yearly", layer: "yearlyMutagen" },
  { scope: "monthly", layer: "monthly" },
];
const TRANSIT_SCOPES: { scope: ChartScope; layer: LayerId }[] = [
  { scope: "decadal", layer: "decadalTransit" },
  { scope: "yearly", layer: "yearlyTransit" },
  { scope: "monthly", layer: "monthly" },
];

/** cell centre in a 400×400 viewBox for the relation overlay */
function centre(index: number) {
  const [r, c] = GRID_POS[index];
  return { x: (c + 0.5) * 100, y: (r + 0.5) * 100 };
}

export function ChartV2({
  natal, ws, chart, activeScope, layers, labelMode, opacity, selected, onSelect, highlight, onTransformation, center,
}: {
  natal: NatalModel;
  ws: Workspace | null;
  chart: ZiweiChart;
  activeScope: ChartScope;
  layers: Record<LayerId, boolean>;
  labelMode: LabelMode;
  opacity: number;
  selected: string | null;
  onSelect: (pid: string) => void;
  highlight: Highlight | null;
  onTransformation?: (t: TransformationRecord) => void;
  center?: React.ReactNode;
}) {
  const { t, lang } = useT();
  const reduce = useReducedMotion();
  const rel = selected ? relatedPositions(natal, selected) : null;
  const active = contextFor(natal, ws, activeScope);
  const activeLife = active?.lifePositionId ?? null;

  // which scope names are visible per label mode (visibility only — data untouched)
  const nameScopes: ChartScope[] = [];
  if (labelMode === "active") nameScopes.push(activeScope);
  else if (labelMode === "natal+active") {
    nameScopes.push("natal");
    if (activeScope !== "natal") nameScopes.push(activeScope);
  } else {
    if (layers.natalNames) nameScopes.push("natal");
    NAME_SCOPES.forEach((n) => layers[n.layer] && nameScopes.push(n.scope));
    if (activeScope !== "natal" && !nameScopes.includes(activeScope)) nameScopes.push(activeScope);
  }

  const mutScopes = MUT_SCOPES.filter((m) => layers[m.layer]).map((m) => m.scope);
  const transforms = mutScopes.flatMap((s) => contextFor(natal, ws, s)?.transformations ?? []);
  const transByStar = new Map<string, TransformationRecord[]>();
  transforms.forEach((tr) => tr.starId && transByStar.set(tr.starId, [...(transByStar.get(tr.starId) ?? []), tr]));

  const transit = TRANSIT_SCOPES.filter((x) => layers[x.layer]).flatMap((x) => contextFor(natal, ws, x.scope)?.transitStars ?? []);

  const renderStar = (s: StarRecord, cls: string) => {
    const hl = highlight?.starIds.includes(s.id);
    return (
      <span key={s.id} className={clsx(cls, hl && "underline decoration-lemon decoration-2 underline-offset-2")} data-star={s.name}>
        {starName(s.name, s.nameEn, lang)}
        {layers.brightness && s.brightness && (
          <sup className="ml-px font-sans text-[8.5px] text-ink2" title={BRIGHTNESS_META[s.brightness]?.en}>
            {lang === "zh" ? s.brightness : BRIGHTNESS_META[s.brightness]?.en.slice(0, 3)}
          </sup>
        )}
        {(transByStar.get(s.id) ?? []).map((tr) => (
          <MutagenChip key={tr.id} type={tr.type} scope={tr.sourceScope} onClick={onTransformation ? () => onTransformation(tr) : undefined} />
        ))}
      </span>
    );
  };

  return (
    <div className="relative" data-testid="chart-v2">
      <div className="grid grid-cols-4 grid-rows-4 gap-px border border-line bg-line">
        {natal.positions.map((p) => {
          const [r, c] = GRID_POS[p.index];
          const isSel = selected === p.id;
          const isOpp = layers.sanfang && rel?.opposite === p.id;
          const isTri = layers.sanfang && !!rel?.trines.includes(p.id);
          const isHl = highlight?.positionIds.includes(p.id);
          const majors = p.stars.filter((s) => s.category === "major");
          const borrowed = layers.natalMajor ? borrowedMajorStars(natal, p.id) : [];
          const cellTransit = transit.filter((s) => s.positionId === p.id);
          const tint = isSel ? "var(--lemon-soft)" : isOpp ? `color-mix(in oklab, var(--gold) ${Math.round(14 * opacity)}%, transparent)` : isTri ? `color-mix(in oklab, var(--green) ${Math.round(16 * opacity)}%, transparent)` : null;
          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSel}
              aria-label={`${p.earthlyBranch} ${palaceDisplayName(p.natalName, lang)} ${majors.map((s) => s.name).join(" ")}`}
              data-testid={`v2-palace-${p.earthlyBranch}`}
              onClick={() => onSelect(p.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(p.id);
                }
              }}
              style={{ gridRow: r + 1, gridColumn: c + 1, backgroundImage: tint ? `linear-gradient(${tint}, ${tint})` : undefined }}
              className={clsx(
                "relative flex min-h-[150px] cursor-pointer flex-col bg-bg p-1.5 text-left transition-colors hover:bg-bg2 md:min-h-[168px] md:p-2",
                isSel && "outline outline-1 -outline-offset-1 outline-lemon",
                isHl && !isSel && "outline-dashed outline-1 -outline-offset-2 outline-lemon",
              )}
            >
              {activeLife === p.id && (
                <motion.span
                  layoutId="active-life"
                  aria-hidden
                  className="pointer-events-none absolute inset-0 border-2 border-lemon/70"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 22 }}
                />
              )}

              {layers.natalMajor && (
                <div className="flex flex-wrap gap-x-1 gap-y-0.5">
                  {majors.map((s) => renderStar(s, "font-serif text-[13px] leading-tight text-ink md:text-sm"))}
                  {!majors.length && borrowed.length > 0 && (
                    <span className="font-serif text-[11px] italic leading-tight text-ink2/60" title={t("借对宫主星（仅阅读参考，不改变排盘）", "Borrowed from the opposite palace (reading aid only)")}>
                      {t("借", "borrow")}·{borrowed.map((s) => starName(s.name, s.nameEn, lang)).join(" ")}
                    </span>
                  )}
                </div>
              )}
              <div className="mt-0.5 flex flex-wrap gap-x-1 text-[10.5px] leading-tight">
                {layers.natalAux && p.stars.filter((s) => s.category === "auxiliary").map((s) => renderStar(s, "text-green"))}
                {layers.natalMalefic && p.stars.filter((s) => s.category === "malefic").map((s) => renderStar(s, "text-danger/90"))}
              </div>
              {layers.natalMisc && (
                <div className="mt-0.5 flex flex-wrap gap-x-1 text-[9.5px] leading-tight text-ink2/70">
                  {p.stars.filter((s) => s.category === "misc").map((s) => renderStar(s, ""))}
                </div>
              )}
              {cellTransit.length > 0 && (
                <div className="mt-0.5 flex flex-wrap gap-x-1 font-mono text-[9.5px] leading-tight text-gold/90">
                  {cellTransit.map((s) => (
                    <span key={s.id} title={`${SCOPE_META[s.scope].zh} / ${SCOPE_META[s.scope].en} · iztro en: ${s.nameEn}`}>{s.name}</span>
                  ))}
                </div>
              )}

              <div className="mt-auto flex items-end justify-between gap-1 pt-1">
                <div className="font-mono text-[10px] leading-tight text-ink2">
                  <Term term="decadalRange" className="font-mono">{p.decadalRange[0]}–{p.decadalRange[1]}</Term>
                  {layers.stemBranch && (
                    <div>
                      <Term term="stemBranch" className="font-mono">{p.heavenlyStem}{p.earthlyBranch}</Term>
                    </div>
                  )}
                </div>
                <div className="min-w-0 text-right">
                  <div className="flex items-center justify-end gap-1">
                    {p.isBodyPalace && <span className="border border-gold px-0.5 text-[9px] text-gold" title={t("身宫", "Body palace")}>{t("身", "Body")}</span>}
                  </div>
                  <AnimatePresence mode="popLayout" initial={false}>
                    {nameScopes.map((sc) => {
                      const ctx = contextFor(natal, ws, sc);
                      const raw = ctx?.palaceMappings[p.id];
                      const isLife = ctx?.lifePositionId === p.id && sc !== "natal";
                      return (
                        <motion.div
                          key={`${sc}:${raw}`}
                          initial={reduce ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduce ? undefined : { opacity: 0, y: -6 }}
                          transition={{ duration: 0.35 }}
                          className={clsx("whitespace-nowrap font-serif leading-tight", sc === "natal" ? "text-[13px] text-gold" : "text-[11.5px]", isLife ? "text-lemon" : sc !== "natal" && "text-ink")}
                          data-scope={sc}
                        >
                          {sc !== "natal" && <span className="mr-0.5 font-mono text-[9px] text-ink2">{t(SCOPE_META[sc].short.zh, SCOPE_META[sc].short.en)}·</span>}
                          {raw ? palaceDisplayName(raw, lang) : "—"}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
              {selected && !isSel && layers.sanfang && (isOpp || isTri) && (
                <span className="absolute right-1 top-1 font-mono text-[9px] text-ink2">{isOpp ? `◇ ${t("对宫", "opp")}` : `△ ${t("三合", "trine")}`}</span>
              )}
            </div>
          );
        })}
        <div style={{ gridRow: "2 / span 2", gridColumn: "2 / span 2" }} className="flex flex-col justify-between gap-2 bg-bg2 p-3 md:p-4">
          {center ?? <DefaultCenter chart={chart} ws={ws} natal={natal} activeScope={activeScope} />}
        </div>
      </div>

      {layers.sanfang && selected && rel && (
        <svg viewBox="0 0 400 400" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden data-testid="sanfang-lines">
          {[rel.opposite, ...rel.trines].map((pid, k) => {
            const a = centre(natal.byId[selected].index);
            const b = centre(natal.byId[pid].index);
            return <line key={pid} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={k === 0 ? "var(--gold)" : "var(--green)"} strokeOpacity={opacity} strokeWidth={1.2} strokeDasharray={k === 0 ? "5 4" : undefined} vectorEffect="non-scaling-stroke" />;
          })}
          {(() => {
            const [a, b] = rel.trines.map((x) => centre(natal.byId[x].index));
            return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--green)" strokeOpacity={opacity * 0.6} strokeWidth={1} vectorEffect="non-scaling-stroke" />;
          })()}
        </svg>
      )}
    </div>
  );
}

function DefaultCenter({ chart, ws, natal, activeScope }: { chart: ZiweiChart; ws: Workspace | null; natal: NatalModel; activeScope: ChartScope }) {
  const { t, p } = useT();
  const ctx = contextFor(natal, ws, activeScope);
  return (
    <>
      <div className="space-y-1 text-center text-[11px] text-ink2">
        <div className="font-serif text-base text-ink">
          <Term term="bureau">{p(chart.fiveElementsClass)}</Term>
        </div>
        <div className="font-mono">{chart.pillars.year} {chart.pillars.month} {chart.pillars.day} {chart.pillars.hour}</div>
        <div>
          <Term term="soulStar">{t("命主", "Soul")}</Term> {p(chart.soulStar)} · <Term term="bodyStar">{t("身主", "Body")}</Term> {p(chart.bodyStar)}
        </div>
        {ws?.status.kind === "ok" && (
          <div className="pt-1 text-ink" data-testid="center-scope">
            <span className="text-lemon">{t(SCOPE_META[activeScope].zh, SCOPE_META[activeScope].en)}</span>
            {ctx && activeScope !== "natal" && <> · {ctx.label} {ctx.heavenlyStem}{ctx.earthlyBranch}</>}
            <div className="font-mono text-[10px] text-ink2">
              {ws.date} · <Term term="nominalAge">{t("虚岁", "nominal")}</Term> {ws.nominalAge} · <Term term="chronoAge">{t("周岁", "age")}</Term> {ws.chronologicalAge}
            </div>
          </div>
        )}
      </div>
      <div className="hidden md:block">
        <ScopeLegend />
      </div>
    </>
  );
}
