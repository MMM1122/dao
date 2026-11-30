import type { Metadata } from "next";
import { AgencyLab } from "@/components/agency/AgencyLab";

export const metadata: Metadata = { title: "自由意志 · Free Will Sandbox" };

export default function Page() {
  return <AgencyLab />;
}
