import { describe, it, expect } from "vitest";
import { GLOSSARY } from "@/data/stars/glossary";
import { ENCYCLOPEDIA, GROUP_META } from "@/data/stars/encyclopedia";
import { PALACE_META, MAJOR_STARS } from "@/data/stars";
import { SCOPE_META, CATEGORY_META, buildNatal, buildWorkspace, type ChartScope } from "@/lib/engines/ziwei/adapter";
import { buildChart, DEMO_INPUT } from "@/lib/engines/ziwei";
import { useZiweiWorkspace, PRESETS, LAYER_IDS, type PresetId } from "@/stores/ziweiWorkspace";

const bilingual = (b: { zh: string; en: string }) => {
  expect(b.zh.trim().length).toBeGreaterThan(0);
  expect(b.en.trim().length).toBeGreaterThan(0);
  expect(/[一-鿿]/.test(b.zh)).toBe(true);
};

describe("Chinese / English localization consistency", () => {
  it("glossary entries are bilingual", () => {
    for (const g of Object.values(GLOSSARY)) {
      bilingual(g.term);
      bilingual(g.def);
    }
  });
  it("encyclopedia entries are bilingual and cover the required groups", () => {
    for (const e of ENCYCLOPEDIA) {
      for (const f of [e.definition, e.symbolic, e.themes, e.misconception, e.analogy]) bilingual(f);
      expect(e.en.length).toBeGreaterThan(0);
    }
    const names = (g: string) => ENCYCLOPEDIA.filter((e) => e.group === g).map((e) => e.zh).sort();
    expect(names("major")).toEqual(Object.keys(MAJOR_STARS).sort());
    expect(names("auspicious")).toEqual(["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"].sort());
    expect(names("malefic")).toEqual(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].sort());
    expect(names("other")).toEqual(expect.arrayContaining(["禄存", "天马"]));
    Object.values(GROUP_META).forEach((g) => { bilingual(g); bilingual(g.note); });
  });
  it("encyclopedia star names exist in iztro's output vocabulary", () => {
    const r = buildChart(DEMO_INPUT);
    if (!r.ok) throw new Error();
    const n = buildNatal(r.bundle);
    const present = new Set(Object.values(n.starIndex).map((s) => s.name));
    for (const e of ENCYCLOPEDIA) expect(present.has(e.zh), e.zh).toBe(true);
  });
  it("scope, category and palace metadata are bilingual", () => {
    (Object.keys(SCOPE_META) as ChartScope[]).forEach((s) => { bilingual(SCOPE_META[s]); bilingual(SCOPE_META[s].mutagenLabel); });
    Object.values(CATEGORY_META).forEach(bilingual);
    PALACE_META.forEach((m) => { bilingual(m.name); bilingual(m.domain); bilingual(m.analogy); });
  });
});

describe("layer toggles never modify chart data", () => {
  it("presets and toggles leave the natal model and derived contexts identical", () => {
    const r = buildChart(DEMO_INPUT);
    if (!r.ok) throw new Error();
    const natal = buildNatal(r.bundle);
    const before = JSON.stringify([natal, buildWorkspace(r.bundle, natal, "2026-06-15")]);
    const st = useZiweiWorkspace.getState();
    (Object.keys(PRESETS) as PresetId[]).forEach((p) => st.applyPreset(p));
    LAYER_IDS.forEach((id) => useZiweiWorkspace.getState().toggleLayer(id));
    useZiweiWorkspace.getState().setLabelMode("all");
    useZiweiWorkspace.getState().setOpacity(0.2);
    expect(useZiweiWorkspace.getState().preset).toBe("custom");
    expect(JSON.stringify([natal, buildWorkspace(r.bundle, natal, "2026-06-15")])).toBe(before);
  });
  it("the beginner preset does not enable every layer", () => {
    const on = Object.values(PRESETS.beginner.layers).filter(Boolean).length;
    expect(on).toBeLessThan(LAYER_IDS.length / 2);
    expect(Object.values(PRESETS.debug.layers).every(Boolean)).toBe(true);
  });
});
