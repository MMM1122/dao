import type { Metadata } from "next";
import { RuntimeLab } from "@/components/runtime/RuntimeLab";

export const metadata: Metadata = { title: "运限 · Life Runtime" };

export default function Page() {
  return <RuntimeLab />;
}
