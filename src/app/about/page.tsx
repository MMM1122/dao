import type { Metadata } from "next";
import { AboutView } from "@/components/layout/AboutView";

export const metadata: Metadata = { title: "方法 · About" };

export default function Page() {
  return <AboutView />;
}
