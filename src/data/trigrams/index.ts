/**
 * The eight trigrams (八卦).
 *
 * BIT-ORDER CONVENTION (used everywhere in this app):
 *   Lines are numbered traditionally from the BOTTOM (line 1) to the TOP (line 3 / line 6).
 *   Line k is stored in bit (k − 1): bit 0 = bottom line = least-significant bit.
 *   Yin (broken, ⚋) = 0, Yang (solid, ⚊) = 1.
 *   Binary strings are DISPLAYED most-significant bit first, i.e. top line first,
 *   so the string reads in the same order as the glyph is drawn (top → bottom).
 *
 * Source: names, symbols and images (象) of the trigrams follow the 说卦传 (Shuo Gua),
 * a commentary in the Zhou Yi tradition (public domain).
 */
export interface Trigram {
  id: string;
  value: number; // 0..7, bit0 = bottom line
  zh: string;
  pinyin: string;
  symbol: string;
  image: { zh: string; en: string };
  en: string;
}

export const TRIGRAMS: Trigram[] = [
  { id: "qian", value: 0b111, zh: "乾", pinyin: "Qián", symbol: "☰", image: { zh: "天", en: "Heaven" }, en: "The Creative" },
  { id: "dui", value: 0b011, zh: "兑", pinyin: "Duì", symbol: "☱", image: { zh: "泽", en: "Lake" }, en: "The Joyous" },
  { id: "li", value: 0b101, zh: "离", pinyin: "Lí", symbol: "☲", image: { zh: "火", en: "Fire" }, en: "The Clinging" },
  { id: "zhen", value: 0b001, zh: "震", pinyin: "Zhèn", symbol: "☳", image: { zh: "雷", en: "Thunder" }, en: "The Arousing" },
  { id: "xun", value: 0b110, zh: "巽", pinyin: "Xùn", symbol: "☴", image: { zh: "风", en: "Wind" }, en: "The Gentle" },
  { id: "kan", value: 0b010, zh: "坎", pinyin: "Kǎn", symbol: "☵", image: { zh: "水", en: "Water" }, en: "The Abysmal" },
  { id: "gen", value: 0b100, zh: "艮", pinyin: "Gèn", symbol: "☶", image: { zh: "山", en: "Mountain" }, en: "Keeping Still" },
  { id: "kun", value: 0b000, zh: "坤", pinyin: "Kūn", symbol: "☷", image: { zh: "地", en: "Earth" }, en: "The Receptive" },
];

export const TRIGRAM_BY_ZH: Record<string, Trigram> = Object.fromEntries(TRIGRAMS.map((t) => [t.zh, t]));
export const TRIGRAM_BY_VALUE: Record<number, Trigram> = Object.fromEntries(TRIGRAMS.map((t) => [t.value, t]));
