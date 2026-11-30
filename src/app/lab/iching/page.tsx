import type { Metadata } from "next";
import { YiLab } from "@/components/iching/YiLab";

export const metadata: Metadata = { title: "易 · Yi Engine" };

export default function Page() {
  return <YiLab />;
}
