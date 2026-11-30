"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type Lang = "zh" | "en";
export type Theme = "dark" | "light";

interface SettingsState {
  lang: Lang;
  theme: Theme;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
}

/** UI preferences only. No personal data is stored here. */
export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      lang: "zh",
      theme: "dark",
      setLang: (lang) => set({ lang }),
      toggleLang: () => set({ lang: get().lang === "zh" ? "en" : "zh" }),
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: get().theme === "dark" ? "light" : "dark" }),
    }),
    {
      name: "undefined.settings.v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
