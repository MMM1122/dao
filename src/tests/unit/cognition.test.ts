import { describe, it, expect, beforeEach } from "vitest";
import {
  assignCondition, summarizeFraming, summarizeBarnum, sessionsToRows, STATEMENTS, FRAMING_CONDITIONS,
  compareConditions, feedbackLoop, DEFAULT_PERF, groupStat, type Session,
} from "@/lib/engines/cognition";
import { mulberry32, shuffle } from "@/lib/random/prng";
import { useCognition } from "@/stores/cognition";
import { toCSV } from "@/lib/storage/export";

describe("Cognition — random assignment", () => {
  it("assigns only valid conditions, roughly uniformly", () => {
    const rng = mulberry32(99);
    const counts: Record<string, number> = { A: 0, B: 0, C: 0 };
    const N = 9000;
    for (let i = 0; i < N; i++) {
      const c = assignCondition(rng);
      expect(FRAMING_CONDITIONS).toContain(c);
      counts[c]++;
    }
    for (const c of FRAMING_CONDITIONS) expect(counts[c] / N).toBeGreaterThan(0.3);
  });

  it("handles the rng() edge value near 1", () => {
    expect(assignCondition(() => 0.9999999999)).toBe("C");
    expect(assignCondition(() => 0)).toBe("A");
  });

  it("randomises presentation order as a permutation", () => {
    const ids = STATEMENTS.map((s) => s.id);
    const o = shuffle(ids, mulberry32(1));
    expect(o.slice().sort()).toEqual(ids.slice().sort());
  });

  it("has both generic and specific statements", () => {
    expect(STATEMENTS.filter((s) => s.kind === "generic").length).toBeGreaterThan(0);
    expect(STATEMENTS.filter((s) => s.kind === "specific").length).toBeGreaterThan(0);
  });
});

describe("Cognition — no fabricated results", () => {
  it("summaries over zero sessions report n = 0 and NaN means", () => {
    const fr = summarizeFraming([]);
    expect(fr.total).toBe(0);
    for (const c of FRAMING_CONDITIONS) {
      expect(fr.byCond[c].sessions).toBe(0);
      expect(fr.byCond[c].measures.control.n).toBe(0);
      expect(Number.isNaN(fr.byCond[c].measures.control.mean)).toBe(true);
    }
    expect(summarizeBarnum([]).total).toBe(0);
    expect(sessionsToRows([])).toEqual([]);
  });

  it("reports sample sizes and missing data correctly", () => {
    const sessions: Session[] = [
      { id: "1", experiment: "framing", timestamp: "t", condition: "A", responses: { control: 2, willingness: 3, confidence: null, uncertainty: 6 } },
      { id: "2", experiment: "framing", timestamp: "t", condition: "A", responses: { control: 4, willingness: 5, confidence: 2, uncertainty: 5 } },
      { id: "3", experiment: "framing", timestamp: "t", condition: "B", responses: { control: 6 } },
    ];
    const fr = summarizeFraming(sessions);
    expect(fr.total).toBe(3);
    expect(fr.byCond.A.sessions).toBe(2);
    expect(fr.byCond.A.measures.control).toMatchObject({ n: 2, mean: 3, missing: 0 });
    expect(fr.byCond.A.measures.confidence).toMatchObject({ n: 1, missing: 1 });
    expect(fr.byCond.B.measures.willingness).toMatchObject({ n: 0, missing: 1 });
    expect(fr.byCond.C.sessions).toBe(0);
    expect(groupStat([1, null, undefined, 3])).toMatchObject({ n: 2, mean: 2, missing: 2 });
  });

  it("records responses into flat CSV rows", () => {
    const s: Session = { id: "x", experiment: "barnum", timestamp: "t", order: ["g1", "s1"], ratings: { g1: { accuracy: 5, relevance: 4 }, s1: { accuracy: 1 } }, confidence: 3 };
    const rows = sessionsToRows([s]);
    const acc = rows.filter((r) => r.dimension === "accuracy");
    expect(acc.map((r) => r.value)).toEqual([5, 1]);
    expect(acc[0].condition).toBe("generic");
    expect(acc[1].condition).toBe("specific");
    expect(rows.find((r) => r.dimension === "confidence")!.value).toBe(3);
    expect(toCSV(rows).split("\n")[0]).toContain("session");
  });
});

describe("Cognition — local data store", () => {
  beforeEach(() => useCognition.setState({ sessions: [] }));

  it("records and deletes sessions locally", () => {
    const s: Session = { id: "a", experiment: "framing", timestamp: "t", condition: "C", responses: { control: 4 } };
    useCognition.getState().record(s);
    useCognition.getState().record({ ...s, id: "b" });
    expect(useCognition.getState().sessions).toHaveLength(2);
    useCognition.getState().remove("a");
    expect(useCognition.getState().sessions.map((x) => x.id)).toEqual(["b"]);
    useCognition.getState().clear();
    expect(useCognition.getState().sessions).toHaveLength(0);
  });
});

describe("Cognition — performative prediction", () => {
  it("prediction without behaviour change equals no prediction", () => {
    const c = compareConditions(0.2, DEFAULT_PERF);
    expect(c.ignored).toBe(c.none);
  });
  it("discouraging responses make pessimistic predictions self-fulfilling", () => {
    expect(compareConditions(0.1, { ...DEFAULT_PERF, response: "discouraging" }).verdict).toBe("self-fulfilling");
  });
  it("motivating responses make pessimistic predictions self-defeating", () => {
    expect(compareConditions(0.1, { ...DEFAULT_PERF, response: "motivating" }).verdict).toBe("self-defeating");
  });
  it("feedback loop stays within [0,1]", () => {
    for (const r of feedbackLoop(0.3, 20, { ...DEFAULT_PERF, response: "motivating", sensitivity: 0.5 })) {
      expect(r.predicted).toBeGreaterThanOrEqual(0);
      expect(r.realized).toBeLessThanOrEqual(1);
    }
  });
});
