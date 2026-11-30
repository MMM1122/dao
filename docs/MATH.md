# Mathematical models

All models are **illustrative**. Their equations and weights are modelling choices made for this lab and documented
here. They are not traditional formulas and not empirical estimates.

---

## 1. Yi Engine — binary state space

* Yin = 0, Yang = 1. Line *k* (1 = bottom … 6 = top) is stored in bit *k − 1*.
* `value = lower + 8 · upper` (lower = lines 1–3, upper = lines 4–6).
* The binary string is displayed **MSB-first**, i.e. top line first, matching the drawn glyph.
* Changing line *k*: `state ← state XOR (1 << (k − 1))`. Changing lines *L*: XOR with mask `Σ_{k∈L} 2^{k−1}`.
* Hamming distance `d_H(a, b) = popcount(a XOR b)`.
* **Hypercube Q6**: vertices `{0,1}^6`, edge iff `d_H = 1`. Each of the 64 vertices has 6 neighbours, so there are 64·6/2 = **192** edges.
* **Shortest path**: breadth-first search. In Q6 its length always equals `d_H(a, b)`, which is checked exhaustively for all 4096 pairs in tests.
* **Layouts**: (a) layered by Hamming weight (columns of 1, 6, 15, 20, 15, 6, 1); (b) a linear projection `R^6 → R^2` with angles `θ_i = iπ/6 + 0.21` and lengths `r = [1, .86, .74, .64, .55, .47]`, chosen so that all 64 images are distinct (tested).
* **Three-coin cast**: three fair coins per line, heads = 3, tails = 2. `P(6, 7, 8, 9) = 1/8, 3/8, 3/8, 1/8`; 6 and 9 are changing lines.

The King Wen sequence is a separate traditional ordering. It is **not** binary order.

---

## 2. Wu Xing dynamics

Indices: Wood 0, Fire 1, Earth 2, Metal 3, Water 4.
Generating `i → i+1 (mod 5)`; overcoming `i → i+2 (mod 5)`; mother `m(i) = i−1`; controller `c(i) = i−2`.

```text
dx_i/dt =  r · x_i (1 − x_i)            growth (logistic)
         − δ · x_i                      decay
         + α · x_{m(i)} (1 − x_i)       generating influence
         − β · x_{c(i)} x_i             overcoming influence
         + u_i(t) (1 − x_i)             external input   (u ≥ 0)
         − d_i(t) x_i                   external drain   (d ≥ 0)
```

**Boundedness.** Every positive term vanishes at `x_i = 1` and every negative term vanishes at `x_i = 0`, so the box
`[0,1]^5` is forward-invariant for the exact flow. Numerically:

* classical **RK4** with step `Δt` (default 0.05);
* after each step, values are clamped to `[0,1]`, and any non-finite value is replaced by the previous one. Both events are counted and logged.

Halving `Δt` changes trajectories by less than 1e-5 (tested).

**Interaction matrix** `W[i][j]`: `+α` at `(i, m(i))`, `−β` at `(i, c(i))`, `r − δ` on the diagonal. It shows the direct signed effect of *j* on *i*.

**Stability indicators** (for the autonomous system with the shock removed):

1. `‖f(x)‖` at the current state.
2. Central-difference Jacobian `J = ∂f/∂x` (`h = 1e-5`).
3. Eigenvalues from the characteristic polynomial (Faddeev–LeVerrier), with roots found by Durand–Kerner.
4. Equilibrium search: integrate 6000 RK4 steps (`Δt = 0.05`). If `‖f‖ < 1e-6`, report `x*` and the eigenvalues of `J(x*)`.
   * all `Re λ < 0`, real → stable node; complex → stable focus (damped oscillation)
   * any `Re λ ≥ 0` → unstable
   * not converged → "no fixed point reached (possible sustained oscillation / limit cycle)". With the High Inhibition preset this case occurs, a numerical hint of a Hopf bifurcation as β increases.
5. Oscillation index: sign changes of `Δx_wood` over the last 400 samples.

Presets: Balanced, High Reinforcement, High Inhibition, External Shock (surge into Fire, t ∈ [5,7)), Recovery (Wood starts at 0.02).

---

## 3. Free Will Sandbox

State `S = (K, R, W, Rel, A)` (knowledge, resources, wellbeing, relationships, adaptability) ∈ `[0,100]^5`; initial value 50 each.
Write `k = K/100` and so on.

**Action** `A = (L, rest, ad, X, ρ, a)`: learning, rest/recovery/social, adaptability practice, exploration (0 = exploit), risk tolerance, risky allocation.
Time budget: if `L + rest + ad > 1`, the three are rescaled to sum to 1; `work = 1 − L − rest − ad`.

**Environment** `E(t)`, pre-generated from `deriveSeed(seed, "environment")` with exactly five draws per step:

```text
opportunity_t = clamp(o + 0.15 sin(2πt/20 + φ) + 0.1 · vol · N(0,1), 0.05, 1)
market_t      ~ N(0,1)
shock_t       = −shockSize · (0.5 + U)   with probability shockRate, else 0
discovery_t   ~ U(0,1)
```

**Transition F** (one step):

```text
energy = 0.4 + 0.6 w ;  eff = energy (1 − 0.5 c)                          c = constraints
learning cost   = 3 L, scaled by s = min(1, R / 3L)      (hard resource constraint)
L_eff           = L · s
ΔK  = 100 · 0.25 · L_eff · eff · (1 − k) · (0.6 + 0.4 support) − 1.0 · k    diminishing returns + forgetting
hit = 1.6 if discovery < 0.25 + 0.5k else 0.2                            exploration payoff (high variance)
income = 14 · work · eff · opportunity · [(1 − X)(0.5 + 0.7k) + X · hit]
return = a·R · (0.004 + ρ (0.008 + 0.25 · vol · market))                  risk scales mean AND variance
loss   = min(|shock| (0.3 + 1.2 ρ a)(1 − 0.5 ad), available R)            exposure grows with risk × allocation
ΔR  = income + return − 2.5 (living) − learning cost − loss
busy = work + L_eff + ad ;  strain = 0.1 · max(0, busy − 0.6)² · (1 + c)      quadratic overwork penalty
ΔW  = 100 (0.25 rest (1 − w) − 0.01 w − strain + 0.02 (rel − 0.5))
      − 0.5 |shock| (1 − ad)(1 − 0.5 rel) − 3·[R_next < 10]
ΔRel = 100 (0.08 rest (1 − rel)(0.5 + 0.5 support) + 0.03 X (1 − rel) − 0.015 rel)
ΔA  = 100 (0.10 ad_share (1 − a_d) + 0.04 X (1 − a_d) − 0.01 a_d) + 2 (1 − a_d)·[shock ∧ w > 0.3]
S'  = clamp(S + ΔS, 0, 100)
```

(`ad_share` is the time spent on adaptability practice, and `a_d` is the current adaptability level ÷ 100.)

Composite index = equal-weight mean of the five variables. This is an arbitrary summary and does **not** measure a good life.

**Strategies**: Explorer, Optimizer, Risk Taker, Stability Seeker (fixed actions); Adaptive Rule (a fixed
state-conditional rule); ε-greedy Learner; Custom.

**ε-greedy learner** over arms {Explorer, Optimizer, Risk Taker, Stability}. Each step draws two numbers from its own
stream. With probability ε it picks a random arm; otherwise it picks `argmax Q`. Reward `r = composite(S') − composite(S)`,
and the update is `Q ← Q + α (r − Q)`.

**Counterfactual**: same seed and the same pre-generated `E(t)`. The action is overridden at step *k* only, or from *k* onward.
States `0…k` are identical by construction (tested).

**Monte Carlo**: run *r* uses `seed_r = FNV(baseSeed:r)`; strategies share the environment within a run; runs ≤ 2000.
Percentiles use linear interpolation between order statistics (Hyndman & Fan type 7):
`h = (n−1)p, Q = x_⌊h⌋ + (h − ⌊h⌋)(x_⌈h⌉ − x_⌊h⌋)`.

**Sensitivity**: mean final composite over 5 values of one environment parameter (≤ 200 runs per value).

---

## 4. Cognition Lab — performative prediction

```text
effort(q):   discouraging: e0 + 2s (q − 0.5)
             motivating:   e0 − 2s (q − 0.5)
             complacent:   e0 − 2s max(0, q − 0.5)          (clamped to [0,1])
P(success | e) = σ(κ (e − θ)),  σ = logistic,  κ = 10 by default
```

Verdict: compare `|q − P_changed|` with `|q − P_ignored|`. Smaller means **self-fulfilling**, larger means **self-defeating**, and a
difference under 0.01 means neutral. The feedback loop iterates `q_{t+1} = P(success | effort(q_t))`. A fixed point is a *performatively stable*
prediction (Perdomo et al., 2020).

Random assignment: `⌊3U⌋ → {A, B, C}`. Statement order uses a Fisher–Yates shuffle seeded from `crypto.getRandomValues`.
Summaries report n, mean, sample SD (n−1) and missing counts, with no imputation.
