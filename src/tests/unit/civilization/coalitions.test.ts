import { describe, it, expect } from "vitest";
import { votingPower } from "@/lib/engines/civilization/coalitions";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("voting power indices", () => {
  it("symmetric players share power equally", () => {
    const v = votingPower([1, 1, 1], 0.5);
    v.banzhaf.forEach((b) => expect(b).toBeCloseTo(1 / 3, 12));
    v.shapleyShubik.forEach((s) => expect(s).toBeCloseTo(1 / 3, 12));
    expect(v.minimalWinning).toEqual([[0, 1], [0, 2], [1, 2]]);
  });
  it("matches the textbook [50; 50, 49, 1] game", () => {
    const v = votingPower([50, 49, 1], 0.5);
    expect(v.shapleyShubik[0]).toBeCloseTo(2 / 3, 12);
    expect(v.shapleyShubik[1]).toBeCloseTo(1 / 6, 12);
    expect(v.shapleyShubik[2]).toBeCloseTo(1 / 6, 12);
    expect(v.banzhaf).toEqual([0.6, 0.2, 0.2]);
    expect(v.swings).toEqual([3, 1, 1]);
  });
  it("detects dictators and dummies; indices sum to 1", () => {
    const d = votingPower([3, 1, 1], 0.5);
    expect(d.dictator).toBe(0);
    expect(d.dummies).toEqual([1, 2]);
    expect(d.shapleyShubik[0]).toBeCloseTo(1, 12);
    const v = votingPower([0.05, 0.05, 0.02, 0.05, 0.75, 0.03, 0.05], 0.5);
    expect(v.dictator).toBe(4);
    const u = votingPower([0.3, 0.25, 0.2, 0.15, 0.1], 0.6);
    expect(sum(u.banzhaf)).toBeCloseTo(1, 12);
    expect(sum(u.shapleyShubik)).toBeCloseTo(1, 12);
    expect(() => votingPower(new Array(13).fill(1), 0.5)).toThrow();
  });
});
