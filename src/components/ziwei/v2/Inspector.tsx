"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { useT } from "@/lib/i18n";
import { Button, Empty, Mono, Tag } from "@/components/ui";
import { useZiweiWorkspace } from "@/stores/ziweiWorkspace";
import type { ChartBundle } from "@/lib/engines/ziwei";
import {
  SCOPE_META, CATEGORY_META, ALL_SCOPES, relatedPositions, borrowedMajorStars, majorStarsAt, contextFor, allTransformations, palaceDisplayName,
  type NatalModel, type Workspace, type ChartScope, type StarCategory,
} from "@/lib/engines/ziwei/adapter";
import { interpretPalace, type Interpretation } from "@/lib/engines/ziwei/interpret";
import { PALACE_META, PALACE_BY_ALIAS, BRIGHTNESS_META, MAJOR_STARS } from "@/data/stars";
import { ENCYCLOPEDIA, ENCYCLOPEDIA_SOURCE } from "@/data/stars/encyclopedia";
import { copyText, downloadJSON, stamp } from "@/lib/storage/export";
import { MutagenChip, Term, Tabs, starName } from "./shared";

/** Field-by-field copy: iztro palace objects can hold a circular reference to their astrolabe. */
function rawPalaceJSON(rp: ChartBundle["zh"]["palaces"][number]) {
  const st = (x: { name: string; type: string; scope: string; brightness?: string; mutagen?: string }) => ({ name: x.name, type: x.type, scope: x.scope, brightness: x.brightness ?? "", mutagen: x.mutagen ?? "" });
  return {
    index: rp.index, name: rp.name, isBodyPalace: rp.isBodyPalace, isOriginalPalace: rp.isOriginalPalace,
    heavenlyStem: rp.heavenlyStem, earthlyBranch: rp.earthlyBranch,
    majorStars: rp.majorStars.map(st), minorStars: rp.minorStars.map(st), adjectiveStars: rp.adjectiveStars.map(st),
    changsheng12: rp.changsheng12, boshi12: rp.boshi12, jiangqian12: rp.jiangqian12, suiqian12: rp.suiqian12,
    decadal: { range: rp.decadal.range, heavenlyStem: rp.decadal.heavenlyStem, earthlyBranch: rp.decadal.earthlyBranch },
    ages: rp.ages,
  };
}

type TabId = "overview" | "meaning" | "stars" | "relations" | "temporal" | "analogy" | "raw";

export function InterpretationCard({ i }: { i: Interpretation }) {
  const { t, p } = useT();
  const [open, setOpen] = useState(false);
  const setHighlight = useZiweiWorkspace((s) => s.setHighlight);
  return (
    <div className="border border-line p-2.5 text-xs" data-testid="interpretation">
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <Tag kind={i.category === "calculated" ? "model" : i.category === "traditional" ? "traditional" : i.category === "analogy" ? "analogy" : "speculative"} />
        <span className="font-mono text-[10px] text-ink2">{i.ruleId}</span>
        <span className="font-mono text-[10px] text-ink2">· {t(SCOPE_META[i.scope].zh, SCOPE_META[i.scope].en)}</span>
      </div>
      <p className="leading-relaxed text-ink">{p(i.result)}</p>
      <div className="mt-1.5 flex gap-2">
        <button type="button" className="text-[11px] text-gold hover:underline" onClick={() => setOpen((x) => !x)} aria-expanded={open}>
          {open ? "▾" : "▸"} {t("证据与来源", "Evidence & source")}
        </button>
        <button type="button" className="text-[11px] text-ink2 hover:text-lemon" onClick={() => setHighlight({ ...i.refs, label: i.ruleId })}>
          ◎ {t("在盘上高亮", "Highlight on chart")}
        </button>
      </div>
      {open && (
        <dl className="mt-2 space-y-1 border-t border-line pt-2 text-[11px] text-ink2">
          <div><dt className="inline text-ink">{t("输入事实", "Facts")}: </dt><dd className="inline">{i.facts.map((f) => `${p(f.label)}=${f.value}`).join("; ")}</dd></div>
          <div><dt className="inline text-ink">{t("匹配条件", "Matched")}: </dt><dd className="inline font-mono">{i.conditions.join(" ∧ ")}</dd></div>
          <div><dt className="inline text-ink">{t("来源", "Source")}: </dt><dd className="inline">{p(i.source)}</dd></div>
          {i.conflicts && <div><dt className="inline text-ink">{t("已知分歧", "Known conflicts")}: </dt><dd className="inline">{p(i.conflicts)}</dd></div>}
          <div><dt className="inline text-ink">{t("局限", "Limitations")}: </dt><dd className="inline">{p(i.limitations)}</dd></div>
        </dl>
      )}
    </div>
  );
}

export function Inspector({ bundle, natal, ws }: { bundle: ChartBundle; natal: NatalModel; ws: Workspace | null }) {
  const { t, p, lang } = useT();
  const { selected, select, selectedStar, selectStar, activeScope, setHighlight, layers, toggleLayer } = useZiweiWorkspace();
  const [tab, setTab] = useState<TabId>("overview");
  const [flash, setFlash] = useState<string | null>(null);
  const pos = selected ? natal.byId[selected] : null;

  const interps = useMemo(() => (pos ? interpretPalace(natal, ws, pos.id, ["natal", "decadal", "age", "yearly", "monthly"]) : []), [natal, ws, pos]);
  if (!pos) return <Empty title={t("点击任一宫位", "Click any palace")}>{t("检视器会显示该物理位置在各时间层中的角色、星曜与规则追踪。", "The inspector shows that physical position's roles across time layers, its stars and rule traces.")}</Empty>;

  const rel = relatedPositions(natal, pos.id);
  const activeCtx = contextFor(natal, ws, activeScope);
  const transHere = allTransformations(natal, ws, ["natal", "decadal", "age", "yearly", "monthly"]).filter((x) => x.targetPositionId === pos.id);
  const byCat = (c: StarCategory) => pos.stars.filter((s) => s.category === c);
  const star = selectedStar ? natal.starIndex[selectedStar] : null;
  const rawPalace = bundle.zh.palaces[pos.index];
  const raw = {
    source: { library: natal.engine, conventions: natal.conventions, timeIndex: natal.timeIndex },
    rawIztroPalace: rawPalaceJSON(rawPalace),
    normalized: pos,
    currentContext: Object.fromEntries((["decadal", "age", "yearly", "monthly"] as const).map((s) => [s, ws?.contexts[s] ? { name: ws.contexts[s]!.palaceMappings[pos.id], label: ws.contexts[s]!.label, stem: ws.contexts[s]!.heavenlyStem, transitStars: ws.contexts[s]!.transitStars.filter((x) => x.positionId === pos.id).map((x) => x.name) } : null])),
    selectedDate: ws?.date ?? null,
  };

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: t("概览", "Overview") },
    { id: "meaning", label: t("传统含义", "Meaning") },
    { id: "stars", label: t("星曜", "Stars") },
    { id: "relations", label: t("关系", "Relations") },
    { id: "temporal", label: t("时间层", "Temporal") },
    { id: "analogy", label: t("计算类比", "Analogy") },
    { id: "raw", label: t("原始数据", "Raw") },
  ];

  const starButton = (sid: string, name: string, en: string, extra?: React.ReactNode) => (
    <button key={sid} type="button" onClick={() => { selectStar(sid); setTab("stars"); }} className={clsx("mr-1.5 inline-flex items-center hover:text-lemon", selectedStar === sid ? "text-lemon" : "text-ink")}>
      {starName(name, en, lang)}
      {extra}
    </button>
  );

  return (
    <div className="space-y-3" data-testid="inspector">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <div className="font-serif text-lg text-ink" data-testid="inspector-title">{palaceDisplayName(pos.natalName, lang)}</div>
          <div className="font-mono text-[11px] text-ink2">
            {pos.heavenlyStem}{pos.earthlyBranch} · <Term term="palaceIndex">idx {pos.index}</Term> · {pos.id}
          </div>
        </div>
        {activeScope !== "natal" && activeCtx && (
          <div className="text-right text-xs">
            <div className="text-ink2">{t(SCOPE_META[activeScope].zh, SCOPE_META[activeScope].en)}</div>
            <div className="font-serif text-ink">{palaceDisplayName(activeCtx.palaceMappings[pos.id], lang)}</div>
          </div>
        )}
      </div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} label={t("宫位检视", "Palace inspector")} testId="inspector-tabs" size="sm" />

      {tab === "overview" && (
        <div className="space-y-3 text-xs">
          {(["major", "auxiliary", "malefic", "misc"] as StarCategory[]).map((c) => (
            <div key={c}>
              <div className="text-ink2">{p(CATEGORY_META[c])} ({byCat(c).length})</div>
              <div className="leading-relaxed">
                {byCat(c).length ? byCat(c).map((s) => starButton(s.id, s.name, s.nameEn, <>
                  {s.brightness && <sup className="ml-px text-[9px] text-ink2">{lang === "zh" ? s.brightness : BRIGHTNESS_META[s.brightness]?.en}</sup>}
                  {s.natalMutagen && <MutagenChip type={s.natalMutagen} scope="natal" />}
                </>)) : <span className="text-ink2/60">—</span>}
              </div>
            </div>
          ))}
          <div>
            <div className="text-ink2">{t("落在此宫的四化（各层分开记录）", "Transformations landing here (kept per layer)")}</div>
            <ul className="mt-1 space-y-0.5" data-testid="inspector-mutagens">
              {transHere.length ? transHere.map((x) => (
                <li key={x.id} className="flex items-center gap-1">
                  <MutagenChip type={x.type} scope={x.sourceScope} />
                  <span className="text-ink">{starName(x.starName, x.starNameEn, lang)}</span>
                  <span className="text-ink2">· {t("源", "src")} {x.sourceStem} ({t(SCOPE_META[x.sourceScope].zh, SCOPE_META[x.sourceScope].en)})</span>
                </li>
              )) : <li className="text-ink2/60">—</li>}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-ink2">
            <div><Term term="decadalRange">{t("大限", "decadal")}</Term>: <span className="text-ink">{pos.decadalRange.join("–")}</span></div>
            <div><Term term="smallLimitAges">{t("小限", "small limit")}</Term>: <span className="text-ink">{pos.ages.slice(0, 4).join(",")}…</span></div>
            <div><Term term="starCount">{t("星曜数", "stars")}</Term>: <span className="text-ink">{pos.stars.length}</span></div>
            <div>{pos.isBodyPalace ? <Term term="bodyPalace">{t("身宫", "Body palace")}</Term> : ""}{pos.isOriginalPalace ? ` · ${t("来因宫", "Origin")}` : ""}</div>
          </div>
        </div>
      )}

      {tab === "meaning" && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5"><Tag kind="traditional" /><span className="text-[11px] text-ink2">{t("历史解释", "Historical interpretation")}</span></div>
          <p className="text-sm leading-relaxed text-ink">{p(PALACE_BY_ALIAS[pos.natalName]?.domain ?? { zh: "—", en: "—" })}</p>
          {interps.filter((i) => i.ruleId !== `R.PALACE.DOMAIN.${pos.natalKey}`).map((i) => <InterpretationCard key={i.id} i={i} />)}
          <details className="text-xs">
            <summary className="cursor-pointer text-gold">{t("十二宫的传统含义", "All twelve palace meanings")}</summary>
            <ul className="mt-2 space-y-1 text-ink2">
              {PALACE_META.map((m) => <li key={m.key}><span className="text-ink">{p(m.name)}</span>：{p(m.domain)}</li>)}
            </ul>
            <p className="mt-2 text-[10.5px] text-ink2">{t("现代延伸：部分现代读法把宫位扩展到职业领域、数字生活等；本应用只给一般性传统领域，不作个人判断。", "Modern extension: some modern readers extend palaces to new domains (digital life, etc.); the app gives only general traditional domains, never personal judgments.")}</p>
          </details>
        </div>
      )}

      {tab === "stars" && (
        <div className="space-y-3 text-xs">
          <div className="leading-relaxed">{pos.stars.map((s) => starButton(s.id, s.name, s.nameEn))}</div>
          {star ? (
            <StarDetail natal={natal} ws={ws} starId={star.id} />
          ) : (
            <p className="text-ink2">{t("点击一颗星查看详情。", "Click a star for details.")}</p>
          )}
        </div>
      )}

      {tab === "relations" && (
        <div className="space-y-3 text-xs">
          <table className="w-full border-collapse">
            <thead><tr className="text-left text-ink2"><th className="py-1">{t("关系", "Relation")}</th><th>{t("位置", "Pos")}</th><th>{t("本命", "Natal")}</th><th>{t(SCOPE_META[activeScope].zh, SCOPE_META[activeScope].en)}</th><th>{t("主星", "Major")}</th></tr></thead>
            <tbody>
              {([["self", t("本宫", "Self"), pos.id], ["opp", t("对宫 ◇", "Opposite ◇"), rel.opposite], ["t1", t("三合 △", "Trine △"), rel.trines[0]], ["t2", t("三合 △", "Trine △"), rel.trines[1]]] as const).map(([k, label, pid]) => (
                <tr key={k} className="border-t border-line">
                  <td className="py-1 text-ink2">{label}</td>
                  <td><button className="font-mono text-ink hover:text-lemon" onClick={() => select(pid)}>{natal.byId[pid].earthlyBranch}</button></td>
                  <td>{palaceDisplayName(natal.byId[pid].natalName, lang)}</td>
                  <td>{palaceDisplayName(activeCtx?.palaceMappings[pid], lang)}</td>
                  <td className="font-serif">{majorStarsAt(natal, pid).map((s) => starName(s.name, s.nameEn, lang)).join(" ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Button size="sm" onClick={() => { if (!layers.sanfang) toggleLayer("sanfang"); setHighlight({ positionIds: [pos.id, rel.opposite, ...rel.trines], starIds: [], label: "sanfang" }); }} data-testid="inspector-sanfang">
            △ {t("在盘上显示三方四正", "Show three-way relations on chart")}
          </Button>
          {majorStarsAt(natal, pos.id).length === 0 && (
            <div className="border-l-2 border-gold/60 pl-3 leading-relaxed text-ink2" data-testid="borrow-note">
              <Tag kind="traditional" />{" "}
              {t(`此宫无主星。传统上常“借对宫主星”参看：${borrowedMajorStars(natal, pos.id).map((s) => s.name).join("、") || "—"}（在盘上以斜体淡色显示）。借星只是阅读方法，实际安星位置不变。`, `No major star here. Tradition often "borrows" the opposite palace's major stars: ${borrowedMajorStars(natal, pos.id).map((s) => starName(s.name, s.nameEn, "en")).join(", ") || "—"} (shown in faint italics). Borrowing is a reading method; actual placements do not move.`)}
            </div>
          )}
          <p className="leading-relaxed text-ink2"><Term term="sanfang">{t("三方四正", "Three-way relations")}</Term>{t("：传统读法认为单看一宫不完整，需合看对宫与三合宫。", ": traditional reading treats a single palace as incomplete without its opposite and trines.")}</p>
        </div>
      )}

      {tab === "temporal" && (
        <div className="space-y-3 text-xs">
          <table className="w-full border-collapse" data-testid="inspector-temporal">
            <tbody>
              {ALL_SCOPES.map((s) => {
                const c = contextFor(natal, ws, s);
                return (
                  <tr key={s} className={clsx("border-t border-line", s === activeScope && "text-lemon")}>
                    <td className="py-1 pr-2 text-ink2">{t(SCOPE_META[s].zh, SCOPE_META[s].en)}</td>
                    <td className="font-serif">{c ? palaceDisplayName(c.palaceMappings[pos.id], lang) : "—"}</td>
                    <td className="text-right font-mono text-[10px] text-ink2">{c && s !== "natal" ? `${c.heavenlyStem}${c.earthlyBranch}${c.lifePositionId === pos.id ? ` · ${t("该层命宫", "layer Life")}` : ""}` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="leading-relaxed text-ink2">
            <Term term="remap">{t("宫位重排", "Palace remapping")}</Term>
            {t("：这个物理位置（", ": this physical position (")}{pos.earthlyBranch}{t("）和其中的本命星曜从不移动。每个时间层从自己的“命宫”起，重新为十二个位置命名，所以同一位置在不同层有不同宫名。", ") and its natal stars never move. Each time layer starts from its own Life palace and renames the twelve positions, so the same position has different names in different layers.")}
          </p>
        </div>
      )}

      {tab === "analogy" && (
        <div className="space-y-2 text-xs">
          <Tag kind="analogy" />
          <ul className="space-y-1.5 text-ink2">
            {([
              ["宫位", "Palace", "领域专属的数据结构", "a domain-specific data structure"],
              ["星曜", "Star", "符号组件", "a symbolic component"],
              ["亮度", "Brightness", "上下文属性（随位置而变）", "a contextual attribute (depends on position)"],
              ["四化", "Transformation", "作用域专属的修饰器", "a scope-specific modifier"],
              ["三方四正", "Three-way relations", "依赖图", "a dependency graph"],
              ["大限", "Decade", "运行时上下文", "a runtime context"],
              ["流年", "Year", "时间性更新", "a temporal update"],
            ] as const).map(([zh, en, az, ae]) => (
              <li key={zh}><span className="text-ink">{t(zh, en)}</span> ≈ {t(az, ae)}</li>
            ))}
          </ul>
          <p className="text-ink2">{t(`此宫：${PALACE_BY_ALIAS[pos.natalName]?.analogy.zh ?? ""}`, `This palace: ${PALACE_BY_ALIAS[pos.natalName]?.analogy.en ?? ""}`)}</p>
          <p className="text-[10.5px] text-ink2/80">{t("以上均为现代创意类比，帮助理解结构，不是传统定义。", "All of these are modern creative analogies to aid understanding, not traditional definitions.")}</p>
        </div>
      )}

      {tab === "raw" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button size="sm" onClick={async () => { setFlash((await copyText(JSON.stringify(raw, null, 2))) ? t("已复制", "Copied") : t("复制失败", "Copy failed")); setTimeout(() => setFlash(null), 1500); }}>⧉ {t("复制", "Copy")}</Button>
            <Button size="sm" onClick={() => downloadJSON(`palace-${pos.index}-${stamp()}.json`, raw)} data-testid="inspector-download">⇩ JSON</Button>
            {flash && <span role="status" className="self-center text-[11px] text-lemon">{flash}</span>}
          </div>
          <Mono maxH="360px">{JSON.stringify(raw, null, 2)}</Mono>
        </div>
      )}
    </div>
  );
}

export function StarDetail({ natal, ws, starId }: { natal: NatalModel; ws: Workspace | null; starId: string }) {
  const { t, p, lang } = useT();
  const s = natal.starIndex[starId];
  const select = useZiweiWorkspace((x) => x.select);
  const entry = ENCYCLOPEDIA.find((e) => e.zh === s.name);
  const scopes: ChartScope[] = ["natal", "decadal", "age", "yearly", "monthly"];
  const trs = allTransformations(natal, ws, scopes).filter((x) => x.starId === s.id);
  const theme = interpretPalace(natal, ws, s.positionId, ["natal"]).find((i) => i.ruleId === `R.STAR.THEME.${s.name}`);
  return (
    <div className="space-y-2 border border-line p-3" data-testid="star-detail">
      <div className="flex items-baseline justify-between">
        <div className="font-serif text-base text-ink">{s.name} <span className="text-xs text-ink2">{entry?.en ?? MAJOR_STARS[s.name]?.en ?? s.nameEn}</span></div>
        <span className="text-[11px] text-ink2">{p(CATEGORY_META[s.category])} · iztro:{s.type}</span>
      </div>
      {entry && <p className="text-ink2">{p(entry.definition)} {p(entry.symbolic)}</p>}
      <div className="text-ink2">
        <Term term="brightness">{t("亮度", "Brightness")}</Term>: <span className="text-ink">{s.brightness ? `${s.brightness} (${BRIGHTNESS_META[s.brightness]?.en})` : "—"}</span>
        {" · "}{t("位置", "Position")}: <button className="text-ink hover:text-lemon" onClick={() => select(s.positionId)}>{natal.byId[s.positionId].earthlyBranch} {palaceDisplayName(natal.byId[s.positionId].natalName, lang)}</button>
      </div>
      <div>
        <div className="text-ink2">{t("当前四化（按来源层）", "Current transformations (by source)")}</div>
        {trs.length ? (
          <ul className="mt-0.5 space-y-0.5">{trs.map((x) => <li key={x.id}><MutagenChip type={x.type} scope={x.sourceScope} /> {t(SCOPE_META[x.sourceScope].mutagenLabel.zh, SCOPE_META[x.sourceScope].mutagenLabel.en)} · {t("天干", "stem")} {x.sourceStem}</li>)}</ul>
        ) : <span className="text-ink2/60">—</span>}
      </div>
      {theme && <InterpretationCard i={theme} />}
      {entry && (
        <>
          <p className="text-ink2"><span className="text-ink">{t("常见误解", "Misconception")}:</span> {p(entry.misconception)}</p>
          <p className="text-ink2"><span className="text-ink">{t("计算类比", "Analogy")}:</span> {p(entry.analogy)}</p>
          {entry.related.length > 0 && (
            <p className="text-ink2">
              <span className="text-ink">{t("相关星曜", "Related")}:</span>{" "}
              {entry.related.map((r) => {
                const rs = natal.starIndex[`star:${r}`];
                return <span key={r} className="mr-1.5">{r}{rs ? <span className="font-mono text-[10px]">@{natal.byId[rs.positionId].earthlyBranch}</span> : ""}</span>;
              })}
            </p>
          )}
          <p className="text-[10px] text-ink2/80">{p(ENCYCLOPEDIA_SOURCE)}</p>
        </>
      )}
    </div>
  );
}
