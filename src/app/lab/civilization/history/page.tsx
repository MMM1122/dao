import type { Metadata } from "next";
import { HistoryLab } from "@/components/civilization/HistoryLab";

export const metadata: Metadata = { title: "历史数据 · Historical Data" };
export default function Page() { return <HistoryLab />; }
