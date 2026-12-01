# Civilization Runtime · 文明运行时

*A Computational Laboratory for Civilization, Power & Human Agency.*
*History does not necessarily repeat. Its underlying structures might. Who gets to define the future?*

This document covers the model, its governance mechanisms, data sources, assumptions, tests and limitations. Every number the lab produces comes from the explicit assumptions written here. **Simulation outputs are not forecasts, and synthetic data is never historical observation.**

## 1. Routes and modules

| Route | Module | Epistemic category |
|---|---|---|
| `/lab/civilization` | Landing page: interactive observatory, eight exploration areas, manifesto, links to the other labs | — |
| `/lab/civilization/dynamics` | **Unified Control Panel**: integrated simulation, 4 visual modes, state inspector, debugger, logs, statistics, assumptions, raw data | Mathematical Simulation |
| `/lab/civilization/models` | Module A (linear / cyclical / spiral / branching models), civilization memory, Module C (Wu Xing-inspired feedback network) | Simulation · Traditional Philosophy · Creative Analogy |
| `/lab/civilization/power` | Module D: stakeholder editor, 5 power dimensions, aggregation weights, concentration metrics, feedback switches | Simulation · Hypothesis |
| `/lab/civilization/narrative` | Module E: synthetic information networks, diffusion, centrality, agenda-setting experiment | Simulation · Hypothesis |
| `/lab/civilization/governance` | Module F: decision mechanisms, constraints, voting vs allocation vs consensus, multi-objective evaluation, policy mechanisms | Simulation · Hypothesis |
| `/lab/civilization/ai` | Module G: AI technology parameters, 7 presets, labour transition, production accounting, two-society experiment | Simulation · Hypothesis |
| `/lab/civilization/recurrence` | Module H: recurrence plots (synthetic, simulation or imported series) | Simulation · Observation (imports) |
| `/lab/civilization/history` | Modules I + J: local CSV import, explorer, data quality, comparison | Historical Observation (imports only) |
| `/lab/civilization/counterfactual` | Module K: branching interventions with shared shocks | Simulation |
| `/lab/civilization/research` | Research workspace, methodology inspector, bilingual encyclopedia | all five |

Engines (pure TypeScript, no React) live in `src/lib/engines/civilization/`:
`types`, `dynamics`, `power`, `governance`, `evaluation`, `aiEconomy`, `information`, `evolution`, `interactions`, `recurrence`, `statistics`, `counterfactual`, `validation`, `random`.
Shared state lives in `src/stores/civilization.ts`: one `SimConfig` that every sub-lab edits. The configuration (fictional and non-personal), the scenario id and the counterfactual branches are saved in this browser's `localStorage` (`undefined.civilization.v1`). Stored or imported configurations are validated, and missing fields are filled with defaults (`normalizeConfig`). **Reset** clears the saved configuration. Imported CSV datasets and the playback cursor are never persisted.

## 2. Integrated model

### State (all dimensionless indices on [0, 1])

`population, availableResources, productiveCapacity, economicOutput, knowledgeStock, innovation, institutionalCapacity, inequality, socialTrust, socialPressure, publicWellbeing, powerConcentration, informationConcentration, technologyAccessibility`

0 is the lowest level the model can represent and 1 the highest. These are **not** measurements. For example, `publicWellbeing` is not a psychological or social survey measure. Three variables are derived, not free inputs:

* `inequality` is the population-weighted Gini of per-capita stakeholder resources.
* `powerConcentration` is the normalized HHI of effective-influence shares.
* `informationConcentration` is the normalized HHI of narrative-power shares.

### Transition

```
S(t+1) = F( S(t), Environment(t), Policy(t), Power(t), Information(t), Technology(t), Noise(t) )
```

**Policy is not an input knob.** Each tick it is produced by the collective decision mechanism from stakeholder preferences, decision weights and agenda access.

### Update order (one tick)

| # | Stage | What is computed |
|---|---|---|
| 1 | ENV | exogenous draws (pre-generated), shock size from the *current* environment |
| 2 | INFO | knowledge accessibility, effective knowledge |
| 3 | POWER | stakeholder shares and effective influence (previous power vectors) |
| 4 | AGENDA | which policy options reach the decision stage |
| 5 | DECIDE | decision weights → allocation shares = Policy(t) |
| 6 | BUDGET | budget = public revenue collected at t−1; amounts = shares × budget |
| 7 | PRODUCE | AI adoption, resource consumption, production |
| 8 | DISTRIB | labour / capital / dividend / transfer flows to stakeholders |
| 9 | SOCIAL | institutions (delayed), knowledge, trust, pressure, wellbeing, … |
| 10 | POWERUP | power-accumulation feedback (switchable) |
| 11 | RECORD | clipping, event log |
| 12 | NEXT | advance |

Every equation reads the previous state S(t), plus quantities computed in **earlier** stages of the same tick. No state variable reads another variable's t+1 value, so there are no circular dependencies. Each log line is emitted by the computation it describes. A unit test checks the stage order of every tick.

### Equations

Spending intensity has diminishing returns: $`e_k = s_k / (s_k + 0.02)`$, where $`s_k`$ is the amount allocated to category $`k`$.

**Shocks.** Raw draws $`(Z_t, U_t, V_t)`$ are generated once from the seed. A shock occurs when $`U_t < 0.02 + 0.08\,\text{vol}`$, with size $`\text{mag}\cdot(0.5 + V_t)`$. Interventions can change *what a draw means* (for example by changing volatility) but never the draws themselves.

**Knowledge access.** $`a = \text{clip}(0.25 + 0.3 e_\text{info} + 0.2 A + 0.1 (1 - I_c) + 0.15 \bar\iota)`$, where $`\bar\iota`$ is the population-weighted mean of stakeholder information access. Effective knowledge is $`K_\text{eff} = K\cdot a`$.

**Resources.** Regeneration is logistic, $`r R (1 - R/K_R) + 0.002`$. Demand is $`0.025 P (0.5 + 0.5Y)(1 - 0.5 e_\text{res})/(0.6 + 0.4 K_\text{eff}) + E_\text{AI}`$. Consumption is $`\min(\text{demand}, R)`$, so the model never consumes resources that do not exist. Shortage is the unmet share of demand.

**Production.** $`Y = \big(1 - e^{-1.5\sqrt{P}\,C^{0.3}(0.4 + 0.6 K_\text{eff})(1 + b_\text{AI})(1 - \text{shortage})\,L}\big)(1 - 0.3\,\text{shock})`$. The exponential saturation keeps $`Y`$ inside [0, 1) without clipping. $`L = (0.4 + 0.6 M)(1 - 0.5\,\text{wtr})`$ is labour input, where $`M`$ is employment and wtr is working-time reduction.

**Accounting (tested to 1e-12).**
* $`Y = \tau Y + \lambda(1-\tau)Y + (1-\lambda)(1-\tau)Y`$, that is public revenue plus labour income plus capital income.
* Public revenue becomes the next tick's budget.
* 10 % of capital income is retained to fund adoption and investment.
* The AI-attributable fraction $`\varphi = b/(1+b)`$ of distributed capital income goes partly to a population-share dividend $`d`$. The rest goes by AI ownership: $`c \cdot \text{techShare} + (1-c)\cdot\text{popShare}`$.
* The remaining capital income goes by resource share. Labour income goes by population share.

**Stakeholder resources.** $`r_i' = 0.95\,r_i + \text{save}_i\cdot(\text{income}_i + \text{transfer}_i)`$, where $`\text{save}_i = 0.05 + 0.5\,\rho^{1.5}/(\rho^{1.5}+1)`$ and $`\rho`$ is relative per-capita resources. Without the saving-rate gradient, wealth-proportional returns cannot create or sustain inequality. This is an assumption, not a finding. Transfers are universal (by population) or targeted (to below-mean groups).

**Institutions.** $`C' = C + (0.03 + 0.25 e_\text{inst})(C^*_{t-3} - C) - \text{coordination cost}`$, where
* $`C^* = \text{clip}(0.25 + 0.3Y + 0.2 e_\text{inst} + 0.15 e_\text{ovs} + 0.15T - 0.35S + 0.1 P_c)`$;
* the last term, $`0.1 P_c`$, applies only when the coordination-benefit switch is on;
* coordination cost is $`0.02\,C\,(1 - P_c)`$ with the switch on, or $`0.02\,C`$ with it off.

**Information-network coupling (optional, off by default; Narrative page).** When it is enabled:
* A fixed synthetic population network (type, size and connectivity are configurable, with seed `deriveSeed(seed, "coupled-network")`) is used for the whole run.
* Each tick a message from the highest-degree and the lowest-degree node diffuses for `rounds` rounds.
* Node access is $`\text{clip}(\bar\iota + 0.3\,e_\text{info})`$, and audience reach follows narrative-power concentration.
* The tick's network **coverage** replaces $`\bar\iota`$ in knowledge access.
* Each tick's diffusion uses its own stream `deriveSeed(seed, "coupled-diffusion-t")` and never consumes the exogenous shock draws, so counterfactual guarantees still hold (tested).

**Population, capacity, knowledge, innovation, trust, pressure, wellbeing, access.**
* Population follows logistic growth toward a carrying capacity that depends on resources, capital and effective knowledge. It is reduced by shortage, pressure and shocks.
* Knowledge accumulates with diminishing returns from innovation and education intensity, diffusion and AI × knowledge-accessibility. It depreciates, and is disrupted by pressure and by shocks; institutions preserve part of it during shocks.
* Trust, pressure, wellbeing and technology accessibility adjust partially toward explicit targets. The coefficients are listed in `dynamics.ts` and in the in-app Methodology inspector.

**Power feedback.** Each operation is a convex combination of share vectors, so every dimension still sums to 1. Default rates (`POWER_RATES`):

| Switch | Operation | Rate |
|---|---|---|
| resourceToPower | economic power → resource shares | 0.15 |
| technologyToPower | technological power → AI-ownership shares | 0.15 |
| narrativeToAgenda | agenda power → narrative power | 0.10 |
| transparency | narrative power → population shares | 0.15 × e_info |
| participation | institutional power → participation-weighted population | 0.10 × mean participation |
| oversight | institutional & agenda power → population shares | 0.15 × e_ovs |
| competition | every dimension → equal shares; concentration also dampens innovation | 0.03 |
| coordinationBenefit | concentration lowers coordination cost and raises the institutional target (trade-off: it lowers trust unless oversight) | — |

The model does **not** assume that concentration produces collapse or that dispersion produces wellbeing. Each switch can be turned off to see how much an outcome depends on it.

**Bounding.** After each tick every variable is clipped to [0, 1]. Clip events are counted per variable and shown in the Statistics tab and the Methodology inspector. Non-finite values are replaced by the previous value and counted.

### Scenario presets

The presets are Balanced Development, Rapid Expansion, Resource Scarcity, Institutional Rigidity, High Innovation, External Shock and Adaptive Recovery. Each is a transparent patch to the default configuration; see `SCENARIOS` in `dynamics.ts`.

## 3. Power (Module D)

A `PowerVector` has five dimensions: economic, institutional, technological, narrative and agenda-setting. Each is normalized across stakeholders into shares. **Every dimension is displayed separately before any aggregate.**

```
effectiveInfluence_i = Σ_d w_d · share_{i,d} / Σ_d w_d     (w = user-chosen assumption; all-zero → equal, flagged)
```

Metrics:
* resource share, influence share and population share;
* influence ÷ population;
* largest influence share;
* HHI $`=\sum s_i^2`$ and normalized HHI $`=(\text{HHI}-1/n)/(1-1/n)`$, computed per dimension, for influence and for resources;
* population-weighted Gini of per-capita resources and of per-capita influence. Gini is computed only when values are nonnegative with a positive mean.

Default stakeholders are seven **fictional, simplified groups**. Individuals within a group are not assumed to share preferences. Users can add, remove, rename and fully edit stakeholders.

### Coalitions and voting power (first P2 item)

This is a weighted voting game $`[q; w_1,\dots,w_n]`$: a coalition wins when its weight share exceeds $`q`$. Weights can come from population, from the current decision mechanism, from effective influence or from resources. The lab computes, exactly, over all $`2^n`$ coalitions ($`n \le 12`$):
* normalized and raw **Banzhaf** indices (swings);
* the **Shapley–Shubik** index $`\sum |S|!(n-|S|-1)!/n!`$ over pivotal positions;
* minimal winning coalitions;
* dictators and dummies.

Tests check the textbook game [50; 50, 49, 1], which gives SS = (2/3, 1/6, 1/6) and Banzhaf = (0.6, 0.2, 0.2). Example: under a simple majority with population weights, the default "workers & citizens" group (75 %) is a dictator. Raising the quota changes this. These are formal voting rules only, not models of real coalition behaviour.

## 4. Governance (Module F)

Mechanisms:
* **equal** — group weight 1/n. This is not equal individual representation.
* **population** — population shares.
* **resource** — resource shares.
* **influence** — effective influence.
* **hybrid** — a weighted mix of population, expertise, institutional authority, economic resources and participation (population × participation capacity).

**Continuous budget allocation.**
```
Allocation(k) = Budget · Σ_i w_i · p_{i,k} / Σ_i w_i         (each p_i normalized to sum 1 over AVAILABLE options)
```
With constraints enabled, $`s_k = \text{clamp}(c\cdot\text{raw}_k,\ \min_k,\ \max_k)`$, and the scale $`c`$ is found by bisection so that $`\sum s_k = 1`$. Constraints are infeasible when Σmin > 1, when Σmax < 1, when min > max, or when an option with a minimum share fails to reach the decision stage. Infeasible constraints produce an **explicit error**, and the integrated simulation halts at that step. The budget is never silently changed. Tests verify nonnegativity, the budget sum and the bounds.

**Negotiation: asymmetric Nash bargaining.** Set the procedure to `bargaining` (Governance page) to use it inside the integrated simulation.
```
maximize  Σ_i w_i · ln(u_i(s) − d_i),   u_i(s) = Σ_k a_{i,k} s_k,   a_i = p_i / max_k p_{i,k},   d_i = min_k a_{i,k}
```
* Bargaining power $`w_i`$ is the decision weight of the chosen mechanism.
* The threat point $`d_i`$ is the utility if the whole budget went to $`i`$'s least-preferred available option.
* Indifferent parties, whose gain is necessarily zero, are reported and excluded from the product.
* The problem is solved by exponentiated-gradient ascent on the simplex, with a KKT gap reported (the objective is concave). Each tick is warm-started from the previous solution.
* Min/max constraints are **not** supported by this procedure. Enabling both stops the simulation with an explicit error.
* Tests check the analytic case: weights $`(0.75, 0.25)`$ with opposed preferences give shares $`(0.75, 0.25)`$.

Other procedures, distinct from allocation:
* **Plurality vote** (discrete choice): each group's full weight goes to its top available option.
* **Consensus**: options that every group rates at least θ × its own maximum.

**Agenda filtering.**
```
visibility_k = Σ_i agendaShare_i · p_{i,k}     → top c options reach the decision stage
```
*Unrepresented preference* is the population-weighted preference mass on excluded options.

**Evaluation.** There are ten objectives: output, sustainability, wellbeing, equality, innovation, institutions, participation (representation alignment), knowledge access, decision efficiency and resilience. Definitions are in `evaluation.ts` and shown in the UI. The weights are user-chosen, with five editable templates. The UI shows the weighted score and the Pareto set. It also shows how often each mechanism ranks first under 400 random weight vectors drawn uniformly from the simplex (seeded). *Defining social welfare is a normative choice, and the app does not make it for the user.*

### Social-policy mechanisms

`src/data/civilization/policies.ts` documents ten policy mechanisms; the table is also shown on the Governance page. They are public education, retraining, infrastructure, public services, targeted transfers, universal cash transfer, reduced working time, broad capital ownership, innovation subsidies, and competition and oversight. For each, the table lists funding source, resource cost, mechanism, delay, benefits and trade-offs. Every budget-funded policy is paid from revenue collected the previous tick, so none is costless.

## 5. Information (Module E)

Networks are seeded: star, distributed ring lattice, modular communities, Erdős–Rényi random, and core–periphery.
* Audience reach is $`\propto(\deg+1)^{1+3\cdot\text{channelConcentration}}`$.
* Diffusion is independent-cascade style, one message per independent source: $`P(i\to j)=\text{reach}_i\cdot\text{access}_j\cdot\text{attention}_j\cdot(1-0.6\,\text{verification})`$.
* An informed node transmits for `repetition` rounds, and random draws are taken in a fixed order.
* Reported metrics: reach per source, coverage, unreached nodes, exposure diversity (distinct sources per node), information concentration (normalized HHI of source reach), degree centrality and Brandes betweenness.
* **Message accuracy is an independently drawn label**, so reach never establishes accuracy.

The agenda experiment runs in four stages. Stage 1 is population-weighted support for each topic. Stage 2 computes visibility, by agenda power, equal access or population. Stage 3 keeps the top topics for the decision stage. Stage 4 is a plurality vote. The experiment shows that equal voting weights do not guarantee equal influence when agenda access is unequal. It is a simplified model that does not describe all real political systems, and it is not a tool for targeting or profiling real populations.

## 6. AI economy (Module G)

The equations are in the header of `aiEconomy.ts`:

* **Adoption.** Adoption is limited by funding: half the innovation budget plus retained capital income, with unit cost $`0.05+0.45\cdot\text{accessCost}`$. It is also limited by energy: energy use is at most half of the available resources.
* **Automation is not permanent unemployment.** Automated task share is $`a`$. New tasks accumulate with adoption, complementarity and knowledge. Labour demand is $`M^* = 1-a+0.6n+0.5\,\text{wtr}\cdot a`$. Employment falls quickly toward lower demand and re-matches slowly, faster with retraining.
* **Transition costs.** Transition cost is the unmatched share, $`\max(0, M^*-M)`$.
* **Distribution.** The labour share falls with automation and rises with complementarity. The AI-attributable capital fraction is $`b/(1+b)`$.

The seven presets change parameters transparently.

The two-society experiment works as follows. Societies A and B share capability, initial state and shocks. They differ only in ownership, AI dividend, information accessibility and governance mechanism. The report shows three things:
* the effect of each factor on the mean of the chosen variable, changed one at a time;
* the joint effect and the interaction term;
* the difference across seeds (mean and 5–95 % interval) with sign consistency, which separates assumption-driven and policy-driven differences from random variation.

No number is a forecast of real labour markets.

## 7. Wu Xing-inspired network (Module C)

The mapping is Wood→Innovation, Fire→Expansion, Earth→Institutions, Metal→Constraints, Water→Knowledge. It is an **original creative abstraction**: only the two cycles are traditional.
```
dx_i/dt = r·x_i(1−x_i) − δ·x_i + α·x_{mother}(t−τ)·(1−x_i) − β·x_{controller}(t−τ)·x_i + u_i·(1−x_i)
```
The system is integrated with forward Euler at h = 0.05, with feedback delay τ and clipping to [0, 1] (counted). The page shows the signed interaction matrix and a phase plot. It classifies the final third of the run as equilibrium, sustained oscillation or drifting, and sweeps β for sensitivity. This model is never used to explain historical data.

## 8. Recurrence (Module H)

```
R(i,j) = 1 if ‖X_i − X_j‖₂ ≤ ε else 0,     X_i = delay embedding (m, τ) of z-scored (optional) variables
RR  = Σ_{i≠j} R_ij / (N² − N)
DET = share of recurrent off-diagonal points on diagonal lines of length ≥ 2
```

* N is at most 600, and longer inputs are truncated with a warning.
* ε can be fixed or set from a target recurrence rate (a distance quantile).
* The matrix is rendered on Canvas and can be exported as CSV.
* Six synthetic examples are provided: periodic, damped, drift, structural break, white noise and AR(1).
* A descriptive AR(1) surrogate comparison shows how many of 19 surrogates reach the observed DET. No significance is claimed.
* Constant series give a warning. Missing values are rejected, and irregularly spaced imported series are refused.

**Wavelet scalogram (P1).** The scalogram uses a Morlet continuous wavelet transform with ω₀ = 6 (Torrence & Compo 1998):
* $`W_n(s) = \sum_{n'} x_{n'}\,\psi_0^*\big((n'-n)\delta t/s\big)\sqrt{\delta t/s}`$, with scales $`s_j = 2\delta t\cdot 2^{j/8}`$ and Fourier period $`\approx 1.033\,s`$;
* power $`|W|^2/\sigma^2`$;
* a cone of influence of $`(\text{fourier factor}/\sqrt2)\cdot d`$, where $`d`$ is the distance to the nearest edge, with values outside it dimmed;
* global spectrum peaks.

**Significance against red noise.** Following Torrence & Compo §4, the background is an AR(1) spectrum $`P = (1-\alpha^2)/(1+\alpha^2-2\alpha\cos(2\pi\delta t/\lambda))`$, with $`\alpha`$ the lag-1 autocorrelation.
* The local 95 % level is $`P\,\chi^2_2(0.95)/2`$, drawn as a light contour.
* The global-spectrum level is $`P\,\chi^2_\nu(0.95)/\nu`$ with $`\nu = 2\sqrt{1+(n\delta t/(2.32\,s))^2}`$.
* χ² quantiles for non-integer ν come from the regularized incomplete gamma function, checked against reference values in tests.

These are **pointwise** tests: about 5 % of points exceed the level by chance, so a contour is not proof of a cycle.

## 9. Historical data (Modules I, J)

**No historical dataset is bundled.** The build environment could not download datasets: its outbound network is restricted. Licenses also differ. The licenses were verified on 2026-11-30 against the providers' pages:

| Source | License | Notes |
|---|---|---|
| Maddison Project Database 2023 | CC BY 4.0 | 169 countries; years 1–2022; GDP per capita and population; Bolt & van Zanden (2025), J. Econ. Surveys 39(2) 631–671, DOI 10.1111/joes.12618 |
| Our World in Data | OWID-produced data CC BY; third-party data under the original provider's license | grapher CSV: `Entity, Code, Year, <indicator>` |
| Seshat Equinox-2020 | CC BY-NC-SA (non-commercial research) | Zenodo DOI 10.5281/zenodo.6642229; cite Turchin et al. (2015), Cliodynamics 6(1) 77–107 |
| World Bank WDI | CC BY 4.0 with additional terms unless a series is labelled otherwise | some series carry other licenses (e.g. CC BY-NC 3.0 IGO) |

**Import** runs entirely in the browser.
* It reads the long schema (`HistoricalObservation`) or the wide grapher format.
* Empty values become `null`, and invalid rows are reported.
* The import is limited to 100,000 rows. Duplicate rows are flagged.

**Display.**
* Years are plotted at their real spacing, with a missing-data strip and uncertainty bounds when they are provided.
* Optional interpolation is linear and interior-only. It is marked as interpolated and excluded from all statistics.
* Autocorrelation is computed only for equally spaced series.

**Change-point detection (P1).** Binary segmentation for shifts in the mean, with squared-error cost. A split is accepted when the cost reduction exceeds $`\beta\,\hat\sigma^2\ln n`$, where $`\hat\sigma = \text{median}|\Delta x|/(0.6745\sqrt2)`$. The method:
* uses a minimum segment length and observed values only, in order;
* cuts a trend into several steps;
* is descriptive only: no p-values, no causal claims.

**Comparison** uses years observed in both series and shows raw and transformed data separately.
* Raw-scale metrics are disabled when units differ or are unspecified.
* Metrics: Pearson r (with n, not adjusted for autocorrelation), Euclidean distance, DTW, and periodogram dominant period (for regular, gap-free series only).
* Each comparison records a preprocessing log.

A clearly fictional demo ("Synthetic Society A/B", `sourceId = synthetic-demo`) can be loaded instead.

## 10. Counterfactuals (Module K)

`runBranches` pre-generates one exogenous series and passes it to the baseline and to every branch. Interventions apply from their step onward. They can patch the environment, AI, distribution, governance, power weights or feedback switches. They can also make one-off edits at that step: stakeholder participation or information access, or a power-dimension mix. Ten templates are provided. The tests check four guarantees:
* identical initial conditions;
* identical pre-intervention history;
* identical shocks;
* divergence only after the intervention, with reproducible branches.

Seed sensitivity reports the distribution of the post-intervention mean difference across seeds. **Synthetic counterfactuals do not establish what would have happened in actual history.**

## 11. Research workspace

The workspace offers:
* ten experiment questions, each with independent, dependent and control variables, assumptions, seed, sample size, outcome measure and limitations;
* hypothesis and notes saved to the notebook (module `civilization`);
* Monte Carlo over seeds (up to 100 runs), with mean, median, variance and percentiles, plus a histogram. Heavy jobs run in one shared **Web Worker** (`sim.worker.ts`) with progress reporting and a main-thread fallback. These jobs are this Monte Carlo, the governance comparison, the AI seed check, the AI one-at-a-time attribution and the counterfactual seed sensitivity. Each view has its own channel, so a newer job replaces only that view's older job. They are defined once in `jobs.ts`, so results are identical in both modes (tested);
* one-parameter sensitivity with the same shocks;
* a Methodology inspector (pipeline, equations, coefficients, clipping report, statistical rules);
* a bilingual encyclopedia of 32 concepts with verified references.

## 12. Synthetic experiment configurations

* `examples/fictional-configs.json → civilization` holds reproducible settings, including seeds, presets and interventions.
* The default seed is `20261130`.
* Every configuration and stakeholder is fictional.

## 13. Privacy and data isolation

* No personal information of any kind is used, stored or committed, including birth data, charts and names.
* Zi Wei chart data and historical research data share no code path, and astrology is never used to initialize societies.
* Imported CSV files stay in memory in the browser.
* The shared simulation state is in memory only. Notebook saves are local (`localStorage`) and explicit.

## 14. Tests

* Unit tests: `src/tests/unit/civilization/*.test.ts`, 65 tests covering every item in §31 of the spec. Areas covered:
  * dynamics
  * power
  * governance
  * information
  * AI economy
  * historical analysis
  * counterfactuals
  * evolution models
* Browser tests: `src/tests/e2e/civilization.spec.ts`, 21 tests. Covered:
  * every route rendering without console errors
  * navigation
  * control-panel controls and CSV export
  * stakeholder editing
  * governance infeasibility
  * diffusion and agenda
  * AI presets and attribution
  * recurrence canvas and export
  * CSV import and comparison
  * counterfactual integrity
  * research workspace
  * theme and language
  * persistence across reloads
  * change points
  * bargaining in the simulation
  * information coupling
  * Web Worker jobs completing without fallback
  * the wavelet scalogram and its significance column
  * voting-power dictator and quota behaviour
  * AI attribution completing in the worker
* `responsive.spec.ts` also sweeps five civilization routes on a mobile viewport.

## 15. Limitations

* All coefficients are modelling choices, not estimates. The model is not calibrated to any society.
* The state is 14 aggregate indices. Real societies are heterogeneous, and their institutions are not scalars.
* Stakeholder groups are exogenous categories: there is no coalition formation or endogenous group formation.
* Governance mechanisms aggregate preferences that are themselves fixed inputs; preference change and persuasion are not modelled.
* Information-network coupling is a single fixed synthetic graph with two sources. Nodes are not stakeholders, and the message content is abstract.
* The AI submodel is a stylized task framework and makes no labour-market forecast.
* Recurrence, comparison and change-point results are descriptive. The wavelet red-noise test is pointwise, with no correction for multiple comparisons.
* Heavy multi-run jobs run in a Web Worker. Single-trajectory computations (the shared simulation, recurrence, wavelets and network diffusion) run on the main thread within documented size limits: at most 600 steps, at most 100 Monte Carlo runs, at most 600 recurrence points and at most 80 network nodes.

## 16. Roadmap

* **P1 deferred**:
  * verified bundled datasets, when licenses and download access allow;
  * area-wise or multiple-comparison corrections for wavelet significance.
* **Done since V2 launch**:
  * persisted shared configuration;
  * change-point detection;
  * Nash-bargaining negotiation;
  * tick-by-tick information-network coupling;
  * a shared Web Worker for all heavy jobs, including AI attribution;
  * the Morlet wavelet scalogram with a red-noise significance test;
  * coalitions and voting-power indices (Banzhaf, Shapley–Shubik).
* **P2**:
  * multi-agent and multi-civilization societies;
  * endogenous stakeholder and coalition formation;
  * strategic (non-cooperative) bargaining and endogenous coalition formation;
  * institutional evolution and cultural transmission;
  * empirical calibration against Seshat or Maddison;
  * formal model comparison;
  * causal-inference tooling;
  * reproducible research packages.
