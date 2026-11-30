import { describe, it, expect } from "vitest";
import { astro } from "iztro";
import type FunctionalAstrolabe from "iztro/lib/astro/FunctionalAstrolabe";
import { buildChart, DEMO_INPUT, type ZiweiInput } from "@/lib/engines/ziwei";
import {
  buildNatal, buildWorkspace, chronologicalAge, decadalPeriods, decadalDirection, transformationMatrix, mappingTable,
  diffContexts, relatedPositions, borrowedMajorStars, majorStarsAt, contextFor, categoryOf, positionId,
} from "@/lib/engines/ziwei/adapter";
import { interpretPalace, buildReport, reportToMarkdown } from "@/lib/engines/ziwei/interpret";

const bundleOf = (i: ZiweiInput) => {
  const r = buildChart(i);
  if (!r.ok) throw new Error(r.error.en);
  return r.bundle;
};
const demo = bundleOf(DEMO_INPUT);
const natal = buildNatal(demo);
/** Independent iztro instance, same fictional input and default conventions, for cross-checking. */
const ref = astro.withOptions<FunctionalAstrolabe>({
  type: "solar", dateStr: "1990-6-15", timeIndex: 6, gender: "女", language: "zh-CN",
  config: { yearDivide: "normal", horoscopeDivide: "normal", ageDivide: "normal", dayDivide: "forward", algorithm: "default" },
});
const extra = { fiveElementsClass: demo.chart.fiveElementsClass, soulStar: demo.chart.soulStar, bodyStar: demo.chart.bodyStar, solarDate: demo.chart.solarDate, lunarDate: demo.chart.lunarDate };

describe("natal model", () => {
  it("has twelve unique physical positions with stable ids", () => {
    expect(natal.positions).toHaveLength(12);
    expect(new Set(natal.positions.map((p) => p.id)).size).toBe(12);
    natal.positions.forEach((p) => expect(p.id).toBe(positionId(p.earthlyBranch)));
  });

  it("matches iztro's natal palace names and star placements", () => {
    for (const p of ref.palaces) {
      const pos = natal.byId[positionId(p.earthlyBranch)];
      expect(pos.natalName).toBe(p.name);
      expect(pos.heavenlyStem).toBe(p.heavenlyStem);
      const names = [...p.majorStars, ...p.minorStars, ...p.adjectiveStars].map((s) => s.name).sort();
      expect(pos.stars.map((s) => s.name).sort()).toEqual(names);
    }
  });

  it("is deeply immutable and unchanged by temporal queries", () => {
    expect(Object.isFrozen(natal)).toBe(true);
    expect(Object.isFrozen(natal.positions[0].stars[0])).toBe(true);
    const before = JSON.stringify(natal);
    for (const d of ["1995-07-01", "2026-06-15", "2060-01-20"]) buildWorkspace(demo, natal, d);
    expect(JSON.stringify(natal)).toBe(before);
    expect(() => {
      (natal.positions as unknown as { push: (x: unknown) => void }).push({});
    }).toThrow();
  });

  it("classifies star categories from iztro types", () => {
    expect(categoryOf("major")).toBe("major");
    expect(categoryOf("soft")).toBe("auxiliary");
    expect(categoryOf("lucun")).toBe("auxiliary");
    expect(categoryOf("tianma")).toBe("auxiliary");
    expect(categoryOf("tough")).toBe("malefic");
    expect(categoryOf("flower")).toBe("misc");
    expect(categoryOf("adjective")).toBe("misc");
    const malefic = Object.values(natal.starIndex).filter((s) => s.category === "malefic").map((s) => s.name).sort();
    expect(malefic).toEqual(["地劫", "地空", "擎羊", "火星", "铃星", "陀罗"].sort());
  });
});

describe("temporal contexts", () => {
  const ws = buildWorkspace(demo, natal, "2026-06-15", 6);
  const h = ref.horoscope("2026-6-15", 6);

  it("selects the correct decadal period (verified against iztro)", () => {
    const dec = ws.contexts.decadal!;
    expect(dec.heavenlyStem + dec.earthlyBranch).toBe(h.decadal.heavenlyStem + h.decadal.earthlyBranch);
    expect(natal.byId[dec.lifePositionId!].index).toBe(h.decadal.index);
    expect(ws.childhood).toBe(false);
    const p = decadalPeriods(demo, natal).find((x) => x.yearRange[0] <= 2026 && 2026 <= x.yearRange[1])!;
    expect(p.positionId).toBe(dec.lifePositionId);
  });

  it("maps decadal, yearly, age and monthly palace names from the engine", () => {
    for (const scope of ["decadal", "yearly", "age", "monthly"] as const) {
      const ctx = ws.contexts[scope]!;
      ref.palaces.forEach((p, i) => expect(ctx.palaceMappings[positionId(p.earthlyBranch)]).toBe(h[scope].palaceNames[i]));
    }
  });

  it("distinguishes 小限 (age) from 流年 (yearly)", () => {
    const age = ws.contexts.age!, yr = ws.contexts.yearly!;
    expect(age.label).toBe("小限");
    expect(yr.label).toBe("流年");
    expect(age.lifePositionId).not.toBe(yr.lifePositionId);
    expect(natal.byId[age.lifePositionId!].index).toBe(h.age.index);
    expect(natal.byId[yr.lifePositionId!].index).toBe(h.yearly.index);
  });

  it("attributes each 四化 to its source scope and stem", () => {
    expect(natal.context.transformations.map((t) => t.starName + t.type)).toEqual(["太阳禄", "武曲权", "太阴科", "天同忌"]);
    natal.context.transformations.forEach((t) => {
      expect(t.sourceScope).toBe("natal");
      expect(t.sourceStem).toBe("庚");
    });
    for (const scope of ["decadal", "yearly", "monthly"] as const) {
      const ctx = ws.contexts[scope]!;
      expect(ctx.transformations.map((t) => t.starName)).toEqual(h[scope].mutagen);
      ctx.transformations.forEach((t) => {
        expect(t.sourceScope).toBe(scope);
        expect(t.sourceStem).toBe(h[scope].heavenlyStem);
        if (t.targetPositionId) expect(t.targetScopeName).toBe(ctx.palaceMappings[t.targetPositionId]);
      });
    }
  });

  it("keeps multiple transformations on a single star (no overwrite, cancel or doubling)", () => {
    const m = transformationMatrix(natal, ws, ["natal", "decadal", "yearly", "monthly"]);
    const total = m.reduce((n, r) => n + Object.values(r.cells).reduce((k, c) => k + (c?.length ?? 0), 0), 0);
    expect(total).toBe(16);
    // 1990 庚 natal: 太阴科; 2026 decadal 乙: 太阴忌 → both kept on the same star
    const taiyin = m.find((r) => r.starName === "太阴")!;
    expect(taiyin.cells.natal!.map((t) => t.type)).toEqual(["科"]);
    expect(taiyin.cells.decadal!.map((t) => t.type)).toEqual(["忌"]);
  });

  it("preserves natal star positions across scopes", () => {
    const ws2 = buildWorkspace(demo, natal, "2040-03-15");
    for (const t of [...ws.contexts.yearly!.transformations, ...ws2.contexts.decadal!.transformations]) {
      if (t.starId) expect(t.targetPositionId).toBe(natal.starIndex[t.starId].positionId);
    }
  });

  it("returns transit stars with their scope", () => {
    const yr = ws.contexts.yearly!.transitStars;
    expect(yr.length).toBeGreaterThan(0);
    yr.forEach((s) => expect(s.scope).toBe("yearly"));
    expect(yr.some((s) => s.name === "流禄")).toBe(true);
    expect(ws.contexts.age!.transitStars).toHaveLength(0);
  });
});

describe("ages and calendar boundaries", () => {
  it("computes chronological age (周岁) on the Gregorian birthday", () => {
    expect(chronologicalAge("1990-06-15", "2026-06-14")).toBe(35);
    expect(chronologicalAge("1990-06-15", "2026-06-15")).toBe(36);
    expect(chronologicalAge("2000-02-29", "2001-02-28")).toBe(0);
  });

  it("takes nominal age (虚岁) from iztro and switches at Lunar New Year by default", () => {
    // Lunar New Year 2026 falls on 2026-02-17
    expect(buildWorkspace(demo, natal, "2026-02-10").nominalAge).toBe(36);
    expect(buildWorkspace(demo, natal, "2026-02-20").nominalAge).toBe(37);
    expect(buildWorkspace(demo, natal, "2026-02-10").contexts.yearly!.earthlyBranch).toBe("巳");
    expect(buildWorkspace(demo, natal, "2026-02-20").contexts.yearly!.earthlyBranch).toBe("午");
  });

  it("respects horoscopeDivide = exact (立春 boundary)", () => {
    const b = bundleOf({ ...DEMO_INPUT, conventions: { ...DEMO_INPUT.conventions, horoscopeDivide: "exact" } });
    const n = buildNatal(b);
    // Lichun 2026 = Feb 4: 2026-02-10 is already 丙午 under exact, still 乙巳 under normal
    expect(buildWorkspace(b, n, "2026-02-10").contexts.yearly!.earthlyBranch).toBe("午");
    expect(buildWorkspace(b, n, "2026-02-03").contexts.yearly!.earthlyBranch).toBe("巳");
  });

  it("respects ageDivide = birthday (lunar birthday boundary, per iztro)", () => {
    const b = bundleOf({ ...DEMO_INPUT, conventions: { ...DEMO_INPUT.conventions, ageDivide: "birthday" } });
    const n = buildNatal(b);
    expect(buildWorkspace(b, n, "2026-06-16").nominalAge).toBe(36);
    expect(buildWorkspace(demo, natal, "2026-06-16").nominalAge).toBe(37);
  });

  it("reports the childhood period before the first decadal period, not the first decade", () => {
    const first = decadalPeriods(demo, natal)[0];
    expect(first.ageRange).toEqual([6, 15]);
    const child = buildWorkspace(demo, natal, "1993-06-01");
    expect(child.childhood).toBe(true);
    expect(child.contexts.decadal!.label).toBe("童限");
    const formal = buildWorkspace(demo, natal, `${first.yearRange[0]}-06-15`);
    expect(formal.childhood).toBe(false);
    expect(formal.contexts.decadal!.lifePositionId).toBe(first.positionId);
  });

  it("rejects dates before birth, out of range or invalid", () => {
    expect(buildWorkspace(demo, natal, "1990-06-14").status.kind).toBe("before-birth");
    expect(buildWorkspace(demo, natal, "1990-06-15").status.kind).toBe("ok");
    expect(buildWorkspace(demo, natal, "2101-01-01").status.kind).toBe("out-of-range");
    expect(buildWorkspace(demo, natal, "2026-02-30").status.kind).toBe("invalid-date");
    expect(buildWorkspace(demo, natal, "2101-01-01").contexts).toEqual({});
  });

  it("converts lunar input with leap month", () => {
    const b = bundleOf({ ...DEMO_INPUT, calendar: "lunar", date: "2023-02-10", isLeapMonth: true });
    expect(buildNatal(b).birthSolar).toBe("2023-03-31");
  });
});

describe("decadal direction", () => {
  it("female + yang year stem moves backward; male moves forward (rule and engine agree)", () => {
    const f = decadalDirection(natal, decadalPeriods(demo, natal));
    expect(f).toMatchObject({ yangYear: true, rule: "backward", engine: "backward", agrees: true });
    const mb = bundleOf({ ...DEMO_INPUT, gender: "male" });
    const mn = buildNatal(mb);
    expect(decadalDirection(mn, decadalPeriods(mb, mn))).toMatchObject({ rule: "forward", engine: "forward" });
  });
});

describe("relations", () => {
  it("三方四正 matches iztro's surroundedPalaces for every palace", () => {
    for (const p of natal.positions) {
      const r = relatedPositions(natal, p.id);
      const sp = ref.surroundedPalaces(p.index);
      expect(natal.byId[r.opposite].index).toBe(sp.opposite.index);
      expect(r.trines.map((x) => natal.byId[x].index).sort()).toEqual([sp.wealth.index, sp.career.index].sort());
    }
  });

  it("borrows opposite major stars for empty palaces without moving them", () => {
    const empty = natal.positions.filter((p) => majorStarsAt(natal, p.id).length === 0);
    expect(empty.length).toBeGreaterThan(0);
    for (const p of empty) {
      const opp = relatedPositions(natal, p.id).opposite;
      const borrowed = borrowedMajorStars(natal, p.id);
      expect(borrowed.map((s) => s.name)).toEqual(majorStarsAt(natal, opp).map((s) => s.name));
      borrowed.forEach((s) => expect(s.positionId).toBe(opp));
      expect(interpretPalace(natal, null, p.id, ["natal"]).some((i) => i.ruleId === "R.PALACE.EMPTY.BORROW")).toBe(true);
    }
  });
});

describe("mapping table and diffs", () => {
  const a = buildWorkspace(demo, natal, "2026-06-15");
  const b = buildWorkspace(demo, natal, "2027-06-15");

  it("mapping table has one row per position and the engine's names", () => {
    const rows = mappingTable(natal, a, ["natal", "decadal", "yearly", "age", "monthly"]);
    expect(rows).toHaveLength(12);
    rows.forEach((r) => {
      expect(r.names.natal).toBe(natal.byId[r.positionId].natalName);
      expect(r.names.yearly).toBe(a.contexts.yearly!.palaceMappings[r.positionId]);
    });
  });

  it("diffs two years accurately", () => {
    const d = diffContexts(natal, a.contexts.yearly!, b.contexts.yearly!);
    expect(d.changedMappings.length + d.unchangedMappings.length).toBe(12);
    // 丙 (2026) → 丁 (2027): yearly Life palace moves one branch, so every name changes
    expect(d.changedMappings).toHaveLength(12);
    const keys = (ts: { type: string; starName: string }[]) => ts.map((t) => t.starName + t.type).sort();
    expect(keys(d.addedTransformations)).toEqual(keys(b.contexts.yearly!.transformations).filter((k) => !keys(a.contexts.yearly!.transformations).includes(k)));
    expect(d.unchangedNatal.positions).toBe(12);
  });

  it("a context diffed with itself is empty", () => {
    const d = diffContexts(natal, a.contexts.decadal!, a.contexts.decadal!);
    expect(d.changedMappings).toHaveLength(0);
    expect(d.addedTransformations).toHaveLength(0);
    expect(d.removedTransformations).toHaveLength(0);
    expect(d.addedTransit).toHaveLength(0);
  });

  it("natal vs decadal shows remapped palaces", () => {
    const d = diffContexts(natal, natal.context, contextFor(natal, a, "decadal")!);
    expect(d.changedMappings.length).toBeGreaterThan(0);
  });
});

describe("interpretations and report", () => {
  const ws = buildWorkspace(demo, natal, "2026-06-15");

  it("every interpretation is traceable", () => {
    for (const p of natal.positions) {
      for (const i of interpretPalace(natal, ws, p.id, ["natal", "decadal", "yearly"])) {
        expect(i.ruleId).toMatch(/^R\./);
        expect(i.facts.length).toBeGreaterThan(0);
        expect(i.conditions.length).toBeGreaterThan(0);
        expect(i.source.zh && i.source.en).toBeTruthy();
        expect(i.limitations.zh && i.limitations.en).toBeTruthy();
        expect(i.result.zh && i.result.en).toBeTruthy();
        expect(`${i.result.zh}${i.result.en}`).not.toMatch(/\d+\s?%/);
      }
    }
  });

  it("builds a 12-section report with statements in three registers and both languages", () => {
    const sections = buildReport(natal, ws, extra);
    expect(sections).toHaveLength(12);
    for (const s of sections)
      for (const st of s.statements)
        for (const reg of ["traditional", "beginner", "computational"] as const) {
          expect(st.text[reg].zh.length).toBeGreaterThan(0);
          expect(st.text[reg].en.length).toBeGreaterThan(0);
        }
    const md = reportToMarkdown(sections, "traditional", "en");
    expect(md).toContain("## 12. Interpretation limitations");
  });

  it("reports unavailable period data for dates before birth", () => {
    const sections = buildReport(natal, buildWorkspace(demo, natal, "1980-01-01"), extra);
    expect(sections.find((s) => s.id === "decadal")!.statements[0].ruleId).toBe("FACT.UNAVAILABLE");
  });
});
