import { describe, it, expect } from "vitest";
import { buildChart, DEMO_INPUT, validateInput, opposite, trine, GRID_POS, type ZiweiInput, IZTRO_VERSION } from "@/lib/engines/ziwei";
import { snapshot, diffSnapshots, logFor } from "@/lib/engines/runtime";
import { timeToIndex, PALACE_META } from "@/data/stars";

const ok = (i: ZiweiInput) => {
  const r = buildChart(i);
  if (!r.ok) throw new Error(r.error.en);
  return r.bundle;
};

describe("Zi Wei Compiler", () => {
  it("pins the iztro version", () => {
    expect(IZTRO_VERSION).toBe("2.6.5");
  });

  it("valid input generates a chart with twelve palace positions", () => {
    const b = ok(DEMO_INPUT);
    expect(b.chart.palaces).toHaveLength(12);
    expect(new Set(b.chart.palaces.map((p) => p.earthlyBranch)).size).toBe(12);
    expect(new Set(b.chart.palaces.map((p) => p.key)).size).toBe(12);
    expect(Object.keys(GRID_POS)).toHaveLength(12);
  });

  it("normalises palace names (仆役 → 交友宫) while preserving raw data", () => {
    const b = ok(DEMO_INPUT);
    const f = b.chart.palaces.find((p) => p.key === "friends")!;
    expect(f.rawName).toBe("仆役");
    expect(f.name.zh).toBe("交友宫");
    expect(PALACE_META.map((m) => m.name.zh)).toEqual(["命宫", "兄弟宫", "夫妻宫", "子女宫", "财帛宫", "疾厄宫", "迁移宫", "交友宫", "官禄宫", "田宅宫", "福德宫", "父母宫"]);
  });

  it("matches the known fixture for the fictional demo input (iztro default config)", () => {
    const c = ok(DEMO_INPUT).chart;
    expect(c.lunarDate).toBe("一九九〇年五月廿三");
    expect(c.pillars).toEqual({ year: "庚午", month: "壬午", day: "辛亥", hour: "甲午" });
    expect(c.fiveElementsClass.zh).toBe("火六局");
    expect(c.soulBranch).toBe("子");
    const life = c.palaces.find((p) => p.key === "soul")!;
    expect(life.earthlyBranch).toBe("子");
    expect(life.majorStars.map((s) => s.name)).toEqual(["武曲", "天府"]);
    expect(c.birthMutagens.map((m) => m.star + m.mutagen)).toEqual(["太阳禄", "武曲权", "太阴科", "天同忌"]);
  });

  it("is consistent across repeated runs", () => {
    const a = JSON.stringify(ok(DEMO_INPUT).chart);
    const b = JSON.stringify(ok(DEMO_INPUT).chart);
    expect(a).toBe(b);
  });

  it("invalid dates produce useful errors instead of charts", () => {
    for (const date of ["1990-02-30", "1990-13-01", "abc", "1800-01-01"]) {
      const r = buildChart({ ...DEMO_INPUT, date });
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.zh.length).toBeGreaterThan(3);
        expect(r.error.en.length).toBeGreaterThan(3);
      }
    }
    expect(validateInput({ ...DEMO_INPUT, timeIndex: 13 })).not.toBeNull();
  });

  it("documents date conventions: late Zi hour moves the day pillar only with dayDivide=forward", () => {
    const base: ZiweiInput = { ...DEMO_INPUT, date: "2000-01-01", timeIndex: 12 };
    const fwd = ok({ ...base, conventions: { ...base.conventions, dayDivide: "forward" } }).chart;
    const cur = ok({ ...base, conventions: { ...base.conventions, dayDivide: "current" } }).chart;
    expect(fwd.pillars.day).not.toBe(cur.pillars.day);
    expect(fwd.trace.find((s) => s.id === "calendar")!.values.dayDivide).toBe("forward");
  });

  it("supports lunar input with leap months", () => {
    const c = ok({ ...DEMO_INPUT, calendar: "lunar", date: "2023-02-10", isLeapMonth: true }).chart;
    expect(c.lunar.isLeap).toBe(true);
    expect(c.solarDate).toBe("2023-3-31");
  });

  it("geometric relations agree with iztro's surroundedPalaces", () => {
    const b = ok(DEMO_INPUT);
    for (let i = 0; i < 12; i++) {
      const sp = b.zh.surroundedPalaces(i);
      expect(sp.opposite.index).toBe(opposite(i));
      expect([sp.wealth.index, sp.career.index].sort()).toEqual(trine(i).slice().sort());
    }
  });

  it("marks unavailable intermediates instead of fabricating them", () => {
    const c = ok(DEMO_INPUT).chart;
    const un = c.trace.filter((s) => s.status === "unavailable");
    expect(un.length).toBeGreaterThan(0);
    un.forEach((s) => expect(Object.keys(s.values)).toHaveLength(0));
  });

  it("maps clock times to traditional two-hour periods", () => {
    expect(timeToIndex("00:30")).toBe(0);
    expect(timeToIndex("01:00")).toBe(1);
    expect(timeToIndex("02:59")).toBe(1);
    expect(timeToIndex("11:00")).toBe(6);
    expect(timeToIndex("12:59")).toBe(6);
    expect(timeToIndex("22:59")).toBe(11);
    expect(timeToIndex("23:00")).toBe(12);
    expect(() => timeToIndex("24:00")).toThrow();
  });
});

describe("Life Runtime", () => {
  it("returns all four layers from iztro and preserves chart configuration", () => {
    const b = ok({ ...DEMO_INPUT, conventions: { ...DEMO_INPUT.conventions, horoscopeDivide: "exact" } });
    const s = snapshot(b, "2026-06-15");
    expect(s.layers.yearly.heavenlyStem + s.layers.yearly.earthlyBranch).toBe("丙午");
    for (const l of ["decadal", "age", "yearly", "monthly"] as const) {
      expect(s.layers[l].palaceNames).toHaveLength(12);
      expect(s.layers[l].mutagen).toHaveLength(4);
    }
    // the astrolabe keeps its generation-time config (iztro ≥ 2.6.2 behaviour)
    const again = snapshot(b, "2026-06-15");
    expect(again).toEqual(s);
  });

  it("respects the lunar year boundary for the yearly layer", () => {
    const b = ok(DEMO_INPUT);
    // 2026-01-15 is before Lunar New Year 2026 → still the 乙巳 year
    expect(snapshot(b, "2026-01-15").layers.yearly.earthlyBranch).toBe("巳");
    expect(snapshot(b, "2026-03-15").layers.yearly.earthlyBranch).toBe("午");
  });

  it("diffs snapshots structurally and logs symbolic updates", () => {
    const b = ok(DEMO_INPUT);
    const a = snapshot(b, "2026-06-15");
    const c = snapshot(b, "2027-06-15");
    const d = diffSnapshots(a, c);
    expect(d.changed.some((x) => x.layer === "yearly" && x.property === "stemBranch")).toBe(true);
    expect(d.changed.length + d.unchanged.length).toBe(4 * 5);
    expect(diffSnapshots(a, a).changed).toHaveLength(0);
    const log = logFor(a, c);
    expect(log.map((l) => l.tag)).toContain("DIFF");
    expect(logFor(null, a)[0].tag).toBe("INIT");
  });

  it("rejects invalid dates", () => {
    const b = ok(DEMO_INPUT);
    expect(() => snapshot(b, "2026-02-30")).toThrow();
  });
});
