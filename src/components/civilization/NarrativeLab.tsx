"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { Button, Panel, Slider, Select } from "@/components/ui";
import { Bars, TimeSeries } from "@/components/charts";
import { SaveToNotebook } from "@/components/layout/LabShell";
import { generateNetwork, diffuse, centrality, runAgenda, NETWORK_TYPES, TOPICS, DEFAULT_AGENDA_ACTORS, type NetworkType, type VisibilityRule, type VoteRule, type AgendaActor } from "@/lib/engines/civilization/information";
import { pearson } from "@/lib/engines/civilization/statistics";
import { downloadCSV, stamp } from "@/lib/storage/export";
import { CivShell, Note, Table, NumberInput, f2, pct } from "./common";
import { useCiv, useTrajectory } from "@/stores/civilization";
import { Toggle } from "./common";
import { normalizeStakeholders } from "@/lib/engines/civilization/power";

const NET_LABELS: Record<NetworkType, [string, string]> = { star: ["中心化星形", "Centralized star"], distributed: ["分布式", "Distributed"], modular: ["模块化社群", "Modular communities"], random: ["随机", "Random"], corePeriphery: ["核心–边缘", "Core–periphery"] };

export function NarrativeLab() {
  const { t } = useT();
  const [type, setType] = useState<NetworkType>("modular");
  const [n, setN] = useState(40);
  const [connectivity, setConnectivity] = useState(0.5);
  const [accessibility, setAccessibility] = useState(0.7);
  const [channel, setChannel] = useState(0.3);
  const [attention, setAttention] = useState(0.7);
  const [nSources, setNSources] = useState(2);
  const [repetition, setRepetition] = useState(2);
  const [verification, setVerification] = useState(0.2);
  const [rounds, setRounds] = useState(10);
  const [seed, setSeed] = useState(17);
  const [view, setView] = useState(10);

  const net = useMemo(() => generateNetwork({ type, n, connectivity, accessibility, channelConcentration: channel, attention, seed }), [type, n, connectivity, accessibility, channel, attention, seed]);
  const cen = useMemo(() => centrality(net), [net]);
  const sources = useMemo(() => { const order = net.nodes.map((_, i) => i).sort((a, b) => cen.degree[b] - cen.degree[a] || a - b); return [order[0], ...order.slice(-Math.max(0, nSources - 1))].slice(0, nSources); }, [net, cen, nSources]);
  const res = useMemo(() => diffuse(net, { sources, rounds, repetition, verificationCost: verification, seed }), [net, sources, rounds, repetition, verification, seed]);
  const shown = Math.min(view, rounds);
  const bottlenecks = cen.betweenness.map((b, i) => [b, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 5);
  const reachVsAcc = pearson(res.reachBySource, res.messageAccuracy);
  const divHist = [0, 1, 2, 3, 4, 5].slice(0, nSources + 1).map((k) => ({ sources: String(k), nodes: res.sourcesReached.filter((s) => s.length === k).length }));

  return (
    <CivShell
      title={{ zh: "叙事与信息实验室", en: "Narrative & Information Lab" }}
      subtitle={{ zh: "区分五件事：能够发言、能够触达受众、能够设定公共议程、能够影响决策、能够限制可选项。网络与消息均为虚构的抽象对象；传播范围与真实性无关。", en: "Five different things: freedom to speak, ability to reach an audience, ability to set the public agenda, ability to influence decisions, ability to restrict the alternatives. Networks and messages are fictional and abstract; reach is independent of truthfulness." }}
      tags={["simulation", "hypothesis"]}
    >
      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <Panel kicker="NETWORK" title={t("网络结构", "Network structure")}>
          <div className="space-y-2 p-3">
            <Select label={t("结构", "Structure")} value={type} onChange={setType} options={NETWORK_TYPES.map((k) => ({ value: k, label: t(...NET_LABELS[k]) }))} testId="net-type" />
            <Slider label={t("节点数", "Nodes")} value={n} min={8} max={80} step={1} onChange={setN} />
            <Slider label={t("连通度", "Connectivity")} value={connectivity} min={0} max={1} onChange={setConnectivity} />
            <Slider label={t("信息可及性", "Information accessibility")} value={accessibility} min={0} max={1} onChange={setAccessibility} />
            <Slider label={t("传播渠道集中度", "Channel concentration")} value={channel} min={0} max={1} onChange={setChannel} />
            <Slider label={t("注意力容量", "Attention capacity")} value={attention} min={0} max={1} onChange={setAttention} />
            <Slider label={t("独立信息源数量", "Independent sources")} value={nSources} min={1} max={5} step={1} onChange={setNSources} />
            <Slider label={t("消息重复（轮）", "Message repetition (rounds)")} value={repetition} min={1} max={5} step={1} onChange={setRepetition} />
            <Slider label={t("核实成本", "Verification cost")} value={verification} min={0} max={1} onChange={setVerification} />
            <Slider label={t("传播轮数", "Rounds")} value={rounds} min={1} max={30} step={1} onChange={setRounds} />
            <NumberInput label={t("种子", "Seed")} value={seed} onChange={(v) => setSeed(Math.round(v) >>> 0)} />
            <p className="font-mono text-[10px] leading-relaxed text-ink2">P(i→j) = reach_i · access_j · attention_j · (1 − 0.6·verification)</p>
          </div>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel kicker={`ROUND ${shown} / ${rounds}`} title={t("信息传播", "Information propagation")} actions={<div className="w-48"><Slider label={t("查看轮次", "View round")} value={shown} min={0} max={rounds} step={1} onChange={setView} /></div>}>
            <div className="grid gap-3 p-3 lg:grid-cols-[1fr_260px]">
              <svg viewBox="0 0 400 400" className="w-full" role="img" aria-label={t("信息网络图：已触达节点被点亮，虚线圈为未触达", "Information network: reached nodes are lit; dashed rings are unreached")} data-testid="net-svg">
                {net.edges.map(([a, b], i) => <line key={i} x1={net.pos[a].x * 400} y1={net.pos[a].y * 400} x2={net.pos[b].x * 400} y2={net.pos[b].y * 400} stroke="var(--border)" strokeWidth={0.6} />)}
                {net.nodes.map((nd, i) => {
                  const at = res.informedAt[i];
                  const lit = at !== null && at <= shown;
                  const src = sources.includes(i);
                  return (
                    <g key={i}>
                      <circle cx={net.pos[i].x * 400} cy={net.pos[i].y * 400} r={3 + 7 * nd.audienceReach} fill={lit ? (src ? "var(--lemon)" : "var(--s6)") : "var(--bg)"} fillOpacity={lit ? 0.85 : 1} stroke={src ? "var(--lemon)" : lit ? "var(--s6)" : "var(--text2)"} strokeDasharray={at === null ? "2 2" : undefined} />
                      <title>{`${nd.id} · reach ${nd.audienceReach.toFixed(2)} · access ${nd.informationAccess.toFixed(2)} · ${at === null ? "unreached" : `round ${at}`}`}</title>
                    </g>
                  );
                })}
              </svg>
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-line p-2"><div className="text-ink2">{t("覆盖率", "Coverage")}</div><div className="font-mono text-lg text-ink" data-testid="net-coverage">{pct(res.coverageByRound[res.coverageByRound.length - 1] ?? 0)}</div></div>
                  <div className="border border-line p-2"><div className="text-ink2">{t("未触达", "Unreached")}</div><div className="font-mono text-lg text-ink">{res.unreached.length}</div></div>
                  <div className="border border-line p-2"><div className="text-ink2">{t("信息集中度", "Info concentration")}</div><div className="font-mono text-lg text-ink">{f2(res.informationConcentration, 2)}</div></div>
                  <div className="border border-line p-2"><div className="text-ink2">{t("平均暴露多样性", "Mean exposure diversity")}</div><div className="font-mono text-lg text-ink">{f2(res.exposureDiversity.reduce((a, b) => a + b, 0) / res.exposureDiversity.length, 2)}</div></div>
                </div>
                <div className="text-ink2">{t("瓶颈节点（介数中心性最高）", "Bottlenecks (highest betweenness)")}</div>
                <Table dense head={["node", t("介数", "betweenness"), t("度", "degree")]} rows={bottlenecks.map(([b, i]) => [net.nodes[i].id, f2(b, 3), f2(cen.degree[i], 2)])} />
              </div>
            </div>
          </Panel>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel kicker="REACH ≠ TRUTH" title={t("传播范围与消息准确性", "Reach vs message accuracy")}>
              <div className="space-y-2 p-3">
                <Table dense testId="net-reach" head={[t("信息源", "Source"), t("触达节点", "Nodes reached"), t("准确性标签（独立赋值）", "Accuracy label (assigned independently)")]} rows={sources.map((s, k) => [net.nodes[s].id, res.reachBySource[k], f2(res.messageAccuracy[k], 2)])} />
                <Note>{t("准确性标签与网络位置无关、独立随机赋值。传播得广并不意味着正确；此处相关系数 r = ", "Accuracy labels are drawn independently of network position. Spreading widely does not make a message correct; here r = ")}{reachVsAcc.r === null ? `— (${reachVsAcc.reason})` : f2(reachVsAcc.r, 2)} (n = {reachVsAcc.n}).</Note>
              </div>
            </Panel>
            <Panel kicker="DIVERSITY" title={t("暴露多样性：节点收到的独立信息源数", "Exposure diversity: distinct sources received per node")}>
              <div className="p-3">
                <Bars data={divHist} xKey="sources" series={[{ key: "nodes", label: t("节点数", "nodes") }]} height={180} label="exposure" />
                <TimeSeries data={res.coverageByRound.map((c, i) => ({ round: i + 1, coverage: c }))} xKey="round" series={[{ key: "coverage", label: t("覆盖率", "coverage") }]} yDomain={[0, 1]} height={140} label="coverage" legend={false} />
                <Button size="sm" onClick={() => downloadCSV(`information-diffusion-${stamp()}.csv`, net.nodes.map((nd, i) => ({ ...nd, informedAt: res.informedAt[i] ?? "", sources: res.sourcesReached[i].join(" "), degree: cen.degree[i], betweenness: cen.betweenness[i], data_type: "synthetic" })))}>CSV</Button>
              </div>
            </Panel>
          </div>
          <IntegratedLink />
          <AgendaExperiment />
          <Note>{t("用途限于对信息结构的教育性分析。本工具不针对、操纵或画像任何真实政治人群，也不应被这样使用。", "For educational analysis of information structures only. This tool does not target, manipulate or profile any real political population, and should not be used to.")}</Note>
          <SaveToNotebook module="civilization" title={t("信息网络实验", "Information network experiment")} getConfiguration={() => ({ type, n, connectivity, accessibility, channel, attention, nSources, repetition, verification, rounds, seed, coverage: res.coverageByRound.at(-1), unreached: res.unreached.length })} />
        </div>
      </div>
    </CivShell>
  );
}

function AgendaExperiment() {
  const { t } = useT();
  const [actors, setActors] = useState<AgendaActor[]>(DEFAULT_AGENDA_ACTORS);
  const [rule, setRule] = useState<VisibilityRule>("agendaPower");
  const [visibleCount, setVisibleCount] = useState(3);
  const [decisionCount, setDecisionCount] = useState(2);
  const [vote, setVote] = useState<VoteRule>("population");
  const r = useMemo(() => runAgenda(actors, rule, visibleCount, decisionCount, vote), [actors, rule, visibleCount, decisionCount, vote]);
  const eq = useMemo(() => runAgenda(actors, "equalAccess", visibleCount, decisionCount, vote), [actors, visibleCount, decisionCount, vote]);
  const topic = (k: number) => (k >= 0 ? t(TOPICS[k].zh, TOPICS[k].en) : "—");
  return (
    <Panel kicker="SIGNATURE · AGENDA SETTING" title={t("议程设置实验：偏好、可见、决策、结果", "Agenda-setting experiment: preferred, visible, decided, selected")}>
      <div className="grid gap-4 p-3 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          <Select label={t("可见度规则", "Visibility rule")} value={rule} onChange={setRule} testId="agenda-rule" options={[{ value: "agendaPower", label: t("按议程设置权", "By agenda-setting power") }, { value: "equalAccess", label: t("平等进入", "Equal access") }, { value: "population", label: t("按人口", "By population") }]} />
          <Slider label={t("公开可见的议题数", "Publicly visible topics")} value={visibleCount} min={1} max={6} step={1} onChange={(v) => { setVisibleCount(v); setDecisionCount((d) => Math.min(d, v)); }} />
          <Slider label={t("进入决策阶段的议题数", "Topics reaching decision")} value={decisionCount} min={1} max={visibleCount} step={1} onChange={setDecisionCount} />
          <Select label={t("投票权重", "Voting weights")} value={vote} onChange={setVote} options={[{ value: "population", label: t("按人口（一人一票）", "By population (one person, one vote)") }, { value: "equalPerGroup", label: t("每群体等权", "Equal per group") }]} />
          {actors.map((a, i) => (
            <details key={a.id} className="border border-line p-2 text-xs text-ink2">
              <summary className="cursor-pointer">{a.name} · {t("人口", "pop")} {pct(a.populationShare)} · {t("议程权", "agenda")} {f2(a.agendaPower, 2)}</summary>
              <Slider label={t("人口份额", "Population share")} value={a.populationShare} min={0} max={1} onChange={(v) => setActors((xs) => xs.map((x, j) => (j === i ? { ...x, populationShare: v } : x)))} />
              <Slider label={t("议程设置权", "Agenda power")} value={a.agendaPower} min={0} max={1} onChange={(v) => setActors((xs) => xs.map((x, j) => (j === i ? { ...x, agendaPower: v } : x)))} />
              {TOPICS.map((tp, k) => <Slider key={tp.id} label={t(tp.zh, tp.en)} value={a.preferences[k]} min={0} max={5} step={0.5} onChange={(v) => setActors((xs) => xs.map((x, j) => (j === i ? { ...x, preferences: x.preferences.map((pv, q) => (q === k ? v : pv)) } : x)))} />)}
            </details>
          ))}
          <Button size="sm" onClick={() => setActors(DEFAULT_AGENDA_ACTORS)}>{t("恢复默认", "Restore defaults")}</Button>
        </div>
        <div className="min-w-0 space-y-3">
          <Table testId="agenda-table" head={[t("议题", "Topic"), t("① 偏好支持（人口加权）", "① Support (pop-weighted)"), t("② 可见度", "② Visibility"), t("公开可见", "Visible"), t("③ 进入决策", "③ Decision stage"), t("④ 得票", "④ Votes")]}
            rows={TOPICS.map((tp, k) => [<span key="n" className={k === r.selected ? "text-lemon" : undefined}>{t(tp.zh, tp.en)}{k === r.selected ? " ★" : ""}</span>, pct(r.support[k]), f2(r.visibility[k], 3), r.visible[k] ? "✓" : "✗", r.decision[k] ? "✓" : "✗", r.decision[k] ? pct(r.tally[k]) : "—"])} />
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="border border-line p-2"><div className="text-ink2">{t("最受支持的议题", "Most supported topic")}</div><div className="font-serif text-base text-ink">{topic(r.mostSupported)}</div></div>
            <div className="border border-lemon/50 p-2"><div className="text-ink2">{t("最终选中", "Finally selected")}</div><div className="font-serif text-base text-lemon" data-testid="agenda-selected">{topic(r.selected)}</div></div>
            <div className="border border-line p-2 sm:col-span-2"><div className="text-ink2">{t("若平等进入议程，选中：", "With equal agenda access, selected: ")}<span className="text-ink">{topic(eq.selected)}</span></div></div>
          </div>
          <Table dense head={[t("群体", "Group"), t("投票权重", "Vote weight"), t("议程影响份额", "Agenda influence"), t("首选进入决策？", "Top choice reached decision?"), t("满意度", "Satisfaction")]}
            rows={actors.map((a, i) => [a.name, pct(vote === "population" ? a.populationShare / actors.reduce((s, x) => s + x.populationShare, 0) : 1 / actors.length), pct(r.agendaInfluence[i]), r.actorTopReachedDecision[i] ? "✓" : "✗", f2(r.actorSatisfaction[i], 2)])} />
          <Note>{t("即使最后一步“一人一票”，谁能决定哪些议题进入投票，也会改变结果：平等的投票权重不保证平等的影响力。这是一个简化模型，并不描述所有真实政治体制。", "Even if the final step is one person, one vote, whoever decides which topics reach the ballot changes the outcome: equal voting weights do not guarantee equal influence. This is a simplified model and does not describe every real political system.")}</Note>
        </div>
      </div>
    </Panel>
  );
}

/** Explicit link to the integrated simulation: stakeholder information access enters knowledge accessibility. */
function IntegratedLink() {
  const { t, p } = useT();
  const { config, setConfig } = useCiv();
  const tr = useTrajectory();
  const info = config.information;
  const setInfo = (patch: Partial<typeof info>) => setConfig((c) => ({ ...c, information: { ...c.information, ...patch } }));
  const cov = tr.ticks.map((tk) => ({ t: tk.t + 1, coverage: tk.infoCoverage ?? null, diversity: tk.exposureDiversity ?? null, access: tk.knowledgeAccess }));
  const N = normalizeStakeholders(config.stakeholders);
  const mean = config.stakeholders.reduce((a, s, i) => a + N.pop[i] * s.informationAccess, 0);
  return (
    <Panel kicker="INTEGRATED MODEL" title={t("与集成模拟的连接", "Link to the integrated simulation")}>
      <div className="grid gap-3 p-3 md:grid-cols-2">
        <div className="space-y-1">
          {config.stakeholders.map((s, i) => (
            <Slider key={s.id} label={`${p({ zh: s.name, en: s.nameEn ?? s.name })} · ${t("信息获取", "information access")}`} value={s.informationAccess} min={0} max={1}
              onChange={(v) => setConfig((c) => ({ ...c, stakeholders: c.stakeholders.map((x, j) => (j === i ? { ...x, informationAccess: v } : x)) }))} testId={`info-access-${s.id}`} />
          ))}
        </div>
        <div className="space-y-2 text-xs text-ink2">
          <p>{t("人口加权平均信息获取：", "Population-weighted mean information access: ")}<span className="font-mono text-lemon" data-testid="info-mean">{mean.toFixed(3)}</span></p>
          <p className="font-mono text-[11px]">knowledgeAccess = 0.25 + 0.3·e_info + 0.2·techAccess + 0.1·(1 − infoConcentration) + 0.15·meanInfoAccess</p>
          <p>{t("effectiveKnowledge = knowledgeStock × knowledgeAccess，进入生产、承载力、创新与 AI 新任务创造。信息集中度 = 叙事权力份额的归一化 HHI（见权力页）。上方网络实验是独立的结构演示；下方的“逐步耦合”才会写入集成模型。", "effectiveKnowledge = knowledgeStock × knowledgeAccess, which enters production, carrying capacity, innovation and AI new-task creation. Information concentration = normalized HHI of narrative-power shares (see Power). The network experiment above is a separate structural demonstration; only the tick-by-tick coupling below writes into the integrated model.")}</p>
        </div>
      </div>
      <div className="space-y-3 border-t border-line p-3" data-testid="info-coupling">
        <Toggle label={t("逐步耦合：每个时间步在合成人口网络上传播一条消息，用其覆盖率替代平均信息获取", "Tick-by-tick coupling: each step a message diffuses over a synthetic population network, and its coverage replaces mean information access")} checked={info.enabled} onChange={(v) => setInfo({ enabled: v })} testId="info-coupling-toggle" />
        {info.enabled && (
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <div className="space-y-2">
              <Select label={t("网络结构", "Network structure")} value={info.networkType} onChange={(v) => setInfo({ networkType: v })} options={NETWORK_TYPES.map((k) => ({ value: k, label: t(...NET_LABELS[k]) }))} testId="info-coupling-type" />
              <Slider label={t("节点数", "Nodes")} value={info.nodes} min={10} max={80} step={1} onChange={(v) => setInfo({ nodes: v })} />
              <Slider label={t("连通度", "Connectivity")} value={info.connectivity} min={0} max={1} onChange={(v) => setInfo({ connectivity: v })} />
              <Slider label={t("每步传播轮数", "Rounds per step")} value={info.rounds} min={1} max={15} step={1} onChange={(v) => setInfo({ rounds: v })} />
              <Slider label={t("核实成本", "Verification cost")} value={info.verificationCost} min={0} max={1} onChange={(v) => setInfo({ verificationCost: v })} />
              <Slider label={t("注意力容量", "Attention capacity")} value={info.attention} min={0} max={1} onChange={(v) => setInfo({ attention: v })} />
            </div>
            <div className="min-w-0">
              <TimeSeries data={cov} xKey="t" yDomain={[0, 1]} height={200} label="coupled coverage" series={[{ key: "coverage", label: t("网络覆盖率", "Network coverage") }, { key: "diversity", label: t("暴露多样性", "Exposure diversity") }, { key: "access", label: t("知识可及", "Knowledge access") }]} />
              <p className="text-[11px] leading-relaxed text-ink2">{t("同一张网络（固定种子）贯穿整个模拟；节点的信息获取随利益相关者信息获取与信息支出变化，受众触达随叙事权力集中度变化。两个信息源：度最高与度最低的节点。每步的传播使用独立的随机流，不消耗外部冲击序列，因此反事实分支的干预前历史仍然完全相同。", "The same network (fixed seed) is used for the whole run; node access follows stakeholder information access and information spending, and audience reach follows narrative-power concentration. Two sources: the highest- and lowest-degree nodes. Each step's diffusion uses its own random stream and never consumes the exogenous shock series, so counterfactual pre-intervention histories stay identical.")}</p>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
