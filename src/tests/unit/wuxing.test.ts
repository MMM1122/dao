import { describe, it, expect } from "vitest";
import {
  ELEMENTS, GENERATING_EDGES, OVERCOMING_EDGES, PRESETS, DEFAULT_PARAMS, simulate, derivative, rk4Step,
  stability, interactionMatrix, type Vec5, type WuxingParams,
} from "@/lib/engines/wuxing";
import { eigenvalues, charPoly } from "@/lib/math/linalg";

const name = (i: number) => ELEMENTS[i].zh;

describe("Wu Xing — traditional relations", () => {
  it("generating cycle: Wood → Fire → Earth → Metal → Water → Wood", () => {
    expect(GENERATING_EDGES.map(([a, b]) => name(a) + name(b))).toEqual(["木火", "火土", "土金", "金水", "水木"]);
  });
  it("overcoming cycle: Wood → Earth → Water → Fire → Metal → Wood", () => {
    const next = Object.fromEntries(OVERCOMING_EDGES.map(([a, b]) => [name(a), name(b)]));
    const order = ["木"];
    for (let i = 0; i < 5; i++) order.push(next[order[order.length - 1]]);
    expect(order.join("")).toBe("木土水火金木");
  });
});

describe("Wu Xing — numerical model", () => {
  it("keeps every value finite, nonnegative and bounded across presets", () => {
    for (const pr of PRESETS) {
      const p = { ...DEFAULT_PARAMS, ...pr.params };
      const { samples, repaired } = simulate(pr.x0, p, 2000);
      expect(repaired).toBe(0);
      for (const s of samples) for (const v of s.x) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it("stays bounded under extreme parameters and a large time step", () => {
    const p: WuxingParams = { ...DEFAULT_PARAMS, growth: 1, reinforcement: 3, inhibition: 3, decay: 1.5, input: [1, 1, 1, 1, 1], dt: 0.2, shock: { element: 2, start: 0, end: 50, magnitude: 6, kind: "drain" } };
    const { samples } = simulate([1, 0, 1, 0, 1], p, 1000);
    for (const s of samples) for (const v of s.x) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("is reproducible from the same initial conditions", () => {
    const p = { ...DEFAULT_PARAMS, ...PRESETS[3].params };
    const a = simulate(PRESETS[3].x0, p, 500).samples.at(-1)!.x;
    const b = simulate(PRESETS[3].x0, p, 500).samples.at(-1)!.x;
    expect(a).toEqual(b);
  });

  it("RK4 converges: halving dt changes the trajectory by a tiny amount", () => {
    const base = { ...DEFAULT_PARAMS, ...PRESETS[0].params };
    const x0: Vec5 = [0.9, 0.1, 0.5, 0.3, 0.7];
    const coarse = simulate(x0, { ...base, dt: 0.05 }, 200).samples.at(-1)!.x;
    const fine = simulate(x0, { ...base, dt: 0.025 }, 400).samples.at(-1)!.x;
    coarse.forEach((v, i) => expect(Math.abs(v - fine[i])).toBeLessThan(1e-5));
  });

  it("the balanced preset converges to a symmetric stable equilibrium", () => {
    const p = { ...DEFAULT_PARAMS, ...PRESETS[0].params };
    const st = stability(PRESETS[0].x0, p);
    expect(st.equilibrium).not.toBeNull();
    const eq = st.equilibrium!;
    eq.forEach((v) => expect(v).toBeCloseTo(eq[0], 5));
    expect(st.eqMaxRe!).toBeLessThan(0);
    // derivative vanishes at equilibrium
    expect(Math.hypot(...derivative(eq, 0, p))).toBeLessThan(1e-5);
  });

  it("rk4Step does not move the zero state when there is no input", () => {
    const r = rk4Step([0, 0, 0, 0, 0], 0, DEFAULT_PARAMS);
    expect(r.x).toEqual([0, 0, 0, 0, 0]);
  });

  it("interaction matrix carries +α on generating and −β on overcoming edges", () => {
    const p = { ...DEFAULT_PARAMS, reinforcement: 0.7, inhibition: 0.4 };
    const W = interactionMatrix(p);
    for (const [a, b] of GENERATING_EDGES) expect(W[b][a]).toBeCloseTo(0.7);
    for (const [a, b] of OVERCOMING_EDGES) expect(W[b][a]).toBeCloseTo(-0.4);
  });
});

describe("linear algebra helpers", () => {
  it("computes eigenvalues of a known matrix", () => {
    // rotation-scaling: eigenvalues −1 ± 2i, and 3
    const A = [[-1, -2, 0], [2, -1, 0], [0, 0, 3]];
    const ev = eigenvalues(A).sort((x, y) => x.re - y.re || x.im - y.im);
    expect(ev[0].re).toBeCloseTo(-1, 6);
    expect(Math.abs(ev[0].im)).toBeCloseTo(2, 6);
    expect(ev[2].re).toBeCloseTo(3, 6);
    expect(charPoly([[2, 0], [0, 3]])).toEqual([1, -5, 6]);
  });
});
