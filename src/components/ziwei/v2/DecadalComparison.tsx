"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useReducedMotion } from "framer-motion";
import { useT } from "@/lib/i18n";
import { Button, Select, Tag, Empty } from "@/components/ui";
import { useZiweiWorkspace } from "@/stores/ziweiWorkspace";
import type { ChartBundle } from "@/lib/engines/ziwei";
import {
  BUREAU_START, SCOPE_META, decadalDirection, buildWorkspace, contextFor, diffContexts, palaceDisplayName, isoDate,
  type NatalModel, type Workspace, type DecadalPeriod, type ChartScope, type TemporalContext,
} from "@/lib/engines/ziwei/adapter";
import { downloadJSON, stamp } from "@/lib/storage/export";
import { MutagenChip, Term, starName } from "./shared";

/* ───────── 大限 explorer ───────── */
export function DecadalExplorer({ natal, ws, periods, bureau }: { natal: NatalModel; ws: Workspace | null; periods: DecadalPeriod[]; bureau: string }) {
  const { t, lang } = useT();
  const { setDate, date, setScope, select } = useZiweiWorkspace();
  const reduce = useReducedMotion();
  const dir = decadalDirection(natal, periods);
  const [anim, setAnim] = useState<number | null>(null);

  useEffect(() => {
    if (anim === null) return;
    const p = periods[anim];
    if (p) {
      setScope("decadal");
      setDate(isoDate(p.yearRange[0], 7, 1));
    }
    const id = window.setTimeout(() => setAnim(anim + 1 < periods.length ? anim + 1 : null), reduce ? 50 : 900);
    return () => window.clearTimeout(id);
  }, [anim, periods, setDate, setScope, reduce]);

  const currentYear = date ? +date.slice(0, 4) : null;
  return (
    <div className="grid gap-6 xl:grid-cols-[320px_1fr]" data-testid="decadal-explorer">
      <div className="space-y-4 text-xs">
        <div>
          <h3 className="mb-1 font-serif text-sm text-ink"><Term term="bureau">{t("五行局与起运年龄", "Bureau and starting age")}</Term></h3>
          <table className="w-full border-collapse">
            <tbody>
              {BUREAU_START.map((b) => (
                <tr key={b.zh} className={clsx("border-t border-line", b.zh === bureau && "text-lemon")}>
                  <td className="py-1">{t(b.zh, b.en)}</td>
                  <td className="font-mono">{b.start}–{b.start + 9}</td>
                  <td className="text-[10px]">{b.zh === bureau ? t("← 本盘", "← this chart") : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 leading-relaxed text-ink2">{t("局数就是第一个正式大限的起始虚岁；之前为童限。", "The bureau number is the nominal age at which the first formal decade starts; before that is the childhood period.")}</p>
        </div>
        <div>
          <h3 className="mb-1 font-serif text-sm text-ink">{t("顺行与逆行", "Forward and backward")}</h3>
          <p className="leading-relaxed text-ink2">{t("常见传统规则：阳男、阴女顺行；阴男、阳女逆行。", "Common traditional rule: yang-year men and yin-year women move forward; yin-year men and yang-year women move backward.")}</p>
          <dl className="mt-2 grid grid-cols-2 gap-1 font-mono text-[11px]" data-testid="decadal-direction">
            <dt className="text-ink2">{t("年干", "Year stem")}</dt><dd className="text-ink">{natal.birthYearStem} ({dir.yangYear ? t("阳", "yang") : t("阴", "yin")})</dd>
            <dt className="text-ink2">{t("性别参数", "Gender parameter")}</dt><dd className="text-ink">{natal.gender}</dd>
            <dt className="text-ink2">{t("规则推出", "Rule says")}</dt><dd className="text-ink">{dir.rule === "forward" ? t("顺行", "forward") : t("逆行", "backward")}</dd>
            <dt className="text-ink2">{t("引擎实际", "Engine does")}</dt><dd className={dir.agrees ? "text-lemon" : "text-danger"}>{dir.engine === "forward" ? t("顺行", "forward") : dir.engine === "backward" ? t("逆行", "backward") : "?"} {dir.agrees ? "✓" : "≠"}</dd>
          </dl>
        </div>
        <Button onClick={() => setAnim(0)} disabled={anim !== null} data-testid="decadal-animate">▶ {t("动画演示大限命宫移动", "Animate the decadal Life palace")}</Button>
        <p className="leading-relaxed text-ink2">{t("大限命宫在十二个固定物理位置间逐宫移动；每进入一个新位置，十二宫角色整体重排。例如进入本命夫妻宫的大限，并不意味着只与感情有关——那一位置只是成了该十年的“命宫”。", "The decadal Life palace steps through the twelve fixed positions; at each step all twelve roles are remapped. Entering the decade that sits on the natal Spouse palace does not mean only relationships matter — that position simply becomes the decade's Life palace.")}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs" data-testid="decadal-table">
          <thead>
            <tr className="text-left text-ink2">
              <th className="py-1 pr-2">#</th><th className="pr-2">{t("虚岁", "Ages")}</th><th className="pr-2">{t("公历年", "Years")}</th>
              <th className="pr-2">{t("所在本命宫", "Natal palace")}</th><th className="pr-2">{t("该位主星", "Major stars there")}</th><th className="pr-2">{t("天干", "Stem")}</th><th>{t("地支", "Branch")}</th>
            </tr>
          </thead>
          <tbody>
            {periods.map((p, k) => {
              const active = currentYear !== null && currentYear >= p.yearRange[0] && currentYear <= p.yearRange[1] && !ws?.childhood;
              return (
                <tr
                  key={p.order}
                  onClick={() => { setScope("decadal"); setDate(isoDate(p.yearRange[0], 7, 1)); select(p.positionId); }}
                  className={clsx("cursor-pointer border-t border-line hover:bg-bg2", active && "bg-lemon-soft text-lemon", anim === k && "outline outline-1 outline-lemon")}
                  data-testid={`decadal-row-${p.order}`}
                >
                  <td className="py-1 pr-2 font-mono">{p.order}</td>
                  <td className="pr-2 font-mono">{p.ageRange[0]}–{p.ageRange[1]}</td>
                  <td className="pr-2 font-mono">{p.yearRange[0]}–{p.yearRange[1]}{p.yearRange[0] > 2100 ? " ⚠" : ""}</td>
                  <td className="pr-2 font-serif">{palaceDisplayName(p.natalName, lang)}</td>
                  <td className="pr-2 font-serif">{p.majorStars.map((n) => starName(n, n, lang)).join(" ") || "—"}</td>
                  <td className="pr-2 font-mono">{p.heavenlyStem}</td>
                  <td className="font-mono">{p.earthlyBranch}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-ink2">{t("点击一行即切换整个工作区到该大限。年龄范围是符号周期编号，不是寿命预测；超出 2100 年的部分不受支持（⚠）。", "Click a row to move the whole workspace to that decade. Age ranges are symbolic period indexes, not lifespan predictions; years beyond 2100 are unsupported (⚠).")}</p>
      </div>
    </div>
  );
}

/* ───────── Time comparison ───────── */
type CompareKind = "years" | "decades" | "months" | "natal-decadal" | "decadal-yearly";

export function ComparisonPanel({ bundle, natal, ws }: { bundle: ChartBundle; natal: NatalModel; ws: Workspace | null }) {
  const { t, lang } = useT();
  const { date, compareA, compareB, setCompare, select, log } = useZiweiWorkspace();
  const [kind, setKind] = useState<CompareKind>("years");
  const base = date ?? natal.birthSolar;
  const aDate = compareA ?? base;
  const bDate = compareB ?? `${Math.min(2100, +base.slice(0, 4) + (kind === "decades" ? 10 : 1))}${base.slice(4)}`;
  const wsA = useMemo(() => buildWorkspace(bundle, natal, aDate), [bundle, natal, aDate]);
  const wsB = useMemo(() => buildWorkspace(bundle, natal, kind === "months" ? (compareB ?? shiftMonth(base, 1)) : bDate), [bundle, natal, bDate, kind, compareB, base]);

  const pair: [TemporalContext | null, TemporalContext | null] = (() => {
    switch (kind) {
      case "years": return [contextFor(natal, wsA, "yearly"), contextFor(natal, wsB, "yearly")];
      case "decades": return [contextFor(natal, wsA, "decadal"), contextFor(natal, wsB, "decadal")];
      case "months": return [contextFor(natal, wsA, "monthly"), contextFor(natal, wsB, "monthly")];
      case "natal-decadal": return [natal.context, contextFor(natal, ws, "decadal")];
      case "decadal-yearly": return [contextFor(natal, ws, "decadal"), contextFor(natal, ws, "yearly")];
    }
  })();
  const diff = useMemo(() => (pair[0] && pair[1] ? diffContexts(natal, pair[0], pair[1]) : null), [natal, pair[0], pair[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (diff) log({ type: "DIFF", scope: diff.b.scope, input: { kind, a: `${diff.a.scope}@${diff.a.date}`, b: `${diff.b.scope}@${diff.b.date}` }, output: `${diff.changedMappings.length} mapping changes, +${diff.addedTransformations.length}/−${diff.removedTransformations.length} transformations, +${diff.addedTransit.length}/−${diff.removedTransit.length} transit stars` });
  }, [diff, kind, log]);

  const usesDates = kind === "years" || kind === "decades" || kind === "months";
  const side = (c: TemporalContext | null, label: string) => (
    <div className="border border-line p-3 text-xs">
      <div className="font-mono text-[10px] text-ink2">{label}</div>
      {c ? (
        <>
          <div className="font-serif text-base text-ink">{t(SCOPE_META[c.scope].zh, SCOPE_META[c.scope].en)} · {c.date}</div>
          <div className="text-ink2">{c.label} {c.scope !== "natal" && `${c.heavenlyStem}${c.earthlyBranch}`} · {t("命宫位置", "Life at")} {c.lifePositionId ? natal.byId[c.lifePositionId].earthlyBranch : "—"}</div>
          <div className="mt-1 flex flex-wrap gap-x-2">{c.transformations.map((x) => <span key={x.id}>{starName(x.starName, x.starNameEn, lang)}<MutagenChip type={x.type} scope={x.sourceScope} /></span>)}</div>
          <div className="mt-1 text-ink2">{t("流曜", "Transit")}: {c.transitStars.length}</div>
        </>
      ) : <div className="text-ink2">{t("不可用（日期早于出生或超出范围）", "Unavailable (before birth or out of range)")}</div>}
    </div>
  );

  return (
    <div className="space-y-4" data-testid="comparison-panel">
      <div className="flex flex-wrap items-end gap-3">
        <Select<CompareKind>
          className="w-56"
          label={t("比较类型", "Compare")}
          value={kind}
          onChange={setKind}
          testId="compare-kind"
          options={[
            { value: "years", label: t("两个流年", "Two years") },
            { value: "decades", label: t("两个大限", "Two decades") },
            { value: "months", label: t("两个流月", "Two months") },
            { value: "natal-decadal", label: t("本命 vs 大限", "Natal vs decadal") },
            { value: "decadal-yearly", label: t("大限 vs 流年", "Decadal vs yearly") },
          ]}
        />
        {usesDates && (
          <>
            <label className="text-xs text-ink2">A <input type="date" value={aDate} min={natal.birthSolar} max="2100-12-31" onChange={(e) => setCompare("A", e.target.value)} className="ml-1 h-9 border border-line bg-bg px-2 font-mono text-sm text-ink" data-testid="compare-a" /></label>
            <label className="text-xs text-ink2">B <input type="date" value={kind === "months" ? (compareB ?? shiftMonth(base, 1)) : bDate} min={natal.birthSolar} max="2100-12-31" onChange={(e) => setCompare("B", e.target.value)} className="ml-1 h-9 border border-line bg-bg px-2 font-mono text-sm text-ink" data-testid="compare-b" /></label>
          </>
        )}
        <Button size="sm" disabled={!diff} onClick={() => downloadJSON(`ziwei-comparison-${stamp()}.json`, { kind, a: pair[0], b: pair[1], diff, note: "Symbolic data differences; not predictions of real events." })} data-testid="compare-export">⇩ JSON</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {side(pair[0], t("上下文 A", "Context A"))}
        {side(pair[1], t("上下文 B", "Context B"))}
      </div>
      {diff ? (
        <div className="grid gap-4 lg:grid-cols-2" data-testid="compare-diff">
          <DiffGroup icon="↻" title={t(`宫名变化（${diff.changedMappings.length}）`, `Changed palace mappings (${diff.changedMappings.length})`)} tone="change">
            {diff.changedMappings.map((m) => (
              <li key={m.positionId}><button className="hover:text-lemon" onClick={() => select(m.positionId)}><span className="font-mono">{natal.byId[m.positionId].earthlyBranch}</span> {palaceDisplayName(m.before, lang)} → <span className="text-ink">{palaceDisplayName(m.after, lang)}</span></button></li>
            ))}
          </DiffGroup>
          <div className="space-y-4">
            <DiffGroup icon="+" title={t(`新增四化（${diff.addedTransformations.length}）`, `Added transformations (${diff.addedTransformations.length})`)} tone="add">
              {diff.addedTransformations.map((x) => <li key={x.id}>{starName(x.starName, x.starNameEn, lang)}<MutagenChip type={x.type} scope={x.sourceScope} /> <span className="text-ink2">{x.sourceStem}</span></li>)}
            </DiffGroup>
            <DiffGroup icon="−" title={t(`移除四化（${diff.removedTransformations.length}）`, `Removed transformations (${diff.removedTransformations.length})`)} tone="remove">
              {diff.removedTransformations.map((x) => <li key={x.id}>{starName(x.starName, x.starNameEn, lang)}<MutagenChip type={x.type} scope={x.sourceScope} /> <span className="text-ink2">{x.sourceStem}</span></li>)}
            </DiffGroup>
            <DiffGroup icon="⇄" title={t(`来源变化（${diff.changedSources.length}）`, `Changed transformation sources (${diff.changedSources.length})`)} tone="change">
              {diff.changedSources.map((c) => <li key={c.type + c.starName}>{c.starName}化{c.type}: {c.before.sourceScope}/{c.before.sourceStem} → {c.after.sourceScope}/{c.after.sourceStem}</li>)}
            </DiffGroup>
          </div>
          <DiffGroup icon="+" title={t(`新增流曜（${diff.addedTransit.length}）`, `Added transit stars (${diff.addedTransit.length})`)} tone="add">
            {diff.addedTransit.map((s) => <li key={s.id}>{s.name} @ {natal.byId[s.positionId].earthlyBranch}</li>)}
          </DiffGroup>
          <DiffGroup icon="−" title={t(`移除流曜（${diff.removedTransit.length}）`, `Removed transit stars (${diff.removedTransit.length})`)} tone="remove">
            {diff.removedTransit.map((s) => <li key={s.id}>{s.name} @ {natal.byId[s.positionId].earthlyBranch}</li>)}
          </DiffGroup>
          <DiffGroup icon="=" title={t("未变化的本命属性", "Unchanged natal properties")} tone="same">
            <li>{t(`${diff.unchangedNatal.positions} 个物理位置、${diff.unchangedNatal.stars} 颗本命星曜及其位置、生年四化——全部不变。`, `${diff.unchangedNatal.positions} physical positions, ${diff.unchangedNatal.stars} natal stars and their placements, birth-year transformations — all unchanged.`)}</li>
          </DiffGroup>
        </div>
      ) : (
        <Empty title={t("无法比较", "Cannot compare")}>{t("至少一侧没有可用数据。", "At least one side has no data.")}</Empty>
      )}
      <p className="flex items-center gap-2 text-[11px] text-ink2"><Tag kind="model" />{t("差异描述的是符号数据的变化，不是对现实事件的保证或预测。", "Differences describe symbolic data, not guaranteed or predicted real events.")}</p>
    </div>
  );
}

function shiftMonth(d: string, n: number) {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) + n;
  const yy = y + Math.floor((m - 1) / 12), mm = ((m - 1) % 12 + 12) % 12 + 1;
  return isoDate(Math.min(2100, yy), mm, Math.min(28, +d.slice(8, 10)));
}

function DiffGroup({ icon, title, tone, children }: { icon: string; title: string; tone: "add" | "remove" | "change" | "same"; children: React.ReactNode }) {
  const color = { add: "text-green", remove: "text-danger", change: "text-lemon", same: "text-ink2" }[tone];
  return (
    <section className="border border-line p-3 text-xs">
      <h4 className={clsx("mb-1.5 flex items-center gap-1.5", color)}><span aria-hidden className="font-mono">{icon}</span>{title}</h4>
      <ul className="max-h-52 space-y-0.5 overflow-auto text-ink2">{children}</ul>
    </section>
  );
}

export type { ChartScope };
