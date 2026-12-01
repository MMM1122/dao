# Limitations, deferred work & roadmap

## Implementation status

### Implemented (P0)
Landing observatory · dark/light themes · zh/en UI · 64-hexagram state engine · Wu Xing network and simulation ·
real iztro chart generation · palace inspection · annual (and decadal/small-limit/monthly) runtime visualisation ·
parallel lives · cognition demonstrations · JSON/CSV export · production build.

### Implemented (P1)
Monthly runtime comparison · hypercube path animation · counterfactual mode · Monte Carlo with percentiles and
histograms · sensitivity sweeps · ε-greedy adaptive agent · three cognition experiments · experiment notebook ·
bilingual concept explorers on every lab.

### Partially implemented
* **Runtime**: daily and hourly layers are queried by iztro but not visualised. Dates use day 15 of each month.
* **Zi Wei compilation trace**: lookup intermediates (bureau × birth-day tables) are not exposed by iztro and are shown as *unavailable*.
* **Bilingual content**: UI and explanations are bilingual. Minor/adjective star names in English come from iztro's English locale as-is.

### Zi Wei Lab V2: implemented, partial and deferred
* **Implemented:** all P0 items (multi-layer manager, scope switching, ages and time display, dynamic remapping, timeline, inspector, 三方四正, multi-scope 四化, matrix, explainable terms and numbers, JSON) and all P1 items (small-limit and monthly interfaces, comparison mode, star encyclopedia, seven lessons, runtime debugger, structured report).
* **Partial:** daily and hourly scopes are in the adapter and JSON, but have no layer toggles in the chart. The interpretation layer covers general palace, star, brightness, borrowing and transformation rules, not combination-specific readings (格局).
* **Deferred (P2):** a full palace-stem flight graph beyond the existing `mutagedPlaces()` view, 自化 analysis, multi-school comparison, a traditional-rule knowledge graph, rule-conflict detection, a formal inference engine, an optional AI interpretation benchmark and statistical validation.
* **Calculation limits:** values are only as correct as iztro 2.6.5 under the selected conventions. There is no true-solar-time correction. The `birthday` age divide uses the lunar birthday, which is iztro's behaviour.

### Civilization Runtime: implemented, partial and deferred
* **Implemented (P0).** Landing page; four evolution models; integrated dynamics engine; configurable stakeholders; power metrics; weighted allocation with constraints; agenda-setting experiment; AI productivity and ownership simulation; unified Control Panel; synthetic recurrence analysis; local CSV import and historical visualization; counterfactual interventions; Methodology inspector; JSON/CSV export.
* **Implemented (P1).** Information diffusion network; five governance mechanisms plus voting and consensus; Wu Xing-inspired network; trajectory comparison with DTW and periodogram; AI labour-transition submodel; civilization memory; multiple counterfactual branches; Monte Carlo; notebook integration; bilingual encyclopedia; AR(1) null comparison.
* **Partial.** Tick-by-tick information coupling uses one fixed synthetic graph with two sources (optional, off by default). No verified historical dataset is bundled (the build environment could not download them); users import files locally. Negotiation is limited to cooperative Nash bargaining; strategic bargaining is not implemented.
* **Added after launch.** Persisted shared configuration, change-point detection, Nash-bargaining negotiation, information-network coupling, a shared Web Worker for heavy jobs, the Morlet wavelet scalogram with red-noise significance, coalitions and voting-power indices.
* **Deferred.** Multiple-comparison corrections for wavelets; the remaining P2 list of [`CIVILIZATION.md`](CIVILIZATION.md#16-roadmap).

### Deferred (P2 roadmap)
* 3-D hypercube visualisation
* Multiple traditional rule configurations side by side (diff two schools on one input)
* Full knowledge graph of stars, palaces and transformations; rule-conflict detection
* Symbolic reasoning engine over chart facts
* Agent-based social simulation (interacting agents) and a reinforcement-learning lab
* Formal experiment infrastructure: consent flows, pre-registration, hypothesis tests
* Optional, explicitly opt-in research data collection (requires ethics approval)
* True-solar-time correction and time-zone handling for Zi Wei input
* Generative-art installation mode

## Known limitations

* **Predictive validity**: none is claimed. Correct calculation ≠ prediction.
* **Wu Xing model**: equation form and parameters are illustrative. Other reasonable equations behave differently.
* **Agent model**: weights are hand-chosen. Which strategy "wins" depends on them and on the environment parameters.
* **Cognition**: measures are unvalidated; data comes from one browser; no inferential statistics.
* **Persistence**: localStorage only, so clearing browser data deletes notes and responses. Export regularly.
* **Text**: hexagram themes and star keywords are short original paraphrases and do not replace the classics.
* **Charts**: Recharts renders client-side only; screen-reader users get figure labels and the accompanying tables rather than per-point narration.

## Dependency advisory

`npm audit` reports a moderate advisory (GHSA-6jcc-5g8w-32mx) in `i18next`, a transitive dependency of `iztro`. The
issue concerns `deepExtend` on attacker-controlled translation resources. This app loads no external
translation resources and passes no user input to i18next, so it is not exploitable here. No upstream fix exists yet.
Re-check when iztro updates its i18next dependency.
