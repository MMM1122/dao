"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { Button, Panel, Segmented, Tag } from "@/components/ui";
import { useZiweiWorkspace, type ViewMode, LAYER_IDS } from "@/stores/ziweiWorkspace";
import { useSettings } from "@/stores/settings";
import type { ChartBundle } from "@/lib/engines/ziwei";
import { buildNatal, buildWorkspace, decadalPeriods, SCOPE_META, type ChartScope } from "@/lib/engines/ziwei/adapter";
import { ArchitectureGraph } from "@/components/ziwei/ArchitectureGraph";
import { Checkbox } from "@/components/ui";
import { ChartV2 } from "./ChartV2";
import { LayerManager } from "./LayerManager";
import { Inspector } from "./Inspector";
import { Timeline, todayISO, clampDate } from "./Timeline";
import { RuntimeLogPanel, JsonPanel, MutagenPanel, MappingPanel } from "./Panels";
import { DecadalExplorer, ComparisonPanel } from "./DecadalComparison";
import { ReportPanel, Encyclopedia } from "./ReportEncyclopedia";
import { LearningMode } from "./Learning";
import { Tabs, Term } from "./shared";

type BottomTab = "logs" | "trace" | "json" | "compare" | "mutagen" | "mapping" | "decadal" | "report" | "encyclopedia";
const SCOPES: ChartScope[] = ["natal", "decadal", "age", "yearly", "monthly"];

export function ZiweiWorkspace({ bundle, traceSlot, isDemo }: { bundle: ChartBundle; traceSlot: React.ReactNode; isDemo: boolean }) {
  const { t, p } = useT();
  const st = useZiweiWorkspace();
  const { theme, toggleTheme } = useSettings();
  const [bottom, setBottom] = useState<BottomTab>("mutagen");
  const [mobilePane, setMobilePane] = useState<"layers" | "chart" | "inspector">("chart");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [allFlights, setAllFlights] = useState(false);

  // immutable natal model: rebuilt only when the compiled chart changes
  const natal = useMemo(() => buildNatal(bundle), [bundle]);
  const periods = useMemo(() => decadalPeriods(bundle, natal), [bundle, natal]);

  // keep a valid selected date for this chart
  useEffect(() => {
    const d = useZiweiWorkspace.getState().date;
    if (!d || d < natal.birthSolar) useZiweiWorkspace.getState().setDate(clampDate(todayISO(), natal));
    const life = natal.positions.find((x) => x.natalKey === "soul");
    useZiweiWorkspace.getState().select(life?.id ?? null);
    useZiweiWorkspace.getState().setHighlight(null);
    useZiweiWorkspace.getState().log({ type: "INIT", scope: "natal", input: { engine: natal.engine, demo: isDemo }, output: `Natal chart initialized: ${natal.positions.length} positions, ${Object.keys(natal.starIndex).length} stars` });
    useZiweiWorkspace.getState().log({ type: "CONFIG", scope: "all", input: { ...natal.conventions }, output: "Calculation settings loaded" });
  }, [natal, isDemo]);

  const date = st.date ?? natal.birthSolar;
  // only the derived context is recalculated when the selected moment changes
  const ws = useMemo(() => buildWorkspace(bundle, natal, date, st.timeIndex), [bundle, natal, date, st.timeIndex]);

  useEffect(() => {
    const log = useZiweiWorkspace.getState().log;
    log({ type: "DATE", scope: "all", input: { date: ws.date, timeIndex: ws.timeIndex }, output: "Selected date updated" });
    if (ws.status.kind !== "ok") {
      log({ type: "TICK", scope: "all", input: { date: ws.date }, output: "Horoscope not computed", error: ws.status.kind });
      return;
    }
    log({ type: "TICK", scope: "all", input: { date: ws.date }, output: `Horoscope context recalculated (${Object.keys(ws.contexts).length} scopes; ${ws.childhood ? "childhood period" : "decadal period"})` });
    const dec = ws.contexts.decadal!;
    log({ type: "MAP", scope: "decadal", input: { stemBranch: dec.heavenlyStem + dec.earthlyBranch }, output: `Decadal palace mapping resolved: Life @ ${dec.lifePositionId}` });
    const yr = ws.contexts.yearly!;
    log({ type: "MAP", scope: "yearly", input: { stemBranch: yr.heavenlyStem + yr.earthlyBranch }, output: `Yearly palace mapping resolved: Life @ ${yr.lifePositionId}` });
    log({ type: "MUTAGEN", scope: "yearly", input: { stem: yr.heavenlyStem }, output: `Yearly transformations extracted: ${yr.transformations.map((x) => x.starName + x.type).join(" ")}` });
    log({ type: "RENDER", scope: "all", input: {}, output: "Chart visualization updated" });
  }, [ws]);

  const view = st.viewMode;
  const layersForView = view === "overlay" ? { ...st.layers, decadalNames: true, yearlyNames: true, decadalMutagen: true, yearlyMutagen: true } : st.layers;
  const labelForView = view === "overlay" ? "all" : st.labelMode;
  const selIndex = st.selected ? natal.byId[st.selected].index : null;

  const chartNode =
    view === "architecture" ? (
      <Panel kicker="ARCHITECTURE" title={t("宫位依赖图（宫干飞化来自 iztro）", "Palace dependency graph (palace-stem flights from iztro)")} actions={<><Tag kind="analogy" /><Checkbox checked={allFlights} onChange={setAllFlights} label={t("显示全部宫干飞化", "Show all palace-stem flights")} /></>}>
        <ArchitectureGraph chart={bundle.chart} selected={selIndex} onSelect={(i) => st.select(natal.positions.find((x) => x.index === i)!.id)} showAllFlights={allFlights} />
      </Panel>
    ) : (
      <ChartV2
        natal={natal}
        ws={ws}
        chart={bundle.chart}
        activeScope={st.activeScope}
        layers={layersForView}
        labelMode={labelForView}
        opacity={st.overlayOpacity}
        selected={st.selected}
        onSelect={(pid) => {
          st.select(pid);
          if (mobilePane !== "chart") setMobilePane("inspector");
        }}
        highlight={st.highlight}
        onTransformation={(tr) => {
          setBottom("mutagen");
          st.setHighlight({ positionIds: [tr.targetPositionId, tr.sourcePositionId].filter((x): x is string => !!x), starIds: tr.starId ? [tr.starId] : [], label: tr.id });
        }}
      />
    );

  return (
    <div className="space-y-4" data-testid="ziwei-workspace">
      {/* top bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-bg2/60 px-3 py-2">
        <div className="min-w-0 text-[11px] text-ink2">
          <span className="font-mono text-ink">{natal.birthSolar}</span> · {t("时辰", "hour")} {natal.timeIndex} · {natal.gender} · <span className="font-mono">{natal.engine}</span>
          {isDemo && <span className="ml-2 border border-gold/50 px-1 text-gold">{t("虚构示例", "fictional demo")}</span>}
        </div>
        <div className="text-[11px] text-ink2">{t("所选日期", "Selected")}: <span className="font-mono text-lemon" data-testid="ws-date">{ws.date}</span></div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented<ChartScope> label={t("当前时间层", "Active scope")} value={st.activeScope} onChange={st.setScope} testId="scope-switch" options={SCOPES.map((s) => ({ value: s, label: t(SCOPE_META[s].zh, SCOPE_META[s].en) }))} />
          <Segmented<ViewMode>
            label={t("视图", "View")}
            value={view}
            onChange={st.setViewMode}
            testId="view-switch"
            options={[{ value: "traditional", label: t("传统", "Traditional") }, { value: "overlay", label: t("多层叠加", "Overlay") }, { value: "architecture", label: t("系统架构", "Architecture") }, { value: "learning", label: t("学习", "Learn") }]}
          />
          <Button size="sm" variant="ghost" onClick={toggleTheme} aria-label={t("切换主题", "Toggle theme")}>{theme === "dark" ? "◐" : "◑"}</Button>
        </div>
      </div>

      {/* mobile pane switch */}
      <div className="lg:hidden">
        <Segmented label={t("面板", "Pane")} value={mobilePane} onChange={setMobilePane} testId="mobile-pane" options={[{ value: "layers", label: t("图层", "Layers") }, { value: "chart", label: t("命盘", "Chart") }, { value: "inspector", label: view === "learning" ? t("课程", "Lessons") : t("检视器", "Inspector") }]} />
      </div>

      <div className={clsx("grid gap-4", leftOpen && rightOpen ? "lg:grid-cols-[250px_minmax(0,1fr)_360px]" : leftOpen ? "lg:grid-cols-[250px_minmax(0,1fr)_40px]" : rightOpen ? "lg:grid-cols-[40px_minmax(0,1fr)_360px]" : "lg:grid-cols-[40px_minmax(0,1fr)_40px]")}>
        <aside className={clsx("min-w-0", mobilePane !== "layers" && "hidden lg:block")} aria-label={t("时间层与图层", "Time layers and layers")}>
          {leftOpen ? (
            <Panel kicker="LAYERS" title={t("图层管理", "Layer manager")} actions={<button type="button" className="hidden text-xs text-ink2 hover:text-ink lg:inline" onClick={() => setLeftOpen(false)} aria-label={t("收起图层面板", "Collapse layer panel")}>«</button>}>
              <LayerManager />
            </Panel>
          ) : (
            <button type="button" onClick={() => setLeftOpen(true)} className="hidden h-full w-full border border-line text-xs text-ink2 hover:text-ink lg:block" aria-label={t("展开图层面板", "Expand layer panel")}>»</button>
          )}
        </aside>
        <div className={clsx("min-w-0", mobilePane !== "chart" && "hidden lg:block")}>
          {chartNode}
          <p className="mt-2 text-[10.5px] text-ink2">
            {t("亮框 = 当前时间层的命宫位置；星曜固定在本命位置；宫名随时间层重排。", "Bright frame = the active scope's Life palace; stars stay in natal positions; names remap per scope.")}{" "}
            <Term term="remap">{t("这是什么？", "What is this?")}</Term>
          </p>
        </div>
        <aside className={clsx("min-w-0", mobilePane !== "inspector" && "hidden lg:block")} aria-label={t("宫位检视器", "Palace inspector")}>
          {rightOpen ? (
            <Panel kicker={view === "learning" ? "LEARN" : "INSPECTOR"} title={view === "learning" ? t("互动课程", "Guided lessons") : t("宫位检视器", "Palace inspector")} actions={<button type="button" className="hidden text-xs text-ink2 hover:text-ink lg:inline" onClick={() => setRightOpen(false)} aria-label={t("收起检视器", "Collapse inspector")}>»</button>}>
              {view === "learning" ? <LearningMode chart={bundle.chart} natal={natal} ws={ws} /> : <Inspector bundle={bundle} natal={natal} ws={ws} />}
            </Panel>
          ) : (
            <button type="button" onClick={() => setRightOpen(true)} className="hidden h-full w-full border border-line text-xs text-ink2 hover:text-ink lg:block" aria-label={t("展开检视器", "Expand inspector")}>«</button>
          )}
        </aside>
      </div>

      <Panel kicker="TIMELINE" title={t("互动人生时间线（符号周期）", "Interactive life timeline (symbolic periods)")}>
        <Timeline natal={natal} ws={ws} periods={periods} />
      </Panel>

      <section className="border border-line bg-bg2/60">
        <div className="px-3 pt-2">
          <Tabs<BottomTab>
            value={bottom}
            onChange={setBottom}
            label={t("工具面板", "Tool panels")}
            testId="bottom-tabs"
            tabs={[
              { id: "mutagen", label: t("四化", "Transformations") },
              { id: "mapping", label: t("宫位重排", "Remapping") },
              { id: "decadal", label: t("大限", "Decades") },
              { id: "compare", label: t("比较", "Comparison") },
              { id: "report", label: t("读盘报告", "Reading report") },
              { id: "encyclopedia", label: t("星曜百科", "Star encyclopedia") },
              { id: "logs", label: t("运行日志", "Runtime log") },
              { id: "trace", label: t("规则追踪", "Rule trace") },
              { id: "json", label: "JSON" },
            ]}
          />
        </div>
        <div className="p-4">
          {bottom === "mutagen" && <MutagenPanel natal={natal} ws={ws} />}
          {bottom === "mapping" && <MappingPanel natal={natal} ws={ws} />}
          {bottom === "decadal" && <DecadalExplorer natal={natal} ws={ws} periods={periods} bureau={bundle.chart.fiveElementsClass.zh} />}
          {bottom === "compare" && <ComparisonPanel bundle={bundle} natal={natal} ws={ws} />}
          {bottom === "report" && <ReportPanel chart={bundle.chart} natal={natal} ws={ws} />}
          {bottom === "encyclopedia" && <Encyclopedia natal={natal} />}
          {bottom === "logs" && <RuntimeLogPanel />}
          {bottom === "trace" && traceSlot}
          {bottom === "json" && <JsonPanel natal={natal} ws={ws} />}
        </div>
      </section>
      <p className="text-[10.5px] text-ink2">{p({ zh: `可见图层：${LAYER_IDS.filter((l) => st.layers[l]).length}/${LAYER_IDS.length}。确定性计算 ≠ 预测效力；传统解读、现代类比与实证证据分别标注。`, en: `Visible layers: ${LAYER_IDS.filter((l) => st.layers[l]).length}/${LAYER_IDS.length}. Deterministic computation ≠ predictive validity; traditional readings, modern analogies and empirical evidence are labelled separately.` })}</p>
    </div>
  );
}
