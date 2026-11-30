import type { Metadata } from "next";
import { NarrativeLab } from "@/components/civilization/NarrativeLab";

export const metadata: Metadata = { title: "叙事与信息 · Narrative & Information" };
export default function Page() { return <NarrativeLab />; }
