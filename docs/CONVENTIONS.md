# Traditional calculation conventions & source attribution

## I Ching

| Item | Convention |
|---|---|
| Line numbering | Bottom = line 1 (初爻) … top = line 6 (上爻), as in the tradition |
| Encoding | Yang = 1, Yin = 0; line *k* in bit *k − 1* |
| Display | Binary string top-to-bottom (MSB first), the same order as the glyph is drawn |
| Value | `lower + 8 × upper` |
| Sequence | King Wen (文王) numbers 1–64. This is **not** the same as binary order |
| Image names | `上象 + 下象 + 卦名` (e.g. 水雷屯); doubled trigrams as `X为Y` (e.g. 乾为天) |
| Changing lines | Three-coin method: 6 (old yin) and 9 (old yang) change |

**Sources.** Hexagram names and trigram composition follow the received text of the *Zhou Yi* (public domain). Trigram
images follow the *Shuo Gua* commentary. English names are conventional short renderings in common use. The one-line
"theme" keywords are **original** summaries written for this app. No modern copyrighted translation is reproduced.
Reference editions: Legge (1882, public domain); Wilhelm/Baynes (1967) is cited only.

## Wu Xing

Generating 相生: 木 → 火 → 土 → 金 → 水 → 木. Overcoming 相克: 木 → 土 → 水 → 火 → 金 → 木.
Only these relations are traditional. The ODE is a modelling choice (see `MATH.md`).

## Zi Wei Dou Shu

All chart and period computation is delegated to **[iztro](https://github.com/SylarLong/iztro)**.

* Version pinned: **2.6.5** (`package.json` → `"iztro": "2.6.5"`, verified by a unit test).
* License: **MIT**, © SylarLong. iztro also embeds its own copyright string in every astrolabe (`copyright` field).
* Docs: https://docs.iztro.com/ · Site: https://www.iztro.com/
* API used: `astro.withOptions({ type, dateStr, timeIndex, gender, isLeapMonth, fixLeap, language, config })`,
  `astrolabe.horoscope(date, timeIndex)`, `decadalList()`, `palace(i).mutagedPlaces()`, `surroundedPalaces(i)`.

For the V2 workspace's age and calendar handling (虚岁 vs 周岁, 童限, Lunar New Year and 立春 boundaries, the lunar-birthday `ageDivide`), see [`ZIWEI_V2.md`](ZIWEI_V2.md#2-calendar-and-age-conventions).

### Input interpretation

| Topic | Behaviour in this app |
|---|---|
| Time zone | Entered time is **local civil time** at the birthplace. No UTC conversion. |
| True solar time | **Not implemented** (disclosed in the UI). |
| Two-hour periods | iztro `timeIndex` 0–12: 0 = early Zi 00:00–01:00; 1 = Chou 01–03; … 11 = Hai 21–23; 12 = late Zi 23:00–24:00. A clock time `HH:MM` maps by `h = 0 → 0`, `h = 23 → 12`, else `⌊(h + 1)/2⌋`. |
| Early/late Zi | `dayDivide`: `forward` (default; late Zi belongs to the next day) or `current`. |
| Natal year boundary | `yearDivide`: `normal` (Lunar New Year, default) or `exact` (立春 Lichun). |
| Period year boundary | `horoscopeDivide`: `normal` / `exact`. |
| Small-limit age switch | `ageDivide`: `normal` / `birthday`. |
| Leap months | Lunar input may set `isLeapMonth`. `fixLeap` (default true) splits a leap month: first half → previous month, second half → next month. |
| Schools | `algorithm`: `default` (全书) or `zhongzhou` (中州派). |
| Gender | Passed as the traditional algorithm's required parameter (男/女). |
| Supported range | Years 1900–2100. Invalid Gregorian dates are rejected with bilingual messages. |

### Naming normalisation

iztro's zh-CN palace names are preserved as `rawName`. Display names are normalised as follows:
命宫, 兄弟宫, 夫妻宫, 子女宫, 财帛宫, 疾厄宫, 迁移宫, **交友宫 (iztro: 仆役)**, 官禄宫, 田宅宫, 福德宫, 父母宫.

### Geometry used by the app (verified against iztro in tests)

* Palace index 0 = 寅 slot; the order runs through 卯, 辰, … , 丑.
* Opposite: `(i + 6) mod 12`. Three harmonies (三合): `(i + 4)` and `(i + 8) mod 12`. Flanking: `i ± 1`.
* 4 × 4 perimeter grid: 巳 午 未 申 on top; 辰/酉 and 卯/戌 on the sides; 寅 丑 子 亥 on the bottom.

### Descriptive layer

Palace domains and major-star keywords are **original concise paraphrases** of associations common in the traditional
literature. They are explicitly labelled as symbolic associations, not assessments, and contain no predictions or
medical, financial or relationship advice. The four transformations' computational metaphors
(禄 Resource/Gain, 权 Control, 科 Recognition, 忌 Constraint/Friction) are labelled **Creative Analogy**.

## Fictional data

The demo chart (`1990-06-15`, 午时, female parameter, solar calendar) belongs to no real person.
