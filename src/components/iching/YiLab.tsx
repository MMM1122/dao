"use client";

import { useEffect, useMemo, useState } from "react";
import { LabShell, ConceptExplorer, SaveToNotebook } from "@/components/layout/LabShell";
import { Button, Panel, Segmented, Mono, Limitations, Flash, useFlash, Stat } from "@/components/ui";
import { HexagramGlyph } from "./HexagramGlyph";
import { HypercubeGraph } from "./HypercubeGraph";
import {
  hexagram, applyChanges, flipLine, toBinary, hamming, diffLines, shortestPath, castCoins, searchHexagrams,
  TRIGRAMS, hypercubeEdges, HEXAGRAMS,
} from "@/lib/engines/iching";
import { HEXAGRAM_SOURCE } from "@/data/hexagrams";
import { mulberry32, freshSeed } from "@/lib/random/prng";
import { useT } from "@/lib/i18n";
import { downloadJSON, stamp } from "@/lib/storage/export";
import { LABS } from "@/data/labs";

interface Transition {
  from: number;
  to: number;
  op: "flip" | "apply" | "cast" | "jump" | "path";
  lines: number[];
}

const START = 63;

export function YiLab() {
  const { t, p, lang } = useT();
  const lab = LABS[0];
  const [current, setCurrent] = useState(START);
  const [changing, setChanging] = useState<number[]>([]);
  const [history, setHistory] = useState<Transition[]>([]);
  const [target, setTarget] = useState<number | null>(0);
  const [mode, setMode] = useState<"explorer" | "graph" | "algorithm">("explorer");
  const [layout, setLayout] = useState<"layered" | "projection">("layered");
  const [selectMode, setSelectMode] = useState<"current" | "target">("target");
  const [query, setQuery] = useState("");
  const [pathStep, setPathStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lastCast, setLastCast] = useState<number[] | null>(null);
  const [msg, flash] = useFlash();

  const h = hexagram(current);
  const transformed = applyChanges(current, changing);
  const ht = hexagram(transformed);
  const path = useMemo(() => (target === null ? [] : shortestPath(current, target)), [current, target]);
  const results = useMemo(() => searchHexagrams(query).slice(0, 64), [query]);

  // reset the path animation whenever the endpoints change (state adjustment during render)
  const pathKey = `${current}-${target}`;
  const [prevPathKey, setPrevPathKey] = useState(pathKey);
  if (prevPathKey !== pathKey) {
    setPrevPathKey(pathKey);
    setPathStep(0);
    setPlaying(false);
  }

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPathStep((s) => {
        if (s >= path.length - 1) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 700);
    return () => window.clearInterval(id);
  }, [playing, path.length]);

  const push = (tr: Transition) => {
    setHistory((hs) => [...hs, tr]);
    setCurrent(tr.to);
  };

  const toggleChanging = (k: number) => setChanging((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k].sort()));
  const apply = () => {
    if (!changing.length) return;
    push({ from: current, to: transformed, op: "apply", lines: changing });
    setChanging([]);
    setLastCast(null);
  };
  const flip = (k: number) => {
    push({ from: current, to: flipLine(current, k), op: "flip", lines: [k] });
    setChanging([]);
  };
  const cast = () => {
    const r = castCoins(mulberry32(freshSeed()));
    push({ from: current, to: r.original, op: "cast", lines: [] });
    setChanging(r.changing);
    setLastCast(r.sums);
  };
  const jump = (v: number) => {
    if (v === current) return;
    push({ from: current, to: v, op: "jump", lines: diffLines(current, v) });
    setChanging([]);
    setLastCast(null);
  };
  const undo = () => {
    if (!history.length) return;
    const last = history[history.length - 1];
    setHistory(history.slice(0, -1));
    setCurrent(last.from);
    setChanging([]);
  };
  const reset = () => {
    setCurrent(START);
    setChanging([]);
    setHistory([]);
    setTarget(0);
    setLastCast(null);
  };
  const walkPath = () => {
    if (path.length < 2) return;
    const trs: Transition[] = [];
    for (let i = 0; i < path.length - 1; i++) trs.push({ from: path[i], to: path[i + 1], op: "path", lines: diffLines(path[i], path[i + 1]) });
    setHistory((hs) => [...hs, ...trs]);
    setCurrent(path[path.length - 1]);
    setChanging([]);
  };

  const exportState = () => ({
    module: "iching",
    convention: "line k (1=bottom) ↔ bit k−1; yang=1; binary displayed top line first (MSB-first)",
    current: { value: current, binary: toBinary(current), kingWen: h.kingWen, name: h.zh },
    changingLines: changing,
    transformed: { value: transformed, binary: toBinary(transformed), kingWen: ht.kingWen, name: ht.zh },
    target,
    shortestPath: path.map((v) => ({ value: v, binary: toBinary(v), kingWen: hexagram(v).kingWen })),
    history,
  });

  const opLabel = (op: Transition["op"]) =>
    ({ flip: t("翻转", "flip"), apply: t("变爻", "apply"), cast: t("起卦", "cast"), jump: t("跳转", "jump"), path: t("路径", "path") })[op];

  const mask = changing.reduce((m, k) => m | (1 << (k - 1)), 0);

  return (
    <LabShell
      index="01"
      title={lab.name}
      subtitle={{
        zh: "把阴阳记作 0 与 1，六十四卦即为 6 位二进制状态空间。变爻即比特翻转，任意两卦之间的最短变化路径长度等于它们的汉明距离。",
        en: "Write yin and yang as 0 and 1, and the 64 hexagrams become a six-bit state space. A changing line is a bit flip; the shortest transition between two hexagrams has length equal to their Hamming distance.",
      }}
      layer={lab.layer}
      tags={["traditional", "model", "analogy"]}
      toolbar={
        <>
          <Button size="sm" onClick={undo} disabled={!history.length} data-testid="yi-undo">↶ {t("撤销", "Undo")}</Button>
          <Button size="sm" onClick={reset} data-testid="yi-reset">{t("重置", "Reset")}</Button>
          <Button size="sm" onClick={() => { downloadJSON(`yi-engine-${stamp()}.json`, exportState()); flash(t("已导出 JSON", "JSON exported")); }} data-testid="yi-export">⇩ JSON</Button>
          <SaveToNotebook module="iching" title={`${h.kingWen} ${h.zh} → ${ht.kingWen} ${ht.zh}`} getConfiguration={exportState} onSaved={() => flash(t("已存入笔记", "Saved to notebook"))} />
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(320px,420px)_1fr]">
        {/* Left: state */}
        <div className="min-w-0 space-y-6">
          <Panel kicker="STATE" title={t("当前状态 · 本卦与之卦", "Current state · original & transformed")}>
            <div className="flex items-start justify-around gap-6 py-2">
              <div className="flex flex-col items-center gap-3">
                <HexagramGlyph value={current} changing={changing} onToggle={toggleChanging} size={132} testId="yi-glyph" />
                <div className="text-center">
                  <div className="font-serif text-2xl text-ink" data-testid="yi-current-name">{h.zh}</div>
                  <div className="text-xs text-ink2">#{h.kingWen} · {lang === "zh" ? h.imageName : h.en}</div>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center self-center font-mono text-xs text-ink2">
                <span>{changing.length ? "⊕" : "="}</span>
                <span className="mt-1">{changing.length ? `0b${toBinary(mask)}` : ""}</span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <HexagramGlyph value={transformed} size={132} highlight={changing.length > 0} />
                <div className="text-center">
                  <div className="font-serif text-2xl text-ink" data-testid="yi-transformed-name">{ht.zh}</div>
                  <div className="text-xs text-ink2">#{ht.kingWen} · {lang === "zh" ? ht.imageName : ht.en}</div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-ink2">{t("点击任一爻以标记 / 取消变爻（○ 老阳，× 老阴）", "Click a line to mark/unmark it as changing (○ old yang, × old yin)")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={apply} disabled={!changing.length} data-testid="yi-apply">{t("应用变爻", "Apply changes")}</Button>
              <Button onClick={cast} data-testid="yi-cast">{t("三钱起卦", "Three-coin cast")}</Button>
            </div>
            {lastCast && (
              <p className="mt-2 text-center font-mono text-[11px] text-ink2">
                {t("掷得（自下而上）", "Sums (bottom→top)")}: {lastCast.join(" ")} · {t("6/9 为变爻", "6/9 = changing")}
              </p>
            )}
            <div className="mt-5 grid grid-cols-3 gap-x-4 gap-y-3 border-t border-line pt-4">
              <Stat label={t("二进制（上→下）", "Binary (top→bottom)")} value={<span data-testid="yi-binary">{toBinary(current)}</span>} />
              <Stat label={t("十进制", "Decimal")} value={current} />
              <Stat label={t("文王序", "King Wen #")} value={h.kingWen} />
              <Stat label={t("上卦", "Upper")} value={`${h.upper.symbol} ${h.upper.zh}`} sub={p(h.upper.image)} />
              <Stat label={t("下卦", "Lower")} value={`${h.lower.symbol} ${h.lower.zh}`} sub={p(h.lower.image)} />
              <Stat label={t("至之卦汉明距离", "Hamming → transformed")} value={hamming(current, transformed)} highlight={changing.length > 0} />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-ink2">
              <span className="text-ink">{t("主题", "Theme")}:</span> {p(h.theme)} <span className="text-ink2/70">({t("原创关键词概括，非占断", "original keyword summary, not a reading")})</span>
            </p>
          </Panel>

          <Panel kicker="OPERATIONS" title={t("直接翻转单爻", "Flip a single line")}>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((k) => (
                <Button key={k} size="sm" onClick={() => flip(k)} aria-label={t(`翻转第${k}爻`, `Flip line ${k}`)} data-testid={`yi-flip-${k}`}>
                  {k}
                </Button>
              ))}
            </div>
            <p className="mt-2 font-mono text-[11px] text-ink2">state ← state XOR (1 &lt;&lt; (k − 1))</p>
          </Panel>

          <Panel kicker="SEARCH" title={t("检索六十四卦", "Search the 64 hexagrams")}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("中文名 / 拼音 / 英文名 / 序号 / 二进制", "Chinese / pinyin / English / number / binary")}
              className="h-9 w-full border border-line bg-bg px-3 text-sm text-ink placeholder:text-ink2/60"
              aria-label={t("检索卦", "Search hexagrams")}
              data-testid="yi-search"
            />
            <ul className="mt-3 grid max-h-60 grid-cols-2 gap-1 overflow-auto pr-1 text-xs" data-testid="yi-results">
              {results.map((x) => (
                <li key={x.kingWen} className="flex items-center gap-1">
                  <button type="button" onClick={() => jump(x.value)} className="flex flex-1 items-center gap-2 px-2 py-1 text-left text-ink2 hover:bg-lemon-soft hover:text-ink" title={t("设为当前", "Set as current")}>
                    <span className="font-serif text-base text-ink">{x.unicode}</span>
                    <span className="truncate">{x.kingWen}. {x.zh} <span className="text-ink2/70">{lang === "en" ? x.en : x.pinyin}</span></span>
                  </button>
                  <button type="button" onClick={() => setTarget(x.value)} className="px-1 font-mono text-[10px] text-ink2 hover:text-lemon" title={t("设为目标", "Set as target")} aria-label={t(`设 ${x.zh} 为目标`, `Set ${x.en} as target`)}>
                    ◎
                  </button>
                </li>
              ))}
              {!results.length && <li className="col-span-2 text-ink2">{t("没有匹配结果", "No matches")}</li>}
            </ul>
          </Panel>
        </div>

        {/* Right: modes */}
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label={t("模式", "Mode")}
              value={mode}
              onChange={setMode}
              testId="yi-mode"
              options={[
                { value: "explorer", label: t("探索", "Explorer") },
                { value: "graph", label: t("图", "Graph") },
                { value: "algorithm", label: t("算法", "Algorithm") },
              ]}
            />
          </div>

          {mode === "explorer" && (
            <>
              <Panel kicker="TRIGRAMS" title={t("八卦 · 3 位", "Eight trigrams · 3 bits")}>
                <div className="grid grid-cols-4 gap-px bg-line sm:grid-cols-8">
                  {TRIGRAMS.map((tg) => {
                    const active = tg.value === h.upper.value || tg.value === h.lower.value;
                    return (
                      <div key={tg.id} className={`flex flex-col items-center gap-1 bg-bg p-3 ${active ? "outline outline-1 -outline-offset-1 outline-lemon" : ""}`}>
                        <span className="font-serif text-3xl text-ink">{tg.symbol}</span>
                        <span className="font-serif text-sm text-ink">{tg.zh} · {p(tg.image)}</span>
                        <span className="font-mono text-[10px] text-ink2">{tg.value.toString(2).padStart(3, "0")}</span>
                        {active && <span className="font-mono text-[9px] text-lemon">{tg.value === h.upper.value && tg.value === h.lower.value ? t("上+下", "U+L") : tg.value === h.upper.value ? t("上卦", "upper") : t("下卦", "lower")}</span>}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-ink2">
                  {t("约定：爻自下而上编号 1–6；第 k 爻存于第 k−1 位（最低位 = 初爻）；阳 = 1、阴 = 0；二进制字符串自上而下显示（最高位在前），与卦画同向。value = 下卦 + 8 × 上卦。",
                     "Convention: lines are numbered 1–6 from the bottom; line k is stored in bit k−1 (LSB = bottom line); yang = 1, yin = 0; binary strings are displayed top line first (MSB-first), matching the glyph. value = lower + 8 × upper.")}
                </p>
              </Panel>
              <Panel kicker="ALL 64" title={t("六十四卦（文王序）", "All 64 (King Wen order)")}>
                <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
                  {HEXAGRAMS.map((x) => (
                    <button
                      key={x.kingWen}
                      type="button"
                      onClick={() => jump(x.value)}
                      title={`${x.kingWen}. ${x.zh} · ${x.en} · ${toBinary(x.value)}`}
                      aria-label={`${x.kingWen} ${x.zh} ${x.en}`}
                      className={`flex aspect-square items-center justify-center font-serif text-xl transition-colors ${x.value === current ? "bg-lemon-soft text-lemon" : x.value === transformed && changing.length ? "text-gold" : "text-ink2 hover:text-ink"}`}
                    >
                      {x.unicode}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-ink2">{p(HEXAGRAM_SOURCE)}</p>
              </Panel>
            </>
          )}

          {mode === "graph" && (
            <Panel
              kicker="Q6 HYPERCUBE"
              title={t(`状态空间图：64 节点 · ${hypercubeEdges().length} 条边`, `State-space graph: 64 nodes · ${hypercubeEdges().length} edges`)}
              actions={
                <>
                  <Segmented label={t("布局", "Layout")} value={layout} onChange={setLayout} options={[{ value: "layered", label: t("按阳爻数分层", "Layered") }, { value: "projection", label: t("线性投影", "Projection") }]} />
                  <Segmented label={t("点击设置", "Click sets")} value={selectMode} onChange={setSelectMode} options={[{ value: "target", label: t("目标", "Target") }, { value: "current", label: t("当前", "Current") }]} />
                </>
              }
            >
              <HypercubeGraph current={current} target={target} path={path} pathStep={pathStep} layout={layout} selectMode={selectMode} onSelect={(v) => (selectMode === "target" ? setTarget(v) : jump(v))} />
              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-xs text-ink2">
                <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-full bg-lemon" /> {t("当前", "Current")}</span>
                <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rotate-45 border border-lemon" /> {t("目标", "Target")}</span>
                <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-full bg-green" /> {t("相邻（差一爻）", "Neighbour (1 bit)")}</span>
                <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-5 bg-lemon" /> {t("最短路径", "Shortest path")}</span>
              </div>
              {target !== null && (
                <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto]">
                  <div>
                    <div className="text-xs text-ink2">
                      {h.zh} → {hexagram(target).zh} · {t("汉明距离", "Hamming distance")} <span className="font-mono text-ink" data-testid="yi-hamming">{hamming(current, target)}</span> · {t("路径长度", "path length")} <span className="font-mono text-ink" data-testid="yi-pathlen">{Math.max(0, path.length - 1)}</span>
                    </div>
                    <ol className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[11px]">
                      {path.map((v, i) => (
                        <li key={i} className={`flex items-center gap-1 ${i === pathStep ? "text-lemon" : "text-ink2"}`}>
                          {i > 0 && <span aria-hidden>→</span>}
                          <span title={toBinary(v)}>{hexagram(v).zh}<span className="text-ink2/60">({toBinary(v)})</span></span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="flex flex-wrap gap-2 self-start">
                    <Button size="sm" onClick={() => { setPathStep(0); setPlaying(true); }} disabled={path.length < 2} data-testid="yi-animate">▶ {t("动画", "Animate")}</Button>
                    <Button size="sm" onClick={walkPath} disabled={path.length < 2} data-testid="yi-walk">{t("沿路径转移", "Walk path")}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setTarget(null)}>{t("清除目标", "Clear")}</Button>
                  </div>
                </div>
              )}
              <p className="mt-4 text-[11px] leading-relaxed text-ink2">
                {t("此图是二进制状态空间的数学表示（超立方体 Q6）：两节点相连当且仅当它们恰好相差一爻。它不是文王卦序，也不是传统卦图。最短路径由广度优先搜索求得，长度恒等于汉明距离。",
                   "This graph is a mathematical representation of the binary state space (the hypercube Q6): two nodes are joined iff they differ in exactly one line. It is not the King Wen sequence or a traditional diagram. Shortest paths come from breadth-first search and always have length equal to the Hamming distance.")}
              </p>
            </Panel>
          )}

          {mode === "algorithm" && (
            <div className="grid gap-6 xl:grid-cols-2">
              <Panel kicker="STEP" title={t("状态转移", "State transition")}>
                {history.length ? (
                  (() => {
                    const last = history[history.length - 1];
                    return (
                      <div className="space-y-2 font-mono text-xs">
                        <div className="text-ink2">prev  = <span className="text-ink">{toBinary(last.from)}</span> ({last.from}) {hexagram(last.from).zh}</div>
                        <div className="text-ink2">op    = <span className="text-gold">{last.op}</span> lines [{last.lines.join(", ")}] mask {toBinary(last.from ^ last.to)}</div>
                        <div className="text-ink2">next  = <span className="text-lemon">{toBinary(last.to)}</span> ({last.to}) {hexagram(last.to).zh}</div>
                        <div className="text-ink2">d_H   = {hamming(last.from, last.to)}</div>
                      </div>
                    );
                  })()
                ) : (
                  <p className="text-xs text-ink2">{t("尚无转移。翻转一爻、应用变爻或起卦以生成日志。", "No transitions yet. Flip a line, apply changes, or cast to generate logs.")}</p>
                )}
                <div className="mt-4">
                  <div className="mb-1 text-xs text-ink2">{t("待应用", "Pending")}</div>
                  <div className="font-mono text-xs text-ink2">
                    state = {toBinary(current)} · changing = [{changing.join(", ")}] · mask = {toBinary(mask)} → {toBinary(transformed)}
                  </div>
                </div>
              </Panel>
              <Panel kicker="PSEUDOCODE" title={t("伪代码", "Pseudocode")}>
                <Mono>{`// line k ∈ {1..6}, bottom = 1  ↔  bit k-1
flip(state, k):
    return state XOR (1 << (k - 1))

apply(state, changing):
    for k in changing: state = flip(state, k)
    return state           // 之卦 transformed hexagram

hamming(a, b):  return popcount(a XOR b)

shortestPath(a, b):        // BFS on Q6
    queue = [a]; prev[a] = ⊥
    while queue: v = pop()
        for k in 1..6: u = flip(v, k)
            if unseen(u): prev[u] = v; push(u)
    return reconstruct(prev, b)   // length = hamming(a, b)`}</Mono>
              </Panel>
              <Panel kicker="LOG" title={t("转移日志", "Transition log")} className="xl:col-span-2">
                <Mono maxH="280px">
                  {history.length
                    ? history.map((x, i) => `[${String(i + 1).padStart(3, "0")}] ${x.op.padEnd(5)} ${toBinary(x.from)} → ${toBinary(x.to)}  ${hexagram(x.from).zh} → ${hexagram(x.to).zh}  lines[${x.lines.join(",")}]`).join("\n")
                    : "[000] init  " + toBinary(START) + "  " + hexagram(START).zh}
                </Mono>
              </Panel>
            </div>
          )}

          <Panel kicker="HISTORY" title={t(`转移历史（${history.length}）`, `Transition history (${history.length})`)}>
            {history.length ? (
              <ol className="flex flex-wrap gap-1.5 text-xs" data-testid="yi-history">
                {history.slice(-24).map((x, i) => (
                  <li key={i} className="border border-line px-2 py-1 text-ink2">
                    <span className="text-ink">{hexagram(x.from).zh}</span> → <span className="text-ink">{hexagram(x.to).zh}</span> <span className="font-mono text-[10px]">{opLabel(x.op)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-ink2">{t("历史为空。", "History is empty.")}</p>
            )}
          </Panel>

          <ConceptExplorer
            title={{ zh: "变爻 · Bit Flip", en: "Changing line · Bit flip" }}
            concept={{
              traditional: { zh: "传统概念：变爻。起卦时得 6（老阴）或 9（老阳）之爻为变爻，由本卦变出之卦。三钱法中 6、7、8、9 的概率分别为 1/8、3/8、3/8、1/8。", en: "Traditional concept: changing lines. Lines cast as 6 (old yin) or 9 (old yang) change, turning the original hexagram into a transformed one. In the three-coin method P(6,7,8,9) = 1/8, 3/8, 3/8, 1/8." },
              analogy: { zh: "计算类比：比特翻转。每一爻是一个比特，变爻就是对掩码做异或。", en: "Computational analogy: a bit flip. Each line is a bit; changing lines XOR the state with a mask." },
              model: { zh: "数学模型：二进制状态转移。状态空间 {0,1}⁶ 构成超立方体 Q6：64 个顶点，每点 6 个邻居，共 64×6/2 = 192 条边。", en: "Mathematical model: binary state transition. The state space {0,1}⁶ forms the hypercube Q6: 64 vertices, 6 neighbours each, 64×6/2 = 192 edges." },
              limits: { zh: "局限：现代数学表达不等同于传统占卜解释。卦辞、爻辞与义理传统远比比特操作丰富；本模块不提供占断。", en: "Limitations: a modern mathematical description is not the traditional divinatory interpretation. The judgments, line texts and commentarial traditions are far richer than bit operations; this module gives no readings." },
            }}
          />
          <Limitations
            items={[
              t("超立方体图是二进制编码的结果，换一种编码（如自上而下记位）图结构不变，但节点编号会改变。", "The hypercube is a consequence of binary encoding; a different bit order leaves the graph structure unchanged but relabels nodes."),
              t("“三钱起卦”使用浏览器伪随机数模拟，仅演示传统程序的概率结构。", "The three-coin cast uses browser pseudo-randomness to demonstrate the procedure's probability structure only."),
              t("卦名英文为通用译名；主题为原创关键词，不代表任何学派的正式释义。", "English names are conventional renderings; themes are original keywords and do not represent any school's interpretation."),
            ]}
          />
        </div>
      </div>
      <Flash msg={msg} />
    </LabShell>
  );
}
