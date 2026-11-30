import type { Metadata } from "next";
import { RecurrenceLab } from "@/components/civilization/RecurrenceLab";

export const metadata: Metadata = { title: "复现 · Historical Recurrence" };
export default function Page() { return <RecurrenceLab />; }
