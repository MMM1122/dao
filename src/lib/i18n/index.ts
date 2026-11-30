"use client";

import { useCallback } from "react";
import { useSettings, type Lang } from "@/stores/settings";

export type Bilingual = { zh: string; en: string };

/** Pick a bilingual string. */
export function pick(b: Bilingual, lang: Lang): string {
  return lang === "zh" ? b.zh : b.en;
}

/**
 * Bilingual helper hook. Usage: `const { t, lang } = useT(); t("中文", "English")`.
 * Chinese is the default language.
 */
export function useT() {
  const lang = useSettings((s) => s.lang);
  const t = useCallback((zh: string, en: string) => (lang === "zh" ? zh : en), [lang]);
  const p = useCallback((b: Bilingual) => pick(b, lang), [lang]);
  return { t, p, lang };
}
