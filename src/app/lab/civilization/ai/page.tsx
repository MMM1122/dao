import type { Metadata } from "next";
import { AILab } from "@/components/civilization/AILab";

export const metadata: Metadata = { title: "AI 与文明 · AI & Civilization" };
export default function Page() { return <AILab />; }
