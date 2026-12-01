"use client";

import { useCiv } from "@/stores/civilization";
import { useEffect } from "react";
import { useSettings } from "@/stores/settings";
import { useNotebook } from "@/stores/notebook";
import { useCognition } from "@/stores/cognition";

/** Rehydrates local stores after mount and keeps <html> theme/lang in sync. */
export function Providers({ children }: { children: React.ReactNode }) {
  const theme = useSettings((s) => s.theme);
  const lang = useSettings((s) => s.lang);

  useEffect(() => {
    void useSettings.persist.rehydrate();
    void useNotebook.persist.rehydrate();
    void useCognition.persist.rehydrate();
    void useCiv.persist.rehydrate();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  return <>{children}</>;
}

/** Runs before paint to avoid a theme flash. Reads only the UI preference key. */
export const themeBootScript = `(function(){try{var s=JSON.parse(localStorage.getItem('undefined.settings.v1')||'{}').state||{};var r=document.documentElement;if(s.theme==='light'){r.classList.remove('dark');}else{r.classList.add('dark');}if(s.lang==='en'){r.lang='en';}}catch(e){}})();`;
