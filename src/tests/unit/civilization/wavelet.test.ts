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
