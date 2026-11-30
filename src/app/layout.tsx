import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers, themeBootScript } from "@/components/layout/Providers";
import { SiteHeader, SiteFooter } from "@/components/layout/SiteHeader";

export const metadata: Metadata = {
  title: {
    default: "未定 · UNDEFINED — A Computational Philosophy Lab",
    template: "%s · 未定 UNDEFINED",
  },
  description:
    "初始条件已定，未来仍待求解。An interactive computational philosophy lab exploring I Ching, Wu Xing, Zi Wei Dou Shu, complex systems and human agency.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#101510" },
    { media: "(prefers-color-scheme: light)", color: "#F5F3EB" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className="dark h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
