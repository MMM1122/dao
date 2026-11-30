/**
 * Life Runtime — temporal layers of Zi Wei Dou Shu, read directly from iztro's
 * horoscope() API. This module only reshapes and diffs library output; it never
 * invents period data. Logs describe SYMBOLIC DATA UPDATES, not real-world events.
 */
import type { ChartBundle } from "@/lib/engines/ziwei";
import { PALACE_BY_ALIAS } from "@/data/stars";
import { MUTAGEN_ORDER } from "@/data/stars";
import type { Bilingual } from "@/lib/i18n";

export type LayerId = "decadal" | "age" | "yearly" | "monthly";
export const LAYER_IDS: LayerId[] = ["decadal", "age", "yearly", "monthly"];
export const LAYER_NAMES: Record<LayerId, Bilingual> = {
  decadal: { zh: "大限", en: "Decadal" },
  age: { zh: "小限", en: "Age (Small Limit)" },
  yearly: { zh: "流年", en: "Yearly" },
  monthly: { zh: "流月", en: "Monthly" },
};

export interface LayerSnapshot {
  id: LayerId;
  /** palace index (0 = 寅 slot) occupied by this period's Life palace */
  index: number;
  heavenlyStem: string;
  earthlyBranch: string;
  /** period palace name at each natal palace index (raw zh name from iztro) */
  palaceNames: string[];
  palaceKeys: string[];
  mutagen: { mutagen: string; star: string; starEn: string; natalPalace: number | null }[];
  /** period-scoped stars per palace index */
  stars: { zh: string; en: string }[][];
}

export interface RuntimeSnapshot {
  date: string;
  solarDate: string;
  lunarDate: string;
  nominalAge: number;
  /** selected date is earlier than the solar birth date (checked here; iztro does not reject it) */
  beforeBirth: boolean;
  /** iztro reports 童限 (childhood period) rather than a formal decadal period */
  childhood: boolean;
  layers: Record<LayerId, LayerSnapshot>;
}

function natalPalaceOfStar(bundle: ChartBundle, star: string): number | null {
  for (const p of bundle.chart.palaces) {
    if ([...p.majorStars, ...p.minorStars, ...p.adjectiveStars].some((s) => s.name === star)) return p.index;
  }
  return null;
}

const YMD = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const normYMD = (s: string) => {
  const m = YMD.exec(s);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : s;
};

export function isValidDate(date: string): boolean {
  const m = YMD.exec(date);
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return y >= 1900 && y <= 2100 && dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Query iztro for every temporal layer at a date (local civil date; hour defaults to the Zi hour index 0). */
export function snapshot(bundle: ChartBundle, date: string, timeIndex = 0): RuntimeSnapshot {
  if (!isValidDate(date)) throw new Error(`invalid date: ${date}`);
  const m = YMD.exec(date)!;
  const ds = `${+m[1]}-${+m[2]}-${+m[3]}`;
  const hz = bundle.zh.horoscope(ds, timeIndex);
  const he = bundle.en.horoscope(ds, timeIndex);

  const mk = (id: LayerId): LayerSnapshot => {
    const z = hz[id];
    const e = he[id];
    const mut = MUTAGEN_ORDER.map((mu, k) => {
      const star: string = z.mutagen[k] ?? "—";
      return { mutagen: mu, star, starEn: e.mutagen[k] ?? star, natalPalace: star === "—" ? null : natalPalaceOfStar(bundle, star) };
    });
    return {
      id,
      index: z.index,
      heavenlyStem: z.heavenlyStem,
      earthlyBranch: z.earthlyBranch,
      palaceNames: z.palaceNames.slice(),
      palaceKeys: z.palaceNames.map((n) => PALACE_BY_ALIAS[n]?.key ?? n),
      mutagen: mut,
      stars: Array.from({ length: 12 }, (_, i) =>
        (z.stars?.[i] ?? []).map((s, k) => ({ zh: s.name, en: e.stars?.[i]?.[k]?.name ?? s.name })),
      ),
    };
  };

  return {
    date,
    solarDate: hz.solarDate,
    lunarDate: hz.lunarDate,
    nominalAge: hz.age.nominalAge,
    beforeBirth: `${+m[1]}-${String(+m[2]).padStart(2, "0")}-${String(+m[3]).padStart(2, "0")}` < normYMD(bundle.chart.solarDate),
    childhood: hz.decadal.name === "童限",
    layers: { decadal: mk("decadal"), age: mk("age"), yearly: mk("yearly"), monthly: mk("monthly") },
  };
}

export interface Change {
  layer: LayerId;
  property: string;
  before: string;
  after: string;
}

export interface SnapshotDiff {
  changed: Change[];
  unchanged: { layer: LayerId; property: string; value: string }[];
}

const mutStr = (l: LayerSnapshot) => l.mutagen.map((x) => `${x.star}${x.mutagen}`).join(" ");
const starsStr = (l: LayerSnapshot) => l.stars.map((s) => s.map((x) => x.zh).join("·")).join("|");

/** Structured difference between two runtime snapshots. */
export function diffSnapshots(a: RuntimeSnapshot, b: RuntimeSnapshot): SnapshotDiff {
  const changed: Change[] = [];
  const unchanged: SnapshotDiff["unchanged"] = [];
  for (const id of LAYER_IDS) {
    const la = a.layers[id];
    const lb = b.layers[id];
    const props: [string, string, string][] = [
      ["lifePalaceIndex", String(la.index), String(lb.index)],
      ["stemBranch", la.heavenlyStem + la.earthlyBranch, lb.heavenlyStem + lb.earthlyBranch],
      ["mutagens", mutStr(la), mutStr(lb)],
      ["palaceMapping", la.palaceNames.join(","), lb.palaceNames.join(",")],
      ["periodStars", starsStr(la), starsStr(lb)],
    ];
    for (const [prop, x, y] of props) {
      if (x !== y) changed.push({ layer: id, property: prop, before: x, after: y });
      else unchanged.push({ layer: id, property: prop, value: x });
    }
  }
  return { changed, unchanged };
}

export interface LogLine {
  tag: "INIT" | "TICK" | "UPDATE" | "DIFF" | "WARN";
  text: string;
}

export function logFor(prev: RuntimeSnapshot | null, next: RuntimeSnapshot): LogLine[] {
  const out: LogLine[] = [];
  if (!prev) {
    out.push({ tag: "INIT", text: "Natal configuration loaded" });
  } else {
    if (prev.date.slice(0, 4) !== next.date.slice(0, 4)) out.push({ tag: "TICK", text: `Selected calendar year changed ${prev.date.slice(0, 4)} → ${next.date.slice(0, 4)}` });
    if (prev.date.slice(0, 7) !== next.date.slice(0, 7)) out.push({ tag: "TICK", text: `Selected month changed → ${next.date.slice(0, 7)}` });
  }
  if (next.beforeBirth) out.push({ tag: "WARN", text: "Selected date is before the birth date; period values are not meaningful" });
  else if (next.childhood) out.push({ tag: "UPDATE", text: "Childhood period (童限): before the first formal decadal period" });
  out.push({ tag: "UPDATE", text: `Annual symbolic context calculated: ${next.layers.yearly.heavenlyStem}${next.layers.yearly.earthlyBranch} · nominal age ${next.nominalAge}` });
  if (prev) {
    const d = diffSnapshots(prev, next);
    const byLayer = LAYER_IDS.map((id) => [id, d.changed.filter((c) => c.layer === id).length] as const).filter(([, n]) => n > 0);
    out.push({ tag: "DIFF", text: byLayer.length ? `Changed palace mappings identified: ${byLayer.map(([id, n]) => `${id}(${n})`).join(", ")}` : "No symbolic properties changed" });
  }
  return out;
}
