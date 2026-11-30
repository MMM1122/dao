"use client";

import clsx from "clsx";
import { useT, type Bilingual } from "@/lib/i18n";
import { useZiweiWorkspace, LAYER_IDS, PRESETS, type LayerId, type PresetId } from "@/stores/ziweiWorkspace";
import { Select, Slider } from "@/components/ui";
import { Term, MutagenChip } from "./shared";

export const LAYER_META: Record<LayerId, { label: Bilingual; desc: Bilingual; group: "natal" | "decadal" | "yearly" | "other"; swatch: React.ReactNode }> = {
  natalNames: { group: "natal", label: { zh: "本命十二宫", en: "Natal palace names" }, desc: { zh: "每个物理位置在本命盘中的宫名（金色）。", en: "Natal palace name at each physical position (gold)." }, swatch: <span className="font-serif text-[11px] text-gold">命</span> },
  natalMajor: { group: "natal", label: { zh: "本命主星", en: "Natal major stars" }, desc: { zh: "十四主星；空宫时以斜体淡色提示“借对宫主星”。", en: "The fourteen major stars; empty palaces show borrowed opposite stars in faint italics." }, swatch: <span className="font-serif text-[11px] text-ink">紫</span> },
  natalAux: { group: "natal", label: { zh: "本命辅星", en: "Auxiliary stars" }, desc: { zh: "六吉星与禄存、天马（绿色）。", en: "Six auspicious stars plus Lu Cun and Tian Ma (green)." }, swatch: <span className="text-[11px] text-green">昌</span> },
  natalMalefic: { group: "natal", label: { zh: "本命煞星", en: "Malefic stars" }, desc: { zh: "六煞星（赤陶色）。“煞”是分类名，不是吉凶判决。", en: "Six malefic stars (terracotta). 'Malefic' is a class name, not a verdict." }, swatch: <span className="text-[11px] text-danger">羊</span> },
  natalMisc: { group: "natal", label: { zh: "本命杂曜", en: "Miscellaneous stars" }, desc: { zh: "杂曜、桃花与解神等（小号灰字）。", en: "Minor, peach-blossom and helper stars (small grey)." }, swatch: <span className="text-[10px] text-ink2">杂</span> },
  natalMutagen: { group: "natal", label: { zh: "生年四化", en: "Natal transformations" }, desc: { zh: "由出生年干触发的四化，实线框，前缀“生”。", en: "Transformations triggered by the birth-year stem; solid border, prefix 生." }, swatch: <MutagenChip type="禄" scope="natal" /> },
  decadalNames: { group: "decadal", label: { zh: "大限十二宫", en: "Decadal palace mapping" }, desc: { zh: "当前大限中每个位置的宫名（前缀“限”）。", en: "Palace names in the current decade (prefix 限/D)." }, swatch: <span className="font-mono text-[10px] text-ink2">限·</span> },
  decadalMutagen: { group: "decadal", label: { zh: "大限四化", en: "Decadal transformations" }, desc: { zh: "由大限宫干触发；虚线框。", en: "Triggered by the decadal palace stem; dashed border." }, swatch: <MutagenChip type="权" scope="decadal" /> },
  decadalTransit: { group: "decadal", label: { zh: "大限流曜", en: "Decadal transit stars" }, desc: { zh: "运禄、运羊、运魁等，按大限干支安放。", en: "运禄, 运羊, 运魁 … placed by the decade's stem-branch." }, swatch: <span className="font-mono text-[10px] text-gold">运</span> },
  yearlyNames: { group: "yearly", label: { zh: "流年十二宫", en: "Yearly palace mapping" }, desc: { zh: "所选年份中每个位置的宫名（前缀“年”）。", en: "Palace names in the selected year (prefix 年/Y)." }, swatch: <span className="font-mono text-[10px] text-ink2">年·</span> },
  yearlyMutagen: { group: "yearly", label: { zh: "流年四化", en: "Yearly transformations" }, desc: { zh: "由流年天干触发；点状框。", en: "Triggered by the year stem; dotted border." }, swatch: <MutagenChip type="科" scope="yearly" /> },
  yearlyTransit: { group: "yearly", label: { zh: "流年流曜", en: "Yearly transit stars" }, desc: { zh: "流禄、流羊、流魁等。", en: "流禄, 流羊, 流魁 …" }, swatch: <span className="font-mono text-[10px] text-gold">流</span> },
  age: { group: "other", label: { zh: "小限", en: "Small limit (age)" }, desc: { zh: "按虚岁移动的一年期层：宫名与四化（双线框）。", en: "Age-based one-year layer: names and transformations (double border)." }, swatch: <MutagenChip type="忌" scope="age" /> },
  monthly: { group: "other", label: { zh: "流月", en: "Monthly" }, desc: { zh: "流月宫名、四化与月曜。", en: "Monthly names, transformations and transit stars." }, swatch: <span className="font-mono text-[10px] text-ink2">月·</span> },
  sanfang: { group: "other", label: { zh: "三方四正", en: "Three-way relations" }, desc: { zh: "选中宫位时，高亮对宫（◇金色虚线）与两个三合宫（△绿色）。", en: "With a palace selected, highlight its opposite (◇ gold dashed) and two trines (△ green)." }, swatch: <span className="font-mono text-[10px] text-green">△</span> },
  brightness: { group: "other", label: { zh: "星曜庙旺", en: "Star brightness" }, desc: { zh: "星名右上角的庙/旺/得/利/平/不/陷。", en: "Temple/Prosperous/…/Fallen superscript next to star names." }, swatch: <sup className="text-[9px] text-ink2">庙</sup> },
  stemBranch: { group: "other", label: { zh: "宫干地支", en: "Stems & branches" }, desc: { zh: "每宫左下角的宫干与地支。", en: "Palace stem and branch in each cell's lower-left." }, swatch: <span className="font-mono text-[10px] text-ink2">甲子</span> },
};

const PRESET_LABEL: Record<PresetId, Bilingual> = {
  beginner: { zh: "入门", en: "Beginner" },
  traditional: { zh: "传统", en: "Traditional" },
  natalOnly: { zh: "仅本命", en: "Natal Only" },
  decadal: { zh: "大限分析", en: "Decadal Analysis" },
  yearly: { zh: "流年分析", en: "Yearly Analysis" },
  mutagen: { zh: "四化", en: "Four Transformations" },
  debug: { zh: "开发调试", en: "Developer Debug" },
};

const GROUPS: { id: "natal" | "decadal" | "yearly" | "other"; label: Bilingual }[] = [
  { id: "natal", label: { zh: "本命", en: "Natal" } },
  { id: "decadal", label: { zh: "大限", en: "Decadal" } },
  { id: "yearly", label: { zh: "流年", en: "Yearly" } },
  { id: "other", label: { zh: "其他层", en: "Other layers" } },
];

export function LayerManager() {
  const { t, p } = useT();
  const { layers, toggleLayer, preset, applyPreset, overlayOpacity, setOpacity } = useZiweiWorkspace();
  return (
    <div className="space-y-4" data-testid="layer-manager">
      <Select
        label={t("预设", "Preset")}
        value={preset}
        onChange={(v) => v !== "custom" && applyPreset(v)}
        testId="layer-preset"
        options={[...(Object.keys(PRESETS) as PresetId[]).map((k) => ({ value: k, label: p(PRESET_LABEL[k]) })), ...(preset === "custom" ? [{ value: "custom" as const, label: t("自定义", "Custom") }] : [])]}
      />
      {GROUPS.map((g) => (
        <fieldset key={g.id} className="space-y-0.5">
          <legend className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink2">{p(g.label)}</legend>
          {LAYER_IDS.filter((id) => LAYER_META[id].group === g.id).map((id) => {
            const m = LAYER_META[id];
            return (
              <div key={id} className="flex items-center gap-2 py-0.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={layers[id]}
                  onClick={() => toggleLayer(id)}
                  data-testid={`layer-${id}`}
                  className={clsx("relative h-4 w-7 shrink-0 border transition-colors", layers[id] ? "border-lemon bg-lemon-soft" : "border-line")}
                >
                  <span aria-hidden className={clsx("absolute top-0.5 h-2.5 w-2.5 transition-all", layers[id] ? "left-3.5 bg-lemon" : "left-0.5 bg-ink2/60")} />
                  <span className="sr-only">{p(m.label)}</span>
                </button>
                <span className="w-7 text-center">{m.swatch}</span>
                <Term title={p(m.label)} body={p(m.desc)} className={clsx("text-[11.5px]", layers[id] ? "text-ink" : "text-ink2")}>
                  {p(m.label)}
                </Term>
              </div>
            );
          })}
        </fieldset>
      ))}
      <Slider label={t("关系线与叠加不透明度", "Relation line & overlay opacity")} value={overlayOpacity} min={0.15} max={1} step={0.05} onChange={setOpacity} />
      <p className="text-[10.5px] leading-relaxed text-ink2">{t("图层只控制显示，从不改变计算结果。", "Layers control display only; they never change calculation results.")}</p>
    </div>
  );
}
