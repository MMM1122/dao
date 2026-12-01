# 未定 · UNDEFINED — A Computational Philosophy Lab

> **初始条件已定，未来仍待求解。** · *The future remains undefined.*
> Explore the space between fate and agency.

UNDEFINED is an interactive digital laboratory, not a fortune-telling website. It treats traditional
Chinese symbolic systems (I Ching, Wu Xing, Zi Wei Dou Shu) as **inspectable state spaces, graphs and
rule engines**. It then uses dynamical systems, decision simulation and cognitive experiments to ask how rules,
uncertainty, environment and agency coexist.

📐 **Mathematical models:** the equations are summarised [below](#mathematical-models) and fully documented in [`docs/MATH.md`](docs/MATH.md).

Every claim in the UI carries one of five epistemic labels: **Traditional Rule · Mathematical Model ·
Creative Analogy · Empirical Research · Speculative Philosophy**. Computing a symbolic system correctly does not
show that it can predict anything.

## Laboratories

| Route | Lab | What it does |
|---|---|---|
| `/` | Landing | Interactive observatory: 64 hexagrams, 12 palaces, 5 elements, observer node, time rings |
| `/lab/iching` | **Yi Engine** 易 | 64 hexagrams as a 6-bit state space; changing lines = bit flips; Q6 hypercube (64 nodes / 192 edges); BFS shortest paths; three-coin cast; Explorer / Graph / Algorithm modes; undo, history, search |
| `/lab/wuxing` | **Wu Xing Dynamics** 五行 | Signed digraph (generating / overcoming) plus a bounded RK4-integrated ODE; presets, shocks, interaction matrix, Jacobian eigenvalues, equilibrium classification, logs, CSV export |
| `/lab/ziwei` | **Zi Wei Lab V2** 紫微 | A DevTools-style multi-layer workspace built on **iztro 2.6.5**. It has a layer manager with presets, and natal, decadal, small-limit, yearly and monthly scopes with animated palace remapping. Also: a life timeline (虚岁/周岁, 童限), a 7-tab palace inspector, a 四化 explorer and matrix, a decadal explorer, a comparison diff, a rule-traced reading report, a star encyclopedia, guided lessons and a runtime debugger. See [`docs/ZIWEI_V2.md`](docs/ZIWEI_V2.md) |
| `/lab/runtime` | **Life Runtime** 运限 | Decadal / small-limit / yearly / monthly layers from iztro `horoscope()`; timeline playback; Traditional / Debugger / Comparison views; structured diffs and event log |
| `/lab/agency` | **Free Will Sandbox** 自由意志 | Seeded agent model `S(t+1)=F(S,E,A,noise)`; parallel lives under shared shocks; counterfactual replay; Monte Carlo with percentiles; sensitivity sweeps; ε-greedy meta-learner |
| `/lab/cognition` | **Cognition Lab** 认知 | Barnum/Forer interpretation demo, fate-vs-agency framing experiment with random assignment, performative-prediction simulator, local research dashboard with CSV export |
| `/lab/civilization` | **Civilization Runtime** 文明运行时 | 11 sub-routes. One integrated, seeded civilization simulation (14 indices, 12-stage tick) fed by power (5 dimensions, HHI/Gini, switchable feedback), governance (5 mechanisms, agenda filtering, constraints, multi-objective evaluation), information access and an AI economy. Also: Control Panel with debugger and logs, evolution models and civilization memory, Wu Xing-inspired feedback network, information diffusion and agenda-setting experiment, AI two-society experiment, recurrence plots, local CSV import with comparison, counterfactual branches, research workspace and encyclopedia. Also: Nash-bargaining negotiation, voting-power indices (Banzhaf, Shapley–Shubik), change-point detection, Morlet wavelet scalogram with red-noise significance, optional tick-by-tick information-network coupling, heavy jobs in a shared Web Worker, and a configuration saved in the browser. See [`docs/CIVILIZATION.md`](docs/CIVILIZATION.md) |
| `/notebook` | Notebook | Browser-local entries: search, edit, delete, JSON/CSV export, clear all |
| `/about` | Method | Philosophy, methodology, epistemic labels, glossary, limitations, references |

Chinese is the default language; **EN** in the header switches to English. **纸 / NIGHT** switches between the dark theme and the warm-paper light theme. Both preferences persist locally.

## Mathematical models

All of these are illustrative models with stated assumptions; none is a traditional formula or an empirical estimate.
Full derivations, parameters and tests are in [`docs/MATH.md`](docs/MATH.md).

**Yi Engine: a 6-bit state space.** Line $`k`$ (bottom = 1) is bit $`k-1`$, and a changing line is an XOR:

```math
v = \sum_{k=1}^{6} \ell_k 2^{k-1}, \qquad v' = v \oplus 2^{k-1}, \qquad d_H(a,b) = \mathrm{popcount}(a \oplus b)
```

The states form the hypercube $`Q_6`$: 64 nodes, 192 edges, and shortest path length $`= d_H`$ (breadth-first search).

**Wu Xing: a bounded signed-graph ODE**, integrated with RK4. The box $`[0,1]^5`$ is forward-invariant:

```math
\frac{dx_i}{dt} = r x_i(1-x_i) - \delta x_i + \alpha\, x_{i-1}(1-x_i) - \beta\, x_{i-2}\, x_i + u_i(t)(1-x_i) - d_i(t)\, x_i
```

Equilibria are classified by the eigenvalues of the numerical Jacobian $`J = \partial f / \partial x`$.

**Free Will Sandbox: a seeded agent model.** The environment $`E(t)`$ is shared by every agent and by counterfactual replays:

```math
S(t+1) = \mathrm{clamp}_{[0,100]}\big(S(t) + \Delta(S(t), E(t), A(t))\big), \qquad
Q(a) \leftarrow Q(a) + \alpha\big(r_t - Q(a)\big)
```

It includes a time budget, diminishing returns, a hard resource constraint and a quadratic overwork penalty. It also has an ε-greedy learner, Monte Carlo runs with type-7 percentiles, and sensitivity sweeps.

**Performative prediction.** A published prediction changes effort, and effort changes the outcome:

```math
P(\text{success}) = \sigma\big(\kappa\,(e(q) - \theta)\big), \qquad q_{t+1} = P\big(\text{success} \mid e(q_t)\big)
```

| Model | Code |
|---|---|
| Hexagram state space, Q6, BFS, coin cast | `src/lib/engines/iching/` |
| Wu Xing ODE, RK4, stability | `src/lib/engines/wuxing/`, `src/lib/math/linalg.ts` |
| Agent transition, counterfactuals, Monte Carlo, ε-greedy | `src/lib/engines/agency/`, `src/lib/random/prng.ts` |
| Performative prediction, experiment summaries | `src/lib/engines/cognition/` |
| Mean, SD, percentiles, histograms | `src/lib/statistics/stats.ts` |
| Civilization dynamics, power, governance, AI economy, information, recurrence, counterfactuals, CSV validation | `src/lib/engines/civilization/` — equations in [`docs/CIVILIZATION.md`](docs/CIVILIZATION.md) |

## Quick start

```bash
npm install
npm run dev            # http://localhost:3000
```

Quality gates (all were run for this release; see *Verification* below):

```bash
npm run lint
npm run typecheck
npm run test           # Vitest unit tests (engines)
npm run build
npm run test:e2e       # Playwright (needs a built app; starts `next start` itself)
```

Playwright can use its bundled Chromium (`npx playwright install chromium`) or a system Chrome:
`PLAYWRIGHT_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.

## Privacy

* No authentication, no database, no analytics, no external AI or paid APIs.
* Zi Wei birth input lives **in memory only** (a non-persisted Zustand store). It is never written to localStorage, URLs or a server. Saving a chart to the notebook needs an explicit opt-in checkbox. The fictional demo chart is the only exception.
* Notebook entries, cognition responses and UI preferences are stored in `localStorage` in your own browser. Nothing is uploaded. Every store has a delete/clear control.

## Tech

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript strict · Tailwind CSS 4 · Framer Motion · Recharts · hand-written SVG
for the graphs · Zustand · iztro 2.6.5 (pinned) · Vitest · Playwright. Every page is statically pre-rendered, and all computation runs in the browser.

## Documentation

* [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — structure, data flow, five-layer analogy
* [`docs/MATH.md`](docs/MATH.md) — **mathematical models**: every equation, weight and algorithm (rendered LaTeX)
* [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) — traditional calculation conventions, bit order, source attribution
* [`docs/CIVILIZATION.md`](docs/CIVILIZATION.md) — Civilization Runtime: integrated model, governance mechanisms, data sources and licenses, assumptions, tests, limitations, roadmap
* [`docs/ZIWEI_V2.md`](docs/ZIWEI_V2.md) — Zi Wei chart adapter, calendar and age conventions, interpretation rules and their attribution
* [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Vercel and self-hosting
* [`docs/LIMITATIONS_AND_ROADMAP.md`](docs/LIMITATIONS_AND_ROADMAP.md) — known limitations, deferred work, roadmap
* [`examples/fictional-configs.json`](examples/fictional-configs.json) — fictional inputs for every lab

## Verification (this release)

| Command | Result |
|---|---|
| `npm run lint` | 0 errors, 0 warnings |
| `npm run typecheck` | 0 errors |
| `npm run test` | 16 files, 168 tests passed |
| `npm run build` | all 21 app routes statically pre-rendered |
| `npm run test:e2e` | 44 passed (43 desktop flows, including 11 for Zi Wei V2 and 21 for Civilization Runtime, plus 1 mobile responsive sweep) |

## Disclaimer

The app makes no claim that astrology, Zi Wei Dou Shu or the I Ching predicts personality, health, wealth, careers or
events. It gives no medical, financial or relationship advice. Do not make consequential decisions from a symbolic chart alone.

**UNDEFINED — The future is not a fixed output.**
