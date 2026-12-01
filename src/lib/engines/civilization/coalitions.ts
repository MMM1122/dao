/**
 * Coalitions and voting power in a weighted voting game [q; w_1, …, w_n].
 * A coalition S wins when Σ_{i∈S} w_i > q · Σ_j w_j (strict; q = 0.5 is a simple majority).
 *
 *   Banzhaf (normalized):  β_i = swings_i / Σ_j swings_j,  swings_i = #{S ∌ i : S loses, S ∪ {i} wins}
 *   Banzhaf (raw):         swings_i / 2^{n−1}
 *   Shapley–Shubik:        φ_i = Σ_{S ∌ i, S loses, S∪{i} wins} |S|! (n − |S| − 1)! / n!
 * Exact enumeration of all 2^n coalitions (n ≤ MAX_PLAYERS). Nominal weight shares and
 * voting power can differ sharply — a group with a weight share above q is a dictator,
 * and a group whose vote never changes an outcome is a dummy.
 */
export const MAX_PLAYERS = 12;

export interface VotingPower {
  n: number;
  quota: number;
  weightShares: number[];
  banzhaf: number[]; // normalized
  banzhafRaw: number[];
  shapleyShubik: number[];
  swings: number[];
  dummies: number[];
  dictator: number | null;
  minimalWinning: number[][]; // up to `maxList` coalitions, each a sorted list of player indices
  winningCount: number;
}

export function votingPower(weights: readonly number[], quota: number, maxList = 40): VotingPower {
  const n = weights.length;
  if (n === 0 || n > MAX_PLAYERS) throw new Error(`voting power needs 1–${MAX_PLAYERS} players`);
  const w = weights.map((x) => (Number.isFinite(x) && x > 0 ? x : 0));
  const W = w.reduce((a, b) => a + b, 0);
  const q = Math.min(1, Math.max(0, quota));
  const weightShares = w.map((x) => (W > 0 ? x / W : 0));
  const N = 1 << n;
  const sum = new Float64Array(N);
  for (let m = 1; m < N; m++) { const low = m & -m; const i = 31 - Math.clz32(low); sum[m] = sum[m ^ low] + w[i]; }
  const wins = (m: number) => W > 0 && sum[m] > q * W + 1e-12;
  const fact = [1]; for (let k = 1; k <= n; k++) fact.push(fact[k - 1] * k);
  const swings = new Array(n).fill(0), ss = new Array(n).fill(0);
  let winningCount = 0;
  const minimalWinning: number[][] = [];
  for (let m = 0; m < N; m++) {
    const win = wins(m);
    if (win) {
      winningCount++;
      let minimal = true;
      for (let i = 0; i < n && minimal; i++) if (m & (1 << i) && wins(m ^ (1 << i))) minimal = false;
      if (minimal && minimalWinning.length < maxList) minimalWinning.push([...Array(n).keys()].filter((i) => m & (1 << i)));
      continue;
    }
    let size = 0; for (let x = m; x; x &= x - 1) size++;
    for (let i = 0; i < n; i++) if (!(m & (1 << i)) && wins(m | (1 << i))) { swings[i]++; ss[i] += (fact[size] * fact[n - size - 1]) / fact[n]; }
  }
  const total = swings.reduce((a, b) => a + b, 0);
  const dictators = [...Array(n).keys()].filter((i) => wins(1 << i));
  return {
    n, quota: q, weightShares,
    banzhaf: swings.map((s) => (total > 0 ? s / total : 0)),
    banzhafRaw: swings.map((s) => s / Math.pow(2, n - 1)),
    shapleyShubik: ss,
    swings,
    dummies: swings.map((s, i) => (s === 0 ? i : -1)).filter((i) => i >= 0),
    dictator: dictators.length === 1 && swings.filter((s) => s > 0).length === 1 ? dictators[0] : null,
    minimalWinning,
    winningCount,
  };
}
