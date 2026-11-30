# Architecture

## Five-layer computational analogy

```text
Layer 5: Agency                  choice, intervention, learning        → /lab/agency
Layer 4: Experience              observations, interpretations         → /lab/cognition, /notebook
Layer 3: Runtime                 temporal contexts, transitions        → /lab/runtime
Layer 2: Symbolic Representation palaces, stars, hexagrams, graphs     → /lab/iching, /lab/wuxing
Layer 1: Initialization          inputs, symbolic rules, configuration → /lab/ziwei
```

This is a **modern analogy**. It does not claim that the universe is a computer or that divination is validated.

## Source layout

```text
src/
  app/                    Next.js App Router routes (thin server pages exporting metadata)
    page.tsx              landing (client)
    lab/{iching,wuxing,ziwei,runtime,agency,cognition}/page.tsx
    lab/civilization/     layout.tsx (sub-navigation) + 11 routes: overview, dynamics, models, power, narrative,
                          governance, ai, recurrence, history, counterfactual, research
    notebook/  about/
  components/
    layout/               SiteHeader, Providers (theme/lang/store hydration), LabShell,
                          ConceptExplorer (4 lenses), SaveToNotebook, NotebookView, AboutView
    ui/                   Button, Panel, Slider, Select, Segmented, Tag (epistemic label), Stat, Mono, Empty, …
    charts/               Recharts wrappers (TimeSeries, Bars) with colour + dash styles
    visualization/        Observatory (landing SVG)
    iching/ wuxing/ ziwei/ runtime/ agency/ cognition/ civilization/   lab UIs
  lib/
    engines/              PURE, UI-free, unit-tested computation
      iching/             bit model, King Wen table builder, Q6, BFS, coin cast, layouts
      wuxing/             ODE, RK4, presets, stability analysis
      ziwei/              iztro wrapper, normalisation, relations, compilation trace
      runtime/            horoscope snapshots, structured diff, event log
      agency/             transition F, strategies, ε-greedy, counterfactual, Monte Carlo
      cognition/          stimuli, assignment, summaries, performative-prediction model
      civilization/       integrated dynamics (12-stage tick), power, governance, evaluation, AI economy,
                          information networks, evolution & memory, Wu Xing-inspired network, recurrence,
                          statistics, counterfactual branches, CSV validation (see docs/CIVILIZATION.md)
    math/linalg.ts        char. polynomial, Durand–Kerner roots, numeric Jacobian
    statistics/stats.ts   mean, sd, type-7 percentiles, histogram
    random/prng.ts        mulberry32, FNV seed hashing, derived streams, Box–Muller, shuffle
    storage/export.ts     CSV/JSON download, clipboard
    i18n/                 `useT()` → t(zh, en)
  data/                   hexagrams, trigrams, stars/palaces, references, lab registry
  stores/                 settings (persisted), notebook (persisted), cognition (persisted),
                          ziwei (IN-MEMORY ONLY — birth data), civilization (IN-MEMORY shared SimConfig + imported CSV)
  tests/unit, tests/e2e
```

## Principles

* **Engines are separate from UI.** Every function in `lib/engines` is pure and runs in Node, which is how Vitest tests it.
* **Traditional rules are separate from creative simulation.** Zi Wei values come only from iztro. Wu Xing equations and agent weights are labelled modelling choices.
* **No fabrication.** When iztro does not expose an intermediate value, the trace step has `status: "unavailable"` and no values. Cognition summaries report `n = 0` and NaN and never impute.
* **Determinism.** Agents use a seeded PRNG. The environment stream (`deriveSeed(seed, "environment")`) is independent of agent-internal streams (`deriveSeed(seed, "agent:<id>")`), so counterfactuals keep external randomness exactly.

## State and persistence

| Store | Persisted | Contents |
|---|---|---|
| `settings` | localStorage `undefined.settings.v1` | `lang`, `theme` |
| `notebook` | localStorage `undefined.notebook.v1` | user-saved entries |
| `cognition` | localStorage `undefined.cognition.v1` | demonstration responses |
| `ziwei` | **no** | birth input + compiled chart (shared by Zi Wei and Runtime within a tab) |

Persisted stores use `skipHydration` and are rehydrated in `Providers` after mount, which avoids SSR mismatches. An inline
boot script applies the theme before first paint.

## Rendering

All routes are statically pre-rendered (`○ Static`). The labs are client components; charts render only after
hydration (`useSyncExternalStore`), which avoids zero-size warnings on the server.

## Accessibility

* Skip link, landmark navigation, `aria-current` on nav, `aria-pressed` and `role="tab"` on toggles.
* SVG nodes are keyboard-focusable (`role="button"`/`"link"`, Enter/Space).
* Meaning never depends on colour alone: series use colour plus dash pattern, and relations use glyphs (◇ opposite, △ trine) plus text.
* `prefers-reduced-motion` disables rotation, flow and pulse animations and Framer transitions.
