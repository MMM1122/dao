# Zi Wei Lab V2 — multi-layer chart inspector

> 本命看结构，大限看阶段，流年看年度，四化看变化，三方四正看关联。

The `/lab/ziwei` page is a DevTools-style workspace for Zi Wei Dou Shu. It extends the original Zi Wei Compiler.
The birth form, compilation trace, notebook save and architecture graph are all kept, and Life Runtime (`/lab/runtime`) still
works on its own.

## 1. Chart engine adapter

`src/lib/engines/ziwei/adapter.ts` wraps the **installed** iztro API (2.6.5, pinned). It only calls methods that
exist in that version: `astro.withOptions`, `horoscope(date, timeIndex)`, `decadalList()`, `palace(i).mutagedPlaces()` and
`surroundedPalaces(i)`. These are application-level types, not iztro types.

| Concern | Where it lives | Mutability |
|---|---|---|
| Natal chart | `NatalModel` from `buildNatal(bundle)` | **deep-frozen**, built once per compiled chart |
| Selected moment | `{ date, timeIndex }` in the in-memory workspace store | changes freely |
| Calculation config | `chart.input.conventions` | read-only here; never changed silently |
| Derived context | `Workspace` from `buildWorkspace(bundle, natal, date, timeIndex)` | recomputed when the moment changes |
| UI visibility | `useZiweiWorkspace().layers`, `labelMode`, `viewMode` | display only; never touches data (tested) |

### Stable identifiers

| Object | Id format | Example |
|---|---|---|
| Physical position | `pos:<earthly branch>` | `pos:子` |
| Natal star | `star:<zh name>` | `star:天机` |
| Transit star | `<scope>:<zh name>@<branch>` | `yearly:流禄@午` |
| Transformation | `<scope>:<type>` | `decadal:忌` |

Translated display names are never used as identifiers.

### Types

```ts
type ChartScope = "natal" | "decadal" | "age" | "yearly" | "monthly" | "daily" | "hourly";

interface PalacePosition { id; index; earthlyBranch; heavenlyStem; natalName; natalKey;
  isBodyPalace; isOriginalPalace; decadalRange; ages; stars: StarRecord[] }

interface StarRecord { id; name; nameEn; type /* raw iztro */; category; scope; brightness;
  natalMutagen; positionId }

interface TemporalContext { scope; date; label /* 大限 | 童限 | 小限 | 流年 … */; lifePositionId;
  heavenlyStem; earthlyBranch; palaceMappings: Record<positionId, rawName>;
  transformations: TransformationRecord[]; transitStars: StarRecord[]; metadata }

interface TransformationRecord { id; type: "禄"|"权"|"科"|"忌"; starId; starName; sourceScope;
  sourceStem; sourcePositionId; targetPositionId; targetNatalName; targetScopeName; sourceRuleId }
```

### Star categories (from iztro `star.type`)

| iztro type | App category |
|---|---|
| `major` | 主星 major |
| `soft`, `lucun`, `tianma` | 辅星 auxiliary (六吉 + 禄存 + 天马) |
| `tough` | 煞星 malefic (六煞) |
| `adjective`, `flower`, `helper` | 杂曜 miscellaneous |

Schools classify minor stars differently. The app follows iztro's types and does not force any star into "auspicious" or
"malefic".

### Transformations

* **生年四化** come from the natal stars' `mutagen` field. The source stem is the year pillar stem from `rawDates.chineseDate`, which already reflects `yearDivide`.
* **运限四化** come from `horoscope()[scope].mutagen` (in 禄权科忌 order). The source stem is that scope's stem, and the source position is that scope's Life palace.
* Each record keeps its own scope. Nothing is overwritten, cancelled (权 vs 忌) or doubled. `transformationMatrix()` simply groups the records, and this is tested.
* **宫干飞化**: only `mutagedPlaces()` results are drawn, in the System Architecture view. Star-only transformations never get invented palace-to-palace arrows.
* **自化** is not implemented.

### Relations

* Opposite: `(i + 6) mod 12`. Trines: `(i + 4)` and `(i + 8) mod 12`. Tests verify these against `surroundedPalaces()` for all 12 positions.
* `borrowedMajorStars()` returns the opposite palace's major stars for palaces with none (借对宫主星). It is used only for display and interpretation. Natal placements are never changed (tested).

### Comparison

`diffContexts(natal, A, B)` groups differences into: changed palace mappings, added and removed transformations (keyed by
type + star), changed transformation sources, added and removed transit stars (keyed by name + position), and unchanged natal
properties.

## 2. Calendar and age conventions

All values below are read from iztro under the chart's own configuration. The app never re-derives them.

| Item | Source | Notes |
|---|---|---|
| Solar → lunar date | iztro `horoscope().lunarDate` | |
| 虚岁 nominal age | iztro `horoscope().age.nominalAge` | +1 at Lunar New Year by default. With `ageDivide: "birthday"`, iztro switches on the **lunar** birthday (tested: 2026-06-16 → 36 with birthday, 37 with normal) |
| 周岁 chronological age | computed by the app | completed Gregorian years; increments on the Gregorian birthday |
| Yearly stem-branch | iztro | `horoscopeDivide: "normal"` switches at Lunar New Year (2026-02-17); `"exact"` switches at 立春 (2026-02-04). Both are tested |
| Natal year stem | iztro | `yearDivide` affects the birth-year stem and therefore the 生年四化 |
| Childhood period | iztro `decadal.name === "童限"` | shown explicitly as 童限. The app never silently assigns the first decade |
| Before birth | app guard | iztro does not reject a date one day before birth, so the app checks `date < birth solar date` itself |
| Supported range | 1900-01-01 … 2100-12-31 | outside this range, the app shows a message and no contexts |
| Decadal direction | rule vs engine | the rule 阳男阴女顺 / 阴男阳女逆 is compared with the direction of iztro's `decadalList()`; any mismatch would be shown |
| Bureau start ages | traditional table | 水二 2–11 · 木三 3–12 · 金四 4–13 · 土五 5–14 · 火六 6–15 |

Age ranges are symbolic period indexes, not lifespan predictions.

## 3. Explainable interpretation

`src/lib/engines/ziwei/interpret.ts` turns verified facts into traceable statements. Every interpretation records:
rule id · scope · input facts · matched conditions · source attribution · result · limitations · known conflicts.

| Rule id | Kind | Fires when |
|---|---|---|
| `R.PALACE.DOMAIN.<key>` | traditional | always, per palace |
| `R.STAR.THEME.<star>` | traditional | a major star sits in the palace |
| `R.BRIGHTNESS.<level>` | traditional | a major star has a brightness value |
| `R.PALACE.EMPTY.BORROW` | traditional | no major star (借对宫主星) |
| `R.PALACE.BODY` | traditional | the Body palace sits here |
| `R.MUTAGEN.<type>` | traditional | a transformation targets a star here |
| `R.MUTAGEN.MULTIPLE` | calculated | one star carries several transformations |
| `R.SANFANG` | calculated | three-way relation summaries in the report |

**Attribution.** The traditional rule texts are original concise paraphrases of general associations that are common in the Zi Wei
Dou Shu literature. They are not quotations, and no specific historical citation is claimed. Chart facts come from iztro (MIT).

**Never generated:** percentages, personality scores, marriage dates, wealth guarantees, medical diagnoses, lifespan or
death claims, or deterministic life-event statements.

The **reading report** (`buildReport`) has 12 sections and three registers (traditional, beginner, computational), each
in Chinese and English. Every statement carries its rule id and the positions and stars that support it. It exports to Markdown or JSON.

## 4. Workspace features

* **Layer manager:** 17 layers, each with a toggle, a tooltip (hover, focus or click) and a swatch. Seven presets: Beginner, Traditional, Natal Only, Decadal Analysis, Yearly Analysis, Four Transformations and Developer Debug. An opacity slider controls relation lines and tints. Beginner turns on 4 of the 17 layers.
* **Views:** Traditional · Multi-layer Overlay · System Architecture · Learning.
* **Scopes:** Natal · Decadal · Small limit · Yearly · Monthly. Daily and hourly are in the adapter and the JSON.
* **Remapping:** the twelve positions and natal stars stay fixed. Name labels animate when the scope changes, and a single frame (Framer `layoutId`) moves to the active scope's Life palace. Label modes: active only, natal + active, or all selected.
* **Timeline:** shows decades plus the childhood segment. Controls: exact date, hour, ±year, ±decade, today, play/pause, speed, reset, and A/B comparison markers. It displays 虚岁 and 周岁, the lunar date and the boundary conventions.
* **Inspector tabs:** Overview · Traditional meaning · Stars · Relations · Temporal · Computational analogy · Raw JSON.
* **Bottom tools:** 四化 explorer and matrix · Remapping table · Decadal explorer (with animation) · Comparison · Reading report · Star encyclopedia (32 entries) · Runtime log · Rule trace · JSON.
* **Learning mode:** seven lessons and practice questions generated from the chart's own verified facts.
* **Runtime debugger:** logs `INIT`, `CONFIG`, `DATE`, `TICK`, `MAP`, `MUTAGEN`, `DIFF` and `RENDER` events only when they actually happen. It can filter by scope and expand each event. Logs live in memory only and contain no birth data.

## 5. Privacy

Birth input and the workspace state are kept in in-memory stores only. Nothing is written to localStorage, URLs or any server.
Saving a non-demo chart to the notebook requires an explicit opt-in checkbox. Tests, docs and screenshots use only the fictional demo chart.
