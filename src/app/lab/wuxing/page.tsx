import type { Metadata } from "next";
import { WuxingLab } from "@/components/wuxing/WuxingLab";

export const metadata: Metadata = { title: "五行 · Wu Xing Dynamics" };

export default function Page() {
  return <WuxingLab />;
}
