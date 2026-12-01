/**
 * Governance & collective decisions.
 *
 * Distinguishes four different procedures that are often conflated:
 *   1. CONTINUOUS BUDGET ALLOCATION — weighted average of normalized preference vectors
 *      Allocation(k) = Budget · Σ_i w_i p_{i,k} / Σ_i w_i
 *   2. VOTING (discrete choice) — each stakeholder casts its (weighted) vote for its top option;
 *      plurality winner. This is NOT the same as (1).
 *   3. CONSENSUS — an option every stakeholder rates ≥ θ × its own maximum.
 *   4. AGENDA FILTERING — which options reach the decision stage at all.
 * Weighted preference aggregation is never labelled "majority voting".
 */
import { shares } from "./statistics";
import { POLICY_KEYS, type Mechanism, type HybridWeights, type PolicyKey, type Stakeholder } from "./types";
import { normalizeStakeholders, effectiveInfluence, type PowerWeights } from "./power";

export function decisionWeights(sh: readonly Stakeholder[], mechanism: Mechanism, pw: PowerWeights, hybrid: HybridWeights): { weights: number[]; fallback: boolean } {
  const N = normalizeStakeholders(sh);
  const n = sh.length;
  if (!n) return { weights: [], fallback: false };
  switch (mechanism) {
    case "equal": return { weights: new Array(n).fill(1 / n), fallback: false };
    case "population": return { weights: N.pop, fallback: false };
    case "resource": return { weights: N.res, fallback: false };
    case "influence": return { weights: effectiveInfluence(N.dims, pw).influence, fallback: false };
    case "hybrid": {
      const comps = {
        population: N.pop,
        expertise: shares(sh.map((s) => s.expertise)).s,
        authority: N.dims.institutionalPower,
        resources: N.res,
        participation: shares(sh.map((s, i) => N.pop[i] * s.participationCapacity)).s,
      };
      const hw = shares([hybrid.population, hybrid.expertise, hybrid.authority, hybrid.resources, hybrid.participation]);
      const keys = ["population", "expertise", "authority", "resources", "participation"] as const;
      return { weights: Array.from({ length: n }, (_, i) => keys.reduce((a, k, j) => a + hw.s[j] * comps[k][i], 0)), fallback: hw.fallback };
    }
  }
}

/** Agenda filtering: visibility_k = Σ_i agendaShare_i · pref_{i,k}; top `capacity` options reach the decision stage. Ties → lower index first. */
export function agendaFilter(prefs: number[][], agendaShares: number[], capacity: number): { visibility: number[]; available: boolean[] } {
  const K = prefs[0]?.length ?? 0;
  const visibility = Array.from({ length: K }, (_, k) => prefs.reduce((a, row, i) => a + agendaShares[i] * row[k], 0));
  const order = visibility.map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const cap = Math.max(1, Math.min(K, Math.round(capacity)));
  const available = new Array(K).fill(false);
  order.slice(0, cap).forEach(([, k]) => (available[k] = true));
  return { visibility, available };
}

export interface AllocationResult {
  ok: boolean;
  error?: string;
  shares: number[]; // per option, sum to 1 (or all 0 when !ok)
  amounts: number[]; // shares × budget
  raw: number[]; // unconstrained weighted shares over available options
  unrepresented: number; // population-weighted preference mass on options removed by the agenda
}

/**
 * Weighted allocation with optional [min, max] share constraints.
 * Preferences on unavailable options are dropped and each row is renormalized over
 * the available options. Constraint handling: s_k = clamp(c·raw_k, min_k, max_k) with the
 * scale c found by bisection so that Σ s_k = 1 (proportional where unconstrained).
 * Infeasible constraints → explicit error; the budget is never silently changed.
 */
export function allocate(
  prefs: number[][], weights: number[], available: boolean[], budget: number,
  constraints?: { min: number[]; max: number[] }, popShares?: number[],
): AllocationResult {
  const K = available.length;
  const zero = new Array(K).fill(0);
  if (!(budget >= 0) || !Number.isFinite(budget)) return { ok: false, error: "budget must be a finite nonnegative number", shares: zero, amounts: zero, raw: zero, unrepresented: 0 };
  if (!available.some(Boolean)) return { ok: false, error: "no option reaches the decision stage", shares: zero, amounts: zero, raw: zero, unrepresented: 0 };
  const W = shares(weights).s;
  const rows = prefs.map((row) => {
    const r = row.map((v, k) => (available[k] ? v : 0));
    return shares(r).s.map((v, k) => (available[k] ? v : 0));
  });
  const raw = Array.from({ length: K }, (_, k) => rows.reduce((a, row, i) => a + W[i] * row[k], 0));
  const pop = popShares ?? W;
  const unrepresented = prefs.reduce((a, row, i) => a + pop[i] * row.reduce((b, v, k) => b + (available[k] ? 0 : v), 0), 0);

  let s = raw.slice();
  if (constraints) {
    const lo = constraints.min.map((v, k) => (available[k] ? Math.max(0, v) : 0));
    const hi = constraints.max.map((v, k) => (available[k] ? Math.min(1, v) : 0));
    for (let k = 0; k < K; k++) {
      if (!available[k] && constraints.min[k] > 0) return { ok: false, error: `option ${k} has a minimum share but did not reach the decision stage`, shares: zero, amounts: zero, raw, unrepresented };
      if (lo[k] > hi[k] + 1e-12) return { ok: false, error: `option ${k}: minimum exceeds maximum`, shares: zero, amounts: zero, raw, unrepresented };
    }
    const sumLo = lo.reduce((a, b) => a + b, 0), sumHi = hi.reduce((a, b) => a + b, 0);
    if (sumLo > 1 + 1e-9) return { ok: false, error: `infeasible: minimum shares sum to ${sumLo.toFixed(3)} > 1`, shares: zero, amounts: zero, raw, unrepresented };
    if (sumHi < 1 - 1e-9) return { ok: false, error: `infeasible: maximum shares sum to ${sumHi.toFixed(3)} < 1`, shares: zero, amounts: zero, raw, unrepresented };
    // s_k(c) = clamp(c·raw_k, lo_k, hi_k) is nondecreasing in c; bisect for Σ s_k(c) = 1.
    // A tiny positive floor on raw makes every available option able to absorb slack.
    const rr = raw.map((v, k) => (available[k] ? v + 1e-12 : 0));
    const total = (c: number) => rr.reduce((a, v, k) => a + (available[k] ? Math.min(hi[k], Math.max(lo[k], c * v)) : 0), 0);
    let lo_c = 0, hi_c = 1;
    while (total(hi_c) < 1 && hi_c < 1e15) hi_c *= 2;
    for (let it = 0; it < 200; it++) { const mid = (lo_c + hi_c) / 2; if (total(mid) < 1) lo_c = mid; else hi_c = mid; }
    s = rr.map((v, k) => (available[k] ? Math.min(hi[k], Math.max(lo[k], hi_c * v)) : 0));
    const tot = s.reduce((a, b) => a + b, 0);
    if (Math.abs(tot - 1) > 1e-6 || s.some((v, k) => v < lo[k] - 1e-6 || v > hi[k] + 1e-6)) return { ok: false, error: "constraints could not be satisfied simultaneously", shares: zero, amounts: zero, raw, unrepresented };
  }
  return { ok: true, shares: s, amounts: s.map((v) => v * budget), raw, unrepresented };
}

/** Plurality vote: each stakeholder's full weight goes to its single most preferred AVAILABLE option. */
export function pluralityVote(prefs: number[][], weights: number[], available: boolean[]): { tally: number[]; winner: number } {
  const K = available.length;
  const W = shares(weights).s;
  const tally = new Array(K).fill(0);
  prefs.forEach((row, i) => {
    let best = -1;
    for (let k = 0; k < K; k++) if (available[k] && (best < 0 || row[k] > row[best])) best = k;
    if (best >= 0) tally[best] += W[i];
  });
  let winner = -1;
  for (let k = 0; k < K; k++) if (available[k] && (winner < 0 || tally[k] > tally[winner])) winner = k;
  return { tally, winner };
}

/** Consensus: options that every stakeholder rates at least θ × its own maximum. */
export function consensusOptions(prefs: number[][], available: boolean[], theta: number): number[] {
  return available.map((a, k) => (a && prefs.every((row) => row[k] >= theta * Math.max(...row)) ? k : -1)).filter((k) => k >= 0);
}

/** Stakeholder utility from an allocation: alignment Σ_k p_{i,k} s_k / max_k p_{i,k} ∈ [0, 1]. */
export function policyAlignment(prefs: number[][], s: number[]): number[] {
  return prefs.map((row) => { const m = Math.max(...row); return m > 0 ? row.reduce((a, v, k) => a + v * s[k], 0) / m : 0; });
}

/* ───────── Evaluation (normative, user-weighted) ───────── */
export type Objective = "output" | "sustainability" | "wellbeing" | "equality" | "innovation" | "institutions" | "participation" | "knowledgeAccess" | "efficiency" | "resilience";
export const OBJECTIVES: Objective[] = ["output", "sustainability", "wellbeing", "equality", "innovation", "institutions", "participation", "knowledgeAccess", "efficiency", "resilience"];
export const OBJECTIVE_LABELS: Record<Objective, { zh: string; en: string }> = {
  output: { zh: "经济产出", en: "Economic output" },
  sustainability: { zh: "资源可持续", en: "Resource sustainability" },
  wellbeing: { zh: "公共福祉", en: "Public wellbeing" },
  equality: { zh: "分配平等", en: "Distributional equality" },
  innovation: { zh: "创新", en: "Innovation" },
  institutions: { zh: "制度能力", en: "Institutional capacity" },
  participation: { zh: "参与度", en: "Participation" },
  knowledgeAccess: { zh: "知识可及", en: "Knowledge accessibility" },
  efficiency: { zh: "决策效率", en: "Decision efficiency" },
  resilience: { zh: "韧性", en: "Resilience" },
};

export type ObjectiveWeights = Record<Objective, number>;
const ow = (v: number[]): ObjectiveWeights => Object.fromEntries(OBJECTIVES.map((o, i) => [o, v[i]])) as ObjectiveWeights;
/** Transparent, editable normative templates — none is "the correct" welfare function. */
export const WEIGHT_TEMPLATES: { id: string; zh: string; en: string; w: ObjectiveWeights }[] = [
  { id: "balanced", zh: "均衡", en: "Balanced", w: ow([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]) },
  { id: "growth", zh: "增长优先", en: "Growth-focused", w: ow([4, 1, 1, 0.5, 3, 1, 0.5, 1, 2, 1]) },
  { id: "sustain", zh: "可持续优先", en: "Sustainability-focused", w: ow([1, 4, 2, 1, 1, 1, 1, 1, 0.5, 3]) },
  { id: "equality", zh: "平等优先", en: "Equality-focused", w: ow([1, 1, 3, 4, 0.5, 1, 3, 2, 0.5, 1]) },
  { id: "resilience", zh: "韧性优先", en: "Resilience-focused", w: ow([1, 2, 2, 1, 1, 3, 1, 1, 1, 4]) },
];

export function weightedScore(values: Record<Objective, number>, w: ObjectiveWeights): number {
  const s = shares(OBJECTIVES.map((o) => w[o])).s;
  return OBJECTIVES.reduce((a, o, i) => a + s[i] * values[o], 0);
}

/** Indices of candidates not Pareto-dominated on the given objectives (higher is better). */
export function paretoFront(cands: Record<Objective, number>[], objs: Objective[]): boolean[] {
  return cands.map((a, i) => !cands.some((b, j) => j !== i && objs.every((o) => b[o] >= a[o]) && objs.some((o) => b[o] > a[o] + 1e-12)));
}

/** Sensitivity to normative weights: share of random weight vectors (uniform on the simplex) under which each candidate ranks first. */
export function weightSensitivity(cands: Record<Objective, number>[], rng: () => number, samples = 500): number[] {
  const wins = new Array(cands.length).fill(0);
  for (let s = 0; s < samples; s++) {
    const e = OBJECTIVES.map(() => -Math.log(1 - rng())); // Exp(1) → Dirichlet(1,…,1)
    const w = Object.fromEntries(OBJECTIVES.map((o, i) => [o, e[i]])) as ObjectiveWeights;
    let best = 0, bv = -Infinity;
    cands.forEach((c, i) => { const v = weightedScore(c, w); if (v > bv) { bv = v; best = i; } });
    wins[best]++;
  }
  return wins.map((w) => w / samples);
}

export const policyIndex = (k: PolicyKey) => POLICY_KEYS.indexOf(k);

/* ───────── Negotiation: asymmetric Nash bargaining (P1) ───────── */
export interface BargainResult {
  ok: boolean;
  error?: string;
  shares: number[];
  utilities: number[]; // a_i · s, a_i = p_i / max(p_i)
  threat: number[]; // d_i = min over available options of a_i (all budget to i's least-preferred option)
  gains: number[]; // u_i − d_i
  excluded: number[]; // indifferent stakeholders (no gain possible) — reported, not silently dropped
  iterations: number;
  kktGap: number; // max_k g_k − Σ s_k g_k  (0 at the optimum)
}

/**
 * Asymmetric Nash bargaining over budget shares s on the simplex of available options:
 *   maximize  Σ_i w_i · ln(u_i(s) − d_i),   u_i(s) = Σ_k a_{i,k} s_k,   a_{i,k} = p_{i,k} / max_k p_{i,k}
 * Bargaining power w_i = the decision weights of the chosen mechanism. Threat point d_i = what i
 * would receive if the whole budget went to its least-preferred available option.
 * Solved by exponentiated-gradient ascent (the objective is concave). Min/max share constraints are not
 * supported by this procedure (explicit error instead of silently ignoring them).
 */
export function nashBargain(prefs: number[][], weights: number[], available: boolean[], opts: { iterations?: number; tol?: number; init?: number[] } = {}): BargainResult {
  const K = available.length;
  const zero = new Array(K).fill(0);
  const fail = (error: string): BargainResult => ({ ok: false, error, shares: zero, utilities: [], threat: [], gains: [], excluded: [], iterations: 0, kktGap: NaN });
  const idx = available.map((a, k) => (a ? k : -1)).filter((k) => k >= 0);
  if (!idx.length) return fail("no option reaches the decision stage");
  const W = shares(weights).s;
  const A = prefs.map((row) => { const m = Math.max(...row); return m > 0 ? row.map((v) => v / m) : row.map(() => 0); });
  const threat = A.map((a) => Math.min(...idx.map((k) => a[k])));
  const best = A.map((a) => Math.max(...idx.map((k) => a[k])));
  const excluded = A.map((_, i) => i).filter((i) => best[i] - threat[i] < 1e-12 || W[i] <= 0);
  const active = A.map((_, i) => i).filter((i) => !excluded.includes(i));
  // warm start (e.g. previous tick's solution), kept strictly interior so every available option can still move
  const init = opts.init && opts.init.length === K ? opts.init.map((v, k) => (available[k] ? Math.max(v, 1e-6) : 0)) : null;
  const z0 = init ? init.reduce((a, b) => a + b, 0) : 0;
  let s = init && z0 > 0 ? init.map((v) => v / z0) : available.map((a) => (a ? 1 / idx.length : 0));
  const u = (i: number) => A[i].reduce((acc, v, k) => acc + v * s[k], 0);
  const grad = () => idx.map((k) => active.reduce((g, i) => g + (W[i] * A[i][k]) / Math.max(u(i) - threat[i], 1e-15), 0));
  const maxIt = opts.iterations ?? 4000, tol = opts.tol ?? 1e-7;
  let it = 0, gap = Infinity;
  if (active.length) {
    for (; it < maxIt; it++) {
      const g = grad();
      const avg = g.reduce((acc, v, j) => acc + v * s[idx[j]], 0);
      gap = Math.max(...g) - avg;
      if (gap < tol) break;
      const gmax = Math.max(...g.map(Math.abs)) || 1;
      const eta = 0.5 / gmax;
      const next = idx.map((k, j) => s[k] * Math.exp(eta * (g[j] - avg)));
      const Z = next.reduce((a, b) => a + b, 0);
      s = available.map(() => 0);
      idx.forEach((k, j) => (s[k] = next[j] / Z));
    }
  } else gap = 0;
  const utilities = A.map((_, i) => u(i));
  return { ok: true, shares: s, utilities, threat, gains: utilities.map((v, i) => v - threat[i]), excluded, iterations: it, kktGap: gap };
}
