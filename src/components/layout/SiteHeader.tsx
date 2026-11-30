"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSettings } from "@/stores/settings";
import { useT } from "@/lib/i18n";
import { LABS } from "@/data/labs";
import clsx from "clsx";

export function SiteHeader() {
  const pathname = usePathname();
  const { t, p } = useT();
  const { theme, toggleTheme, lang, toggleLang } = useSettings();
  const [open, setOpen] = useState(false);

  const links = [
    ...LABS.map((l) => ({ href: l.href, label: p(l.short) })),
    { href: "/notebook", label: t("笔记", "Notebook") },
    { href: "/about", label: t("方法", "About") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 bg-surface px-3 py-1 text-sm">
        {t("跳到主要内容", "Skip to content")}
      </a>
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4 md:px-8">
        <Link href="/" className="flex items-baseline gap-2 whitespace-nowrap" aria-label="UNDEFINED · 未定 — home">
          <span className="font-serif text-lg tracking-[0.2em] text-ink">未定</span>
          <span className="font-mono text-[11px] tracking-[0.3em] text-ink2">UNDEFINED</span>
        </Link>

        <nav aria-label={t("主导航", "Main navigation")} className="ml-4 hidden flex-1 items-center gap-1 lg:flex">
          {links.map((l) => {
            const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative px-2.5 py-1 text-[13px] transition-colors",
                  active ? "text-ink" : "text-ink2 hover:text-ink",
                )}
              >
                {l.label}
                {active && <span aria-hidden className="absolute inset-x-2.5 -bottom-[15px] h-px bg-lemon" />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={toggleLang}
            data-testid="lang-toggle"
            className="rounded px-2 py-1 font-mono text-[11px] tracking-widest text-ink2 hover:text-ink"
            aria-label={lang === "zh" ? "Switch to English" : "切换到中文"}
          >
            {lang === "zh" ? "EN" : "中"}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="theme-toggle"
            className="rounded px-2 py-1 font-mono text-[11px] tracking-widest text-ink2 hover:text-ink"
            aria-label={theme === "dark" ? t("切换到浅色主题", "Switch to light theme") : t("切换到深色主题", "Switch to dark theme")}
          >
            {theme === "dark" ? "◐ " + t("纸", "PAPER") : "◑ " + t("夜", "NIGHT")}
          </button>
          <button
            type="button"
            className="ml-1 rounded px-2 py-1 text-sm text-ink2 hover:text-ink lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? t("关闭", "Close") : t("目录", "Menu")}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label={t("移动导航", "Mobile navigation")} className="border-t border-line bg-bg px-4 py-3 lg:hidden">
          <ul className="grid grid-cols-2 gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block px-2 py-2 text-sm text-ink2 hover:text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { t } = useT();
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-10 text-xs text-ink2 md:flex-row md:items-center md:justify-between md:px-8">
        <p className="font-serif text-sm text-ink">{t("初始条件已定，未来仍待求解。", "The future remains undefined.")}</p>
        <p className="max-w-2xl leading-relaxed">
          {t(
            "本实验室把传统符号系统当作可检视的规则与计算类比来呈现，并不主张其具有科学预测效力。所有出生信息与实验数据只保存在你的浏览器中。",
            "This lab presents traditional symbolic systems as inspectable rules and computational analogies. It makes no claim of scientific predictive validity. All birth data and experiment records stay in your browser.",
          )}
        </p>
      </div>
    </footer>
  );
}
