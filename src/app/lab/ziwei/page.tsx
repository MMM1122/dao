import type { Metadata } from "next";
import { ZiweiLab } from "@/components/ziwei/ZiweiLab";

export const metadata: Metadata = { title: "紫微 · Zi Wei Compiler" };

export default function Page() {
  return <ZiweiLab />;
}
