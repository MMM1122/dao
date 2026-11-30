"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { Button, Mono, Empty, Tag, Segmented } from "@/components/ui";
import { useZiweiWorkspace, type LabelMode } from "@/stores/ziweiWorkspace";
import {
  SCOPE_META, ALL_SCOPES, transformationMatrix, mappingTable, contextFor, palaceDisplayName,
  type NatalModel, type Workspace, type ChartScope, type TransformationRecord,
} from "@/lib/engines/ziwei/adapter";
import { interpretTransformation } from "@/lib/engines/ziwei/interpret";
import { copyText, downloadJSON, stamp } from "@/lib/storage/export";
import { MutagenChip, Term, starName } from "./shared";
import { InterpretationCard } from "./Inspector";

/* ───────── Runtime debugger log ───────── */
export function RuntimeLogPanel() {
  const { t } = useT();
  const { logs, clearLogs } = useZiweiWorkspace();
  const [filter, setFilter] = useState<ChartScope | "all" | "any">("any");
  const [open, setOpen] = useState<number | null>(null);
  const shown = logs.filter((l) => filter === "any" || l.scope === filter || l.scope === "all").slice().reverse();
  return (
    <div className="space-y-2" data-testid="runtime-log">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-ink2">
          {t("按作用域筛选", "Filter by scope")}{" "}
          <select value={filter} onChange={(e) => setFilter(e.target.value as ChartScope | "any")} className="h-7 border border-line bg-bg px-1 text-xs text-ink" data-testid="log-filter">
            <option value="any">{t("全部", "all")}</option>
            {ALL_SCOPES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <Button size="sm" variant="ghost" onClick={clearLogs}>{t("清空", "Clear")}</Button>
        <span className="text-[10.5px] text-ink2">{t("只记录真实发生的计算；仅存于内存，不含出生信息。", "Only operations that actually ran are logged; memory only, no birth data.")}</span>
      </div>
      <ol className="max-h-72 overflow-auto border border-line bg-bg font-mono text-[11px]">
        {shown.length === 0 && <li className="p-3 text-ink2">—</li>}
        {shown.map((l) => (
          <li key={l.id} className="border-b border-line/60">
            <button type="button" onClick={() => setOpen(open === l.id ? null : l.id)} className="flex w-full items-baseline gap-2 px-2 py-1 text-left hover:bg-bg2" aria-expanded={open === l.id}>
              <span className="text-ink2/70">{l.ts.slice(11, 23)}</span>
              <span className={clsx("w-16 shrink-0", l.type === "ERROR" ? "text-danger" : l.type === "DIFF" ? "text-lemon" : "text-gold")}>[{l.type}]</span>
              <span className="w-14 shrink-0 text-ink2">{l.scope}</span>
              <span className="text-ink">{l.output}</span>
            </button>
            {open === l.id && <pre className="whitespace-pre-wrap px-2 pb-2 text-ink2">{JSON.stringify({ input: l.input, error: l.error ?? null }, null, 2)}</pre>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ───────── JSON ───────── */
export function JsonPanel({ natal, ws }: { natal: NatalModel; ws: Workspace | null }) {
  const { t } = useT();
  const [part, setPart] = useState<"natal" | "workspace" | "matrix">("workspace");
  const [msg, setMsg] = useState<string | null>(null);
  const data = part === "natal" ? natal : part === "workspace" ? ws : transformationMatrix(natal, ws, ["natal", "decadal", "age", "yearly", "monthly"]);
  return (
    <div className="space-y-2" data-testid="json-panel">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="json" value={part} onChange={setPart} options={[{ value: "workspace", label: t("当前上下文", "Current context") }, { value: "natal", label: t("本命模型", "Natal model") }, { value: "matrix", label: t("四化矩阵", "Mutagen matrix") }]} />
        <Button size="sm" onClick={async () => { setMsg((await copyText(JSON.stringify(data, null, 2))) ? t("已复制", "Copied") : t("复制失败", "Copy failed")); setTimeout(() => setMsg(null), 1500); }}>⧉ {t("复制", "Copy")}</Button>
        <Button size="sm" onClick={() => downloadJSON(`ziwei-${part}-${stamp()}.json`, data)} data-testid="json-download">⇩ JSON</Button>
        {msg && <span role="status" className="text-[11px] text-lemon">{msg}</span>}
      </div>
      <Mono maxH="380px">{JSON.stringify(data, null, 2)}</Mono>
    </div>
  );
}

/* ───────── Four transformations explorer + matrix ───────── */
const MATRIX_SCOPES: ChartScope[] = ["natal", "decadal", "age", "yearly", "monthly"];

export function MutagenPanel({ natal, ws }: { natal: NatalModel; ws: Workspace | null }) {
  const { t, lang } = useT();
  const { setHighlight, select, selectStar } = useZiweiWorkspace();
  const [picked, setPicked] = useState<TransformationRecord | null>(null);
  const matrix = useMemo(() => transformationMatrix(natal, ws, MATRIX_SCOPES), [natal, ws]);

  const pick = (tr: TransformationRecord) => {
    setPicked(tr);
    setHighlight({ positionIds: [tr.targetPositionId, tr.sourcePositionId].filter((x): x is string => !!x), starIds: tr.starId ? [tr.starId] : [], label: tr.id });
    if (tr.targetPositionId) select(tr.targetPositionId);
    if (tr.starId) selectStar(tr.starId);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]" data-testid="mutagen-panel">
      <div className="space-y-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <h3 className="font-serif text-sm text-ink">{t("四化矩阵", "Transformation matrix")}</h3>
            <Term term="mutagen" className="text-[11px]">?</Term>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs" data-testid="mutagen-matrix">
              <thead>
                <tr className="text-left text-ink2">
                  <th className="py-1 pr-2">{t("星曜", "Star")}</th>
                  <th className="pr-2">{t("位置", "Pos")}</th>
                  {MATRIX_SCOPES.map((s) => <th key={s} className="px-1 text-center">{t(SCOPE_META[s].zh, SCOPE_META[s].en)}</th>)}
                </tr>
              </thead>
              <tbody>
                {matrix.map((r) => (
                  <tr key={r.starName} className="border-t border-line">
                    <td className="py-1 pr-2 font-serif text-ink">{starName(r.starName, r.starNameEn, lang)}</td>
                    <td className="pr-2 font-mono text-ink2">{r.positionId ? natal.byId[r.positionId].earthlyBranch : "—"}</td>
                    {MATRIX_SCOPES.map((s) => (
                      <td key={s} className="px-1 text-center">
                        {r.cells[s]?.length ? r.cells[s]!.map((tr) => <MutagenChip key={tr.id} type={tr.type} scope={tr.sourceScope} onClick={() => pick(tr)} active={picked?.id === tr.id} />) : <span className="text-ink2/40">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink2">
            {t("为什么同一颗星在不同时间层有不同的四化？因为每一层都有自己的天干（生年、大限宫干、流年干……），而四化由天干查表得出。星曜本身不动——", "Why can one star carry different transformations at different levels? Each layer has its own stem (birth year, decadal palace stem, year stem…), and transformations are looked up from the stem. The star itself never moves — ")}
            <span className="text-ink">{t("一个不可变对象，多个运行时上下文。", "one immutable object, multiple runtime contexts.")}</span>
            {t(" 各层记录并存：不覆盖、不自动抵消权与忌、不自动加倍。", " Records coexist: no overwriting, no automatic cancelling of Quan and Ji, no automatic doubling.")}
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-serif text-sm text-ink">{t("按来源层", "By source layer")}</h3>
          {MATRIX_SCOPES.map((s) => {
            const ctx = contextFor(natal, ws, s);
            if (!ctx) return null;
            return (
              <div key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-1.5 text-xs">
                <span className="w-24 text-ink2">{t(SCOPE_META[s].mutagenLabel.zh, SCOPE_META[s].mutagenLabel.en)}</span>
                <span className="w-16 font-mono text-ink2">{s === "natal" ? `${t("年干", "yr stem")} ${natal.birthYearStem}` : `${ctx.heavenlyStem}${ctx.earthlyBranch}`}</span>
                {ctx.transformations.map((tr) => (
                  <button key={tr.id} type="button" onClick={() => pick(tr)} className="inline-flex items-center gap-0.5 hover:text-lemon" data-testid={`mut-${tr.id}`}>
                    {starName(tr.starName, tr.starNameEn, lang)}<MutagenChip type={tr.type} scope={tr.sourceScope} active={picked?.id === tr.id} />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="space-y-3">
        {picked ? (
          <>
            <table className="w-full border-collapse text-xs" data-testid="mutagen-record">
              <tbody>
                {([
                  [t("类型", "Type"), `化${picked.type}`],
                  [t("星曜", "Star"), `${picked.starName} ${picked.starNameEn !== picked.starName ? `(${picked.starNameEn})` : ""}`],
                  [t("来源天干", "Source stem"), picked.sourceStem],
                  [t("来源层", "Source scope"), t(SCOPE_META[picked.sourceScope].mutagenLabel.zh, SCOPE_META[picked.sourceScope].mutagenLabel.en)],
                  [t("来源宫位", "Source palace"), picked.sourcePositionId ? `${natal.byId[picked.sourcePositionId].earthlyBranch} (${palaceDisplayName(natal.byId[picked.sourcePositionId].natalName, lang)})` : t("出生年柱（非宫位）", "birth-year pillar (not a palace)")],
                  [t("目标物理位置", "Target position"), picked.targetPositionId ? natal.byId[picked.targetPositionId].earthlyBranch : "—"],
                  [t("目标本命宫名", "Target natal palace"), palaceDisplayName(picked.targetNatalName, lang)],
                  [t("目标在该层的宫名", "Target in source scope"), palaceDisplayName(picked.targetScopeName, lang)],
                  [t("规则", "Rule"), picked.sourceRuleId],
                  [t("计算配置", "Configuration"), `algorithm=${natal.conventions.algorithm}; yearDivide=${natal.conventions.yearDivide}; horoscopeDivide=${natal.conventions.horoscopeDivide}`],
                ] as const).map(([k, v]) => (
                  <tr key={k} className="border-t border-line"><th className="w-40 py-1 pr-2 text-left font-normal text-ink2">{k}</th><td className="text-ink">{v}</td></tr>
                ))}
              </tbody>
            </table>
            <InterpretationCard i={interpretTransformation(natal, ws, picked)} />
          </>
        ) : (
          <Empty title={t("点击矩阵中的任一四化", "Click any transformation in the matrix")}>{t("会显示来源天干、来源层、目标位置与在各层中的宫名，并在盘上高亮。", "Shows the source stem, source layer, target position and palace names, and highlights them on the chart.")}</Empty>
        )}
        <div className="border-l-2 border-line pl-3 text-[11px] leading-relaxed text-ink2">
          <div className="mb-1 flex gap-1"><Tag kind="traditional" /></div>
          <p><span className="text-ink">{t("生年四化", "Birth-year")}</span>：{t("由出生年干决定，终身不变。", "set by the birth-year stem; fixed for life.")}</p>
          <p><span className="text-ink">{t("运限四化", "Period")}</span>：{t("由大限宫干、流年干、流月干等决定，随时间变化。", "set by the decadal palace stem, year stem, month stem… changes over time.")}</p>
          <p><span className="text-ink"><Term term="flying">{t("宫干飞化", "Palace-stem flight")}</Term></span>：{t("用宫干查四化，见“系统架构”视图（只画 iztro 确认的源与目标）。", "see the System Architecture view (only iztro-verified sources and targets are drawn).")}</p>
          <p><span className="text-ink"><Term term="selfMutagen">{t("自化", "Self-transformation")}</Term></span>：{t("尚未实现（研究路线图）。", "not implemented yet (research roadmap).")}</p>
        </div>
      </div>
    </div>
  );
}

/* ───────── Dynamic palace remapping table ───────── */
export function MappingPanel({ natal, ws }: { natal: NatalModel; ws: Workspace | null }) {
  const { t, lang } = useT();
  const { activeScope, select, selected, labelMode, setLabelMode } = useZiweiWorkspace();
  const scopes: ChartScope[] = ["natal", "decadal", "yearly", "age", "monthly"];
  const rows = mappingTable(natal, ws, scopes);
  return (
    <div className="space-y-3" data-testid="mapping-panel">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-ink2">{t("盘面宫名显示", "Chart label mode")}</span>
        <Segmented<LabelMode>
          label={t("宫名显示", "Label mode")}
          value={labelMode}
          onChange={setLabelMode}
          testId="label-mode"
          options={[{ value: "active", label: t("仅当前层", "Active scope only") }, { value: "natal+active", label: t("本命 + 当前层", "Natal + active") }, { value: "all", label: t("所有已选层", "All selected scopes") }]}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs" data-testid="mapping-table">
          <thead>
            <tr className="text-left text-ink2">
              <th className="py-1 pr-2">{t("物理位置", "Physical position")}</th>
              {scopes.map((s) => <th key={s} className={clsx("pr-2", s === activeScope && "text-lemon")}>{t(SCOPE_META[s].zh, SCOPE_META[s].en)}</th>)}
              <th>{t("主星（固定）", "Major stars (fixed)")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.positionId} className={clsx("cursor-pointer border-t border-line hover:bg-bg2", selected === r.positionId && "bg-lemon-soft")} onClick={() => select(r.positionId)}>
                <td className="py-1 pr-2 font-mono text-ink">{r.stem}{r.branch}</td>
                {scopes.map((s) => {
                  const ctx = contextFor(natal, ws, s);
                  const isLife = s !== "natal" && ctx?.lifePositionId === r.positionId;
                  return <td key={s} className={clsx("pr-2 font-serif", isLife ? "text-lemon" : s === "natal" ? "text-gold" : "text-ink")}>{palaceDisplayName(r.names[s], lang)}</td>;
                })}
                <td className="font-serif text-ink2">{r.majorStars.map((n) => starName(n, n, lang)).join(" ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-ink2">
        <Term term="remap">{t("宫位重排", "Remapping")}</Term>
        {t("：十二个物理位置与本命星曜固定不动，每个时间层只改变“这个位置叫什么宫”。亮色 = 该层的命宫。数据直接取自 iztro 的 horoscope()。", ": the twelve physical positions and natal stars stay fixed; each time layer only changes what each position is called. Highlighted = that layer's Life palace. Data comes straight from iztro's horoscope().")}
      </p>
    </div>
  );
}
