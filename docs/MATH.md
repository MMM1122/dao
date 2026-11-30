# Mathematical models

All models are **illustrative**. Their equations and weights are modelling choices made for this lab, documented here.
They are not traditional formulas and not empirical estimates. Each section names the source file that implements it.

**Contents:** [1 · Yi Engine](#1-yi-engine--binary-state-space) · [2 · Wu Xing](#2-wu-xing-dynamics) · [3 · Free Will Sandbox](#3-free-will-sandbox) · [4 · Cognition Lab](#4-cognition-lab--performative-prediction) · [5 · Statistics](#5-statistics) · [6 · Civilization Runtime](#6-civilization-runtime)

---

## 1. Yi Engine — binary state space

*Code: `src/lib/engines/iching/index.ts`*

### Encoding

Yin $`=0`$, Yang $`=1`$. Line $`k`$ (1 = bottom … 6 = top) is stored in bit $`k-1`$:

```math
v \;=\; \sum_{k=1}^{6} \ell_k \, 2^{\,k-1} \;=\; \text{lower} + 8\cdot\text{upper},
\qquad \ell_k \in \{0,1\},\; v \in \{0,\dots,63\}
```

The binary string is displayed **MSB-first** (top line first), matching the drawn glyph. The King Wen sequence is a separate traditional ordering, **not** binary order.

### Changing lines and distance

A changing line is a bit flip. A set $`L`$ of changing lines applies an XOR mask:

```math
\mathrm{flip}_k(v) = v \oplus 2^{\,k-1},
\qquad
v' = v \oplus \sum_{k \in L} 2^{\,k-1},
\qquad
d_H(a,b) = \mathrm{popcount}(a \oplus b)
```

Every flip is its own inverse: $`\mathrm{flip}_k(\mathrm{flip}_k(v)) = v`$.

### Hypercube $`Q_6`$

```math
V = \{0,1\}^6, \qquad E = \{\{a,b\} : d_H(a,b) = 1\}, \qquad |V| = 64,\quad \deg(v) = 6,\quad |E| = \frac{64 \cdot 6}{2} = 192
```

The shortest path is found by **breadth-first search**. In $`Q_6`$ its length always equals $`d_H(a,b)`$, which the tests check for all 4096 pairs.

### 2-D layouts

1. **Layered:** column = Hamming weight $`\mathrm{popcount}(v)`$, giving column sizes $`\binom{6}{w} = 1, 6, 15, 20, 15, 6, 1`$.
2. **Linear projection** $`\mathbb{R}^6 \to \mathbb{R}^2`$, with $`s_i(v) = \pm 1`$ for bit $`i`$:

```math
P(v) = \sum_{i=0}^{5} s_i(v)\, r_i \begin{pmatrix} \cos\theta_i \\ \sin\theta_i \end{pmatrix},
\qquad \theta_i = \frac{i\pi}{6} + 0.21,\quad r = (1,\ .86,\ .74,\ .64,\ .55,\ .47)
```

These values were chosen so that all 64 images are distinct (tested).

### Three-coin cast

Three fair coins per line, with heads = 3 and tails = 2:

```math
P(6) = \tfrac18,\quad P(7) = \tfrac38,\quad P(8) = \tfrac38,\quad P(9) = \tfrac18
```

Sums of 6 (old yin) and 9 (old yang) are changing lines.

---

## 2. Wu Xing dynamics

*Code: `src/lib/engines/wuxing/index.ts`, `src/lib/math/linalg.ts`*

Indices: Wood 0, Fire 1, Earth 2, Metal 3, Water 4.

```math
\text{generating: } i \to i+1 \pmod 5,
\qquad
\text{overcoming: } i \to i+2 \pmod 5,
\qquad
m(i) = i-1,\quad c(i) = i-2
```

where $`m(i)`$ is the mother (generator) of $`i`$ and $`c(i)`$ is its controller.

### Equations

For $`x \in [0,1]^5`$:

```math
\frac{dx_i}{dt}
= \underbrace{r\,x_i(1-x_i)}_{\text{growth}}
\;-\; \underbrace{\delta\,x_i}_{\text{decay}}
\;+\; \underbrace{\alpha\,x_{m(i)}(1-x_i)}_{\text{generating}}
\;-\; \underbrace{\beta\,x_{c(i)}\,x_i}_{\text{overcoming}}
\;+\; \underbrace{u_i(t)(1-x_i) - d_i(t)\,x_i}_{\text{external input / drain}}
```

| Symbol | Meaning | Default |
|---|---|---|
| $`r`$ | logistic self-growth | 0.2 |
| $`\delta`$ | decay rate | 0.3 |
| $`\alpha`$ | reinforcement (generating strength) | 0.6 |
| $`\beta`$ | inhibition (overcoming strength) | 0.6 |
| $`u_i(t) \ge 0`$ | external input (constant, or a shock pulse) | 0 |
| $`d_i(t) \ge 0`$ | external drain (shock) | 0 |

### Boundedness

Every positive term contains $`(1-x_i)`$ and every negative term contains $`x_i`$. On the faces of the box this gives:

```math
x_i = 0 \;\Rightarrow\; \dot x_i \ge 0, \qquad x_i = 1 \;\Rightarrow\; \dot x_i \le 0
```

so $`[0,1]^5`$ is forward-invariant for the exact flow.

### Integration (classical RK4)

```math
\begin{aligned}
k_1 &= f(x_n,\ t_n) &
k_2 &= f\!\left(x_n + \tfrac{h}{2}k_1,\ t_n + \tfrac{h}{2}\right) \\
k_3 &= f\!\left(x_n + \tfrac{h}{2}k_2,\ t_n + \tfrac{h}{2}\right) &
k_4 &= f(x_n + h k_3,\ t_n + h) \\
x_{n+1} &= \mathrm{clamp}_{[0,1]}\!\left(x_n + \tfrac{h}{6}(k_1 + 2k_2 + 2k_3 + k_4)\right)
\end{aligned}
```

The default step is $`h = 0.05`$. Clamp events and non-finite repairs are counted and logged. Halving $`h`$ changes trajectories by less than $`10^{-5}`$ (tested).

### Interaction matrix

$`W_{ij}`$ is the direct signed effect of element $`j`$ on element $`i`$:

```math
W_{i,\,m(i)} = +\alpha, \qquad W_{i,\,c(i)} = -\beta, \qquad W_{ii} = r - \delta, \qquad \text{otherwise } 0
```

### Stability analysis

These indicators are computed for the autonomous system (shock removed):

1. **Rate of change:** $`\lVert f(x) \rVert_2`$ at the current state.
2. **Jacobian** by central differences, with $`h = 10^{-5}`$:
   ```math
   J_{ij} = \frac{\partial f_i}{\partial x_j} \approx \frac{f_i(x + h e_j) - f_i(x - h e_j)}{2h}
   ```
3. **Eigenvalues** from the characteristic polynomial $`\det(\lambda I - J)`$. Its coefficients come from Faddeev–LeVerrier:
   ```math
   M_0 = 0,\quad c_0 = 1, \qquad M_k = J M_{k-1} + c_{k-1} I, \qquad c_k = -\frac{1}{k}\mathrm{tr}(J M_k)
   ```
   The roots are found by Durand–Kerner iteration:
   ```math
   z_i \leftarrow z_i - \frac{p(z_i)}{\prod_{j \ne i}(z_i - z_j)}
   ```
4. **Equilibrium search:** integrate 6000 RK4 steps. If $`\lVert f(x^\ast) \rVert < 10^{-6}`$, classify $`x^\ast`$ by the eigenvalues of $`J(x^\ast)`$:

| Condition | Classification |
|---|---|
| all $`\mathrm{Re}\lambda < 0`$, all real | stable node (monotone convergence) |
| all $`\mathrm{Re}\lambda < 0`$, some complex | stable focus (damped oscillation) |
| some $`\mathrm{Re}\lambda \ge 0`$ | unstable equilibrium |
| no fixed point reached | possible sustained oscillation / limit cycle |

With the High Inhibition preset no fixed point is reached. This is a numerical hint of a Hopf bifurcation as $`\beta`$ grows.

5. **Oscillation index:** the number of sign changes of $`\Delta x_{\text{wood}}`$ over the last 400 samples.

Presets: Balanced, High Reinforcement, High Inhibition, External Shock (surge into Fire for $`t \in [5,7)`$), Recovery (Wood starts at 0.02).

---

## 3. Free Will Sandbox

*Code: `src/lib/engines/agency/index.ts`, `src/lib/random/prng.ts`*

```math
S(t+1) = F\big(S(t),\ E(t),\ A(t),\ \text{noise}(t)\big)
```

### State, action, environment

```math
S = (K,\ R,\ W,\ Rel,\ Ad) \in [0,100]^5, \qquad S(0) = (50, 50, 50, 50, 50)
```

These are knowledge, resources, wellbeing, relationships and adaptability. Below, lowercase means the value ÷ 100 (for example $`k = K/100`$, $`a_d = Ad/100`$).

The action is $`A = (L,\ \rho_{\text{rest}},\ \pi,\ X,\ \rho,\ a)`$: learning, rest, adaptability practice, exploration (0 = exploit), risk tolerance and risky allocation. They share a time budget:

```math
\text{if } L + \rho_{\text{rest}} + \pi > 1:\ \text{rescale the three to sum to } 1, \qquad
\text{work} = 1 - L - \rho_{\text{rest}} - \pi
```

The environment is pre-generated once per seed from the stream $`\text{deriveSeed}(\text{seed}, \text{"environment"})`$, with exactly five draws per step. It is **shared by every agent**:

```math
\begin{aligned}
o_t &= \mathrm{clamp}_{[0.05,\,1]}\!\Big(o + 0.15\sin\!\big(\tfrac{2\pi t}{20} + \varphi\big) + 0.1\,\sigma\,\varepsilon_t\Big), & \varepsilon_t &\sim \mathcal N(0,1) \\
\eta_t &\sim \mathcal N(0,1) \quad (\text{market}), & \xi_t &= \begin{cases} -\,\text{size}\cdot(0.5 + U_t) & \text{w.p. } p_{\text{shock}} \\ 0 & \text{otherwise}\end{cases} \\
\text{disc}_t &\sim \mathcal U(0,1)
\end{aligned}
```

Here $`\sigma`$ is economic volatility and $`c`$ (below) is external constraints.

### Transition $`F`$

Effectiveness falls with low wellbeing and with external constraints. Learning costs resources, which is a hard constraint:

```math
\text{energy} = 0.4 + 0.6\,w, \qquad
\text{eff} = \text{energy}\,(1 - 0.5\,c), \qquad
s_L = \min\!\Big(1,\ \frac{R}{3L}\Big), \qquad
L_{\text{eff}} = L\, s_L
```

Knowledge shows diminishing returns and forgetting:

```math
\Delta K = 100 \cdot 0.25\, L_{\text{eff}}\, \text{eff}\, (1-k)\,(0.6 + 0.4\,\text{support}) \;-\; 1.0\,k
```

Resources: exploitation pays steadily, exploration pays with high variance, and risk scales both the mean and the variance of the investment return:

```math
\begin{aligned}
\text{hit} &= \begin{cases} 1.6 & \text{disc}_t < 0.25 + 0.5k \\ 0.2 & \text{otherwise} \end{cases} \\
\text{income} &= 14\cdot \text{work}\cdot \text{eff}\cdot o_t \cdot \big[(1-X)(0.5 + 0.7k) + X\cdot\text{hit}\big] \\
\text{return} &= aR\,\big(0.004 + \rho\,(0.008 + 0.25\,\sigma\,\eta_t)\big) \\
\text{loss} &= \min\!\Big(|\xi_t|\,(0.3 + 1.2\,\rho a)(1 - 0.5\,a_d),\ \ \max\big(0,\ R + \text{income} + \text{return} - 2.5 - 3Ls_L\big)\Big) \\
\Delta R &= \text{income} + \text{return} - 2.5 - 3 L s_L - \text{loss}
\end{aligned}
```

Wellbeing: overwork is penalised quadratically, and shocks are buffered by adaptability and relationships:

```math
\begin{aligned}
\text{busy} &= \text{work} + L_{\text{eff}} + \pi, \qquad
\text{strain} = 0.1\,\max(0,\ \text{busy} - 0.6)^2\,(1 + c) \\
\Delta W &= 100\big(0.25\,\rho_{\text{rest}}(1-w) - 0.01\,w - \text{strain} + 0.02(rel - 0.5)\big)
 - 0.5\,|\xi_t|\,(1-a_d)(1 - 0.5\,rel) - 3\cdot\mathbb 1[R' < 10]
\end{aligned}
```

Relationships and adaptability. Adaptability also learns from adversity:

```math
\begin{aligned}
\Delta Rel &= 100\big(0.08\,\rho_{\text{rest}}(1-rel)(0.5 + 0.5\,\text{support}) + 0.03\,X(1-rel) - 0.015\,rel\big) \\
\Delta Ad &= 100\big(0.10\,\pi\,(1-a_d) + 0.04\,X(1-a_d) - 0.01\,a_d\big) + 2(1-a_d)\,\mathbb 1[\xi_t \ne 0 \wedge w > 0.3]
\end{aligned}
```

Every variable is bounded:

```math
S(t+1) = \mathrm{clamp}_{[0,100]}\big(S(t) + \Delta S\big)
```

The **composite index** $`U(S) = \tfrac15 (K + R + W + Rel + Ad)`$ is an arbitrary equal-weight summary. It does **not** measure a good life.

### Strategies

| Strategy | $`L`$ | rest | $`\pi`$ | $`X`$ | $`\rho`$ | $`a`$ |
|---|---|---|---|---|---|---|
| Explorer | .25 | .20 | .15 | .80 | .50 | .30 |
| Optimizer | .15 | .10 | .05 | .10 | .40 | .50 |
| Risk Taker | .10 | .15 | .05 | .50 | 1.0 | .80 |
| Stability Seeker | .10 | .30 | .10 | .15 | .10 | .15 |

The **Adaptive Rule** is a fixed function of state. Its base action is (.2, .2, .1, .4, .4, .3), adjusted as follows: if $`K<35`$, learning goes to .3; if $`W<40`$, rest goes up; if $`R<25`$, it switches to cautious work.

### ε-greedy meta-learner

The arms are {Explorer, Optimizer, Risk Taker, Stability}. The learner's randomness comes from its own stream $`\text{deriveSeed}(\text{seed}, \text{"agent:learner"})`$, so it never touches $`E(t)`$:

```math
\text{arm}_t =
\begin{cases}
\text{uniform random arm} & \text{with probability } \varepsilon \\
\arg\max_a Q(a) & \text{otherwise}
\end{cases}
\qquad
r_t = U(S_{t+1}) - U(S_t),
\qquad
Q(\text{arm}_t) \leftarrow Q(\text{arm}_t) + \alpha\big(r_t - Q(\text{arm}_t)\big)
```

### Counterfactual replay

The replay uses the same seed and therefore the same pre-generated $`E(t)`$. The action is overridden at step $`k`$ only, or from step $`k`$ onward:

```math
A'(t) = \begin{cases} A^{\text{alt}} & t = k \ \ (\text{or } t \ge k) \\ A(t) & \text{otherwise} \end{cases}
\quad\Longrightarrow\quad
S'(t) = S(t)\ \ \forall\, t \le k \quad (\text{tested})
```

### Monte Carlo

Run $`r`$ uses $`\text{seed}_r = \mathrm{FNV1a}(\text{baseSeed} : r)`$, and strategies share the environment within a run ($`r \le 2000`$). Reported statistics: mean, median, $`P_{10}`$, $`P_{90}`$, sample SD and histograms. A sensitivity sweep reports the mean final $`U`$ over five values of one environment parameter.

### PRNG

`mulberry32` (32-bit state) for the uniforms, Box–Muller for the normals:

```math
Z = \sqrt{-2\ln U_1}\,\cos(2\pi U_2)
```

---

## 4. Cognition Lab — performative prediction

*Code: `src/lib/engines/cognition/index.ts`*

A predictor publishes $`q`$, a predicted probability of success. Effort reacts to it, with sensitivity $`s`$:

```math
e(q) = \mathrm{clamp}_{[0,1]}
\begin{cases}
e_0 + 2s\,(q - 0.5) & \text{discouraging (bad forecast} \Rightarrow \text{less effort)} \\
e_0 - 2s\,(q - 0.5) & \text{motivating (bad forecast} \Rightarrow \text{more effort)} \\
e_0 - 2s\,\max(0,\ q - 0.5) & \text{complacent (good forecast} \Rightarrow \text{less effort)}
\end{cases}
```

The outcome model is logistic in effort. By default $`\kappa = 10`$ and $`\theta = 0.5`$:

```math
P(\text{success} \mid e) = \sigma\big(\kappa\,(e - \theta)\big), \qquad \sigma(z) = \frac{1}{1 + e^{-z}}
```

**Verdict.** Compare $`|q - P_{\text{changed}}|`$ with $`|q - P_{\text{ignored}}|`$, where $`P_{\text{ignored}} = P(\text{success}\mid e_0)`$. A smaller gap means **self-fulfilling**, a larger gap means **self-defeating**, and a difference below 0.01 is neutral.

**Feedback loop.** The predictor repeatedly publishes the last realised probability:

```math
q_{t+1} = P\big(\text{success} \mid e(q_t)\big)
```

A fixed point $`q^\ast = P(\text{success}\mid e(q^\ast))`$ is a *performatively stable* prediction (Perdomo et al., 2020).

**Experimental design.** Random assignment is $`\lfloor 3U \rfloor \mapsto \{A, B, C\}`$. Statement order uses a Fisher–Yates shuffle seeded from `crypto.getRandomValues`. Summaries report $`n`$, mean, sample SD and missing counts. Nothing is imputed.

---

## 5. Statistics

*Code: `src/lib/statistics/stats.ts`*

```math
\bar x = \frac1n\sum_i x_i,
\qquad
s = \sqrt{\frac{1}{n-1}\sum_i (x_i - \bar x)^2}
```

Percentiles use linear interpolation between order statistics $`x_{(0)} \le \dots \le x_{(n-1)}`$ (Hyndman & Fan, 1996, type 7):

```math
h = (n-1)\,p, \qquad
Q(p) = x_{(\lfloor h \rfloor)} + \big(h - \lfloor h \rfloor\big)\big(x_{(\lceil h \rceil)} - x_{(\lfloor h \rfloor)}\big)
```

Histograms use equal-width bins over $`[\min, \max]`$. The last bin is closed on the right.

---

## 6. Civilization Runtime

The integrated civilization model is documented in full in [`CIVILIZATION.md`](CIVILIZATION.md). That document covers the state vector, the 12-stage update order, every equation and coefficient, the power aggregation and feedback, the governance allocation, the AI economy, information diffusion, recurrence quantification and counterfactual guarantees. Two central relations:

```math
S(t+1) = F\big(S(t),\ \text{Environment}(t),\ \text{Policy}(t),\ \text{Power}(t),\ \text{Information}(t),\ \text{Technology}(t),\ \text{Noise}(t)\big)
```

```math
\text{Allocation}(k) = B\cdot\frac{\sum_i w_i\,p_{i,k}}{\sum_i w_i},\qquad R_{ij} = \begin{cases}1 & \lVert X_i - X_j\rVert_2 \le \varepsilon\\ 0 & \text{otherwise}\end{cases}
```
