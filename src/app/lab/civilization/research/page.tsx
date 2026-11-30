import type { Metadata } from "next";
import { ResearchLab } from "@/components/civilization/ResearchLab";

export const metadata: Metadata = { title: "研究 · Research Workspace" };
export default function Page() { return <ResearchLab />; }
