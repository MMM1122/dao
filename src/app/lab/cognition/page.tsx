import type { Metadata } from "next";
import { CognitionLab } from "@/components/cognition/CognitionLab";

export const metadata: Metadata = { title: "认知 · Cognition Lab" };

export default function Page() {
  return <CognitionLab />;
}
