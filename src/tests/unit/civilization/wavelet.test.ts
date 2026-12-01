import { describe, it, expect } from "vitest";
import { morletCWT } from "@/lib/engines/civilization/wavelet";
import { synthetic } from "@/lib/engines/civilization/recurrence";

describe("Morlet wavelet transform", () => {
  it("peaks near the true period of a sinusoid", () => {
    const x = Array.from({ length: 256 }, (_, t) => Math.sin((2 * Math.PI * t) / 32));
    const r = morletCWT(x);
    expect(r.peakPeriod).not.toBeNull();
    expect(Math.abs((r.peakPeriod as number) - 32) / 32).toBeLessThan(0.1);
  });
  it("localizes a period change in time (structural break)", () => {
    const x = Array.from({ length: 300 }, (_, t) => (t < 150 ? Math.sin((2 * Math.PI * t) / 12) : Math.sin((2 * Math.PI * t) / 48)));
    const r = morletCWT(x);
    const j12 = r.periods.reduce((b, p, j) => (Math.abs(p - 12) < Math.abs(r.periods[b] - 12) ? j : b), 0);
    const j48 = r.periods.reduce((b, p, j) => (Math.abs(p - 48) < Math.abs(r.periods[b] - 48) ? j : b), 0);
    expect(r.power[j12][75]).toBeGreaterThan(r.power[j12][225]);
    expect(r.power[j48][225]).toBeGreaterThan(r.power[j48][75]);
  });
  it("returns finite nonnegative power, a cone of influence that grows from the edges, and handles constants", () => {
    const r = morletCWT(synthetic("ar1", 120, 3));
    for (const row of r.power) for (const v of row) expect(Number.isFinite(v) && v >= 0).toBe(true);
    expect(r.coi[0]).toBeLessThan(r.coi[60]);
    expect(r.coi[119]).toBeLessThan(r.coi[60]);
    const c = morletCWT(new Array(64).fill(3));
    expect(c.constant).toBe(true);
    expect(c.peakPeriod).toBeNull();
  });
});

import { chi2Quantile, gammaP, waveletSignificance } from "@/lib/engines/civilization/wavelet";

describe("wavelet significance (red-noise background)", () => {
  it("χ² quantiles and the incomplete gamma function match reference values", () => {
    expect(chi2Quantile(0.95, 2)).toBeCloseTo(5.9915, 3);
    expect(chi2Quantile(0.95, 10)).toBeCloseTo(18.307, 2);
    expect(chi2Quantile(0.5, 1)).toBeCloseTo(0.4549, 3);
    expect(gammaP(1, 2)).toBeCloseTo(1 - Math.exp(-2), 10);
  });
  it("a strong sinusoid in noise is significant at its period", () => {
    const rng = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const x = Array.from({ length: 256 }, (_, t) => Math.sin((2 * Math.PI * t) / 32) + 0.5 * (rng() - 0.5));
    const r = morletCWT(x);
    const sig = waveletSignificance(x, r);
    const j = r.periods.reduce((b, p, k) => (Math.abs(p - 32) < Math.abs(r.periods[b] - 32) ? k : b), 0);
    expect(sig.significant[j][128]).toBe(true);
    expect(r.global[j]).toBeGreaterThan(sig.globalThreshold[j]);
  });
  it("white noise exceeds the pointwise 95 % level in only a small share of points", () => {
    const x = synthetic("noise", 400, 9);
    const r = morletCWT(x);
    const sig = waveletSignificance(x, r);
    let inside = 0, hits = 0;
    r.power.forEach((row, j) => row.forEach((_, i) => { if (r.periods[j] <= r.coi[i]) { inside++; if (sig.significant[j][i]) hits++; } }));
    expect(hits / inside).toBeLessThan(0.12);
    expect(Math.abs(sig.alpha)).toBeLessThan(0.15);
  });
});
